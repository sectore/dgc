import { expect, test } from "nsh/test";
import type { Row } from "../model";
import { DEFAULT_SORT, emptyText, nextSort, sortRows, toSort } from "./projects-table";

const p = (name: string, bytes: number, lastBuild: number | null, kinds = ["Rust"]): Row => ({
  key: name,
  name,
  path: `~/${name}`,
  kinds,
  bytes,
  lastBuild,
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

test("emptyText says scanning, no folders, not scanned yet, nothing to clean, or none found", () => {
  expect(emptyText(true, 1, null, false)).toBe("Scanning…");
  expect(emptyText(true, 1, 1000, false)).toBe("Scanning…");
  expect(emptyText(false, 0, 1000, false)).toBe("No folders to scan");
  expect(emptyText(false, 1, null, false)).toBe("Not scanned yet");
  expect(emptyText(false, 1, 1000, true)).toBe("Nothing to clean");
  expect(emptyText(false, 1, 1000, false)).toBe("No projects found");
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
  expect(toSort("select", "ascending")).toBe(undefined);
  expect(toSort("bytes", "descending")?.key).toBe("bytes");
});

test("a press on a title cycles ascending, descending, unsorted", () => {
  const asc = nextSort(undefined, "name");
  expect(asc?.direction).toBe("ascending");
  const desc = nextSort(asc, "name");
  expect(desc?.direction).toBe("descending");
  expect(nextSort(desc, "name")).toBe(undefined);
  expect(nextSort(desc, "kind")?.direction).toBe("ascending");
  expect(nextSort(desc, "select")).toBe(desc);
});
