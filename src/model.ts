// The app's data types and the constants that several files use.

export type Appearance = (typeof APPEARANCES)[number]["id"];

/** A kind's unique key, from `config.toml`. Made only by `toKindId`. */
export type KindId = string & { readonly __brand: "KindId" };

export type Kind = {
  id: KindId;
  name: string;
};

/** A path as the app shows and saves it: `~` or `~/…` under the home folder, else absolute. */
export type ScanFolder = {
  path: string;
  /** `~`: always in the list, can't be removed. */
  home: boolean;
  selected: boolean;
};

export type Project = {
  name: string;
  path: string;
  /** The most specific selected scan folder that holds it. */
  folder: string;
  kind: KindId;
  bytes: number;
  /** Birth time of the project folder (ms since 1970); `null` if the file system has none (until step 8: always). */
  created: number | null;
  /** Newest change inside the outputs (ms since 1970); `null` if unknown. */
  lastBuild: number | null;
};

/** A project as the scan finds it. `scanResults` gives it its `folder`. */
export type FoundProject = Omit<Project, "folder">;

/** How far the scan of one folder is: the folders with a marker found so far, and how many of them are sized (`null` while finding). */
export type ScanProgress = { marked: number; sized: number | null };

/** What the scan of one folder found. */
export type FolderFound = { projects: FoundProject[]; unreadable: string[] };

/**
 * The scan of one folder. `idle`: not scanned (not yet, or skipped). `running`: in the running scan, from its
 * start; the first in scan order is the one scanned now. `time`: when it ended (ms since 1970).
 */
export type FolderScan =
  | { state: "idle" }
  | { state: "running"; progress: ScanProgress; projects: FoundProject[] }
  | ({ state: "done"; time: number } & FolderFound)
  | { state: "error"; error: string };

/** Kinds the user selected (`true`) or deselected (`false`), by id; also ids that are not loaded now. A kind not in it is on. */
export type KindStates = Record<string, boolean>;

/** Where `config.toml` is: `shown` in `~` form, `full` absolute. */
export type ConfigPath = { shown: string; full: string };

/** The kinds of `config.toml`, or why there are none. */
export type KindsConfig = { state: "valid"; kinds: Kind[] } | { state: "invalid"; error: string };

/** The kinds the list is filtered to; empty: no filter (Total). */
export type KindFilter = ReadonlySet<KindId>;

/** Totals of one kind over the results. */
export type KindTotal = {
  kind: Kind;
  bytes: number;
  /** Bytes of the selected projects in the list ("Clean frees"): 0 if the filter hides the kind. */
  selected: number;
  count: number;
};

/** One segment of a size bar: the bytes of one kind, and how many of them the selection frees. */
export type BarPart = {
  bytes: number;
  selected?: number;
};

/** The app's appearances, in menu order: "system" follows the desktop. */
export const APPEARANCES = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
] as const;

/** A highlighted kind: its bar segment, and its row while the mouse is on the segment. */
export const HIGHLIGHT = "bg-muted-foreground/35";

/** The lightest gray: the base of a bar. */
export const BASE = "bg-muted-foreground/15";

export const HOME = "~";

/** The home folder: always in the list, first. */
export const HOME_FOLDER: ScanFolder = { path: HOME, home: true, selected: true };

/** A project's key: a folder can hold one entry per kind. */
export const projectKey = (p: Project) => `${p.kind}:${p.path}`;

/** The parser of kind ids: the one place that makes a `KindId`. */
export function toKindId(id: string): KindId {
  return id as KindId;
}
