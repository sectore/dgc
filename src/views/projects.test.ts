import { expect, test } from "nsh/test";
import { cleanLabel, projectsTitle } from "./projects";

test("projectsTitle shows the selection only if there is one", () => {
  expect(projectsTitle(0, 7)).toBe("7 projects");
  expect(projectsTitle(1, 7)).toBe("1 of 7 projects");
  expect(projectsTitle(1, 1)).toBe("1 of 1 project");
});

test("cleanLabel shows the size only with a selection", () => {
  expect(cleanLabel(0, 0, 0)).toBe("Clean");
  expect(cleanLabel(1, 0, 0)).toBe("Clean 0 B");
  expect(cleanLabel(1, 0, 2)).toBe("Clean 2 links");
  expect(cleanLabel(2, 1.2e9, 1)).toBe("Clean 1.2 GB");
});
