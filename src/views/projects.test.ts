import { expect, test } from "nsh/test";
import { trashLabel, projectsTitle } from "./projects";

test("projectsTitle shows the selection only if there is one", () => {
  expect(projectsTitle(0, 7)).toBe("7 projects");
  expect(projectsTitle(1, 7)).toBe("1 of 7 projects");
  expect(projectsTitle(1, 1)).toBe("1 of 1 project");
});

test("trashLabel shows the size only with a selection", () => {
  expect(trashLabel(0, 0, 0)).toBeUndefined();
  expect(trashLabel(1, 0, 0)).toBe("0 B");
  expect(trashLabel(1, 0, 2)).toBe("2 links");
  expect(trashLabel(2, 1.2e9, 1)).toBe("1.2 GB");
});
