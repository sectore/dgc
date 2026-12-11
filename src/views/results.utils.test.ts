import { expect, test } from "nsh/test";
import { KINDS } from "../model";
import { headlineTotal, projectsTitle } from "./results.utils";

const totals = KINDS.map((kind) => ({ kind, bytes: 0, selected: 0, count: 0 }));

test("headlineTotal prefers the kind under the mouse to the filtered one", () => {
  expect(headlineTotal(totals, null, null)).toBe(undefined);
  expect(headlineTotal(totals, "node", null)?.kind.id).toBe("node");
  expect(headlineTotal(totals, "node", 0)?.kind.id).toBe("rust");
});

test("projectsTitle shows the selection only if there is one", () => {
  expect(projectsTitle(0, 7)).toBe("7 projects");
  expect(projectsTitle(1, 7)).toBe("1 of 7 projects");
  expect(projectsTitle(1, 1)).toBe("1 of 1 project");
});
