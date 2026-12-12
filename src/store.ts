import { computed, signal, untracked } from "nsh";
import {
  type Appearance,
  type BarPart,
  type Kind,
  type KindFilter,
  KINDS,
  type KindId,
  type KindStates,
  type KindTotal,
  type Project,
  projectKey,
  SAMPLE_FOLDERS,
  SAMPLE_LAST_SCAN,
  SAMPLE_PROJECTS,
  type ScanFolder,
} from "./model";
import type { Settings } from "./settings";
import { formatBytes, kindName, sumBytes } from "./utils";

export type Store = ReturnType<typeof createStore>;

const passes = (filter: KindFilter, id: KindId) => filter.size === 0 || filter.has(id);

/** The selected kinds: a saved state, else on. */
export const selectedKinds = (kinds: Kind[], saved: KindStates) =>
  new Set(kinds.filter((k) => saved[k.id] ?? true).map((k) => k.id));

/** What to save: the state of each kind in the list. */
export function kindStates(kinds: Kind[], selected: ReadonlySet<KindId>): KindStates {
  const states: KindStates = {};
  for (const { id } of kinds) states[id] = selected.has(id);
  return states;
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
export function kindTotals(
  results: Project[],
  kinds: Kind[],
  filter: KindFilter,
  selection: ReadonlySet<string>,
): KindTotal[] {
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
export function barParts(results: Project[], folder: string, kinds: Kind[], selection: ReadonlySet<string>): BarPart[] {
  return kinds.map((kind) => {
    const list = results.filter((p) => p.folder === folder && p.kind === kind.id);
    return { bytes: sumBytes(list), selected: sumBytes(selectedRows(list, selection)) };
  });
}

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

/** The app's state: starts with the `saved` settings, the rest is sample data. */
export function createStore(saved: Settings) {
  const folders = signal(SAMPLE_FOLDERS);
  /** The kinds in the sidebar. */
  const kindList = signal(KINDS);
  /** The selected kinds. */
  const kinds = signal(selectedKinds(KINDS, saved.kinds));
  /** The kinds pressed in Totals. `filter` is those that are still selected. */
  const pressed = signal<KindFilter>(new Set());
  const selection = signal(new Set<string>());
  const appearance = signal(saved.appearance);
  const sidebarWidth = signal(saved.sidebarWidth);
  const kindsHeight = signal(saved.kindsHeight);
  const totalsHeight = signal(saved.totalsHeight);

  const activeKinds = computed(() => kindList().filter((k) => kinds().has(k.id)));

  const activeIds = computed(() => new Set(activeKinds().map((k) => k.id)));

  /** The kinds the list is filtered to. A deselected or removed kind drops out, and comes back with the kind. */
  const filter = computed(() => new Set([...pressed()].filter((id) => activeIds().has(id))));

  const results = computed(() => scanResults(SAMPLE_PROJECTS, folders(), activeIds()));

  /** The project list. */
  const visible = computed(() => listRows(results(), filter()));

  const totals = computed(() => kindTotals(results(), activeKinds(), filter(), selection()));

  const all = computed(() => grandTotal(results(), totals()));

  /** Projects in the list, and those with a selected row. */
  const listed = computed(() => ({
    count: countProjects(visible()),
    selected: countProjects(selectedRows(visible(), selection())),
  }));

  /** The kinds folder bars show: the filtered ones, else all selected kinds. */
  const barKinds = computed(() => shownKinds(activeKinds(), filter()));

  /** Bar parts of one scan folder, one per kind of `barKinds`. */
  const folderParts = (path: string) => barParts(results(), path, barKinds(), selection());

  /** 100% of a folder bar: the total of `barKinds` over all folders. */
  const folderScale = computed(() => sumBytes(rowsOfKinds(results(), barKinds())));

  const folderBytes = (path: string) => sumBytes(folderParts(path));

  /** What a folder's percent stands for, e.g. "27.3 GB of 52.5 GB total". */
  const folderShare = (path: string) => shareText(folderBytes(path), folderScale(), scaleName(filter()));

  /** A folder's share of `folderScale`. */
  const folderPercent = (path: string) => formatShare(folderBytes(path), folderScale());

  return {
    folders,
    kindList,
    kinds,
    filter,
    selection,
    activeKinds,
    visible,
    listed,
    totals,
    all,
    folderParts,
    folderScale,
    folderPercent,
    folderShare,
    lastScan: SAMPLE_LAST_SCAN,
    appearance,
    sidebarWidth,
    kindsHeight,
    totalsHeight,

    setAppearance(a: Appearance) {
      appearance.set(a);
    },
    setSidebarWidth(width: number) {
      sidebarWidth.set(width);
    },
    setKindsHeight(height: number) {
      kindsHeight.set(height);
    },
    setTotalsHeight(height: number) {
      totalsHeight.set(height);
    },
    /** What to save on exit. */
    toSettings(): Settings {
      return untracked(() => ({
        appearance: appearance(),
        sidebarWidth: sidebarWidth(),
        kindsHeight: kindsHeight(),
        totalsHeight: totalsHeight(),
        kinds: kindStates(kindList(), kinds()),
      }));
    },

    pressKind(id: KindId | null, toggle: boolean) {
      pressed.set(filterOnPress(filter(), id, toggle));
    },
    setFolderSelected(path: string, selected: boolean) {
      folders.update((list) => withFolderSelected(list, path, selected));
    },
    removeFolder(path: string) {
      folders.update((list) => withoutFolder(list, path));
    },
    setKind(id: KindId, on: boolean) {
      kinds.update((set) => withMember(set, id, on));
    },
    removeKind(id: KindId) {
      kindList.update((list) => withoutKind(list, id));
    },
    setSelected(p: Project, on: boolean) {
      selection.update((set) => withMember(set, projectKey(p), on));
    },
  };
}
