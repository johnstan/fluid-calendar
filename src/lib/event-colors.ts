/**
 * FullCalendar colour props for an event. Busy events are filled with the
 * calendar colour; free events (like Motion) get a light tint of it, a
 * thin border in the colour and dark readable text, so they sit quietly
 * behind busy events. Mixing with the theme's background/foreground keeps
 * this right in dark mode too.
 */
export function eventColorProps(
  color: string,
  isFree?: boolean
): { backgroundColor: string; borderColor: string; textColor?: string } {
  if (!isFree) return { backgroundColor: color, borderColor: color };
  return {
    backgroundColor: `color-mix(in srgb, ${color} 14%, hsl(var(--background)))`,
    borderColor: `color-mix(in srgb, ${color} 60%, hsl(var(--background)))`,
    textColor: `color-mix(in srgb, ${color} 45%, hsl(var(--foreground)))`,
  };
}

/** Parse "#rgb", "#rrggbb" or "rgb(r, g, b)" into 0-255 channels */
function parseColor(color: string): [number, number, number] | null {
  const c = color.trim().toLowerCase();
  const short = c.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/);
  if (short) {
    return [
      parseInt(short[1] + short[1], 16),
      parseInt(short[2] + short[2], 16),
      parseInt(short[3] + short[3], 16),
    ];
  }
  const long = c.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/);
  if (long) {
    return [
      parseInt(long[1], 16),
      parseInt(long[2], 16),
      parseInt(long[3], 16),
    ];
  }
  const rgb = c.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
  return null;
}

/**
 * Is this background dark enough that white text reads better than dark
 * text? Compares WCAG contrast against white and against near-black.
 * Unknown formats (CSS variables, hsl()) count as light.
 */
export function isDarkColor(color: string | undefined | null): boolean {
  if (!color) return false;
  const rgb = parseColor(color);
  if (!rgb) return false;
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const contrastWithWhite = 1.05 / (luminance + 0.05);
  const contrastWithDark = (luminance + 0.05) / 0.05;
  return contrastWithWhite >= contrastWithDark;
}
