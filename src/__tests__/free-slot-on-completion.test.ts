import { freeFutureSlotOnCompletion } from "@/lib/task-utils";

describe("freeFutureSlotOnCompletion", () => {
  const now = new Date("2026-12-01T18:34:00.000Z");

  it("frees a slot that's still ahead (done early)", () => {
    expect(
      freeFutureSlotOnCompletion(
        { scheduledStart: new Date("2026-12-04T13:30:00.000Z") },
        now
      )
    ).toEqual({
      scheduledStart: null,
      scheduledEnd: null,
      scheduleScore: null,
    });
  });

  it("keeps a slot in the past as a record", () => {
    expect(
      freeFutureSlotOnCompletion(
        { scheduledStart: "2026-12-01T09:00:00.000Z" },
        now
      )
    ).toEqual({});
  });

  it("does nothing for unscheduled tasks", () => {
    expect(freeFutureSlotOnCompletion({ scheduledStart: null }, now)).toEqual(
      {}
    );
  });
});
