import type { Modifiers } from "nsh";
import type { KindFilter, KindTotal } from "../utils/calc";
import { sumBytes } from "../utils/bytes";
import { projectCount } from "../utils/format";

/**
 * The headline: the kind under the mouse (`hovered`, an index of `totals`), else the filtered kinds, else Total.
 */
export function headline(totals: KindTotal[], filter: KindFilter, hovered: number | null) {
  const under = hovered === null ? undefined : totals[hovered];
  if (under) return { bytes: under.bytes, label: under.kind.name };
  if (filter.size === 0) return { bytes: sumBytes(totals), label: "Total" };
  const shown = totals.filter((t) => filter.has(t.kind.id));
  const label = shown.length === 1 ? shown[0].kind.name : `${shown.length} kinds`;
  return { bytes: sumBytes(shown), label };
}

/** Does a press add to the selection? With Cmd on macOS, else with Ctrl. */
export const isToggle = (modifiers: Modifiers, os: string) => (os === "macos" ? modifiers.platform : modifiers.control);

/** "7 projects", or with a selection "1 of 7 projects". */
export const projectsTitle = (selected: number, shown: number) =>
  selected > 0 ? `${selected} of ${projectCount(shown)}` : projectCount(shown);
