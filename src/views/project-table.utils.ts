import type { Project } from "../model";

export type SortKey = "name" | "kind" | "created" | "lastBuild" | "bytes";
export interface Sort {
  key: SortKey;
  direction: "ascending" | "descending";
}

/** What shows when no column is sorted: largest first. */
export const DEFAULT_SORT: Sort = { key: "bytes", direction: "descending" };

const SORT_KEYS: readonly string[] = ["name", "kind", "created", "lastBuild", "bytes"];

/** The sort of a table column `key`, or `undefined` for a column that does not sort. */
export const toSort = (key: string, direction: "ascending" | "descending"): Sort | undefined =>
  SORT_KEYS.includes(key) ? { key: key as SortKey, direction } : undefined;

/** Compares two projects by one key. A missing date (`null`) counts as the oldest. */
function compare(a: Project, b: Project, key: SortKey): number {
  if (key === "bytes") return a.bytes - b.bytes;
  const x = a[key] ?? "";
  const y = b[key] ?? "";
  return x < y ? -1 : x > y ? 1 : 0;
}

/** A sorted copy. The sort is stable: ties keep their order, so rows do not jump. */
export function sortProjects(list: Project[], sort: Sort = DEFAULT_SORT): Project[] {
  const sign = sort.direction === "ascending" ? 1 : -1;
  return [...list].sort((a, b) => sign * compare(a, b, sort.key));
}

/** What a press on a title asks for: ascending, descending, then unsorted again. */
export function nextSort(current: Sort | undefined, key: string | undefined): Sort | undefined {
  if (!key || !toSort(key, "ascending")) return current;
  if (current?.key !== key) return toSort(key, "ascending");
  return current.direction === "ascending" ? toSort(key, "descending") : undefined;
}
