import { expect, test } from "nsh/test";
import { type KindId, KINDS } from "../model";
import { headline, isToggle, projectsTitle } from "./results.utils";

const totals = KINDS.map((kind) => ({ kind, bytes: kind.id.length, selected: 0, count: 0 }));
const only = (...ids: KindId[]) => new Set<KindId>(ids);

// Bytes: rust 4, node 4, nix-roots 9.
test("headline shows Total, one kind or several", () => {
  expect(headline(totals, only(), null)).toEqual({ bytes: 17, label: "Total" });
  expect(headline(totals, only("rust"), null)).toEqual({ bytes: 4, label: "Rust" });
  expect(headline(totals, only("rust", "nix-roots"), null)).toEqual({ bytes: 13, label: "2 kinds" });
});

test("headline prefers the kind under the mouse", () => {
  expect(headline(totals, only("rust", "node"), 2)).toEqual({ bytes: 9, label: "Nix roots" });
});

test("isToggle takes Cmd on macOS, else Ctrl", () => {
  const keys = { control: true, platform: false, alt: false, shift: false, altGraph: false };
  expect(isToggle(keys, "linux")).toBe(true);
  expect(isToggle(keys, "macos")).toBe(false);
});

test("projectsTitle shows the selection only if there is one", () => {
  expect(projectsTitle(0, 7)).toBe("7 projects");
  expect(projectsTitle(1, 7)).toBe("1 of 7 projects");
  expect(projectsTitle(1, 1)).toBe("1 of 1 project");
});
