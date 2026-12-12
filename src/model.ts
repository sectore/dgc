// The app's data types and the constants that several files use, and static sample data until the scan (step 3) exists.

export type Appearance = (typeof APPEARANCES)[number]["id"];

export type KindId = "rust" | "node" | "nix-roots";

export type Kind = {
  id: KindId;
  name: string;
};

export type ScanFolder = {
  path: string;
  /** `~`: always in the list, can't be edited or removed. */
  home: boolean;
  selected: boolean;
  missing: boolean;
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

/** Kinds the user selected (`true`) or deselected (`false`). A kind not in it is on. */
export type KindStates = Partial<Record<KindId, boolean>>;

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

/** All kinds, in the fixed order of bars, legends and totals. */
export const KINDS: Kind[] = [
  { id: "rust", name: "Rust" },
  { id: "node", name: "Node" },
  { id: "nix-roots", name: "Nix roots" },
];

/** A highlighted kind: its bar segment, and its row while the mouse is on the segment. */
export const HIGHLIGHT = "bg-muted-foreground/35";

export const SAMPLE_FOLDERS: ScanFolder[] = [
  { path: "~", home: true, selected: true, missing: false },
  { path: "~/code", home: false, selected: true, missing: false },
  { path: "~/work", home: false, selected: true, missing: false },
  { path: "/mnt/old-disk/src", home: false, selected: false, missing: true },
];

const GB = 1e9;
const MB = 1e6;

export const SAMPLE_PROJECTS: Project[] = [
  {
    name: "image-tool",
    path: "~/code/graphics/experiments/2026/rendering/prototypes/image-tool",
    folder: "~/code",
    kind: "rust",
    bytes: 14.2 * GB,
    created: "2025-11-04",
    lastBuild: "2026-11-30",
  },
  {
    name: "image-tool",
    path: "~/code/graphics/experiments/2026/rendering/prototypes/image-tool",
    folder: "~/code",
    kind: "nix-roots",
    bytes: 1.8 * GB,
    created: "2025-11-04",
    lastBuild: "2026-11-30",
  },
  {
    name: "chat-server",
    path: "~/code/chat-server",
    folder: "~/code",
    kind: "rust",
    bytes: 8.4 * GB,
    created: "2026-02-17",
    lastBuild: "2026-10-02",
  },
  {
    name: "docs-site",
    path: "~/code/docs-site",
    folder: "~/code",
    kind: "node",
    bytes: 640 * MB,
    created: "2026-05-30",
    lastBuild: "2026-08-14",
  },
  {
    name: "billing",
    path: "~/work/billing",
    folder: "~/work",
    kind: "rust",
    bytes: 21.7 * GB,
    created: "2024-09-12",
    lastBuild: "2026-12-08",
  },
  {
    name: "billing",
    path: "~/work/billing",
    folder: "~/work",
    kind: "node",
    bytes: 1.1 * GB,
    created: "2024-09-12",
    lastBuild: "2026-12-08",
  },
  {
    name: "dashboard",
    path: "~/work/dashboard",
    folder: "~/work",
    kind: "node",
    bytes: 860 * MB,
    created: "2025-07-01",
    lastBuild: "2026-06-21",
  },
  {
    name: "infra",
    path: "~/work/infra",
    folder: "~/work",
    kind: "nix-roots",
    bytes: 3.4 * GB,
    created: "2026-01-23",
    lastBuild: "2026-11-11",
  },
  {
    name: "hello-world",
    path: "~/scratch/hello-world",
    folder: "~",
    kind: "rust",
    bytes: 420 * MB,
    created: "2025-03-09",
    lastBuild: "2025-03-09",
  },
];

/** When the sample results were scanned. */
export const SAMPLE_LAST_SCAN = "2026-12-01 18:30";

/** A project's key: a folder can hold one entry per kind. */
export const projectKey = (p: Project) => `${p.kind}:${p.path}`;
