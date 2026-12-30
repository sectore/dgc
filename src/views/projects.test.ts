import { expect, test } from "nsh/test";
import { trashLabel } from "./projects";

test("trashLabel shows the size only with a selection", () => {
  expect(trashLabel(0, 0, 0)).toBeUndefined();
  expect(trashLabel(1, 0, 0)).toBe("0 B");
  expect(trashLabel(1, 0, 2)).toBe("2 links");
  expect(trashLabel(2, 1.2e9, 1)).toBe("1.2 GB");
});
