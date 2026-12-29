import { expect, test } from "nsh/test";
import type { Row } from "../model";
import { DEFAULT_SORT, emptyText, nextSort, sortRows, toSort } from "./projects-table";

const p = (name: string, bytes: number, lastBuild: number | null, kinds = ["Rust"], git = false): Row => ({
  key: name,
  name,
  path: `~/${name}`,
  kinds,
  bytes,
  lastBuild,
  git,
  empty: bytes === 0,
  projects: [],
});

const list = [p("b", 2, 2000), p("a", 3, null), p("c", 1, 1000)];
const names = (l: Row[]) => l.map((x) => x.name).join("");

test("the default sort is largest first", () => {
  expect(DEFAULT_SORT.direction).toBe("descending");
  expect(names(sortRows(list))).toBe("abc");
});

test("sorts by text, both ways", () => {
  expect(names(sortRows(list, { key: "name", direction: "ascending" }))).toBe("abc");
  expect(names(sortRows(list, { key: "name", direction: "descending" }))).toBe("cba");
});

test("a missing date counts as the oldest", () => {
  expect(names(sortRows(list, { key: "lastBuild", direction: "ascending" }))).toBe("acb");
});

test("sorts by the number of kinds; names A to Z in both directions", () => {
  const kinds = [
    p("a", 0, null, ["Rust"]),
    p("b", 0, null, ["Python", "Rust"]),
    p("c", 0, null, ["Node"]),
    p("d", 0, null, ["Node", "Rust"]),
  ];
  expect(names(sortRows(kinds, { key: "kind", direction: "ascending" }))).toBe("cadb");
  expect(names(sortRows(kinds, { key: "kind", direction: "descending" }))).toBe("dbca");
});

test("git and selection: checked first ascending, largest first in a group, in both directions", () => {
  const rows = [p("a", 1, null, [], true), p("b", 3, null), p("c", 2, null, [], true), p("d", 4, null)];
  expect(names(sortRows(rows, { key: "git", direction: "ascending" }))).toBe("cadb");
  expect(names(sortRows(rows, { key: "git", direction: "descending" }))).toBe("dbca");
  const picked = new Set(["a", "c"]);
  expect(names(sortRows(rows, { key: "select", direction: "ascending", picked }))).toBe("cadb");
});

test("the selection sort keeps the rows picked at the press", () => {
  const picked = new Set(["a"]);
  const asc = nextSort(undefined, "select", picked);
  expect(asc?.key === "select" && asc.picked).toBe(picked);
  // A checkbox press later changes the selection, not the sort; the next press takes it again.
  const now = new Set(["b"]);
  const desc = nextSort(asc, "select", now);
  expect(desc?.key === "select" && desc.picked).toBe(now);
});

test("emptyText gives the first reason that applies", () => {
  const found = { scanning: false, folders: 2, kinds: 1, toScan: 1, lastScan: 1000, hidden: null };
  expect(emptyText({ ...found, scanning: true, hidden: "filtered" })).toBe("Scanning…");
  expect(emptyText({ ...found, folders: 0, kinds: 0, toScan: 0 })).toBe("No folders added");
  expect(emptyText({ ...found, kinds: 0, toScan: 0 })).toBe("No kinds defined");
  expect(emptyText({ ...found, toScan: 0 })).toBe("No folders to scan");
  expect(emptyText({ ...found, lastScan: null })).toBe("Not scanned yet");
  expect(emptyText({ ...found, hidden: "empty" })).toBe("Nothing to clean");
  expect(emptyText({ ...found, hidden: "filtered" })).toBe("No match");
  expect(emptyText(found)).toBe("No projects found");
});

test("empty rows come last in any sort", () => {
  const withEmpty = [p("e", 0, 3000), ...list];
  expect(names(sortRows(withEmpty, { key: "bytes", direction: "ascending" }))).toBe("cbae");
  expect(names(sortRows(withEmpty, { key: "lastBuild", direction: "descending" }))).toBe("bcae");
  expect(names(sortRows(withEmpty, { key: "name", direction: "ascending" }))).toBe("abce");
});

test("does not change its input", () => {
  sortRows(list, { key: "name", direction: "ascending" });
  expect(names(list)).toBe("bac");
});

test("toSort ignores columns that do not sort", () => {
  expect(toSort("path", "ascending")).toBe(undefined);
  expect(toSort("bytes", "descending")?.key).toBe("bytes");
  expect(toSort("select", "ascending")?.key).toBe("select");
});

test("a press on a title cycles ascending, descending, unsorted", () => {
  const asc = nextSort(undefined, "name");
  expect(asc?.direction).toBe("ascending");
  const desc = nextSort(asc, "name");
  expect(desc?.direction).toBe("descending");
  expect(nextSort(desc, "name")).toBe(undefined);
  expect(nextSort(desc, "kind")?.direction).toBe("ascending");
  expect(nextSort(desc, "path")).toBe(desc);
});
