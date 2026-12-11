const UNITS = ["B", "kB", "MB", "GB", "TB"];

/** Bytes in decimal units with one decimal (1 GB = 1000³ bytes; "21.7 GB", as GNOME Files). */
export function formatBytes(bytes: number): string {
  let value = bytes;
  let unit = 0;
  // From 999.95, one decimal would read "1000.0".
  while (value >= 999.95 && unit < UNITS.length - 1) {
    value /= 1000;
    unit += 1;
  }
  const digits = unit === 0 ? 0 : 1;
  return `${value.toFixed(digits)} ${UNITS[unit]}`;
}

/** "1 project", "3 projects". */
export function projectCount(n: number): string {
  return n === 1 ? "1 project" : `${n} projects`;
}

/** A part of a whole, e.g. "77%"; "<1%" for a small non-zero part. */
export function formatShare(part: number, whole: number): string {
  if (part === 0 || whole === 0) return "0%";
  const percent = Math.round((part / whole) * 100);
  return percent === 0 ? "<1%" : `${percent}%`;
}

/** What a share stands for, e.g. "27.3 GB of 52.5 GB total". */
export function shareText(part: number, whole: number, of: string): string {
  return `${formatBytes(part)} of ${formatBytes(whole)} ${of}`;
}
