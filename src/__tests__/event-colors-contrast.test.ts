import { isDarkColor } from "@/lib/event-colors";

describe("isDarkColor (white or dark text on a tag colour)", () => {
  it.each([
    ["#64748b", true], // slate: the tags' default
    ["#1e3a8a", true],
    ["#000", true],
    ["rgb(220, 38, 38)", true], // strong red
    ["#f2fbff", false], // default task colour
    ["#facc15", false], // yellow
    ["#ffffff", false],
    ["#86efac", false],
  ])("%s → dark: %s", (color, dark) => {
    expect(isDarkColor(color)).toBe(dark);
  });

  it("treats unknown formats as light (keeps dark text)", () => {
    expect(isDarkColor("hsl(var(--primary))")).toBe(false);
    expect(isDarkColor(undefined)).toBe(false);
  });
});
