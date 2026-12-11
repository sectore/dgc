import type { KindId } from "../model";
import type { KindTotal } from "../utils/calc";
import { projectCount } from "../utils/format";

/** The kind of the headline: the one under the mouse, else the filtered one; `undefined` for Total. */
export const headlineTotal = (totals: KindTotal[], filter: KindId | null, hovered: number | null) =>
  hovered === null ? totals.find((t) => t.kind.id === filter) : totals[hovered];

/** "7 projects", or with a selection "1 of 7 projects". */
export const projectsTitle = (selected: number, shown: number) =>
  selected > 0 ? `${selected} of ${projectCount(shown)}` : projectCount(shown);
