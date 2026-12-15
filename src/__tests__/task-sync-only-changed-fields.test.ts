import { onlyChangedFields } from "@/lib/task-sync/field-mapper";

describe("onlyChangedFields", () => {
  const loaded = {
    title: "Emails",
    status: "todo",
    dueDate: new Date("2026-12-15T00:00:00Z"),
    blockEventId: null as string | null,
    scheduledStart: new Date("2026-12-15T10:15:00Z"),
  };

  it("drops fields that equal the loaded task, so concurrent writes survive", () => {
    // The merged task still carries the stale blockEventId from when the
    // sync loaded it; it must not be written back
    const merged = {
      ...loaded,
      title: "Emails (renamed in Google)",
      dueDate: new Date("2026-12-15T00:00:00Z"),
    };
    expect(onlyChangedFields(merged, loaded)).toEqual({
      title: "Emails (renamed in Google)",
    });
  });

  it("keeps real changes, including dates and nulls", () => {
    const merged = {
      ...loaded,
      status: "completed",
      dueDate: new Date("2026-12-16T00:00:00Z"),
      scheduledStart: null,
    };
    expect(onlyChangedFields(merged, loaded)).toEqual({
      status: "completed",
      dueDate: new Date("2026-12-16T00:00:00Z"),
      scheduledStart: null,
    });
  });

  it("compares dates by value when one side is an ISO string", () => {
    expect(
      onlyChangedFields(
        { dueDate: "2026-12-15T00:00:00.000Z" } as Record<string, unknown>,
        loaded
      )
    ).toEqual({});
  });
});
