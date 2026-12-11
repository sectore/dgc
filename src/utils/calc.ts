// Pure helpers over the app's data. The store and the views connect them to signals.

import { type Kind, type KindId, KINDS, type Project, projectKey, type ScanFolder } from "../model";
import type { BarPart } from "../ui/size-bar.utils";
import { sumBytes } from "./bytes";

/** The kinds the list is filtered to; empty: no filter (Total). */
export type KindFilter = ReadonlySet<KindId>;

const passes = (filter: KindFilter, id: KindId) => filter.size === 0 || filter.has(id);

/** Totals of one kind over the results. */
export interface KindTotal {
  kind: Kind;
  bytes: number;
  /** Bytes of the selected projects in the list ("Clean frees"): 0 if the filter hides the kind. */
  selected: number;
  count: number;
}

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

/** The project list: results of the filtered kinds, largest first. */
export function listRows(results: Project[], filter: KindFilter): Project[] {
  return results.filter((p) => passes(filter, p.kind)).sort((a, b) => b.bytes - a.bytes);
}

/** One total per kind, in the order of `kinds`. */
export function kindTotals(results: Project[], kinds: Kind[], filter: KindFilter, selection: ReadonlySet<string>): KindTotal[] {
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

/** Bar parts of one scan folder, one per kind of `kinds`. */
export function folderParts(results: Project[], folder: string, kinds: Kind[], selection: ReadonlySet<string>): BarPart[] {
  return kinds.map((kind) => {
    const list = results.filter((p) => p.folder === folder && p.kind === kind.id);
    return { bytes: sumBytes(list), selected: sumBytes(selectedRows(list, selection)) };
  });
}

export const kindName = (id: KindId) => KINDS.find((k) => k.id === id)?.name ?? id;

/** The kinds folder bars show: the filtered ones, else all of `kinds`. */
export const shownKinds = (kinds: Kind[], filter: KindFilter) => kinds.filter((k) => passes(filter, k.id));

/** What the folder bars are a share of: "total", the filtered kind's name or "in 2 kinds". */
export function scaleName(filter: KindFilter): string {
  const [first] = filter;
  if (first === undefined) return "total";
  return filter.size === 1 ? kindName(first) : `in ${filter.size} kinds`;
}

/** The filter after a press on a kind (`null`: Total). A plain press selects only that kind; `toggle` adds or removes it. */
export function filterOnPress(filter: KindFilter, id: KindId | null, toggle: boolean): KindFilter {
  if (id === null) return new Set();
  return toggle ? withMember(filter, id, !filter.has(id)) : new Set([id]);
}

/** The filter after a kind is switched: a deselected kind leaves it. */
export const filterAfter = (filter: KindFilter, id: KindId, on: boolean) => (on ? filter : withMember(filter, id, false));

/** A copy of `set`, with or without `item`. */
export function withMember<T>(set: ReadonlySet<T>, item: T, on: boolean): Set<T> {
  const next = new Set(set);
  if (on) next.add(item);
  else next.delete(item);
  return next;
}

export const withFolderSelected = (folders: ScanFolder[], path: string, selected: boolean) =>
  folders.map((f) => (f.path === path ? { ...f, selected } : f));

/** The home folder stays. */
export const withoutFolder = (folders: ScanFolder[], path: string) => folders.filter((f) => f.home || f.path !== path);

export const withoutKind = (kinds: Kind[], id: KindId) => kinds.filter((k) => k.id !== id);
