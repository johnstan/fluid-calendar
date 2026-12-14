import { postponeUntil, postponeUpdates } from "@/lib/postpone";

describe("postpone", () => {
  const from = new Date("2026-12-14T12:00:00Z");

  it.each([
    ["1h", "2026-12-14T13:00:00.000Z"],
    ["3h", "2026-12-14T15:00:00.000Z"],
    ["1d", "2026-12-15T12:00:00.000Z"],
    ["1w", "2026-12-21T12:00:00.000Z"],
    ["unknown", "2026-12-14T13:00:00.000Z"],
  ])("%s ends at %s", (duration, expected) => {
    expect(postponeUntil(duration, from).toISOString()).toBe(expected);
  });

  it("frees and unlocks the current slot so the task is planned again", () => {
    expect(postponeUpdates("3h", from)).toEqual({
      postponedUntil: new Date("2026-12-14T15:00:00Z"),
      scheduledStart: null,
      scheduledEnd: null,
      scheduleScore: null,
      scheduleLocked: false,
    });
  });
});
