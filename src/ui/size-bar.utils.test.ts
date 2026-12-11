import { expect, test } from "nsh/test";
import { isLit, percent, segments } from "./size-bar.utils";

test("percent stays between 0% and 100%", () => {
  expect(percent(1, 4)).toBe("25%");
  expect(percent(5, 4)).toBe("100%");
  expect(percent(1, 0)).toBe("0%");
});

test("segments drops empty parts and keeps the index", () => {
  expect(segments([{ bytes: 0 }, { bytes: 2, selected: 1 }])).toEqual([{ bytes: 2, selected: 1, index: 1 }]);
});

test("isLit lights only the active segments", () => {
  const shown = [{ index: 0 }, { index: 2 }, { index: 3 }];
  expect(isLit(shown, 0, [0])).toBe(true);
  expect(isLit(shown, 2, [0])).toBe(false);
  expect(isLit(shown, 2, [0, 2])).toBe(true);
  expect(isLit(shown, 3, [0, 2])).toBe(false);
});

test("isLit lights all without an active segment, and in a track", () => {
  const shown = [{ index: 0 }, { index: 2 }];
  expect(isLit(shown, 0, [])).toBe(true);
  expect(isLit(shown, 0, [1])).toBe(true);
  expect(isLit(shown, 2, [0], true)).toBe(true);
});
