import { expect, test } from "nsh/test";
import {
  type FolderFound,
  type FolderScan,
  type FoundProject,
  type Kind,
  type Project,
  projectKey,
  type Root,
  type Row,
  type ScanFolder,
  toKindId,
  type TrashResult,
} from "./model";
import { DEFAULT_SETTINGS } from "./settings";
import {
  barParts,
  compactRows,
  countProjects,
  createStore,
  type Disk,
  type Store,
  filterOnPress,
  formatShare,
  grandTotal,
  kindStates,
  kindTotals,
  lastScanTime,
  listRows,
  markOf,
  narrowed,
  outermost,
  passesFilters,
  projectsOfKinds,
  scaleName,
  scanResults,
  splitRows,
  toRow,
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
  withMoved,
  withWalk,
  withoutInside,
} from "./store";
import { sumBytes } from "./utils";

const NOT: Root = { is: "not" };

/** A project; at 0 B without outputs (empty). */
const found = (path: string, kind: string, bytes: number): FoundProject => ({
  path,
  kind: toKindId(kind),
  bytes,
  lastBuild: null,
  outputs: bytes > 0 ? [{ path: `${path}/target`, bytes, root: NOT }] : [],
  git: false,
});

const project = (path: string, folder: string, kind: string, bytes: number): Project => ({
  ...found(path, kind, bytes),
  folder,
});

const appRust = project("~/a/app", "~/a", "rust", 10);
const appNode = project("~/a/app", "~/a", "node", 30);
const lib = project("~/a/lib", "~/a", "rust", 20);
const site = project("~/b/site", "~/b", "node", 40);
const results = [appRust, appNode, lib, site];

const folder = (path: string, selected: boolean): ScanFolder => ({ path, selected });
const rust = toKindId("rust");
const node = toKindId("node");
const kinds: Kind[] = [
  { id: rust, name: "Rust" },
  { id: node, name: "Node" },
];
const only = (...ids: string[]) => new Set(ids.map(toKindId));
const none = only();
/** The selected projects in the list. */
const chosen = [appRust, site];

const strip = ({ folder: _, ...p }: Project): FoundProject => p;
const foundOf = (list: Project[]) => withProjects(new Map(), list.map(strip));
const keys = (list: Row[]) => list.map((r) => r.key);
const split = splitRows(results, kinds);
const roots = outermost(results.map((p) => p.path));

test("scanResults keeps scanned folders and selected kinds only", () => {
  expect(scanResults(foundOf(results), ["~/a"], only("rust", "node"))).toEqual([appRust, appNode, lib]);
  expect(scanResults(foundOf(results), ["~/a"], only("node"))).toEqual([appNode]);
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
  expect([...withoutInside(foundOf(results), "~/a").values()]).toEqual([strip(site)]);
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
  const order = (...list: Project[]) => list.map(projectKey);
  expect(keys(listRows(split, none, kinds))).toEqual(order(site, appNode, lib, appRust));
  expect(keys(listRows(split, only("rust"), kinds))).toEqual(order(lib, appRust));
  expect(keys(listRows(split, only("rust", "node"), kinds))).toEqual(order(site, appNode, lib, appRust));
  expect(results).toEqual([appRust, appNode, lib, site]);
});

test("outermost gives each path the outermost path that holds it", () => {
  const map = outermost(["~/w/crates/m", "~/w-x", "~/w", "~/v"]);
  expect([...map]).toEqual([
    ["~/v", "~/v"],
    ["~/w", "~/w"],
    ["~/w/crates/m", "~/w"],
    ["~/w-x", "~/w-x"],
  ]);
});

test("splitRows names a project inside another by its path from the outermost one", () => {
  const member = project("~/a/app/crates/m", "~/a", "rust", 5);
  const list = splitRows([appRust, member], kinds);
  expect(list.map((r) => [r.name, r.path])).toEqual([
    ["app", "~/a/app"],
    ["app/crates/m", "~/a/app/crates/m"],
  ]);
});

test("splitRows folds the empty projects of a tree into one row, without the kinds that have a row", () => {
  const web = project("~/a/app/web", "~/a", "node", 0);
  const m = project("~/a/app/crates/m", "~/a", "rust", 0);
  const empty = project("~/a/lib", "~/a", "rust", 0);
  const list = splitRows([appRust, web, m, empty], kinds);
  expect(list.map((r) => [r.key, r.path, r.kinds, r.projects.length])).toEqual([
    [projectKey(appRust), "~/a/app", ["Rust"], 1],
    ["~/a/app", "~/a/app", ["Node"], 1],
    ["~/a/lib", "~/a/lib", ["Rust"], 1],
  ]);
});

test("a project with an output of 0 B is not empty: hide empty keeps it", async () => {
  const link = { ...found("~/code/n", "rust", 0), outputs: [{ path: "~/code/n/result", bytes: 0, root: NOT }] };
  const s = createStore(
    settingsWith(folder("~/code", true)),
    fakeDisk({ scans: { "~/code": { projects: [link], unreadable: [] } } }),
  );
  await s.loadKinds();
  await s.scan();
  s.setFilters({ hideEmpty: true });
  expect(s.visible().map((r) => [r.path, r.empty])).toEqual([["~/code/n", false]]);
});

test("hide empty drops the empty projects from their rows, and is saved", async () => {
  const a = found("~/code/a", "rust", 10);
  const web = found("~/code/a/web", "node", 0);
  const b = found("~/code/b", "rust", 0);
  const s = createStore(
    settingsWith(folder("~/code", true)),
    fakeDisk({ scans: { "~/code": { projects: [a, web, b], unreadable: [] } } }),
  );
  await s.loadKinds();
  await s.scan();
  expect(s.visible().map((r) => [r.path, r.kinds])).toEqual([
    ["~/code/a", ["Node", "Rust"]],
    ["~/code/b", ["Rust"]],
  ]);
  s.setFilters({ hideEmpty: true });
  expect(s.visible().map((r) => [r.path, r.kinds])).toEqual([["~/code/a", ["Rust"]]]);
  expect(s.listed().count).toBe(1);
  expect(s.hidden()).toBe(null);
  expect(s.toSettings().filters.hideEmpty).toBe(true);
  s.pressKind(node, false);
  expect(s.hidden()).toBe("empty");
});

const DAY = 24 * 60 * 60 * 1000;

test("passesFilters checks a project's outputs, last build and size; no date counts as the oldest", () => {
  const now = 100 * DAY;
  const row = (bytes: number, lastBuild: number | null) => ({ ...project("~/r", "~", "rust", bytes), lastBuild });
  const off = { hideEmpty: false, olderThan: null, minMB: null };
  expect(passesFilters(row(0, now), off, now)).toBe(true);
  expect(passesFilters(row(0, now), { ...off, hideEmpty: true }, now)).toBe(false);
  const old = { ...off, olderThan: 30 };
  expect(passesFilters(row(1, now - 31 * DAY), old, now)).toBe(true);
  expect(passesFilters(row(1, now - 29 * DAY), old, now)).toBe(false);
  expect(passesFilters(row(1, null), old, now)).toBe(true);
  const big = { ...off, minMB: 100 };
  expect(passesFilters(row(100e6, null), big, now)).toBe(true);
  expect(passesFilters(row(99e6, null), big, now)).toBe(false);
});

test("the filters hide rows: no match, a dot while one is set, clear (keeps the unit), saved", async () => {
  const old = { ...found("~/code/old", "rust", 200e6), lastBuild: Date.now() - 100 * DAY };
  const fresh = { ...found("~/code/new", "rust", 300e6), lastBuild: Date.now() };
  const s = createStore(
    settingsWith(folder("~/code", true)),
    fakeDisk({ scans: { "~/code": { projects: [old, fresh], unreadable: [] } } }),
  );
  await s.loadKinds();
  await s.scan();
  expect(s.filtering()).toBe(false);
  s.setFilters({ olderThan: 90 });
  expect(s.visible().map((r) => r.path)).toEqual(["~/code/old"]);
  expect(s.filtering()).toBe(true);
  s.setFilters({ minMB: 250 });
  expect(s.visible()).toEqual([]);
  expect(s.hidden()).toBe("filtered");
  expect(s.toSettings().filters).toEqual({ hideEmpty: false, olderThan: 90, minMB: 250 });
  s.setSizeUnit("GB");
  s.setAgeUnit("years");
  s.clearFilters();
  expect(s.toSettings()).toMatchObject({ ageUnit: "years", sizeUnit: "GB" });
  expect(s.visible().length).toBe(2);
  expect(s.filtering()).toBe(false);
  expect(s.hidden()).toBe(null);
});

test("the search matches name or path, case ignored; clearAll clears it and the filters", async () => {
  const s = createStore(
    settingsWith(folder("~/code", true)),
    fakeDisk({
      scans: {
        "~/code": { projects: [found("~/code/app", "rust", 1), found("~/code/Lib", "rust", 2)], unreadable: [] },
      },
    }),
  );
  await s.loadKinds();
  await s.scan();
  s.setSearch(" lib ");
  expect(s.visible().map((r) => r.path)).toEqual(["~/code/Lib"]);
  expect(s.searching()).toBe(true);
  s.setSearch("code/");
  expect(s.visible().length).toBe(2);
  s.setSearch("x");
  s.setFilters({ minMB: 1 });
  expect(s.hidden()).toBe("filtered");
  s.clearAll();
  expect(s.visible().length).toBe(2);
  expect(s.searching()).toBe(false);
  expect(s.filtering()).toBe(false);
});

test("compactRows joins the projects inside the outermost one, of any kind", () => {
  const member = project("~/a/app/crates/m", "~/a", "rust", 5);
  const list = compactRows([appRust, appNode, member, lib], kinds);
  expect(list.map((r) => [r.key, r.name, r.kinds, r.bytes])).toEqual([
    ["~/a/app", "app", ["Node", "Rust"], 45],
    ["~/a/lib", "lib", ["Rust"], 20],
  ]);
});

test("a compact row with a kind filter shows only the filtered kinds", () => {
  const compact = compactRows(results, kinds);
  expect(listRows(compact, only("node"), kinds).map((r) => [r.key, r.bytes])).toEqual([
    ["~/b/site", 40],
    ["~/a/app", 30],
  ]);
  const totals = kindTotals(results, roots, kinds, chosen);
  expect(totals.map((t) => t.count)).toEqual([2, 2]);
  expect(grandTotal(results, roots, totals).count).toBe(3);
});

test("toRow sorts the kind names, keeps the newest build, and is in git if one project is", () => {
  const built = { ...appRust, lastBuild: 5, git: true };
  const r = toRow("k", "app", "~/a/app", [built, appNode], kinds);
  expect([r.kinds, r.bytes, r.lastBuild, r.git]).toEqual([["Node", "Rust"], 40, 5, true]);
  const node = toRow("k", "app", "~/a/app", [appNode], kinds);
  expect([node.lastBuild, node.git]).toEqual([null, false]);
});

test("narrowed keeps a row as it is, narrows it, or drops it", () => {
  const r = toRow("k", "app", "~/a/app", [appRust, appNode], kinds);
  expect(narrowed(r, () => true, kinds)).toEqual([r]);
  expect(narrowed(r, (p) => p.kind === node, kinds).map((x) => [x.key, x.kinds, x.bytes])).toEqual([
    ["k", ["Node"], 30],
  ]);
  expect(narrowed(r, () => false, kinds)).toEqual([]);
});

test("countProjects counts each outermost folder once", () => {
  const member = project("~/a/app/crates/m", "~/a", "rust", 5);
  const list = [...results, member];
  expect(countProjects(list, outermost(list.map((p) => p.path)))).toBe(3);
  expect(countProjects([member], new Map())).toBe(1);
  expect(countProjects([], new Map())).toBe(0);
});

test("countProjects leaves out projects with nothing to clean", () => {
  const empty = project("~/a/empty", "~/a", "rust", 0);
  const member = project("~/a/empty/web", "~/a", "node", 5);
  const tree = outermost([empty.path, member.path]);
  expect(countProjects([empty], tree)).toBe(0);
  expect(countProjects([empty, member], tree)).toBe(1);
});

test("kindTotals sums bytes, projects and selected bytes per kind", () => {
  const totals = kindTotals(results, roots, kinds, chosen);
  expect(totals.map((t) => [t.kind.id, t.bytes, t.count, t.selected])).toEqual([
    ["rust", 30, 2, 10],
    ["node", 70, 2, 40],
  ]);
});

test("grandTotal counts projects once and sums the kinds", () => {
  const total = grandTotal(results, roots, kindTotals(results, roots, kinds, chosen));
  expect(total).toEqual({ bytes: 100, count: 3, selected: 50 });
});

test("barParts has one part per kind, also for an empty one", () => {
  expect(barParts(results, "~/a", kinds, chosen)).toEqual([
    { bytes: 30, selected: 10 },
    { bytes: 30, selected: 0 },
  ]);
  expect(barParts(results, "~/b", kinds, chosen)).toEqual([
    { bytes: 0, selected: 0 },
    { bytes: 40, selected: 40 },
  ]);
});

test("projectsOfKinds gives the projects for the folder bar scale", () => {
  expect(sumBytes(projectsOfKinds(results, kinds))).toBe(100);
  expect(sumBytes(projectsOfKinds(results, kinds.slice(0, 1)))).toBe(30);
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

test("filterOnPress selects one kind, or all", () => {
  expect([...filterOnPress(only("rust", "node"), node, false)]).toEqual(["node"]);
  expect([...filterOnPress(only("rust"), null, false)]).toEqual([]);
  expect([...filterOnPress(only("rust"), null, true)]).toEqual([]);
});

test("filterOnPress with toggle adds and removes kinds, down to all", () => {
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

/** The projects in the list. */
const listed = (s: Store) => s.visible().flatMap((r) => r.projects);

/** The defaults, with `folders`. */
const settingsWith = (...folders: ScanFolder[]) => ({ ...DEFAULT_SETTINGS, folders });

const fakeDisk = ({
  picked = null,
  missing = [],
  load = async () => kinds,
  scans = {},
  trash = async (projects, onResult) => projects.forEach(() => onResult({ state: "removed" })),
  gc = async () => "0 store paths deleted, 0.00 MiB freed",
  nix = true,
}: {
  picked?: string | null;
  missing?: string[];
  load?: () => Promise<Kind[]>;
  scans?: Record<string, FolderFound | Error>;
  trash?: (projects: FoundProject[], onResult: (result: TrashResult) => void) => Promise<void>;
  gc?: (onLine: (line: string) => void) => Promise<string>;
  nix?: boolean;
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
    trashProjects: (projects, _, onResult) => trash(projects, onResult),
    openFolder: async () => {},
    hasNix: () => nix,
    runGc: (onLine) => gc(onLine),
    configPath: () => ({ shown: "~/.config/dgc/config.toml", full: "/home/u/.config/dgc/config.toml" }),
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
  expect(listed(s)).toEqual([{ ...app, folder: "~/code" }]);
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
  expect(listed(s)).toEqual([]);
  s.undoRemove();
  expect(s.folders()).toEqual(saved.folders);
  expect(listed(s)).toEqual([{ ...app, folder: "~/a" }]);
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

test("setAllFolders changes all folders but the missing ones, not during a scan", async () => {
  const s = createStore(
    settingsWith(folder("~/a", true), folder("~/b", false), folder("/mnt/c", true)),
    fakeDisk({ missing: ["/mnt/c"] }),
  );
  await s.checkFolders();
  s.setAllFolders(false);
  expect(s.folders()).toEqual([folder("~/a", false), folder("~/b", false), folder("/mnt/c", true)]);
  s.setAllFolders(true);
  expect(s.toScan()).toEqual(["~/a", "~/b"]);
  const scanning = s.scan();
  s.setAllFolders(false);
  await scanning;
  expect(s.toScan()).toEqual(["~/a", "~/b"]);
});

test("setAllKinds changes all kinds in the list, and keeps the saved state of others", async () => {
  const s = createStore({ ...DEFAULT_SETTINGS, kinds: { go: false, node: false } }, fakeDisk());
  await s.loadKinds();
  s.setAllKinds(true);
  expect([...s.kinds()]).toEqual([rust, node]);
  s.setAllKinds(false);
  expect(s.toSettings().kinds).toEqual({ go: false, rust: false, node: false });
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
  expect(listed(s)).toEqual([{ ...app, folder: "~/code" }]);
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
  expect(listed(s)).toEqual([]);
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
  expect(listed(s)).toEqual([{ ...app, folder: "~/a" }]);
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
  expect(listed(s)).toEqual([{ ...app, folder: "~/code" }]);
  s.setFolderSelected("~/code", false);
  expect(listed(s)).toEqual([{ ...app, folder: "~" }]);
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

test("withMoved takes the moved outputs and their bytes from a project", () => {
  const a = {
    ...found("~/a", "node", 0),
    outputs: [
      { path: "~/a/x", bytes: 3, root: NOT },
      { path: "~/a/y", bytes: 5, root: NOT },
    ],
    bytes: 8,
  };
  const b = found("~/b", "rust", 20);
  const after = withMoved(withProjects(new Map(), [a, b]), projectKey(a), ["~/a/x"]);
  expect(after.get(projectKey(a))).toMatchObject({ outputs: [{ path: "~/a/y" }], bytes: 5 });
  expect(after.get(projectKey(b))?.bytes).toBe(20);
});

test("markOf: partial if some folders moved, failed if none; with the reasons", () => {
  expect(markOf([{ state: "removed" }])).toBe(null);
  expect(markOf([{ state: "removed" }, { state: "failed", reason: "x" }])).toEqual({ of: "partial", reasons: ["x"] });
  expect(markOf([{ state: "partial", outputs: [null, "y"] }])).toEqual({ of: "partial", reasons: ["y"] });
  expect(markOf([{ state: "partial", outputs: ["y", "z"] }])).toEqual({ of: "failed", reasons: ["y", "z"] });
});

test("a filter narrows a compact row: it shows and trashes only the projects that pass", async () => {
  const app = found("~/code/app", "rust", 600e6);
  const env = found("~/code/app/env", "node", 1e6);
  const sent: string[] = [];
  const s = createStore(
    settingsWith(folder("~/code", true)),
    fakeDisk({
      scans: { "~/code": { projects: [app, env], unreadable: [] } },
      trash: async (projects, onResult) => {
        sent.push(...projects.map((p) => p.path));
        projects.forEach(() => onResult({ state: "removed" }));
      },
    }),
  );
  await s.loadKinds();
  await s.scan();
  s.setAllSelected(true);
  s.setFilters({ minMB: 500 });
  expect(s.visible().map((r) => [r.path, r.kinds, r.bytes])).toEqual([["~/code/app", ["Rust"], 600e6]]);
  await s.trash(s.visible());
  expect(sent).toEqual(["~/code/app"]);
  expect([...s.selection()]).toEqual([projectKey(env)]);
});

test("the bars count only the selected projects in the list", async () => {
  const app = found("~/code/app", "rust", 600e6);
  const web = found("~/code/web", "node", 1e6);
  const s = createStore(
    settingsWith(folder("~/code", true)),
    fakeDisk({ scans: { "~/code": { projects: [app, web], unreadable: [] } } }),
  );
  await s.loadKinds();
  await s.scan();
  s.setAllSelected(true);
  s.setFilters({ minMB: 500 });
  expect(s.totals().map((t) => [t.kind.id, t.selected])).toEqual([
    ["rust", 600e6],
    ["node", 0],
  ]);
  expect(s.folderParts("~/code").map((p) => p.selected)).toEqual([600e6, 0]);
  s.pressKind(rust, false);
  s.clearFilters();
  expect(s.totals().map((t) => t.selected)).toEqual([600e6, 0]);
});

test("a trash applies each result as it comes and keeps a failed project selected, with its mark", async () => {
  const a = found("~/code/a", "rust", 10);
  const b = found("~/code/b", "rust", 20);
  let s: Store | undefined;
  const disk = fakeDisk({
    scans: { "~/code": { projects: [a, b], unreadable: [] } },
    trash: async (_, onResult) => {
      const rowOf = (path: string) => s?.visible().find((r) => r.path === path);
      const first = rowOf("~/code/b");
      expect(first && s?.isTrashing(first)).toBe(true);
      onResult({ state: "removed" });
      expect(rowOf("~/code/b")?.bytes).toBe(0);
      const done = rowOf("~/code/b");
      expect(done && s?.isTrashing(done)).toBe(false);
      onResult({ state: "partial", outputs: ["a link"] });
    },
  });
  s = createStore(settingsWith(folder("~/code", true)), disk);
  await s.loadKinds();
  await s.scan();
  s.setAllSelected(true);
  await s.trash(s.visible());
  expect(s.trashing()).toBe(false);
  const [first, second] = s.visible();
  if (!first || !second) throw new Error("two rows");
  expect([first.path, first.bytes, second.path, second.bytes]).toEqual(["~/code/a", 10, "~/code/b", 0]);
  expect(s.rowMark(first)).toEqual({ of: "failed", reasons: ["a link"] });
  expect(s.note()).toMatchObject({ of: "trashed", trashed: { failed: 1, bytes: 20, links: 0 } });
  expect([first.empty, second.empty]).toEqual([false, true]);
  expect([...s.selection()]).toEqual([projectKey(a)]);
  await s.scan();
  expect(s.rowMark(first)).toBe(null);
});

test("a row's trash takes only that row; no selection change while it runs", async () => {
  const a = found("~/code/a", "rust", 10);
  const b = found("~/code/b", "rust", 20);
  const sent: string[] = [];
  let s: Store | undefined;
  const disk = fakeDisk({
    scans: { "~/code": { projects: [a, b], unreadable: [] } },
    trash: async (projects, onResult) => {
      sent.push(...projects.map((p) => p.path));
      s?.setAllSelected(false);
      projects.forEach(() => onResult({ state: "removed" }));
    },
  });
  s = createStore(settingsWith(folder("~/code", true)), disk);
  await s.loadKinds();
  await s.scan();
  s.setAllSelected(true);
  const row = s.visible().find((r) => r.path === "~/code/a");
  if (!row) throw new Error("a row");
  await s.trash([row]);
  expect(sent).toEqual(["~/code/a"]);
  expect([...s.selection()]).toEqual([projectKey(b)]);
});

test("setAllSelected changes only the rows in the list, hidden ones keep their state; listCheck follows the rows", async () => {
  const a = found("~/code/a", "rust", 10);
  const b = found("~/code/b", "node", 20);
  const s = createStore(
    settingsWith(folder("~/code", true)),
    fakeDisk({ scans: { "~/code": { projects: [a, b], unreadable: [] } } }),
  );
  await s.loadKinds();
  await s.scan();
  s.setAllSelected(true);
  expect(s.listCheck()).toBe(true);
  const [first] = s.visible();
  if (!first) throw new Error("a row");
  s.setSelected(first, false);
  expect(s.listCheck()).toBe("mixed");
  s.setAllSelected(false);
  expect(s.listCheck()).toBe(false);
  expect(s.selection().size).toBe(0);
  s.pressKind(rust, false);
  s.setAllSelected(true);
  expect([...s.selection()]).toEqual([projectKey(a)]);
  s.pressKind(node, false);
  s.setAllSelected(true);
  expect([...s.selection()]).toEqual([projectKey(a), projectKey(b)]);
  s.setAllSelected(false);
  expect([...s.selection()]).toEqual([projectKey(a)]);
  s.pressKind(null, false);
  s.setAllSelected(false);
  expect(s.selection().size).toBe(0);
});

test("a compact row and the list are mixed while only a part of the row is selected", async () => {
  const app = found("~/code/app", "rust", 10);
  const env = found("~/code/app/env", "node", 20);
  const s = createStore(
    settingsWith(folder("~/code", true)),
    fakeDisk({ scans: { "~/code": { projects: [app, env], unreadable: [] } } }),
  );
  await s.loadKinds();
  await s.scan();
  const checks = () => [s.listCheck(), ...s.visible().map(s.rowCheck)];
  s.pressKind(rust, false);
  expect(checks()).toEqual([false, false]);
  s.setAllSelected(true);
  expect(checks()).toEqual([true, true]);
  s.pressKind(node, false);
  expect(checks()).toEqual([false, false]);
  s.pressKind(null, false);
  expect(checks()).toEqual(["mixed", "mixed"]);
});

test("a project without outputs is listed, but not counted and not selectable", async () => {
  const a = found("~/code/a", "rust", 10);
  const clean = { ...found("~/code/b", "node", 0), outputs: [] };
  const s = createStore(
    settingsWith(folder("~/code", true)),
    fakeDisk({ scans: { "~/code": { projects: [a, clean], unreadable: [] } } }),
  );
  await s.loadKinds();
  await s.scan();
  expect([s.all().count, s.listed().count]).toEqual([1, 1]);
  expect(s.selectable().map((r) => r.path)).toEqual(["~/code/a"]);
  s.setAllSelected(true);
  expect(s.listCheck()).toBe(true);
  expect([...s.selection()]).toEqual([projectKey(a)]);
  const row = s.visible().find((r) => r.path === "~/code/b");
  if (!row) throw new Error("a row");
  expect(row.empty).toBe(true);
});

/** A project with one Nix output: a root link, or a folder that holds roots. */
const nixProject = (path: string, root: Root): FoundProject => ({
  ...found(path, "rust", 0),
  outputs: [{ path: `${path}/${root.is === "link" ? "result" : ".direnv"}`, bytes: 0, root }],
});

/** Selects the row at `path` and trashes it. */
async function trashRow(s: Store, path: string) {
  const row = s.visible().find((r) => r.path === path);
  if (!row) throw new Error(`a row at ${path}`);
  s.setSelected(row, true);
  await s.trash([row]);
}

/** A scanned store with a Nix project `~/code/n` and a plain one `~/code/p`. */
async function nixStore(askGc: boolean | null, disk: Parameters<typeof fakeDisk>[0] = {}) {
  const scans = {
    "~/code": {
      projects: [
        nixProject("~/code/n", { is: "link" }),
        nixProject("~/code/d", { is: "holds" }),
        found("~/code/p", "rust", 10),
      ],
      unreadable: [],
    },
  };
  const s = createStore({ ...settingsWith(folder("~/code", true)), askGc }, fakeDisk({ scans, ...disk }));
  await s.loadKinds();
  await s.scan();
  return s;
}

test("a trash that moves Nix outputs asks for the GC; without a choice, only if Nix is found", async () => {
  for (const [askGc, nix, asks] of [
    [null, true, true],
    [null, false, false],
    [true, false, true],
    [false, true, false],
  ] as const) {
    const s = await nixStore(askGc, { nix });
    await trashRow(s, "~/code/p");
    expect(s.gc().state).toBe("idle");
    await trashRow(s, "~/code/n");
    expect(s.gc().state).toBe(asks ? "ask" : "idle");
    expect(s.note()?.of).toBe(asks ? "gc" : "trashed");
    expect(s.toSettings().askGc).toBe(askGc);
    if (asks) expect(s.gc()).toMatchObject({ trashed: { failed: 0, bytes: 0, links: 1 } });
  }
});

test("a trash with a failure does not ask for the GC", async () => {
  const s = await nixStore(true, {
    trash: async (projects, onResult) =>
      projects.forEach((p) =>
        onResult(p.path === "~/code/n" ? { state: "removed" } : { state: "failed", reason: "in Git" }),
      ),
  });
  s.setAllSelected(true);
  await s.trash(s.visible());
  expect(s.gc().state).toBe("idle");
  expect(s.note()).toMatchObject({ of: "trashed", trashed: { failed: 2, bytes: 0, links: 1 } });
});

test("Skip runs no GC", async () => {
  let runs = 0;
  const s = await nixStore(true, { gc: async () => `${++runs} store paths deleted` });
  await trashRow(s, "~/code/n");
  s.forgetNote();
  expect(s.gc().state).toBe("idle");
  expect(s.note()).toBe(null);
  expect(runs).toBe(0);
});

test("Run keeps the toast and runs the GC; a trash during it does not ask", async () => {
  const s = await nixStore(true, {
    gc: async (onLine) => {
      onLine("deleting '/nix/store/abc-x'");
      expect(s.gc()).toEqual({ state: "running", line: "deleting '/nix/store/abc-x'" });
      await trashRow(s, "~/code/d");
      expect(s.gc().state).toBe("running");
      return "1 store paths deleted, 6.00 MiB freed";
    },
  });
  await trashRow(s, "~/code/n");
  const id = s.note()?.id;
  s.noteAction();
  expect(s.note()?.id).toBe(id);
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(s.gc()).toEqual({ state: "ended", ok: true, line: "1 store paths deleted, 6.00 MiB freed" });
  expect(s.note()?.id).toBe(id);
});

test("a failed GC shows its error", async () => {
  const s = await nixStore(false, {
    gc: async () => {
      throw new Error("error: no access");
    },
  });
  await s.runGc();
  expect(s.gc()).toEqual({ state: "ended", ok: false, line: "error: no access" });
  expect(s.note()?.of).toBe("gc");
});
