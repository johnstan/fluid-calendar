import { addDays, addHours, newDate } from "@/lib/date-utils";

export type PostponeDuration = "1h" | "3h" | "1d" | "1w";

export const POSTPONE_OPTIONS: { value: PostponeDuration; label: string }[] = [
  { value: "1h", label: "1 hour" },
  { value: "3h", label: "3 hours" },
  { value: "1d", label: "1 day" },
  { value: "1w", label: "1 week" },
];

/** When a postpone of `duration` starting at `from` ends */
export function postponeUntil(duration: string, from: Date = newDate()): Date {
  switch (duration) {
    case "3h":
      return addHours(from, 3);
    case "1d":
      return addDays(from, 1);
    case "1w":
      return addDays(from, 7);
    case "1h":
    default:
      return addHours(from, 1);
  }
}

/**
 * Task fields for postponing: remember until when, and free the current
 * slot (unlocking it) so Auto Schedule plans the task again after the
 * postpone ends.
 */
export function postponeUpdates(duration: string, from: Date = newDate()) {
  return {
    postponedUntil: postponeUntil(duration, from),
    scheduledStart: null,
    scheduledEnd: null,
    scheduleScore: null,
    scheduleLocked: false,
  };
}

/** Task fields for ending a postpone early */
export function clearPostponeUpdates() {
  return { postponedUntil: null };
}
