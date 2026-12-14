import { expect, test } from "nsh/test";
import { type Project, toKindId } from "../model";
import { DEFAULT_SORT, nextSort, sortProjects, toSort } from "./projects-table";

const p = (name: string, bytes: number, created: string | null): Project => ({
  name,
  path: `~/${name}`,
  folder: "~",
  kind: toKindId("rust"),
  bytes,
  created,
  lastBuild: "2026-01-01",
});

const list = [p("b", 2, "2025-01-01"), p("a", 3, null), p("c", 1, "2024-01-01")];
const names = (l: Project[]) => l.map((x) => x.name).join("");

test("the default sort is largest first", () => {
  expect(DEFAULT_SORT.direction).toBe("descending");
  expect(names(sortProjects(list))).toBe("abc");
});

test("sorts by text, both ways", () => {
  expect(names(sortProjects(list, { key: "name", direction: "ascending" }))).toBe("abc");
  expect(names(sortProjects(list, { key: "name", direction: "descending" }))).toBe("cba");
});

test("a missing date counts as the oldest", () => {
  expect(names(sortProjects(list, { key: "created", direction: "ascending" }))).toBe("acb");
});

test("does not change its input", () => {
  sortProjects(list, { key: "name", direction: "ascending" });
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
