import { expect, test } from "nsh/test";
import { toKindId } from "./model";
import { barShadow, formatBytes, formatTime, kindName, projectCount, selectedCount, sumBytes } from "./utils";

test("formatBytes uses decimal units with one decimal", () => {
  expect(formatBytes(0)).toBe("0 B");
  expect(formatBytes(999)).toBe("999 B");
  expect(formatBytes(1000)).toBe("1.0 kB");
  expect(formatBytes(21.7e9)).toBe("21.7 GB");
});

test("formatBytes moves to the next unit instead of rounding to 1000", () => {
  expect(formatBytes(999_949)).toBe("999.9 kB");
  expect(formatBytes(999_999)).toBe("1.0 MB");
});

test("formatTime gives the local date, and the time if asked", () => {
  const ms = new Date(2026, 11, 1, 8, 5).getTime();
  expect(formatTime(ms)).toBe("2026-12-01");
  expect(formatTime(ms, true)).toBe("2026-12-01 08:05");
});

test("projectCount has a singular", () => {
  expect(projectCount(1)).toBe("1 project");
  expect(projectCount(3)).toBe("3 projects");
});

test("selectedCount names the total, and the selected ones unless all are", () => {
  expect(selectedCount(5, 5, "folder")).toBe("5 folders");
  expect(selectedCount(2, 5, "folder")).toBe("2 of 5 folders");
  expect(selectedCount(1, 1, "folder")).toBe("1 folder");
  expect(selectedCount(0, 1, "folder")).toBe("0 of 1 folder");
});

test("sumBytes adds the bytes of all items", () => {
  expect(sumBytes([])).toBe(0);
  expect(sumBytes([{ bytes: 1 }, { bytes: 2 }])).toBe(3);
});

test("kindName gives the display name of a kind", () => {
  const kinds = [{ id: toKindId("rust"), name: "Rust" }];
  expect(kindName(kinds, toKindId("rust"))).toBe("Rust");
  expect(kindName(kinds, toKindId("go"))).toBe("go");
});

test("barShadow casts up from the footer and down from the title bar", () => {
  expect(barShadow("up")).toContain("0 -2px");
  expect(barShadow("down")).toContain("0 2px");
});
