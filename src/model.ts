// The app's data types, and static sample data until the scan (step 3) and settings (step 2) exist.

export type KindId = "rust" | "node" | "nix-roots";

export interface Kind {
  id: KindId;
  name: string;
  /** Default state of its checkbox. */
  enabled: boolean;
}

/** All kinds, in the fixed order of bars, legends and totals. */
export const KINDS: Kind[] = [
  { id: "rust", name: "Rust", enabled: true },
  { id: "node", name: "Node", enabled: true },
  { id: "nix-roots", name: "Nix roots", enabled: true },
];

export interface ScanFolder {
  path: string;
  /** `~`: always in the list, can't be edited or removed. */
  home: boolean;
  selected: boolean;
  missing: boolean;
}

export interface Project {
  name: string;
  path: string;
  /** The most specific selected scan folder that holds it. */
  folder: string;
  kind: KindId;
  bytes: number;
  /** Hard-linked files or Nix roots: the size is an estimate. */
  estimate: boolean;
  restore: string;
  /** Newest change inside the outputs (ISO date). */
  lastBuild: string;
}

/** A project's key: a folder can hold one entry per kind. */
export const projectKey = (p: Project) => `${p.kind}:${p.path}`;

export const SAMPLE_FOLDERS: ScanFolder[] = [
  { path: "~", home: true, selected: true, missing: false },
  { path: "~/code", home: false, selected: true, missing: false },
  { path: "~/work", home: false, selected: true, missing: false },
  { path: "/mnt/old-disk/src", home: false, selected: false, missing: true },
];

const GB = 1e9;
const MB = 1e6;

export const SAMPLE_PROJECTS: Project[] = [
  { name: "image-tool", path: "~/code/image-tool", folder: "~/code", kind: "rust", bytes: 14.2 * GB, estimate: false, restore: "cargo build", lastBuild: "2026-11-30" },
  { name: "image-tool", path: "~/code/image-tool", folder: "~/code", kind: "nix-roots", bytes: 1.8 * GB, estimate: true, restore: "nix build", lastBuild: "2026-11-30" },
  { name: "chat-server", path: "~/code/chat-server", folder: "~/code", kind: "rust", bytes: 8.4 * GB, estimate: false, restore: "cargo build", lastBuild: "2026-10-02" },
  { name: "docs-site", path: "~/code/docs-site", folder: "~/code", kind: "node", bytes: 640 * MB, estimate: true, restore: "pnpm install", lastBuild: "2026-08-14" },
  { name: "billing", path: "~/work/billing", folder: "~/work", kind: "rust", bytes: 21.7 * GB, estimate: false, restore: "cargo build", lastBuild: "2026-12-08" },
  { name: "billing", path: "~/work/billing", folder: "~/work", kind: "node", bytes: 1.1 * GB, estimate: false, restore: "npm ci", lastBuild: "2026-12-08" },
  { name: "dashboard", path: "~/work/dashboard", folder: "~/work", kind: "node", bytes: 860 * MB, estimate: false, restore: "yarn install", lastBuild: "2026-06-21" },
  { name: "infra", path: "~/work/infra", folder: "~/work", kind: "nix-roots", bytes: 3.4 * GB, estimate: true, restore: "direnv reload", lastBuild: "2026-11-11" },
  { name: "hello-world", path: "~/scratch/hello-world", folder: "~", kind: "rust", bytes: 420 * MB, estimate: false, restore: "cargo build", lastBuild: "2025-03-09" },
];

/** When the sample results were scanned. */
export const SAMPLE_LAST_SCAN = "2026-12-01 18:30";
