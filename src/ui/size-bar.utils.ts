// The math of a size bar, apart from its view.

/** One segment of a size bar: the bytes of one kind, and how many of them the selection frees. */
export interface BarPart {
  bytes: number;
  selected?: number;
}

export type Percent = `${number}%`;

/** A width: `part` of `whole`, at most 100%; 0% of an empty whole. */
export const percent = (part: number, whole: number): Percent => `${whole > 0 ? Math.min(part / whole, 1) * 100 : 0}%`;

/** The parts with a segment, each with its index in `parts`. */
export const segments = (parts: BarPart[]) => parts.map((p, index) => ({ ...p, index })).filter((p) => p.bytes > 0);

/** Is a segment the middle gray? All are in a `track`, or if no `active` index has a segment. */
export const isLit = (shown: { index: number }[], index: number, active: number[], track?: boolean) =>
  track === true || active.includes(index) || !shown.some((p) => active.includes(p.index));
