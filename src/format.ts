const UNITS = ["B", "kB", "MB", "GB", "TB"];

/** Bytes in decimal units with one decimal (1 GB = 1000³ bytes; "21.7 GB", as GNOME Files). An estimate gets "~". */
export function formatBytes(bytes: number, estimate = false): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < UNITS.length - 1) {
    value /= 1000;
    unit += 1;
  }
  const digits = unit === 0 ? 0 : 1;
  return `${estimate ? "~" : ""}${value.toFixed(digits)} ${UNITS[unit]}`;
}

/** "1 project", "3 projects". */
export function projectCount(n: number): string {
  return n === 1 ? "1 project" : `${n} projects`;
}
