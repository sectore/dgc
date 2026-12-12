import { expect, test } from "nsh/test";
import { projectsTitle } from "./projects";

test("projectsTitle shows the selection only if there is one", () => {
  expect(projectsTitle(0, 7)).toBe("7 projects");
  expect(projectsTitle(1, 7)).toBe("1 of 7 projects");
  expect(projectsTitle(1, 1)).toBe("1 of 1 project");
});
