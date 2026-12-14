import { earliestScheduleStart } from "@/lib/task-utils";

describe("earliestScheduleStart", () => {
  const windowStart = new Date("2026-12-14T12:00:00Z");

  it("uses the window start when nothing pushes it back", () => {
    expect(earliestScheduleStart({}, windowStart)).toEqual(windowStart);
  });

  it("honours a postpone that is still running", () => {
    const postponedUntil = new Date("2026-12-14T15:00:00Z");
    expect(earliestScheduleStart({ postponedUntil }, windowStart)).toEqual(
      postponedUntil
    );
  });

  it("ignores a postpone that has already ended", () => {
    const postponedUntil = new Date("2026-12-14T09:00:00Z");
    expect(earliestScheduleStart({ postponedUntil }, windowStart)).toEqual(
      windowStart
    );
  });

  it("takes the later of start date and postpone", () => {
    const startDate = new Date("2026-12-15T08:00:00Z");
    const postponedUntil = new Date("2026-12-14T15:00:00Z");
    expect(
      earliestScheduleStart({ startDate, postponedUntil }, windowStart)
    ).toEqual(startDate);
  });

  it("accepts ISO strings from the API", () => {
    expect(
      earliestScheduleStart(
        { postponedUntil: "2026-12-14T15:00:00.000Z" },
        windowStart
      )
    ).toEqual(new Date("2026-12-14T15:00:00Z"));
  });
});
