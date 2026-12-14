import { TaskStatus } from "@/types/task";

import { newDate } from "./date-utils";

export const DEFAULT_TASK_COLOR = "#f2fbff";
/**
 * The moment a task's due date passes. Due dates without a time (Google
 * Tasks only keeps the date, and recurring tasks roll over to a date) are
 * stored as 00:00 UTC; for those the deadline is the END of that calendar
 * day in local time, not its start (01:00 in Amsterdam). Due dates with an
 * explicit time are used as-is.
 */
export function dueDeadline(dueDate: Date | string): Date {
  const due = newDate(dueDate);
  const isDateOnly =
    due.getUTCHours() === 0 &&
    due.getUTCMinutes() === 0 &&
    due.getUTCSeconds() === 0 &&
    due.getUTCMilliseconds() === 0;
  if (!isDateOnly) return due;
  return new Date(
    due.getUTCFullYear(),
    due.getUTCMonth(),
    due.getUTCDate(),
    23,
    59,
    59,
    999
  );
}

/**
 * Checks if a task is overdue based on its due date and completion status
 * @param task The task object or task properties to check
 * @param now Current time (defaults to now)
 * @returns boolean indicating if the task is overdue
 */
export function isTaskOverdue(
  task: {
    dueDate?: Date | string | null;
    status?: string;
  },
  now: Date = newDate()
): boolean {
  return (
    !!task.dueDate &&
    task.status !== TaskStatus.COMPLETED &&
    dueDeadline(task.dueDate) < now
  );
}

/**
 * True when Auto Schedule placed an open task after its due date (no slot
 * was free in time), so the calendar and lists can flag it as late.
 */
export function isScheduledLate(task: {
  dueDate?: Date | string | null;
  scheduledEnd?: Date | string | null;
  status?: string;
}): boolean {
  return (
    !!task.dueDate &&
    !!task.scheduledEnd &&
    task.status !== TaskStatus.COMPLETED &&
    newDate(task.scheduledEnd) > dueDeadline(task.dueDate)
  );
}

/**
 * Fields to clear when a task is completed: a slot that's still ahead is
 * freed for other tasks (and its calendar block removed); a slot in the past
 * stays, as a record of when the task was planned.
 */
export function freeFutureSlotOnCompletion(
  task: { scheduledStart?: Date | string | null },
  now: Date = newDate()
): { scheduledStart?: null; scheduledEnd?: null; scheduleScore?: null } {
  if (!task.scheduledStart) return {};
  if (newDate(task.scheduledStart).getTime() <= now.getTime()) return {};
  return { scheduledStart: null, scheduledEnd: null, scheduleScore: null };
}

/**
 * The earliest moment Auto Schedule may place a task: the start of the
 * scheduling window, pushed back by the task's start date and by a
 * postpone ("Postpone 3h" in Focus) that is still in the future.
 */
export function earliestScheduleStart(
  task: {
    startDate?: Date | string | null;
    postponedUntil?: Date | string | null;
  },
  windowStart: Date
): Date {
  let earliest = windowStart;
  for (const value of [task.startDate, task.postponedUntil]) {
    if (!value) continue;
    const date = newDate(value);
    if (!isNaN(date.getTime()) && date > earliest) earliest = date;
  }
  return earliest;
}
