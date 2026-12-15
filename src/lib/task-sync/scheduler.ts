import { google } from "googleapis";

import { runAutoScheduleOnce } from "@/lib/auto-schedule-runner";
import { syncGoogleFeed } from "@/lib/google-calendar-sync";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { TaskSyncManager } from "@/lib/task-sync/task-sync-manager";

const LOG_SOURCE = "SyncScheduler";

// A Google request that never answers (seen after a DNS outage) used to
// hang a run forever; the "still running" flag then skipped every later
// run until the app restarted. Each list/calendar now gets a time limit,
// and a run older than STUCK_AFTER_MS no longer blocks new runs.
export const ITEM_TIMEOUT_MS = 5 * 60 * 1000;
export const STUCK_AFTER_MS = 15 * 60 * 1000;

// Default time limit for every Google API request in this server (task
// sync, calendar sync, pushing task blocks); without it a request on a
// dead connection can wait forever
google.options({ timeout: 60 * 1000 });

// Survive Next.js hot reloads / double registration
const g = globalThis as unknown as {
  __taskSyncTimer?: NodeJS.Timeout;
  __taskSyncStartedAt?: number; // set while a run is busy
  __calSyncTimer?: NodeJS.Timeout;
  __calSyncStartedAt?: number;
  __calSyncLastRun?: Map<string, number>; // userId -> epoch ms
};

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Rejects if `promise` hasn't settled within `ms` (it keeps running) */
export function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  what: string
): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`${what} timed out after ${ms / 1000}s`)),
        ms
      );
    }),
  ]).finally(() => clearTimeout(timer));
}

/** True when a run is busy and not yet considered stuck */
export function isBusy(startedAt: number | undefined, now = Date.now()) {
  return startedAt !== undefined && now - startedAt < STUCK_AFTER_MS;
}

// ---------- Google Tasks / task lists ----------

// Exported for tests
export async function runTaskSync(): Promise<void> {
  if (isBusy(g.__taskSyncStartedAt)) return; // previous run still busy
  if (g.__taskSyncStartedAt !== undefined) {
    logger.warn(
      "Previous task sync looks stuck; starting a new one",
      { startedAt: new Date(g.__taskSyncStartedAt).toISOString() },
      LOG_SOURCE
    );
  }
  const started = Date.now();
  g.__taskSyncStartedAt = started;
  try {
    const mappings = await prisma.taskListMapping.findMany({
      where: {
        syncEnabled: true,
        provider: { enabled: true, syncEnabled: true },
      },
      include: { provider: true },
    });

    const manager = new TaskSyncManager();
    let imported = 0;
    let updated = 0;
    let deleted = 0;
    let failed = 0;

    const rescheduleUsers = new Set<string>();

    for (const mapping of mappings) {
      try {
        const r = await withTimeout(
          manager.syncTaskList(mapping),
          ITEM_TIMEOUT_MS,
          "Task list sync"
        );
        imported += r.imported;
        updated += r.updated;
        deleted += r.deleted;
        if (r.rolledForward && mapping.provider.userId) {
          rescheduleUsers.add(mapping.provider.userId);
        }
      } catch (error) {
        failed++;
        logger.error(
          `Scheduled task sync failed for mapping ${mapping.id}`,
          { error: errMsg(error) },
          LOG_SOURCE
        );
      }
    }

    // Recurring tasks ticked off in the external app moved to their next
    // occurrence without a time slot: place them now instead of leaving
    // them unscheduled until someone runs Auto Schedule
    for (const userId of rescheduleUsers) {
      try {
        await runAutoScheduleOnce(userId);
      } catch (error) {
        logger.error(
          "Auto Schedule after task sync failed",
          { userId, error: errMsg(error) },
          LOG_SOURCE
        );
      }
    }

    if (imported || updated || deleted || failed) {
      logger.info(
        "Scheduled task sync finished",
        {
          mappings: mappings.length,
          imported,
          updated,
          deleted,
          failed,
          ms: Date.now() - started,
        },
        LOG_SOURCE
      );
    }
  } catch (error) {
    logger.error(
      "Scheduled task sync crashed",
      { error: errMsg(error) },
      LOG_SOURCE
    );
  } finally {
    // Only clear our own marker: a stuck run finishing late must not
    // clear the marker of the run that replaced it
    if (g.__taskSyncStartedAt === started) g.__taskSyncStartedAt = undefined;
  }
}

export function startTaskSyncScheduler(intervalMinutes: number): void {
  if (g.__taskSyncTimer) return;
  const ms = Math.max(1, intervalMinutes) * 60 * 1000;
  setTimeout(runTaskSync, 30 * 1000); // first run shortly after boot
  g.__taskSyncTimer = setInterval(runTaskSync, ms);
  logger.info(
    `Task sync scheduler started (every ${intervalMinutes} min)`,
    {},
    LOG_SOURCE
  );
}

// ---------- Google Calendar feeds ----------
// Follows Settings → Integrations per user: Google Calendar enabled,
// auto-sync on, and the interval in minutes (defaults: on, 5 min).

export async function runCalendarSync(): Promise<void> {
  if (isBusy(g.__calSyncStartedAt)) return;
  if (g.__calSyncStartedAt !== undefined) {
    logger.warn(
      "Previous calendar sync looks stuck; starting a new one",
      { startedAt: new Date(g.__calSyncStartedAt).toISOString() },
      LOG_SOURCE
    );
  }
  const started = Date.now();
  g.__calSyncStartedAt = started;
  const lastRun = (g.__calSyncLastRun ??= new Map());
  try {
    const feeds = await prisma.calendarFeed.findMany({
      where: {
        type: "GOOGLE",
        enabled: true,
        userId: { not: null },
        accountId: { not: null },
      },
      select: { id: true, name: true, userId: true },
    });
    const userIds = [...new Set(feeds.map((f) => f.userId as string))];
    const settings = await prisma.integrationSettings.findMany({
      where: { userId: { in: userIds } },
    });
    const byUser = new Map(settings.map((s) => [s.userId, s]));

    for (const userId of userIds) {
      const s = byUser.get(userId);
      const enabled = s
        ? s.googleCalendarEnabled && s.googleCalendarAutoSync
        : true;
      const intervalMin = Math.max(1, s?.googleCalendarInterval ?? 5);
      if (!enabled) continue;
      if (
        Date.now() - (lastRun.get(userId) ?? 0) <
        intervalMin * 60 * 1000 - 5000
      )
        continue;
      lastRun.set(userId, Date.now());

      for (const feed of feeds.filter((f) => f.userId === userId)) {
        try {
          await withTimeout(
            syncGoogleFeed(feed.id, userId),
            ITEM_TIMEOUT_MS,
            "Calendar sync"
          );
        } catch (error) {
          logger.error(
            `Scheduled calendar sync failed for "${feed.name}"`,
            { feedId: feed.id, error: errMsg(error) },
            LOG_SOURCE
          );
          await prisma.calendarFeed
            .update({
              where: { id: feed.id },
              data: { error: errMsg(error).slice(0, 500) },
            })
            .catch(() => undefined);
        }
      }
    }
  } catch (error) {
    logger.error(
      "Scheduled calendar sync crashed",
      { error: errMsg(error) },
      LOG_SOURCE
    );
  } finally {
    if (g.__calSyncStartedAt === started) g.__calSyncStartedAt = undefined;
  }
}

export function startCalendarSyncScheduler(): void {
  if (g.__calSyncTimer) return;
  // Check every minute which users are due, per their own interval setting
  setTimeout(runCalendarSync, 45 * 1000);
  g.__calSyncTimer = setInterval(runCalendarSync, 60 * 1000);
  logger.info(
    "Calendar sync scheduler started (interval from Settings → Integrations)",
    {},
    LOG_SOURCE
  );
}
