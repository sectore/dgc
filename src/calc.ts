// Pure calculations over the scan results. The store connects them to its signals.

import { type Kind, type KindId, type Project, projectKey, type ScanFolder } from "./model";
import type { BarPart } from "./ui";

/** Totals of one kind over the results. */
export interface KindTotal {
  kind: Kind;
  bytes: number;
  /** Bytes of the selected projects in the list ("Clean frees"): 0 if the filter hides the kind. */
  selected: number;
  count: number;
}

export const sumBytes = (list: Project[]) => list.reduce((n, p) => n + p.bytes, 0);

/** A project is a folder: its rows of several kinds count once. */
export const countProjects = (list: Project[]) => new Set(list.map((p) => p.path)).size;

export const selectedRows = (list: Project[], selection: ReadonlySet<string>) =>
  list.filter((p) => selection.has(projectKey(p)));

export const rowsOfKinds = (list: Project[], kinds: Kind[]) => list.filter((p) => kinds.some((k) => k.id === p.kind));

/** The projects in selected folders, of selected kinds. */
export function scanResults(projects: Project[], folders: ScanFolder[], kinds: ReadonlySet<KindId>): Project[] {
  const paths = new Set(folders.filter((f) => f.selected).map((f) => f.path));
  return projects.filter((p) => paths.has(p.folder) && kinds.has(p.kind));
}

/** The project list: results of the filtered kind (`null`: all), largest first. */
export function listRows(results: Project[], filter: KindId | null): Project[] {
  return results.filter((p) => filter === null || p.kind === filter).sort((a, b) => b.bytes - a.bytes);
}

/** One total per kind, in the order of `kinds`. */
export function kindTotals(results: Project[], kinds: Kind[], filter: KindId | null, selection: ReadonlySet<string>): KindTotal[] {
  const selected = selectedRows(listRows(results, filter), selection);
  return kinds.map((kind) => {
    const list = results.filter((p) => p.kind === kind.id);
    return {
      kind,
      bytes: sumBytes(list),
      selected: sumBytes(selected.filter((p) => p.kind === kind.id)),
      count: list.length,
    };
  });
}

/** The Total row. `count` is of projects: it can be less than the sum of the kind counts. */
export function grandTotal(results: Project[], totals: KindTotal[]) {
  return {
    bytes: totals.reduce((n, t) => n + t.bytes, 0),
    count: countProjects(results),
    selected: totals.reduce((n, t) => n + t.selected, 0),
  };
}

export const partsBytes = (parts: BarPart[]) => parts.reduce((n, p) => n + p.bytes, 0);

/** Bar parts of one scan folder, one per kind of `kinds`. */
export function folderParts(results: Project[], folder: string, kinds: Kind[], selection: ReadonlySet<string>): BarPart[] {
  return kinds.map((kind) => {
    const list = results.filter((p) => p.folder === folder && p.kind === kind.id);
    return { bytes: sumBytes(list), selected: sumBytes(selectedRows(list, selection)) };
  });
}
