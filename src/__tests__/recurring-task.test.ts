import {
  capAtNextOccurrence,
  computeNextOccurrence,
} from "@/lib/recurring-task";

const utc = (d: string) => new Date(`${d}T00:00:00.000Z`);

describe("computeNextOccurrence", () => {
  const weeklyMonday = {
    recurrenceRule: "RRULE:FREQ=WEEKLY;BYDAY=MO;DTSTART=20260105T090000Z",
    dueDate: utc("2026-11-23"),
    startDate: utc("2026-11-23"),
  };

  it("on time: the occurrence after the current one", () => {
    const next = computeNextOccurrence(weeklyMonday, {
      notOnOrBefore: new Date(2026, 10, 23, 18), // completed Mon 23 evening
    });
    expect(next?.dueDate).toEqual(utc("2026-11-30"));
  });

  it("completed late, a week+ behind: never today or earlier", () => {
    const behind = {
      ...weeklyMonday,
      dueDate: utc("2026-11-16"),
      startDate: utc("2026-11-16"),
    };
    // without the floor it would roll to Mon 23 - already past
    expect(computeNextOccurrence(behind)?.dueDate).toEqual(utc("2026-11-23"));
    const next = computeNextOccurrence(behind, {
      notOnOrBefore: new Date(2026, 10, 27, 12), // Fri 27
    });
    expect(next?.dueDate).toEqual(utc("2026-11-30"));
    expect(next?.startDate).toEqual(utc("2026-11-30"));
  });

  it("daily task ticked off a day late goes to tomorrow, not today", () => {
    const daily = {
      recurrenceRule: "RRULE:FREQ=DAILY;DTSTART=20260105T090000Z",
      dueDate: utc("2026-11-29"),
      startDate: utc("2026-11-29"),
    };
    const next = computeNextOccurrence(daily, {
      notOnOrBefore: new Date(2026, 10, 30, 10), // Mon 30
    });
    expect(next?.dueDate).toEqual(utc("2026-12-01"));
  });
});

describe("capAtNextOccurrence (no scheduling past the next instance)", () => {
  const windowEnd = utc("2026-12-21"); // 3 weeks ahead

  it("every 3 days: only until the next occurrence starts", () => {
    expect(
      capAtNextOccurrence(
        {
          isRecurring: true,
          recurrenceRule:
            "RRULE:FREQ=DAILY;INTERVAL=3;DTSTART=20261130T090000Z",
          dueDate: utc("2026-11-30"),
          startDate: utc("2026-11-30"),
        },
        windowEnd
      )
    ).toEqual(utc("2026-12-03"));
  });

  it("leaves one-off tasks and far-apart series alone", () => {
    expect(
      capAtNextOccurrence(
        {
          isRecurring: false,
          recurrenceRule: null,
          dueDate: utc("2026-11-30"),
          startDate: null,
        },
        windowEnd
      )
    ).toEqual(windowEnd);
    expect(
      capAtNextOccurrence(
        {
          isRecurring: true,
          recurrenceRule: "RRULE:FREQ=MONTHLY;DTSTART=20260128T090000Z",
          dueDate: utc("2026-11-28"),
          startDate: utc("2026-11-28"),
        },
        windowEnd
      )
    ).toEqual(windowEnd);
  });
});
