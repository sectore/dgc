import { expect, test } from "nsh/test";
import {
  type CleanResult,
  type FolderFound,
  type FolderScan,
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
  formatShare,
  grandTotal,
  kindStates,
  kindTotals,
  lastScanTime,
  listRows,
  rowsOfKinds,
  scaleName,
  scanResults,
  foundFirst,
  folderOf,
  listOrder,
  topFolders,
  scannedFolders,
  selectedKinds,
  shareText,
  shownKinds,
  withFolder,
  withFolderAt,
  withFolderSelected,
  withMember,
  withProjects,
  withRemoved,
  resultsByKey,
  withWalk,
  withoutInside,
} from "./store";
import { sumBytes } from "./utils";

const found = (path: string, kind: string, bytes: number): FoundProject => ({
  name: path,
  path,
  kind: toKindId(kind),
  bytes,
  lastBuild: null,
  outputs: [`${path}/target`],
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

const strip = ({ folder: _, ...p }: Project): FoundProject => p;
const foundOf = (list: Project[]) => withProjects(new Map(), list.map(strip));

test("scanResults keeps scanned folders and selected kinds only", () => {
  expect(scanResults(foundOf(rows), ["~/a"], only("rust", "node"))).toEqual([appRust, appNode, lib]);
  expect(scanResults(foundOf(rows), ["~/a"], only("node"))).toEqual([appNode]);
});

test("scanResults counts a project in the deepest folder", () => {
  expect(scanResults(foundOf([site]), ["~"], only("node"))).toEqual([{ ...site, folder: "~" }]);
  expect(scanResults(foundOf([site]), ["~", "~/b"], only("node"))).toEqual([site]);
});

test("folderOf matches whole path parts", () => {
  expect(folderOf("~/ab/x", ["~/a", "~"])).toBe("~");
  expect(folderOf("~/a/x", ["~", "~/a"])).toBe("~/a");
  expect(folderOf("/mnt/x", ["~"])).toBeUndefined();
});

test("topFolders leaves out the folders inside others", () => {
  expect(topFolders(["~/a", "~", "/mnt", "~/a/b"])).toEqual(["~", "/mnt"]);
});

test("withWalk sets the scan of a folder and the listed ones inside it", () => {
  const done: FolderScan = { state: "done", time: 5, unreadable: ["~/a/x", "~/b/y"] };
  const scans = withWalk(new Map(), "~", done, ["~", "~/a", "/mnt"]);
  expect(scans.get("~")).toEqual(done);
  expect(scans.get("~/a")).toEqual({ state: "done", time: 5, unreadable: ["~/a/x"] });
  expect(scans.has("/mnt")).toBe(false);
  expect(lastScanTime(scans)).toBe(5);
  expect(lastScanTime(new Map())).toBeNull();
});

test("withProjects keeps each project of a kind once; withoutInside drops a folder's", () => {
  const twice = withProjects(foundOf([appRust]), [{ ...strip(appRust), bytes: 99 }]);
  expect([...twice.values()].map((p) => p.bytes)).toEqual([99]);
  expect([...withoutInside(foundOf(rows), "~/a").values()]).toEqual([strip(site)]);
});

test("listOrder sorts each level by name, ~ first, nested right below the parent, missing last", () => {
  const folders = [
    folder("~/work", true),
    folder("/mnt", true),
    folder("~/a-b", true),
    folder("~/a/c", true),
    folder("~/home", false),
    folder("/data", true),
    folder("~/a", true),
  ];
  expect(listOrder(folders, new Set(["/data", "~/a/c"])).map((f) => f.path)).toEqual([
    "~/a",
    "~/a-b",
    "~/home",
    "~/work",
    "/mnt",
    "~/a/c",
    "/data",
  ]);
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

/** The defaults, with `folders`. */
const settingsWith = (...folders: ScanFolder[]) => ({ ...DEFAULT_SETTINGS, folders });

const fakeDisk = ({
  picked = null,
  missing = [],
  load = async () => kinds,
  scans = {},
  clean = async (projects) => projects.map(() => ({ state: "removed" })),
}: {
  picked?: string | null;
  missing?: string[];
  load?: () => Promise<Kind[]>;
  scans?: Record<string, FolderFound | Error>;
  clean?: (projects: FoundProject[]) => Promise<CleanResult[]>;
} = {}): Disk & { asked: string[][]; scanned: string[] } => {
  const asked: string[][] = [];
  const scanned: string[] = [];
  return {
    asked,
    scanned,
    scanFolder: async (folder, onProgress) => {
      scanned.push(folder);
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
    cleanProjects: clean,
    openFolder: async () => {},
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

test("addFolder does not add a listed folder again, and says so", async () => {
  const s = createStore(settingsWith(folder("~/code", false)), fakeDisk({ picked: "~/code" }));
  await s.addFolder();
  expect(s.folders()).toEqual([folder("~/code", false)]);
  expect(s.note()).toMatchObject({ of: "listed", path: "~/code" });
});

test("addFolder of a nested folder shows its projects at once, with the parent's scan", async () => {
  const app = found("~/code/app", "rust", 10);
  const s = createStore(
    settingsWith(folder("~", true)),
    fakeDisk({ picked: "~/code", scans: { "~": { projects: [app], unreadable: [] } } }),
  );
  await s.loadKinds();
  await s.scan();
  await s.addFolder();
  expect(s.scanOf("~/code").state).toBe("done");
  expect(s.visible()).toEqual([{ ...app, folder: "~/code" }]);
});

test("addFolder does nothing when cancelled", async () => {
  const s = createStore(DEFAULT_SETTINGS, fakeDisk());
  await s.addFolder();
  expect(s.folders()).toEqual(DEFAULT_SETTINGS.folders);
});

test("removeFolder drops the folder's scan, undoRemove puts both back where they were", async () => {
  const app = found("~/a/app", "rust", 10);
  const saved = settingsWith(folder("/mnt", false), folder("~/a", true), folder("~/b", true));
  const s = createStore(saved, fakeDisk({ scans: { "~/a": { projects: [app], unreadable: [] } } }));
  await s.loadKinds();
  await s.scan();
  s.removeFolder("~/a");
  expect(s.folders().map((f) => f.path)).toEqual(["/mnt", "~/b"]);
  expect(s.scanOf("~/a")).toEqual({ state: "idle" });
  expect(s.visible()).toEqual([]);
  s.undoRemove();
  expect(s.folders()).toEqual(saved.folders);
  expect(s.visible()).toEqual([{ ...app, folder: "~/a" }]);
  expect(s.note()).toBeNull();
});

test("a scan or an add ends the Undo", async () => {
  const s = createStore(settingsWith(folder("~/a", true), folder("~/b", true)), fakeDisk());
  s.removeFolder("~/a");
  await s.scan();
  expect(s.note()).toBeNull();
  s.removeFolder("~/b");
  await s.addFolder();
  expect(s.note()).toBeNull();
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

test("scan runs the selected folders in order", async () => {
  const app = found("~/code/app", "rust", 10);
  const disk = fakeDisk({ scans: { "~/code": { projects: [app], unreadable: ["~/code/x"] } } });
  const s = createStore(settingsWith(folder("/mnt", true), folder("~/code", true), folder("~/b", false)), disk);
  await s.loadKinds();
  const scanning = s.scan();
  expect(s.scanOf("/mnt").state).toBe("running");
  expect(s.scanOf("~/code").state).toBe("running");
  await scanning;
  expect(disk.scanned).toEqual(["/mnt", "~/code"]);
  expect(s.scanOf("~/code")).toMatchObject({ state: "done", unreadable: ["~/code/x"] });
  expect(s.scanOf("~/b")).toEqual({ state: "idle" });
  expect(s.visible()).toEqual([{ ...app, folder: "~/code" }]);
  expect(s.progress()).toBeNull();
  expect(s.lastScan()).not.toBeNull();
});

test("cancel ends the scan: all folders back to not scanned, no projects", async () => {
  const app = found("~/app", "rust", 5);
  const disk = fakeDisk({ scans: { "/mnt": { projects: [app], unreadable: [] } } });
  const s = createStore(settingsWith(folder("/mnt", true), folder("~/a", true), folder("~/b", true)), disk);
  await s.loadKinds();
  const scanning = s.scan();
  s.cancel();
  await scanning;
  expect(disk.scanned).toEqual(["/mnt"]);
  for (const path of ["/mnt", "~/a", "~/b"]) expect(s.scanOf(path)).toEqual({ state: "idle" });
  expect(s.visible()).toEqual([]);
  expect(s.progress()).toBeNull();
});

test("a folder that fails shows its error", async () => {
  const s = createStore(settingsWith(folder("~", true)), fakeDisk({ scans: { "~": new Error("~: denied") } }));
  await s.scan();
  expect(s.scanOf("~")).toEqual({ state: "error", error: "~: denied" });
  expect(s.lastScan()).toBeNull();
});

test("scan of one folder keeps the other results", async () => {
  const app = found("~/a/app", "rust", 5);
  const disk = fakeDisk({ scans: { "~/a": { projects: [app], unreadable: [] } } });
  const s = createStore(settingsWith(folder("/mnt", true), folder("~/a", true), folder("~/b", false)), disk);
  await s.loadKinds();
  await s.scan();
  const before = s.scanOf("~/a");
  const scanning = s.scan("/mnt");
  expect(s.scope()).toEqual({ of: "folder", path: "/mnt" });
  await scanning;
  expect(disk.scanned.at(-1)).toBe("/mnt");
  expect(s.scanOf("~/a")).toBe(before);
  expect(s.visible()).toEqual([{ ...app, folder: "~/a" }]);
  expect(s.scope()).toBeNull();
  await s.scan("~/b");
  expect(disk.scanned).toHaveLength(3);
});

test("a scan walks only the top folders; a nested one shows once and moves to its parent when deselected", async () => {
  const app = found("~/code/app", "rust", 10);
  const disk = fakeDisk({
    scans: { "~": { projects: [app], unreadable: [] }, "~/code": { projects: [app], unreadable: [] } },
  });
  const s = createStore(settingsWith(folder("~", true), folder("~/code", true)), disk);
  await s.loadKinds();
  await s.scan();
  expect(disk.scanned).toEqual(["~"]);
  expect(s.scanOf("~/code").state).toBe("done");
  await s.scan("~/code");
  expect(s.visible()).toEqual([{ ...app, folder: "~/code" }]);
  s.setFolderSelected("~/code", false);
  expect(s.visible()).toEqual([{ ...app, folder: "~" }]);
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

test("resultsByKey fails a project with no result; withRemoved sets removed projects to 0 bytes", () => {
  const a = found("~/a", "rust", 10);
  const b = found("~/b", "rust", 20);
  const results = resultsByKey([a, b], [{ state: "removed" }]);
  expect(results.get(projectKey(b))).toEqual({ state: "failed", reason: "no result" });
  const after = withRemoved(withProjects(new Map(), [a, b]), results);
  expect(after.get(projectKey(a))?.bytes).toBe(0);
  expect(after.get(projectKey(b))?.bytes).toBe(20);
});

test("a clean asks first, keeps the rows, and counts the failed ones", async () => {
  const a = found("~/code/a", "rust", 10);
  const b = found("~/code/b", "rust", 20);
  const disk = fakeDisk({
    scans: { "~/code": { projects: [a, b], unreadable: [] } },
    clean: async () => [{ state: "removed" }, { state: "failed", reason: "target: a link" }],
  });
  const s = createStore(settingsWith(folder("~/code", true)), disk);
  await s.loadKinds();
  await s.scan();
  for (const p of s.visible()) s.setSelected(p, true);
  s.askClean();
  expect(s.clean()).toMatchObject({ state: "confirming", projects: [{ path: "~/code/b" }, { path: "~/code/a" }] });
  s.cancelClean();
  expect(s.clean().state).toBe("idle");
  s.askClean();
  await s.runClean();
  const [first, second] = s.visible();
  if (!first || !second) throw new Error("two rows");
  expect([first.path, first.bytes, second.path, second.bytes]).toEqual(["~/code/a", 10, "~/code/b", 0]);
  expect(s.cleanedOf(first)).toEqual({ state: "failed", reason: "target: a link" });
  expect([...s.selection()]).toEqual([projectKey(a)]);
  expect(s.note()).toMatchObject({ of: "failed", failed: 1, total: 2 });
  s.setSelected(second, true);
  expect(s.selection().size).toBe(1);
  await s.scan();
  expect(s.cleanedOf(first)).toBeUndefined();
});

test("setAllSelected selects the rows in the list; allSelected follows the rows", async () => {
  const a = found("~/code/a", "rust", 10);
  const b = found("~/code/b", "node", 20);
  const s = createStore(
    settingsWith(folder("~/code", true)),
    fakeDisk({ scans: { "~/code": { projects: [a, b], unreadable: [] } } }),
  );
  await s.loadKinds();
  await s.scan();
  s.setAllSelected(true);
  expect(s.allSelected()).toBe(true);
  const [first] = s.visible();
  if (!first) throw new Error("a row");
  s.setSelected(first, false);
  expect(s.allSelected()).toBe(false);
  s.setAllSelected(false);
  expect(s.selection().size).toBe(0);
  s.pressKind(rust, false);
  s.setAllSelected(true);
  expect([...s.selection()]).toEqual([projectKey(a)]);
});
