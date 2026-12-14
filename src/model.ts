// The app's data types and the constants that several files use, and static sample data until the scan (step 3b) exists.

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
  /** Birth time of the project folder (ISO date); `null` if the file system has none. */
  created: string | null;
  /** Newest change inside the outputs (ISO date). */
  lastBuild: string;
};

/** A project as the scan finds it. `scanResults` gives it its `folder`. */
export type FoundProject = Omit<Project, "folder">;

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

export const HOME = "~";

/** The home folder: always in the list, first. */
export const HOME_FOLDER: ScanFolder = { path: HOME, home: true, selected: true };

const GB = 1e9;
const MB = 1e6;

export const SAMPLE_PROJECTS: FoundProject[] = [
  {
    name: "image-tool",
    path: "~/code/graphics/experiments/2026/rendering/prototypes/image-tool",
    kind: toKindId("rust"),
    bytes: 14.2 * GB,
    created: "2025-11-04",
    lastBuild: "2026-11-30",
  },
  {
    name: "chat-server",
    path: "~/code/chat-server",
    kind: toKindId("rust"),
    bytes: 8.4 * GB,
    created: "2026-02-17",
    lastBuild: "2026-10-02",
  },
  {
    name: "docs-site",
    path: "~/code/docs-site",
    kind: toKindId("node"),
    bytes: 640 * MB,
    created: "2026-05-30",
    lastBuild: "2026-08-14",
  },
  {
    name: "billing",
    path: "~/work/billing",
    kind: toKindId("rust"),
    bytes: 21.7 * GB,
    created: "2024-09-12",
    lastBuild: "2026-12-08",
  },
  {
    name: "billing",
    path: "~/work/billing",
    kind: toKindId("node"),
    bytes: 1.1 * GB,
    created: "2024-09-12",
    lastBuild: "2026-12-08",
  },
  {
    name: "dashboard",
    path: "~/work/dashboard",
    kind: toKindId("node"),
    bytes: 860 * MB,
    created: "2025-07-01",
    lastBuild: "2026-06-21",
  },
  {
    name: "hello-world",
    path: "~/scratch/hello-world",
    kind: toKindId("rust"),
    bytes: 420 * MB,
    created: "2025-03-09",
    lastBuild: "2025-03-09",
  },
];

/** When the sample results were scanned. */
export const SAMPLE_LAST_SCAN = "2026-12-01 18:30";

/** A project's key: a folder can hold one entry per kind. */
export const projectKey = (p: Project) => `${p.kind}:${p.path}`;

/** The parser of kind ids: the one place that makes a `KindId`. A declaration: the sample data above uses it. */
export function toKindId(id: string): KindId {
  return id as KindId;
}
