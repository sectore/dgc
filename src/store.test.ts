import { expect, test } from "nsh/test";
import {
  type FolderFound,
  type FoundProject,
  type Kind,
  type Project,
  projectKey,
  type ScanFolder,
  toKindId,
} from "./model";
import { DEFAULT_SETTINGS } from "./settings";
import {
  barParts,
  countProjects,
  createStore,
  type Disk,
  filterOnPress,
  folderOf,
  formatShare,
  grandTotal,
  kindStates,
  kindTotals,
  lastScanTime,
  listRows,
  nestedFolders,
  rowsOfKinds,
  scaleName,
  scanResults,
  foundFirst,
  scannedFolders,
  scannedProjects,
  selectedKinds,
  shareText,
  shownKinds,
  withFolder,
  withFolderAt,
  withFolderSelected,
  withMember,
  withProgress,
} from "./store";
import { sumBytes } from "./utils";

const found = (path: string, kind: string, bytes: number): FoundProject => ({
  name: path,
  path,
  kind: toKindId(kind),
  bytes,
  lastBuild: null,
});

const row = (path: string, folder: string, kind: string, bytes: number): Project => ({
  ...found(path, kind, bytes),
  folder,
});

const appRust = row("~/a/app", "~/a", "rust", 10);
const appNode = row("~/a/app", "~/a", "node", 30);
const lib = row("~/a/lib", "~/a", "rust", 20);
const site = row("~/b/site", "~/b", "node", 40);
const rows = [appRust, appNode, lib, site];

const folder = (path: string, selected: boolean): ScanFolder => ({ path, selected });
const rust = toKindId("rust");
const node = toKindId("node");
const kinds: Kind[] = [
  { id: rust, name: "Rust" },
  { id: node, name: "Node" },
];
const only = (...ids: string[]) => new Set(ids.map(toKindId));
const none = only();
const selection = new Set([projectKey(appRust), projectKey(site)]);

test("scanResults keeps scanned folders and selected kinds only", () => {
  expect(scanResults(rows, ["~/a"], only("rust", "node"))).toEqual([appRust, appNode, lib]);
  expect(scanResults(rows, ["~/a"], only("node"))).toEqual([appNode]);
});

test("scanResults counts a project in the most specific folder", () => {
  expect(scanResults([site], ["~"], only("node"))).toEqual([{ ...site, folder: "~" }]);
  expect(scanResults([site], ["~", "~/b"], only("node"))).toEqual([site]);
});

test("folderOf matches whole path parts", () => {
  expect(folderOf("~/ab/x", ["~/a", "~"])).toBe("~");
  expect(folderOf("~/a/x", ["~", "~/a"])).toBe("~/a");
  expect(folderOf("~/a", ["~/a"])).toBe("~/a");
  expect(folderOf("/mnt/x", ["~", "/"])).toBe("/");
  expect(folderOf("/mnt/x", ["~"])).toBeUndefined();
});

test("scannedFolders skips deselected and missing folders", () => {
  const folders = [folder("~/a", true), folder("~/b", false), folder("/mnt/c", true)];
  expect(scannedFolders(folders, new Set(["/mnt/c"]))).toEqual(["~/a"]);
});

test("foundFirst lists missing folders last, each group in the saved order", () => {
  const folders = [folder("/mnt/c", true), folder("~/a", true), folder("/mnt/d", false), folder("~/b", false)];
  const listed = foundFirst(folders, new Set(["/mnt/c", "/mnt/d"]));
  expect(listed.map((f) => f.path)).toEqual(["~/a", "~/b", "/mnt/c", "/mnt/d"]);
});

test("listRows filters by kind and sorts largest first", () => {
  expect(listRows(rows, none)).toEqual([site, appNode, lib, appRust]);
  expect(listRows(rows, only("rust"))).toEqual([lib, appRust]);
  expect(listRows(rows, only("rust", "node"))).toEqual([site, appNode, lib, appRust]);
  expect(rows).toEqual([appRust, appNode, lib, site]);
});

test("countProjects counts folders, not rows", () => {
  expect(countProjects(rows)).toBe(3);
  expect(countProjects([])).toBe(0);
});

test("kindTotals sums bytes, rows and selected bytes per kind", () => {
  const totals = kindTotals(rows, kinds, none, selection);
  expect(totals.map((t) => [t.kind.id, t.bytes, t.count, t.selected])).toEqual([
    ["rust", 30, 2, 10],
    ["node", 70, 2, 40],
  ]);
});

test("kindTotals does not count selected rows that the filter hides", () => {
  const totals = kindTotals(rows, kinds, only("rust"), selection);
  expect(totals.map((t) => t.selected)).toEqual([10, 0]);
  expect(totals.map((t) => t.bytes)).toEqual([30, 70]);
});

test("grandTotal counts projects once and sums the kinds", () => {
  const total = grandTotal(rows, kindTotals(rows, kinds, none, selection));
  expect(total).toEqual({ bytes: 100, count: 3, selected: 50 });
});

test("barParts has one part per kind, also for an empty one", () => {
  expect(barParts(rows, "~/a", kinds, selection)).toEqual([
    { bytes: 30, selected: 10 },
    { bytes: 30, selected: 0 },
  ]);
  expect(barParts(rows, "~/b", kinds, selection)).toEqual([
    { bytes: 0, selected: 0 },
    { bytes: 40, selected: 40 },
  ]);
});

test("rowsOfKinds gives the rows for the folder bar scale", () => {
  expect(sumBytes(rowsOfKinds(rows, kinds))).toBe(100);
  expect(sumBytes(rowsOfKinds(rows, kinds.slice(0, 1)))).toBe(30);
});

test("shownKinds follows the filter", () => {
  expect(shownKinds(kinds, none)).toEqual(kinds);
  expect(shownKinds(kinds, only("node")).map((k) => k.id)).toEqual(["node"]);
});

test("scaleName names the total, one kind or their number", () => {
  expect(scaleName(none, kinds)).toBe("total");
  expect(scaleName(only("node"), kinds)).toBe("Node");
  expect(scaleName(only("rust", "node"), kinds)).toBe("in 2 kinds");
});

test("filterOnPress selects one kind, or Total", () => {
  expect([...filterOnPress(only("rust", "node"), node, false)]).toEqual(["node"]);
  expect([...filterOnPress(only("rust"), null, false)]).toEqual([]);
  expect([...filterOnPress(only("rust"), null, true)]).toEqual([]);
});

test("filterOnPress with toggle adds and removes kinds, down to Total", () => {
  expect([...filterOnPress(only("rust"), node, true)]).toEqual(["rust", "node"]);
  expect([...filterOnPress(only("rust", "node"), rust, true)]).toEqual(["node"]);
  expect([...filterOnPress(only("rust"), rust, true)]).toEqual([]);
});

test("withMember copies the set", () => {
  const set = new Set(["a"]);
  expect([...withMember(set, "b", true)]).toEqual(["a", "b"]);
  expect([...withMember(set, "a", false)]).toEqual([]);
  expect([...set]).toEqual(["a"]);
});

test("withFolderSelected changes one folder", () => {
  const folders = [folder("~/a", true), folder("~/b", true)];
  expect(withFolderSelected(folders, "~/b", false)).toEqual([folder("~/a", true), folder("~/b", false)]);
});

test("withFolder adds a new folder and keeps a known one as it is", () => {
  const folders = [folder("~/a", false)];
  expect(withFolder(folders, "~/b")).toEqual([folder("~/a", false), folder("~/b", true)]);
  expect(withFolder(folders, "~/a")).toEqual(folders);
});

test("withFolderAt puts a folder back once", () => {
  const a = folder("~/a", true);
  const b = folder("~/b", false);
  expect(withFolderAt([a], b, 0)).toEqual([b, a]);
  expect(withFolderAt([a], b, 5)).toEqual([a, b]);
  expect(withFolderAt([a, b], b, 0)).toEqual([a, b]);
});

test("selectedKinds uses the saved state, else on", () => {
  expect([...selectedKinds(kinds, {})]).toEqual(["rust", "node"]);
  expect([...selectedKinds(kinds, { rust: false, go: true })]).toEqual(["node"]);
});

test("kindStates saves each kind in the list and keeps the states of kinds not loaded now", () => {
  expect(kindStates(kinds, only("node"), { go: false, rust: true })).toEqual({ go: false, rust: false, node: true });
});

test("formatShare rounds to whole percents", () => {
  expect(formatShare(1, 3)).toBe("33%");
  expect(formatShare(2, 3)).toBe("67%");
  expect(formatShare(3, 3)).toBe("100%");
});

test("formatShare keeps a tiny share visible", () => {
  expect(formatShare(1, 1000)).toBe("<1%");
  expect(formatShare(0, 1000)).toBe("0%");
  expect(formatShare(0, 0)).toBe("0%");
});

test("shareText names both sizes", () => {
  expect(shareText(27.3e9, 52.5e9, "total")).toBe("27.3 GB of 52.5 GB total");
});

type ScanCall = { folder: string; exclude: string[] };

/** The defaults, with `folders`. */
const settingsWith = (...folders: ScanFolder[]) => ({ ...DEFAULT_SETTINGS, folders });

const fakeDisk = ({
  picked = null,
  missing = [],
  load = async () => kinds,
  scans = {},
}: {
  picked?: string | null;
  missing?: string[];
  load?: () => Promise<Kind[]>;
  scans?: Record<string, FolderFound | Error>;
} = {}): Disk & { asked: string[][]; scanned: ScanCall[] } => {
  const asked: string[][] = [];
  const scanned: ScanCall[] = [];
  return {
    asked,
    scanned,
    scanFolder: async (folder, exclude, onProgress) => {
      scanned.push({ folder, exclude });
      onProgress({ marked: 1, sized: null }, []);
      const result = scans[folder] ?? { projects: [], unreadable: [] };
      if (result instanceof Error) throw result;
      return result;
    },
    cancelScan: () => {},
    pickFolder: async () => picked,
    fullPath: (folder) => folder.replace(/^~/, "/home/u"),
    missingFolders: async (folders) => {
      asked.push(folders);
      return folders.filter((f) => missing.includes(f));
    },
    loadKinds: load,
    configPath: () => ({ shown: "~/.config/devgc/config.toml", full: "/home/u/.config/devgc/config.toml" }),
  };
};

test("checkFolders marks missing folders", async () => {
  const disk = fakeDisk({ missing: ["/mnt/c"] });
  const s = createStore(settingsWith(folder("~", true), folder("/mnt/c", true)), disk);
  await s.checkFolders();
  expect(disk.asked).toEqual([["~", "/mnt/c"]]);
  expect([...s.missing()]).toEqual(["/mnt/c"]);
});

test("addFolder adds the picked folder and checks it", async () => {
  const s = createStore(DEFAULT_SETTINGS, fakeDisk({ picked: "/mnt/c", missing: ["/mnt/c"] }));
  await s.addFolder();
  expect(s.folders().map((f) => f.path)).toEqual(["/mnt/c"]);
  expect(s.missing().has("/mnt/c")).toBe(true);
  expect(s.toSettings().folders).toEqual(s.folders());
});

test("addFolder does nothing when cancelled", async () => {
  const s = createStore(DEFAULT_SETTINGS, fakeDisk());
  await s.addFolder();
  expect(s.folders()).toEqual(DEFAULT_SETTINGS.folders);
});

test("removeFolder drops the folder's scan, undoRemove puts both back where they were", async () => {
  const app = found("~/a/app", "rust", 10);
  const saved = settingsWith(folder("~", false), folder("~/a", true), folder("~/b", true));
  const s = createStore(saved, fakeDisk({ scans: { "~/a": { projects: [app], unreadable: [] } } }));
  await s.loadKinds();
  await s.scan();
  s.removeFolder("~/a");
  expect(s.folders().map((f) => f.path)).toEqual(["~", "~/b"]);
  expect(s.scanOf("~/a")).toEqual({ state: "idle" });
  expect(s.visible()).toEqual([]);
  s.undoRemove();
  expect(s.folders()).toEqual(saved.folders);
  expect(s.visible()).toEqual([{ ...app, folder: "~/a" }]);
  expect(s.removed()).toBeNull();
});

test("a scan ends the Undo", async () => {
  const s = createStore(settingsWith(folder("~/a", true), folder("~/b", true)), fakeDisk());
  s.removeFolder("~/a");
  await s.scan();
  expect(s.removed()).toBeNull();
});

test("no folder change during a scan", async () => {
  const s = createStore(settingsWith(folder("~/a", true)), fakeDisk());
  const scanning = s.scan();
  s.removeFolder("~/a");
  s.setFolderSelected("~/a", false);
  await scanning;
  expect(s.folders()).toEqual([folder("~/a", true)]);
});

test("toSettings keeps the saved state of a kind that did not load", async () => {
  const s = createStore({ ...DEFAULT_SETTINGS, kinds: { go: false } }, fakeDisk());
  await s.loadKinds();
  s.setKind(rust, false);
  expect(s.toSettings().kinds).toEqual({ go: false, rust: false, node: true });
});

test("scan with no folder to scan does nothing", async () => {
  const disk = fakeDisk();
  const s = createStore(settingsWith(folder("~", false)), disk);
  await s.scan();
  expect(disk.scanned).toEqual([]);
});

test("loadKinds keeps the selection of kinds over a reload", async () => {
  const s = createStore({ ...DEFAULT_SETTINGS, kinds: { node: false } }, fakeDisk());
  await s.loadKinds();
  expect([...s.kinds()]).toEqual([rust]);
  expect(s.config().state).toBe("valid");
});

test("a failing load gives no kinds and says why", async () => {
  const s = createStore(DEFAULT_SETTINGS, fakeDisk({ load: () => Promise.reject(new Error("panicked")) }));
  await s.loadKinds();
  expect(s.kindList()).toEqual([]);
  expect(s.config()).toEqual({ state: "invalid", error: "panicked" });
});

test("scannedProjects takes done and running scans of the given folders", () => {
  const a = found("~/a/x", "rust", 1);
  const b = found("~/b/y", "node", 2);
  const scans = new Map([
    ["~/a", { state: "done" as const, time: 5, projects: [a], unreadable: [] }],
    ["~/b", { state: "running" as const, progress: { marked: 1, sized: 0 }, projects: [b] }],
  ]);
  expect(scannedProjects(scans, ["~/a", "~/b"])).toEqual([a, b]);
  expect(scannedProjects(scans, ["~/a"])).toEqual([a]);
  expect(lastScanTime(scans)).toBe(5);
  expect(lastScanTime(new Map())).toBeNull();
});

test("scannedProjects keeps each project of a kind once, from the most specific folder", () => {
  const old = found("~/code/app", "rust", 1);
  const app = found("~/code/app", "rust", 2);
  const web = found("~/code/app", "node", 3);
  const scans = new Map([
    ["~", { state: "done" as const, time: 1, projects: [old, web], unreadable: [] }],
    ["~/code", { state: "done" as const, time: 2, projects: [app], unreadable: [] }],
  ]);
  expect(scannedProjects(scans, ["~", "~/code"])).toEqual([app, web]);
});

test("withProgress adds projects to a running scan only", () => {
  const a = found("~/a", "rust", 1);
  const running = { state: "running" as const, progress: { marked: 0, sized: null }, projects: [] };
  expect(withProgress(running, { marked: 2, sized: 1 }, [a])).toEqual({
    state: "running",
    progress: { marked: 2, sized: 1 },
    projects: [a],
  });
  expect(withProgress({ state: "idle" }, { marked: 2, sized: 1 }, [a])).toEqual({ state: "idle" });
});

test("nestedFolders gives the folders inside one", () => {
  expect(nestedFolders("~", ["~", "~/a", "/mnt"])).toEqual(["~/a"]);
  expect(nestedFolders("~/a", ["~", "~/a", "~/ab"])).toEqual([]);
});

test("scan runs the selected folders in order, each without the folders inside it", async () => {
  const app = found("~/code/app", "rust", 10);
  const disk = fakeDisk({ scans: { "~/code": { projects: [app], unreadable: ["~/code/x"] } } });
  const s = createStore(settingsWith(folder("~", true), folder("~/code", true), folder("~/b", false)), disk);
  await s.loadKinds();
  const scanning = s.scan();
  expect(s.scanOf("~").state).toBe("running");
  expect(s.scanOf("~/code").state).toBe("running");
  await scanning;
  expect(disk.scanned).toEqual([
    { folder: "~", exclude: ["~/code"] },
    { folder: "~/code", exclude: [] },
  ]);
  expect(s.scanOf("~/code")).toMatchObject({ state: "done", projects: [app], unreadable: ["~/code/x"] });
  expect(s.scanOf("~/b")).toEqual({ state: "idle" });
  expect(s.visible()).toEqual([{ ...app, folder: "~/code" }]);
  expect(s.progress()).toBeNull();
  expect(s.lastScan()).not.toBeNull();
});

test("cancel ends the scan: all folders back to not scanned, no projects", async () => {
  const app = found("~/app", "rust", 5);
  const disk = fakeDisk({ scans: { "~": { projects: [app], unreadable: [] } } });
  const s = createStore(settingsWith(folder("~", true), folder("~/a", true), folder("~/b", true)), disk);
  await s.loadKinds();
  const scanning = s.scan();
  s.cancel();
  await scanning;
  expect(disk.scanned.map((x) => x.folder)).toEqual(["~"]);
  for (const path of ["~", "~/a", "~/b"]) expect(s.scanOf(path)).toEqual({ state: "idle" });
  expect(s.visible()).toEqual([]);
  expect(s.progress()).toBeNull();
});

test("a folder that fails shows its error", async () => {
  const s = createStore(settingsWith(folder("~", true)), fakeDisk({ scans: { "~": new Error("~: denied") } }));
  await s.scan();
  expect(s.scanOf("~")).toEqual({ state: "error", error: "~: denied" });
  expect(s.lastScan()).toBeNull();
});

test("scan of one folder keeps the other results and leaves out the folders inside it", async () => {
  const app = found("~/a/app", "rust", 5);
  const disk = fakeDisk({ scans: { "~/a": { projects: [app], unreadable: [] } } });
  const s = createStore(settingsWith(folder("~", true), folder("~/a", true), folder("~/b", false)), disk);
  await s.loadKinds();
  await s.scan();
  const before = s.scanOf("~/a");
  const scanning = s.scan("~");
  expect(s.scope()).toEqual({ of: "folder", path: "~" });
  await scanning;
  expect(disk.scanned.at(-1)).toEqual({ folder: "~", exclude: ["~/a"] });
  expect(s.scanOf("~/a")).toBe(before);
  expect(s.visible()).toEqual([{ ...app, folder: "~/a" }]);
  expect(s.scope()).toBeNull();
  await s.scan("~/b");
  expect(disk.scanned).toHaveLength(3);
});

test("cancel of one folder's scan sets only that folder back to not scanned", async () => {
  const s = createStore(settingsWith(folder("~/a", true), folder("~/b", true)), fakeDisk());
  await s.scan();
  const scanning = s.scan("~/a");
  s.cancel();
  await scanning;
  expect(s.scanOf("~/a")).toEqual({ state: "idle" });
  expect(s.scanOf("~/b").state).toBe("done");
});
