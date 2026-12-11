import { expect, test } from "nsh/test";
import { sumBytes } from "./bytes";

test("sumBytes adds the bytes of all items", () => {
  expect(sumBytes([])).toBe(0);
  expect(sumBytes([{ bytes: 1 }, { bytes: 2 }])).toBe(3);
});
