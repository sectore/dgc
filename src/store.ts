import { computed, signal, untracked } from "nsh";
import {
  type Appearance,
  type FoundProject,
  type BarPart,
  type ConfigPath,
  type FolderFound,
  type FolderScan,
  type Kind,
  type KindFilter,
  type KindId,
  type KindStates,
  type KindTotal,
  type KindsConfig,
  type Project,
  projectKey,
  type ScanFolder,
  type ScanProgress,
} from "./model";
import type { Settings } from "./settings";
import { formatBytes, kindName, sumBytes } from "./utils";

export type Store = ReturnType<typeof createStore>;

/** The last removed folder, where it was and its scan, for Undo. `id` tells two removals apart. */
export type Removed = {
  id: number;
  folder: ScanFolder;
  index: number;
  scan: FolderScan;
};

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
   * The projects in `folder` of all kinds, not inside `exclude`. Calls `onProgress` while it
   * runs, with the projects complete since the last call. One scan at a time. Throws if `folder` can't be read.
   */
  scanFolder(
    folder: string,
    exclude: string[],
    onProgress: (progress: ScanProgress, projects: FoundProject[]) => void,
  ): Promise<FolderFound>;
  /** Ends the running scan early. */
  cancelScan(): void;
};

const IDLE: FolderScan = { state: "idle" };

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

/** A project is a folder: its rows of several kinds count once. */
export const countProjects = (list: Project[]) => new Set(list.map((p) => p.path)).size;

export const selectedRows = (list: Project[], selection: ReadonlySet<string>) =>
  list.filter((p) => selection.has(projectKey(p)));

export const rowsOfKinds = (list: Project[], kinds: Kind[]) => list.filter((p) => kinds.some((k) => k.id === p.kind));

/** Whether `folder` holds `path`, or is it. */
const holds = (folder: string, path: string) =>
  path === folder || path.startsWith(folder.endsWith("/") ? folder : `${folder}/`);

/** The most specific of `folders` that holds `path`. */
export function folderOf(path: string, folders: string[]): string | undefined {
  return folders
    .filter((f) => holds(f, path))
    .reduce<string | undefined>((a, f) => (a && a.length >= f.length ? a : f), undefined);
}

/**
 * The projects of scans that are done or running, of `folders` only. Each project of a kind once: two scans hold it
 * after a scan of one nested folder. The most specific folder's scan wins, as the project counts there.
 */
export function scannedProjects(scans: ReadonlyMap<string, FolderScan>, folders: string[]): FoundProject[] {
  const byKey = new Map<string, FoundProject>();
  for (const path of [...folders].sort((a, b) => b.length - a.length)) {
    const scan = scans.get(path);
    if (scan?.state !== "done" && scan?.state !== "running") continue;
    for (const p of scan.projects) if (!byKey.has(projectKey(p))) byKey.set(projectKey(p), p);
  }
  return [...byKey.values()];
}

/** The selected folders inside `folder`: its scan leaves them out. */
export const nestedFolders = (folder: string, folders: string[]) =>
  folders.filter((f) => f !== folder && holds(folder, f));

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

/** A running scan after a progress report: the new progress, and the new projects added. */
export function withProgress(scan: FolderScan, progress: ScanProgress, projects: FoundProject[]): FolderScan {
  return scan.state === "running" ? { ...scan, progress, projects: [...scan.projects, ...projects] } : scan;
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** The folders as listed: the missing ones last, each group in the saved order. */
export const foundFirst = (folders: ScanFolder[], missing: ReadonlySet<string>) => [
  ...folders.filter((f) => !missing.has(f.path)),
  ...folders.filter((f) => missing.has(f.path)),
];

/** The folders to scan: selected and found. */
export const scannedFolders = (folders: ScanFolder[], missing: ReadonlySet<string>) =>
  folders.filter((f) => f.selected && !missing.has(f.path)).map((f) => f.path);

/** The projects in scanned folders, of selected kinds. Each counts in the most specific folder that holds it. */
export function scanResults(found: FoundProject[], folders: string[], kinds: ReadonlySet<KindId>): Project[] {
  return found.flatMap((p) => {
    const folder = folderOf(p.path, folders);
    return folder !== undefined && kinds.has(p.kind) ? [{ ...p, folder }] : [];
  });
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
  /** `null`: nothing to undo. A scan clears it: an Undo after it would bring back an old result. */
  const removed = signal<Removed | null>(null);
  let removals = 0;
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
  /** The scan of each folder, by path. A folder not in it is `idle`. */
  const scans = signal<ReadonlyMap<string, FolderScan>>(new Map());
  /** `null`: no scan runs. */
  const scope = signal<ScanScope | null>(null);
  /** Set by `cancel`: also between two folders, where Rust has no scan to end. */
  let cancelled = false;

  const activeKinds = computed(() => kindList().filter((k) => kinds().has(k.id)));

  const activeIds = computed(() => new Set(activeKinds().map((k) => k.id)));

  /** The kinds the list is filtered to. A deselected or removed kind drops out, and comes back with the kind. */
  const filter = computed(() => new Set([...pressed()].filter((id) => activeIds().has(id))));

  const toScan = computed(() => scannedFolders(folders(), missing()));

  const listedFolders = computed(() => foundFirst(folders(), missing()));

  const results = computed(() => scanResults(scannedProjects(scans(), toScan()), toScan(), activeIds()));

  const progress = computed(() => runningProgress(scans()));

  const lastScan = computed(() => lastScanTime(scans()));

  const setScan = (path: string, scan: FolderScan) => scans.update((map) => withScan(map, path, scan));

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
   * Scans the selected folders one after the other, for all kinds; with `only`, that folder alone and the other
   * results stay. Clears Undo first. Nothing to scan (also `only` deselected or missing): does nothing.
   */
  async function scan(only?: string) {
    const selected = untracked(() => toScan());
    const paths = only === undefined ? selected : selected.filter((p) => p === only);
    if (untracked(() => scope()) !== null || paths.length === 0) return;
    removed.set(null);
    const start: FolderScan = { state: "running", progress: { marked: 0, sized: null }, projects: [] };
    scans.update((map) =>
      only === undefined ? new Map(paths.map((path) => [path, start])) : withScan(map, only, start),
    );
    scope.set(only === undefined ? { of: "all" } : { of: "folder", path: only });
    cancelled = false;
    try {
      for (const path of paths) {
        let next: FolderScan;
        try {
          const found = await disk.scanFolder(path, nestedFolders(path, selected), (p, projects) =>
            scans.update((map) => withScan(map, path, withProgress(map.get(path) ?? IDLE, p, projects))),
          );
          next = { state: "done", time: Date.now(), ...found };
        } catch (error) {
          next = { state: "error", error: message(error) };
        }
        if (cancelled) {
          scans.update((map) => paths.reduce((m, p) => withoutScan(m, p), map));
          return;
        }
        setScan(path, next);
      }
    } finally {
      scope.set(null);
    }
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
    removed,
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
    setScanAtStart(on: boolean) {
      scanAtStart.set(on);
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
    /** Removes a folder and its scan. Not during a scan: its result would come back when the scan ends. */
    removeFolder(path: string) {
      if (untracked(() => progress()) !== null) return;
      const list = untracked(() => folders());
      const index = list.findIndex((f) => f.path === path);
      const folder = list[index];
      if (folder === undefined) return;
      const scan = untracked(() => scans().get(path)) ?? IDLE;
      folders.set(list.filter((f) => f.path !== path));
      scans.update((map) => withoutScan(map, path));
      removed.set({ id: ++removals, folder, index, scan });
    },
    /** Puts the last removed folder back, with its scan. */
    undoRemove() {
      const last = untracked(() => removed());
      if (last === null) return;
      const back = !untracked(() => folders()).some((f) => f.path === last.folder.path);
      folders.update((list) => withFolderAt(list, last.folder, last.index));
      if (back && last.scan.state !== "idle") setScan(last.folder.path, last.scan);
      removed.set(null);
    },
    /** Undo is no longer offered. */
    forgetRemoved() {
      removed.set(null);
    },
    /** Asks for a folder and adds it. */
    async addFolder() {
      const path = await disk.pickFolder().catch((error: unknown) => {
        console.warn("folders: no folder dialog:", error);
        return null;
      });
      if (path === null) return;
      folders.update((list) => withFolder(list, path));
      await check([path]);
    },
    /** Checks all folders on disk: at start, so a drive mounted since then shows. */
    checkFolders() {
      return check(untracked(() => folders()).map((f) => f.path));
    },
    setKind(id: KindId, on: boolean) {
      kindStateMap.update((map) => ({ ...map, [id]: on }));
    },
    loadKinds,
    setSelected(p: Project, on: boolean) {
      selection.update((set) => withMember(set, projectKey(p), on));
    },
  };
}
