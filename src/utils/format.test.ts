import { expect, test } from "nsh/test";
import { formatBytes, formatShare, projectCount, shareText } from "./format";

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

test("projectCount has a singular", () => {
  expect(projectCount(1)).toBe("1 project");
  expect(projectCount(3)).toBe("3 projects");
});

test("shareText names both sizes", () => {
  expect(shareText(27.3e9, 52.5e9, "total")).toBe("27.3 GB of 52.5 GB total");
});
