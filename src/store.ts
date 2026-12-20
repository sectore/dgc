import { computed, setColorScheme, signal, untracked } from "nsh";
import {
  type Appearance,
  type FoundProject,
  type BarPart,
  type CleanResult,
  type ConfigPath,
  type FolderFound,
  type FolderScan,
  type Filters,
  type Kind,
  type KindFilter,
  type KindId,
  type KindStates,
  type KindTotal,
  type KindsConfig,
  type ListView,
  NO_FILTERS,
  type Project,
  projectKey,
  type Row,
  type ScanFolder,
  type ScanProgress,
  type SizeUnit,
  type AgeUnit,
} from "./model";
import type { Settings } from "./settings";
import { formatBytes, kindName, linkCount, sumBytes } from "./utils";

export type Store = ReturnType<typeof createStore>;

/**
 * What the toast shows. `removed`: the last removed folder, where it was, its scan and the projects no other
 * listed folder holds, for Undo. `listed`: a folder that was not added, as it is in the list. `id` tells two
 * toasts apart.
 */
export type Note =
  | { of: "removed"; id: number; folder: ScanFolder; index: number; scan: FolderScan; projects: FoundProject[] }
  | { of: "listed"; id: number; path: string };

/**
 * The clean: the confirmation shows `rows` (only their selected projects), then their checked outputs move to the
 * trash. `unchecked`: the output paths the user unchecked. `results`: one per project of `chosenOf`, in order, so far.
 * `stopping`: a cancel waits for the current project. `done` with fewer results: the clean was cancelled.
 */
export type Clean =
  | { state: "idle" }
  | { state: "confirming"; rows: Row[]; unchecked: ReadonlySet<string> }
  | { state: "running"; rows: Row[]; unchecked: ReadonlySet<string>; results: CleanResult[] }
  | { state: "stopping"; rows: Row[]; unchecked: ReadonlySet<string>; results: CleanResult[] }
  | { state: "done"; rows: Row[]; unchecked: ReadonlySet<string>; results: CleanResult[] };

/** The found projects, each once, by `projectKey`. */
export type Found = ReadonlyMap<string, FoundProject>;

/**
 * Why the list has no row although the scan found some: `empty` all rows are empty (no outputs), so nothing is left
 * to clean; `filtered` the filters hide them.
 */
export type Hidden = "empty" | "filtered";

/** What a running scan walks: all selected folders, or one folder only. */
export type ScanScope = { of: "all" } | { of: "folder"; path: string };

/** What the store asks of the disk. `src/app.tsx` gives the Rust module's functions. */
export type Disk = {
  /** A folder the user picked, or `null` if cancelled. */
  pickFolder(): Promise<string | null>;
  /** The paths of `folders` that are not a folder now. */
  missingFolders(folders: string[]): Promise<string[]>;
  /** `folder` as an absolute path. */
  fullPath(folder: string): string;
  /** The kinds of `config.toml`. Throws with the reason if there are none. */
  loadKinds(): Promise<Kind[]>;
  /** Where `config.toml` is; `null` without one (headless tests). */
  configPath(): ConfigPath | null;
  /**
   * The projects in `folder` of all kinds. Calls `onProgress` while it runs, with the projects complete since
   * the last call. One scan at a time. Throws if `folder` can't be read.
   */
  scanFolder(
    folder: string,
    onProgress: (progress: ScanProgress, projects: FoundProject[]) => void,
  ): Promise<FolderFound>;
  /** Ends the running scan early. */
  cancelScan(): void;
  /**
   * Moves the outputs of `projects` to the trash, each project checked again on the disk first. `folders`: the
   * selected scan folders. Calls `onResult` after each project, in order.
   */
  cleanProjects(projects: FoundProject[], folders: string[], onResult: (result: CleanResult) => void): Promise<void>;
  /** Ends the running clean after its current project. */
  cancelClean(): void;
  /** Opens the folder `path` in the file manager. Throws if it can't. */
  openFolder(path: string): Promise<void>;
};

const IDLE: FolderScan = { state: "idle" };

const NO_CLEAN: Clean = { state: "idle" };

const passes = (filter: KindFilter, id: KindId) => filter.size === 0 || filter.has(id);

/** The selected kinds: a saved state, else on. */
export const selectedKinds = (kinds: Kind[], saved: KindStates) =>
  new Set(kinds.filter((k) => saved[k.id] ?? true).map((k) => k.id));

/** What to save: the state of each kind in the list, and the `saved` states of kinds that did not load now. */
export function kindStates(kinds: Kind[], selected: ReadonlySet<KindId>, saved: KindStates): KindStates {
  const states: KindStates = { ...saved };
  for (const { id } of kinds) states[id] = selected.has(id);
  return states;
}

/** The projects that `list` is part of: each outermost folder (`roots`, see `outermost`) counts once, in both views. */
export const countProjects = (list: Project[], roots: ReadonlyMap<string, string>) =>
  new Set(list.map((p) => roots.get(p.path) ?? p.path)).size;

export const selectedOf = (list: Project[], selection: ReadonlySet<string>) =>
  list.filter((p) => selection.has(projectKey(p)));

export const projectsOfKinds = (list: Project[], kinds: Kind[]) =>
  list.filter((p) => kinds.some((k) => k.id === p.kind));

/** Whether `folder` holds `path`, or is it. */
const holds = (folder: string, path: string) =>
  path === folder || path.startsWith(folder.endsWith("/") ? folder : `${folder}/`);

/** The deepest of `folders` that holds `path`. Paths are in the saved form (`~/…`), so strings compare. */
export function folderOf(path: string, folders: string[]): string | undefined {
  return folders
    .filter((f) => holds(f, path))
    .reduce<string | undefined>((a, f) => (a && a.length >= f.length ? a : f), undefined);
}

/** The folders no other of `folders` holds: a walk of these covers all. */
export const topFolders = (folders: string[]) => folders.filter((f) => !folders.some((o) => o !== f && holds(o, f)));

/** The scan of a walked folder, as a folder inside it has it: the unreadable folders inside that one only. */
export const coveredScan = (scan: FolderScan, path: string): FolderScan =>
  scan.state === "done" ? { ...scan, unreadable: scan.unreadable.filter((u) => holds(path, u)) } : scan;

/** `scans` with `scan` for `walked` and each of `listed` inside it: one walk covers them all. */
export function withWalk(
  scans: ReadonlyMap<string, FolderScan>,
  walked: string,
  scan: FolderScan,
  listed: string[],
): ReadonlyMap<string, FolderScan> {
  const next = new Map(scans).set(walked, scan);
  for (const path of listed) if (path !== walked && holds(walked, path)) next.set(path, coveredScan(scan, path));
  return next;
}

/** Whether a clean moves projects now. */
const isCleaning = (c: Clean): c is Extract<Clean, { state: "running" | "stopping" }> =>
  c.state === "running" || c.state === "stopping";

/** `found` without the `moved` outputs of the project `key`, and without their bytes. Its row stays. */
export function withMoved(found: Found, key: string, moved: string[]): Found {
  const p = found.get(key);
  if (p === undefined || moved.length === 0) return found;
  const outputs = p.outputs.filter((o) => !moved.includes(o.path));
  return new Map(found).set(key, { ...p, outputs, bytes: sumBytes(outputs) });
}

/** The projects of `rows` with a checked output, each with only those outputs and their bytes: what a clean moves. */
export const chosenOf = (rows: Row[], unchecked: ReadonlySet<string>): Project[] =>
  rows.flatMap((r) =>
    r.projects.flatMap((p) => {
      const outputs = p.outputs.filter((o) => !unchecked.has(o.path));
      return outputs.length > 0 ? [{ ...p, outputs, bytes: sumBytes(outputs) }] : [];
    }),
  );

/** `found` without the projects inside `folder`. */
export const withoutInside = (found: Found, folder: string): Found =>
  new Map([...found].filter(([, p]) => !holds(folder, p.path)));

/** `found` with `projects` added; one found again replaces its old entry. */
export function withProjects(found: Found, projects: FoundProject[]): Found {
  const next = new Map(found);
  for (const p of projects) next.set(projectKey(p), p);
  return next;
}

export function lastScanTime(scans: ReadonlyMap<string, FolderScan>): number | null {
  const times = [...scans.values()].flatMap((s) => (s.state === "done" ? [s.time] : []));
  return times.length > 0 ? Math.max(...times) : null;
}

export function runningProgress(scans: ReadonlyMap<string, FolderScan>): ScanProgress | null {
  for (const s of scans.values()) if (s.state === "running") return s.progress;
  return null;
}

export const withScan = (scans: ReadonlyMap<string, FolderScan>, path: string, scan: FolderScan) =>
  new Map(scans).set(path, scan);

export function withoutScan(scans: ReadonlyMap<string, FolderScan>, path: string): ReadonlyMap<string, FolderScan> {
  const next = new Map(scans);
  next.delete(path);
  return next;
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** The folders as listed: the missing ones last, each group in the saved order. */
export const foundFirst = (folders: ScanFolder[], missing: ReadonlySet<string>) => [
  ...folders.filter((f) => !missing.has(f.path)),
  ...folders.filter((f) => missing.has(f.path)),
];

/** Folders by name: those under the home folder (`~`) first, then the absolute ones. */
const byName = (a: ScanFolder, b: ScanFolder) =>
  Number(!a.path.startsWith("~")) - Number(!b.path.startsWith("~")) || a.path.localeCompare(b.path);

/** The folders as listed, as a tree: each level by name, a nested folder right below its parent; the missing ones last. */
export function listOrder(folders: ScanFolder[], missing: ReadonlySet<string>): ScanFolder[] {
  const paths = folders.map((f) => f.path);
  const parentOf = (path: string) =>
    folderOf(
      path,
      paths.filter((p) => p !== path),
    );
  const below = (parent: string | undefined): ScanFolder[] => {
    const children = folders.filter((f) => parentOf(f.path) === parent).sort(byName);
    return children.flatMap((f) => [f, ...below(f.path)]);
  };
  return foundFirst(below(undefined), missing);
}

/** The folders to scan: selected and found. */
export const scannedFolders = (folders: ScanFolder[], missing: ReadonlySet<string>) =>
  folders.filter((f) => f.selected && !missing.has(f.path)).map((f) => f.path);

/** The found projects in scanned folders, of selected kinds. Each counts in the deepest folder that holds it. */
export function scanResults(found: Found, folders: string[], kinds: ReadonlySet<KindId>): Project[] {
  return [...found.values()].flatMap((p) => {
    const folder = folderOf(p.path, folders);
    return folder !== undefined && kinds.has(p.kind) ? [{ ...p, folder }] : [];
  });
}

/** Orders paths part by part: a folder comes right before the folders inside it (`a`, `a/b`, `a-b`). */
const byParts = (a: string, b: string) => {
  const [x, y] = [a.replaceAll("/", "\0"), b.replaceAll("/", "\0")];
  return x < y ? -1 : x > y ? 1 : 0;
};

/** The outermost of `paths` that holds each path: a workspace root, or the path itself. */
export function outermost(paths: string[]): ReadonlyMap<string, string> {
  const roots = new Map<string, string>();
  let root: string | undefined;
  for (const path of [...new Set(paths)].sort(byParts)) {
    if (root === undefined || !holds(root, path)) root = path;
    roots.set(path, root);
  }
  return roots;
}

const lastPart = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** A row of `projects`: their kinds, bytes, newest build, and whether one is in git. */
export function toRow(key: string, name: string, path: string, projects: Project[], kinds: Kind[]): Row {
  const builds = projects.flatMap((p) => (p.lastBuild === null ? [] : [p.lastBuild]));
  return {
    key,
    name,
    path,
    kinds: [...new Set(projects.map((p) => kindName(kinds, p.kind)))].sort((a, b) => a.localeCompare(b)),
    bytes: sumBytes(projects),
    lastBuild: builds.length > 0 ? Math.max(...builds) : null,
    git: projects.some((p) => p.git),
    empty: !projects.some(hasOutputs),
    projects,
  };
}

/** Whether a project has something to clean: an output, of any size. */
const hasOutputs = (p: Project) => p.outputs.length > 0;

/** A row per outermost folder (`roots`) of `list`: the projects inside it join it, of any kind. */
function treeRows(list: Project[], roots: ReadonlyMap<string, string>, kinds: Kind[]): Row[] {
  const groups = new Map<string, Project[]>();
  for (const p of list) {
    const root = roots.get(p.path) ?? p.path;
    const group = groups.get(root);
    if (group) group.push(p);
    else groups.set(root, [p]);
  }
  return [...groups].map(([root, projects]) => toRow(root, lastPart(root), root, projects, kinds));
}

/**
 * One row per project with output. A project inside another is named by its path from the outermost one. The
 * empty projects of a tree fold into one row at its outermost folder: a workspace's members share one output. An
 * empty project of a kind with a row in its tree gets none: that row stands for it.
 */
export function splitRows(results: Project[], kinds: Kind[]): Row[] {
  const roots = outermost(results.map((p) => p.path));
  const rootOf = (p: Project) => roots.get(p.path) ?? p.path;
  const full = results.filter(hasOutputs);
  const shown = new Set(full.map((p) => `${p.kind}:${rootOf(p)}`));
  const own = full.map((p) => {
    const root = rootOf(p);
    return toRow(projectKey(p), lastPart(root) + p.path.slice(root.length), p.path, [p], kinds);
  });
  const folded = results.filter((p) => !hasOutputs(p) && !shown.has(`${p.kind}:${rootOf(p)}`));
  return [...own, ...treeRows(folded, roots, kinds)];
}

/** One row per outermost project: the projects inside it join it, of any kind. */
export const compactRows = (results: Project[], kinds: Kind[]) =>
  treeRows(results, outermost(results.map((p) => p.path)), kinds);

/** `row` with only the projects that `keep`; none: no row. */
export function narrowed(row: Row, keep: (p: Project) => boolean, kinds: Kind[]): Row[] {
  const projects = row.projects.filter(keep);
  if (projects.length === row.projects.length) return [row];
  return projects.length === 0 ? [] : [toRow(row.key, row.name, row.path, projects, kinds)];
}

/** The project list: the rows with only their projects of the filtered kinds, largest first. */
export function listRows(rows: Row[], filter: KindFilter, kinds: Kind[]): Row[] {
  return rows.flatMap((r) => narrowed(r, (p) => passes(filter, p.kind), kinds)).sort((a, b) => b.bytes - a.bytes);
}

const DAY = 24 * 60 * 60 * 1000;

const MB = 1000 ** 2;

/** Whether `row` passes the age and size filters at `now` (ms). A row without a date counts as the oldest. */
export function passesFilters(row: Row, filters: Filters, now: number): boolean {
  const { olderThan, minMB } = filters;
  if (olderThan !== null && row.lastBuild !== null && row.lastBuild > now - olderThan * DAY) return false;
  return minMB === null || row.bytes >= minMB * MB;
}

/** Whether `row`'s name or path holds `text`, case ignored. Blank text matches every row. */
function matches(row: Row, text: string): boolean {
  const t = text.trim().toLowerCase();
  return t === "" || row.name.toLowerCase().includes(t) || row.path.toLowerCase().includes(t);
}

/** Whether a filter is set. */
export const isFiltering = (f: Filters) => f.hideEmpty || f.olderThan !== null || f.minMB !== null;

/** The projects of `row` a clean can take: with outputs left. */
export const cleanableOf = (row: Row) => row.projects.filter(hasOutputs);

/** One total per kind, in the order of `kinds`. `count`: the projects with a part of the kind. */
export function kindTotals(
  results: Project[],
  roots: ReadonlyMap<string, string>,
  kinds: Kind[],
  filter: KindFilter,
  selection: ReadonlySet<string>,
): KindTotal[] {
  const selected = selectedOf(
    results.filter((p) => passes(filter, p.kind)),
    selection,
  );
  return kinds.map((kind) => {
    const of = (p: Project) => p.kind === kind.id;
    return {
      kind,
      bytes: sumBytes(results.filter(of)),
      selected: sumBytes(selected.filter(of)),
      count: countProjects(results.filter(of), roots),
    };
  });
}

/** The Total row. `count` is of projects: it can be less than the sum of the kind counts. */
export function grandTotal(results: Project[], roots: ReadonlyMap<string, string>, totals: KindTotal[]) {
  return {
    bytes: totals.reduce((n, t) => n + t.bytes, 0),
    count: countProjects(results, roots),
    selected: totals.reduce((n, t) => n + t.selected, 0),
  };
}

/** Bar parts of one scan folder, one per kind of `kinds`. */
export function barParts(results: Project[], folder: string, kinds: Kind[], selection: ReadonlySet<string>): BarPart[] {
  return kinds.map((kind) => {
    const list = results.filter((p) => p.folder === folder && p.kind === kind.id);
    return { bytes: sumBytes(list), selected: sumBytes(selectedOf(list, selection)) };
  });
}

/** The kinds folder bars show: the filtered ones, else all of `kinds`. */
export const shownKinds = (kinds: Kind[], filter: KindFilter) => kinds.filter((k) => passes(filter, k.id));

/** What the folder bars are a share of: "total", the filtered kind's name or "in 2 kinds". */
export function scaleName(filter: KindFilter, kinds: Kind[]): string {
  const [first] = filter;
  if (first === undefined) return "total";
  return filter.size === 1 ? kindName(kinds, first) : `in ${filter.size} kinds`;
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

/** Adds `path` selected. A folder already in the list stays as it is. */
export const withFolder = (folders: ScanFolder[], path: string) =>
  folders.some((f) => f.path === path) ? folders : [...folders, { path, selected: true }];

/** Puts `folder` back at `index`, unless its path is in the list again. */
export function withFolderAt(folders: ScanFolder[], folder: ScanFolder, index: number): ScanFolder[] {
  if (folders.some((f) => f.path === folder.path)) return folders;
  return [...folders.slice(0, index), folder, ...folders.slice(index)];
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

/** The app's state: starts with the `saved` settings; the kinds come with `loadKinds`; the projects with `scan`. */
export function createStore(saved: Settings, disk: Disk) {
  const folders = signal(saved.folders);
  /** Paths of folders not found: checked at start and on add, not saved. */
  const missing = signal<ReadonlySet<string>>(new Set());
  /** `null`: no toast. An add or a scan clears it: an Undo after it would bring back an old result. */
  const note = signal<Note | null>(null);
  let notes = 0;
  /** The kinds of `config.toml`: none until `loadKinds`. */
  const config = signal<KindsConfig>({ state: "valid", kinds: [] });
  /** The kinds in the sidebar. */
  const kindList = computed(() => {
    const c = config();
    return c.state === "valid" ? c.kinds : [];
  });
  /** The saved states of the kinds, also of ids that are not loaded now. */
  const kindStateMap = signal(saved.kinds);
  /** The selected kinds. */
  const kinds = computed(() => selectedKinds(kindList(), kindStateMap()));
  /** The kinds pressed in Totals. `filter` is those that are still selected. */
  const pressed = signal<KindFilter>(new Set());
  const selection = signal(new Set<string>());
  const appearance = signal(saved.appearance);
  const sidebarWidth = signal(saved.sidebarWidth);
  const kindsHeight = signal(saved.kindsHeight);
  const totalsHeight = signal(saved.totalsHeight);
  const scanAtStart = signal(saved.scanAtStart);
  const view = signal(saved.view);
  const filters = signal(saved.filters);
  /** The search text: not saved. */
  const search = signal("");
  const ageUnit = signal(saved.ageUnit);
  const sizeUnit = signal(saved.sizeUnit);
  /** The scan of each folder, by path. A folder not in it is `idle`. */
  const scans = signal<ReadonlyMap<string, FolderScan>>(new Map());
  /** The projects of all scans, each once. Folders show the ones they hold. */
  const found = signal<Found>(new Map());
  /** `null`: no scan runs. */
  const scope = signal<ScanScope | null>(null);
  /** Set by `cancel`: also between two folders, where Rust has no scan to end. */
  let cancelled = false;
  const clean = signal<Clean>(NO_CLEAN);
  /** The result of each cleaned project, by key, until the next scan. */
  const cleaned = signal<ReadonlyMap<string, CleanResult>>(new Map());

  const activeKinds = computed(() => kindList().filter((k) => kinds().has(k.id)));

  const activeIds = computed(() => new Set(activeKinds().map((k) => k.id)));

  /** The kinds the list is filtered to. A deselected or removed kind drops out, and comes back with the kind. */
  const filter = computed(() => new Set([...pressed()].filter((id) => activeIds().has(id))));

  const toScan = computed(() => scannedFolders(folders(), missing()));

  const listedFolders = computed(() => listOrder(folders(), missing()));

  const results = computed(() => scanResults(found(), toScan(), activeIds()));

  const progress = computed(() => runningProgress(scans()));

  const lastScan = computed(() => lastScanTime(scans()));

  /** The outermost folder of each project's path. */
  const roots = computed(() => outermost(results().map((p) => p.path)));

  /** All rows, with no kind filter. */
  const rows = computed(() => (view() === "split" ? splitRows : compactRows)(results(), kindList()));

  /** The rows of the filtered kinds, empty ones too. */
  const filtered = computed(() => listRows(rows(), filter(), kindList()));

  /** The rows of the filtered kinds that match the search. */
  const matched = computed(() => filtered().filter((r) => matches(r, search())));

  /** The project list: hide empty drops the empty projects from their rows, then the rows must pass the filters. */
  const visible = computed(() => {
    const f = filters();
    const list = f.hideEmpty ? matched().flatMap((r) => narrowed(r, hasOutputs, kindList())) : matched();
    const now = Date.now();
    return list.filter((r) => passesFilters(r, f, now));
  });

  /** Whether a filter is set. */
  const filtering = computed(() => isFiltering(filters()));

  /** Whether a search text is set. */
  const searching = computed(() => search().trim() !== "");

  /** Why the search or the filters hide every row; `null`: rows show, or there are none. */
  const hidden = computed<Hidden | null>(() => {
    if (visible().length > 0 || filtered().length === 0) return null;
    return matched().length > 0 && matched().every((r) => r.empty) ? "empty" : "filtered";
  });

  const totals = computed(() => kindTotals(results(), roots(), activeKinds(), filter(), selection()));

  const all = computed(() => grandTotal(results(), roots(), totals()));

  /** Whether all of a row's cleanable projects are selected; a row with none is not. */
  const isSelected = (r: Row) => {
    const list = cleanableOf(r);
    return list.length > 0 && list.every((p) => selection().has(projectKey(p)));
  };

  /** The rows in the list that can be selected: those with something to clean. */
  const selectable = computed(() => visible().filter((r) => cleanableOf(r).length > 0));

  /** Whether there is a selectable row and all are selected. */
  const allSelected = computed(() => selectable().length > 0 && selectable().every(isSelected));

  const shown = computed(() => visible().flatMap((r) => r.projects));

  /** Projects in the list, and those with a selected part. */
  const listed = computed(() => {
    const chosen = selectedOf(shown(), selection());
    return {
      count: countProjects(shown(), roots()),
      selected: countProjects(chosen, roots()),
      /** What a clean of the selection moves: its bytes and its Nix root links. */
      bytes: sumBytes(chosen),
      links: linkCount(chosen.flatMap((p) => p.outputs)),
    };
  });

  /** The kinds folder bars show: the filtered ones, else all selected kinds. */
  const barKinds = computed(() => shownKinds(activeKinds(), filter()));

  /** Bar parts of one scan folder, one per kind of `barKinds`. */
  const folderParts = (path: string) => barParts(results(), path, barKinds(), selection());

  /** 100% of a folder bar: the total of `barKinds` over all folders. */
  const folderScale = computed(() => sumBytes(projectsOfKinds(results(), barKinds())));

  const folderBytes = (path: string) => sumBytes(folderParts(path));

  /** What a folder's percent stands for, e.g. "27.3 GB of 52.5 GB total". */
  const folderShare = (path: string) => shareText(folderBytes(path), folderScale(), scaleName(filter(), kindList()));

  /** A folder's share of `folderScale`. */
  const folderPercent = (path: string) => formatShare(folderBytes(path), folderScale());

  /** Reads the kinds from `config.toml`. If that fails, no kinds, and why. */
  async function loadKinds() {
    try {
      config.set({ state: "valid", kinds: await disk.loadKinds() });
    } catch (error) {
      config.set({ state: "invalid", error: message(error) });
    }
  }

  /**
   * Scans the top selected folders one after the other, for all kinds: a walk covers the folders inside it. With
   * `only`, that folder alone, and the other results stay. Clears Undo first. Nothing to scan (also `only`
   * deselected or missing): does nothing.
   */
  async function scan(only?: string) {
    const selected = untracked(() => toScan());
    const paths = only === undefined ? topFolders(selected) : selected.filter((p) => p === only);
    if (untracked(() => scope()) !== null || isCleaning(untracked(() => clean())) || paths.length === 0) return;
    // Not awaited: a folder gone since the last check shows "not found" while the scan runs.
    void checkFolders();
    note.set(null);
    cleaned.set(new Map());
    // The list now: a folder added during the scan is covered too.
    const walk = (map: ReadonlyMap<string, FolderScan>, path: string, scan: FolderScan) =>
      withWalk(
        map,
        path,
        scan,
        untracked(() => folders()).map((f) => f.path),
      );
    const start: FolderScan = { state: "running", progress: { marked: 0, sized: null } };
    scans.update((map) => paths.reduce((m, p) => walk(m, p, start), only === undefined ? new Map() : map));
    found.update((map) => (only === undefined ? new Map() : withoutInside(map, only)));
    scope.set(only === undefined ? { of: "all" } : { of: "folder", path: only });
    cancelled = false;
    try {
      for (const path of paths) {
        let next: FolderScan;
        try {
          const result = await disk.scanFolder(path, (progress, projects) => {
            scans.update((map) => walk(map, path, { state: "running", progress }));
            found.update((map) => withProjects(map, projects));
          });
          found.update((map) => withProjects(map, result.projects));
          next = { state: "done", time: Date.now(), unreadable: result.unreadable };
        } catch (error) {
          next = { state: "error", error: message(error) };
        }
        if (cancelled) {
          scans.update((map) => paths.reduce((m, p) => walk(m, p, IDLE), map));
          found.update((map) => paths.reduce(withoutInside, map));
          return;
        }
        scans.update((map) => walk(map, path, next));
      }
    } finally {
      scope.set(null);
    }
  }

  /** Checks all folders on disk, e.g. a drive mounted since the start, or an output folder cleaned. */
  const checkFolders = () => check(untracked(() => folders()).map((f) => f.path));

  /**
   * Moves the checked outputs of the confirmed projects to the trash, and applies each result as it comes: moved
   * outputs leave their project, with their bytes; a failure keeps its reason. Their rows stay. The dialog stays open
   * until the user closes it.
   */
  async function runClean() {
    const c = untracked(() => clean());
    if (c.state !== "confirming") return;
    clean.set({ state: "running", rows: c.rows, unchecked: c.unchecked, results: [] });
    note.set(null);
    const projects = chosenOf(c.rows, c.unchecked);
    let count = 0;
    const apply = (result: CleanResult) => {
      const p = projects[count++];
      if (p === undefined) return;
      const key = projectKey(p);
      cleaned.update((map) => new Map(map).set(key, result));
      const moved = p.outputs
        .filter((_, i) => (result.state === "partial" ? result.outputs[i] === null : result.state === "removed"))
        .map((o) => o.path);
      found.update((map) => withMoved(map, key, moved));
      if (result.state === "removed") selection.update((set) => withMember(set, key, false));
      clean.update((now) => (isCleaning(now) ? { ...now, results: [...now.results, result] } : now));
    };
    try {
      await disk.cleanProjects(
        projects,
        untracked(() => toScan()),
        apply,
      );
    } catch (error) {
      while (count < projects.length) apply({ state: "failed", reason: message(error) });
    }
    clean.update((now) => (isCleaning(now) ? { ...now, state: "done" } : now));
    await checkFolders();
  }

  /** Checks `paths` on disk and updates `missing` for them. */
  async function check(paths: string[]) {
    try {
      const found = new Set(await disk.missingFolders(paths));
      missing.update((set) => paths.reduce<ReadonlySet<string>>((next, p) => withMember(next, p, found.has(p)), set));
    } catch (error) {
      console.warn("folders: not checked:", error);
    }
  }

  return {
    folders,
    listedFolders,
    note,
    /** The selected folders that are found: a scan walks these. */
    toScan,
    missing,
    kindList,
    /** The kinds of `config.toml`, or why there are none. */
    config,
    /** Where `config.toml` is; `null` without one (headless tests). */
    configPath: disk.configPath(),
    /** A folder as an absolute path, to copy. */
    fullPath: (folder: string) => disk.fullPath(folder),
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
    lastScan,
    progress,
    scanOf: (path: string) => scans().get(path) ?? IDLE,
    /** What the running scan walks; `null`: no scan runs. */
    scope,
    scan,
    /** Ends the scan: its folders back to not scanned, the other results stay. */
    cancel() {
      cancelled = true;
      disk.cancelScan();
    },
    appearance,
    sidebarWidth,
    kindsHeight,
    totalsHeight,
    scanAtStart,
    view,
    filters,
    ageUnit,
    sizeUnit,
    filtering,
    search,
    searching,
    hidden,

    setAppearance(a: Appearance) {
      appearance.set(a);
      setColorScheme(a);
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
    setScanAtStart(on: boolean) {
      scanAtStart.set(on);
    },
    setView(v: ListView) {
      view.set(v);
    },
    setFilters(change: Partial<Filters>) {
      filters.update((f) => ({ ...f, ...change }));
    },
    /** Not a filter: Clear filters keeps it. */
    clearFilters() {
      filters.set(NO_FILTERS);
    },
    setSearch(text: string) {
      search.set(text);
    },
    /** Clears the search and the filters. */
    clearAll() {
      search.set("");
      filters.set(NO_FILTERS);
    },
    setAgeUnit(unit: AgeUnit) {
      ageUnit.set(unit);
    },
    setSizeUnit(unit: SizeUnit) {
      sizeUnit.set(unit);
    },
    /** What to save on exit. */
    toSettings(): Settings {
      return untracked(() => ({
        appearance: appearance(),
        sidebarWidth: sidebarWidth(),
        kindsHeight: kindsHeight(),
        totalsHeight: totalsHeight(),
        kinds: kindStates(kindList(), kinds(), kindStateMap()),
        folders: folders(),
        scanAtStart: scanAtStart(),
        view: view(),
        filters: filters(),
        ageUnit: ageUnit(),
        sizeUnit: sizeUnit(),
      }));
    },

    pressKind(id: KindId | null, toggle: boolean) {
      pressed.set(filterOnPress(filter(), id, toggle));
    },
    /** Not during a scan: the user cancels first. */
    setFolderSelected(path: string, selected: boolean) {
      if (untracked(() => progress()) !== null) return;
      folders.update((list) => withFolderSelected(list, path, selected));
    },
    /**
     * Removes a folder, its scan, and the projects no other listed folder holds. Not during a scan: its result
     * would come back when the scan ends.
     */
    removeFolder(path: string) {
      if (untracked(() => progress()) !== null) return;
      const list = untracked(() => folders());
      const index = list.findIndex((f) => f.path === path);
      const folder = list[index];
      if (folder === undefined) return;
      const rest = list.filter((f) => f.path !== path);
      const others = rest.map((f) => f.path);
      const dropped = [...untracked(() => found()).values()].filter((p) => folderOf(p.path, others) === undefined);
      const scan = untracked(() => scans().get(path)) ?? IDLE;
      folders.set(rest);
      scans.update((map) => withoutScan(map, path));
      const gone = new Set(dropped.map(projectKey));
      found.update((map) => new Map([...map].filter(([key]) => !gone.has(key))));
      note.set({ of: "removed", id: ++notes, folder, index, scan, projects: dropped });
    },
    /** Puts the last removed folder back, with its scan and projects. */
    undoRemove() {
      const last = untracked(() => note());
      if (last?.of !== "removed") return;
      const back = !untracked(() => folders()).some((f) => f.path === last.folder.path);
      folders.update((list) => withFolderAt(list, last.folder, last.index));
      if (back && last.scan.state !== "idle") scans.update((map) => withScan(map, last.folder.path, last.scan));
      if (back) found.update((map) => withProjects(map, last.projects));
      note.set(null);
    },
    /** The toast went away. */
    forgetNote() {
      note.set(null);
    },
    /**
     * Asks for a folder and adds it. A folder inside a listed one gets that one's scan: its walk found the projects.
     * A listed folder is not added again: a toast says so.
     */
    async addFolder() {
      note.set(null);
      const path = await disk.pickFolder().catch((error: unknown) => {
        console.warn("folders: no folder dialog:", error);
        return null;
      });
      if (path === null) return;
      const listed = untracked(() => folders()).map((f) => f.path);
      if (listed.includes(path)) {
        note.set({ of: "listed", id: ++notes, path });
        return;
      }
      const parent = folderOf(path, listed);
      const scan = parent === undefined ? undefined : untracked(() => scans().get(parent));
      if (scan !== undefined && scan.state !== "running")
        scans.update((map) => withScan(map, path, coveredScan(scan, path)));
      folders.update((list) => withFolder(list, path));
      await check([path]);
    },
    /** Checks all folders on disk: at start, so a drive mounted since then shows. */
    checkFolders,
    setKind(id: KindId, on: boolean) {
      kindStateMap.update((map) => ({ ...map, [id]: on }));
    },
    loadKinds,
    isSelected,
    /** Selects or deselects the cleanable projects of a row. A row with none (clean) shows a check mark. */
    setSelected(r: Row, on: boolean) {
      const list = cleanableOf(r);
      selection.update((set) => list.reduce((next, p) => withMember(next, projectKey(p), on), set));
    },
    selectable,
    allSelected,
    /** Selects exactly the selectable rows in the list, or deselects all projects, hidden ones too. */
    setAllSelected(on: boolean) {
      const list = on ? untracked(() => selectable().flatMap(cleanableOf)) : [];
      selection.set(new Set(list.map(projectKey)));
    },
    clean,
    /** The projects that `list` is part of. */
    countOf: (list: Project[]) => countProjects(list, roots()),
    /** Whether a row has nothing to clean: no outputs, or all moved to the trash. */
    isClean: (r: Row) => cleanableOf(r).length === 0,
    /** Why the last clean did not remove a row's projects, until the next scan. */
    failuresOf: (r: Row) =>
      r.projects.flatMap((p) => {
        const result = cleaned().get(projectKey(p));
        switch (result?.state) {
          case "failed":
            return [result.reason];
          case "partial":
            return result.outputs.filter((o) => o !== null);
          default:
            return [];
        }
      }),
    /** Opens the confirmation for the selected projects in the list. Not during a scan or a clean. */
    askClean() {
      const chosen = untracked(() => selection());
      const rows = untracked(() => visible()).flatMap((r) =>
        narrowed(
          r,
          (p) => chosen.has(projectKey(p)),
          untracked(() => kindList()),
        ),
      );
      if (rows.length === 0 || untracked(() => scope()) !== null || untracked(() => clean()).state !== "idle") return;
      clean.set({ state: "confirming", rows, unchecked: new Set() });
    },
    /** Checks or unchecks output folders in the confirmation. */
    setChecked(paths: string[], on: boolean) {
      const c = untracked(() => clean());
      if (c.state !== "confirming") return;
      const unchecked = new Set(c.unchecked);
      for (const path of paths) {
        if (on) unchecked.delete(path);
        else unchecked.add(path);
      }
      clean.set({ ...c, unchecked });
    },
    /** Closes the dialog: before or after a clean, not while it runs. */
    closeClean() {
      const c = untracked(() => clean());
      if (c.state === "confirming" || c.state === "done") clean.set(NO_CLEAN);
    },
    runClean,
    /** Ends the running clean after its current project. */
    stopClean() {
      const c = untracked(() => clean());
      if (c.state !== "running") return;
      clean.set({ ...c, state: "stopping" });
      disk.cancelClean();
    },
    /** Opens a project or scan folder in the file manager. */
    openFolder(path: string) {
      disk.openFolder(path).catch((error: unknown) => console.warn("open folder:", error));
    },
  };
}
