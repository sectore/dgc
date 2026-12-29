// Helpers that two or more files use. A helper of one file lives in that file.

import type { Kind, KindId, Output } from "./model";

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

/** How many of `total` are selected: "5 folders" if all, else "2 of 5 folders". `noun` is the singular. */
export function selectedCount(selected: number, total: number, noun: string): string {
  const nouns = total === 1 ? noun : `${noun}s`;
  return selected === total ? `${total} ${nouns}` : `${selected} of ${total} ${nouns}`;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** A time (ms since 1970) as a local date, "2026-12-01"; with `withTime`, "2026-12-01 18:30". */
export function formatTime(ms: number, withTime = false): string {
  const d = new Date(ms);
  const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return withTime ? `${day} ${pad(d.getHours())}:${pad(d.getMinutes())}` : day;
}

/** The bytes of all items. */
export const sumBytes = (list: { bytes: number }[]) => list.reduce((n, item) => n + item.bytes, 0);

/** The Nix root links among `outputs`. */
export const linkCount = (outputs: Output[]) => outputs.filter((o) => o.root.is === "link").length;

/** What a trash frees: its size; at 0 B the links it moves ("1 link"), as a Nix root link takes no space itself. */
export function freedLabel(bytes: number, links: number): string {
  if (bytes > 0 || links === 0) return formatBytes(bytes);
  return links === 1 ? "1 link" : `${links} links`;
}

/** The display name of a kind in `kinds`, e.g. "Rust"; its id if it is not there. */
export const kindName = (kinds: Kind[], id: KindId) => kinds.find((k) => k.id === id)?.name ?? id;

/** A bar's shadow onto the content: "up" from the footer, "down" from the title bar. (`shadow-*` classes only cast down.) */
export const barShadow = (to: "up" | "down") => `0 ${to === "up" ? -2 : 2}px 8px rgba(0, 0, 0, 0.08)`;
