// The app's data types and the constants that several files use.

export type Appearance = (typeof APPEARANCES)[number]["id"];

/** How the list shows nested projects: `compact` joins them into the outermost one, `split` gives each its row. */
export type ListView = (typeof LIST_VIEWS)[number];

/** A kind's unique key, from `config.toml`. Made only by `toKindId`. */
export type KindId = string & { readonly __brand: "KindId" };

export type Kind = {
  id: KindId;
  name: string;
};

/** A path as the app shows and saves it: `~` or `~/…` under the home folder, else absolute. */
export type ScanFolder = {
  path: string;
  selected: boolean;
};

/** An output of a project, with its bytes on disk. */
export type Output = { path: string; bytes: number; root: Root };

/**
 * What an output is to Nix: a plain folder; a folder that is a GC root or holds one (`.direnv`); a root link to the
 * store path `target`, with the size of that path (a trash does not free it, `nix-store --gc` may).
 */
export type Root = { is: "not" } | { is: "holds" } | { is: "link"; target: string; targetBytes: number };

/** A folder with a marker of one kind. */
export type Project = {
  path: string;
  /** The deepest selected scan folder that holds it. */
  folder: string;
  kind: KindId;
  bytes: number;
  /** Newest change inside the outputs (ms since 1970); `null` if unknown or none. */
  lastBuild: number | null;
  /** The output folders: a trash moves these. Empty: the project is clean. */
  outputs: Output[];
  /** Whether a `.git` is in its folder or above. */
  git: boolean;
};

/** A project as the scan finds it. `scanResults` gives it its `folder`. */
export type FoundProject = Omit<Project, "folder">;

/** A row of the project list: its projects, and their sums. */
export type Row = {
  key: string;
  /** The folder name; a project inside another shows its path from the outermost one (`w/crates/m`). */
  name: string;
  path: string;
  /** The kind names, A to Z. */
  kinds: string[];
  bytes: number;
  /** The newest of its projects; `null` if none has one. */
  lastBuild: number | null;
  /** Whether one of its projects is in git. */
  git: boolean;
  /** No project has an output: nothing to clean. Not the same as 0 B: a Nix root link takes a few KB or none. */
  empty: boolean;
  projects: Project[];
};

/** How far the scan of one folder is: the folders with a marker found so far, and how many of them are sized (`null` while finding). */
export type ScanProgress = { marked: number; sized: number | null };

/** What the scan of one folder found. */
export type FolderFound = { projects: FoundProject[]; unreadable: string[] };

/**
 * The scan of one folder; a walk of a folder sets it for the listed folders inside too. `idle`: not scanned (not
 * yet, or skipped). `running`: in the running scan, from its start; the first in scan order is the one scanned now.
 * `time`: when it ended (ms since 1970). The projects are not here: the store keeps each project once.
 */
export type FolderScan =
  | { state: "idle" }
  | { state: "running"; progress: ScanProgress }
  | { state: "done"; time: number; unreadable: string[] }
  | { state: "error"; error: string };

/**
 * What a trash did to one project: all its outputs are in the trash; the project itself failed, no output moved; or
 * some outputs failed (per output: `null` if it is in the trash, else why not).
 */
export type TrashResult =
  { state: "removed" } | { state: "failed"; reason: string } | { state: "partial"; outputs: (string | null)[] };

/** A row's mark after a trash: `partial` some of its folders moved, `failed` none; with why the others did not. */
export type Mark = { of: "partial" | "failed"; reasons: string[] };

/** Kinds the user selected (`true`) or deselected (`false`), by id; also ids that are not loaded now. A kind not in it is on. */
export type KindStates = Record<string, boolean>;

/** Where `config.toml` is: `shown` in `~` form, `full` absolute. */
export type ConfigPath = { shown: string; full: string };

/** The kinds of `config.toml`, or why there are none. */
export type KindsConfig = { state: "valid"; kinds: Kind[] } | { state: "invalid"; error: string };

/** The kinds the list is filtered to; empty: no filter (Total). */
export type KindFilter = ReadonlySet<KindId>;

/** The unit of the age filter: it only changes how the age shows. */
export type AgeUnit = (typeof AGE_UNITS)[number];

/** The unit of the size filter: it only changes how the size shows. */
export type SizeUnit = (typeof SIZE_UNITS)[number];

/** The list filters, each per project. `null`: that filter is off. */
export type Filters = {
  /** Without the empty projects. */
  hideEmpty: boolean;
  /** Only projects whose last build is older than this many days. */
  olderThan: number | null;
  /** Only projects of at least this many MB. */
  minMB: number | null;
};

/** Totals of one kind over the results. */
export type KindTotal = {
  kind: Kind;
  bytes: number;
  /** Bytes of the selected projects in the list ("Trash frees"): 0 if the filter hides the kind. */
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

export const LIST_VIEWS = ["compact", "split"] as const;

export const AGE_UNITS = ["days", "years"] as const;

export const SIZE_UNITS = ["MB", "GB"] as const;

export const NO_FILTERS: Filters = { hideEmpty: false, olderThan: null, minMB: null };

/** A highlighted kind: its bar segment, and its row while the mouse is on the segment. */
export const HIGHLIGHT = "bg-muted-foreground/35";

/** The lightest gray: the base of a bar. */
export const BASE = "bg-muted-foreground/15";

/** A project's key: a folder can hold one entry per kind. */
export const projectKey = (p: FoundProject) => `${p.kind}:${p.path}`;

/** The parser of kind ids: the one place that makes a `KindId`. */
export function toKindId(id: string): KindId {
  return id as KindId;
}
