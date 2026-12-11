import { expect, test } from "nsh/test";
import { countProjects, folderParts, grandTotal, kindTotals, listRows, partsBytes, rowsOfKinds, scanResults, sumBytes } from "./calc";
import { KINDS, type KindId, type Project, projectKey, type ScanFolder } from "./model";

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

test("partsBytes sums the parts of a folder bar", () => {
  expect(partsBytes(folderParts(rows, "~/a", kinds, selection))).toBe(60);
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
