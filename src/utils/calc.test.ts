import { expect, test } from "nsh/test";
import {
  countProjects,
  filterAfter,
  folderParts,
  grandTotal,
  kindName,
  kindTotals,
  listRows,
  rowsOfKinds,
  scaleName,
  scanResults,
  shownKinds,
  withFolderSelected,
  withMember,
  withoutFolder,
  withoutKind,
} from "./calc";
import { sumBytes } from "./bytes";
import { KINDS, type KindId, type Project, projectKey, type ScanFolder } from "../model";

const row = (path: string, folder: string, kind: KindId, bytes: number): Project => ({
  name: path,
  path,
  folder,
  kind,
  bytes,
  created: null,
  lastBuild: "2026-01-01",
});

const appRust = row("~/a/app", "~/a", "rust", 10);
const appNode = row("~/a/app", "~/a", "node", 30);
const lib = row("~/a/lib", "~/a", "rust", 20);
const site = row("~/b/site", "~/b", "node", 40);
const rows = [appRust, appNode, lib, site];

const folder = (path: string, selected: boolean): ScanFolder => ({ path, selected, home: false, missing: false });
const kinds = KINDS.filter((k) => k.id !== "nix-roots");
const selection = new Set([projectKey(appRust), projectKey(site)]);

test("scanResults keeps selected folders and kinds only", () => {
  const folders = [folder("~/a", true), folder("~/b", false)];
  expect(scanResults(rows, folders, new Set<KindId>(["rust", "node"]))).toEqual([appRust, appNode, lib]);
  expect(scanResults(rows, folders, new Set<KindId>(["node"]))).toEqual([appNode]);
});

test("listRows filters by kind and sorts largest first", () => {
  expect(listRows(rows, null)).toEqual([site, appNode, lib, appRust]);
  expect(listRows(rows, "rust")).toEqual([lib, appRust]);
  expect(rows).toEqual([appRust, appNode, lib, site]);
});

test("countProjects counts folders, not rows", () => {
  expect(countProjects(rows)).toBe(3);
  expect(countProjects([])).toBe(0);
});

test("kindTotals sums bytes, rows and selected bytes per kind", () => {
  const totals = kindTotals(rows, kinds, null, selection);
  expect(totals.map((t) => [t.kind.id, t.bytes, t.count, t.selected])).toEqual([
    ["rust", 30, 2, 10],
    ["node", 70, 2, 40],
  ]);
});

test("kindTotals does not count selected rows that the filter hides", () => {
  const totals = kindTotals(rows, kinds, "rust", selection);
  expect(totals.map((t) => t.selected)).toEqual([10, 0]);
  expect(totals.map((t) => t.bytes)).toEqual([30, 70]);
});

test("grandTotal counts projects once and sums the kinds", () => {
  const total = grandTotal(rows, kindTotals(rows, kinds, null, selection));
  expect(total).toEqual({ bytes: 100, count: 3, selected: 50 });
});

test("folderParts has one part per kind, also for an empty one", () => {
  expect(folderParts(rows, "~/a", kinds, selection)).toEqual([
    { bytes: 30, selected: 10 },
    { bytes: 30, selected: 0 },
  ]);
  expect(folderParts(rows, "~/b", kinds, selection)).toEqual([
    { bytes: 0, selected: 0 },
    { bytes: 40, selected: 40 },
  ]);
});

test("rowsOfKinds gives the rows for the folder bar scale", () => {
  expect(sumBytes(rowsOfKinds(rows, kinds))).toBe(100);
  expect(sumBytes(rowsOfKinds(rows, kinds.slice(0, 1)))).toBe(30);
});

test("shownKinds and scaleName follow the filter", () => {
  expect(shownKinds(kinds, null)).toEqual(kinds);
  expect(shownKinds(kinds, "node").map((k) => k.id)).toEqual(["node"]);
  expect(scaleName(null)).toBe("total");
  expect(scaleName("nix-roots")).toBe(kindName("nix-roots"));
});

test("filterAfter ends a filter on a deselected kind only", () => {
  expect(filterAfter("rust", "rust", false)).toBe(null);
  expect(filterAfter("rust", "node", false)).toBe("rust");
  expect(filterAfter(null, "rust", true)).toBe(null);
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

test("withoutFolder never removes the home folder", () => {
  const home = { ...folder("~", true), home: true };
  const folders = [home, folder("~/a", true)];
  expect(withoutFolder(folders, "~/a")).toEqual([home]);
  expect(withoutFolder(folders, "~")).toEqual(folders);
});

test("withoutKind removes one kind", () => {
  expect(withoutKind(kinds, "rust").map((k) => k.id)).toEqual(["node"]);
});
