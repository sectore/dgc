import { expect, test } from "nsh/test";
import { type Kind, toKindId } from "../model";
import { headline, headlineKinds, isToggle } from "./total";

const KINDS: Kind[] = [
  { id: toKindId("rust"), name: "Rust" },
  { id: toKindId("node"), name: "Node" },
  { id: toKindId("nix-roots"), name: "Nix roots" },
];
const totals = KINDS.map((kind) => ({ kind, bytes: kind.id.length, selected: 0, count: 0 }));
const only = (...ids: string[]) => new Set(ids.map(toKindId));

// Bytes: rust 4, node 4, nix-roots 9.
test("headline sums all kinds, one kind or several", () => {
  expect(headline(totals, only())).toBe(17);
  expect(headline(totals, only("rust"))).toBe(4);
  expect(headline(totals, only("rust", "nix-roots"))).toBe(13);
});

test("headlineKinds names all kinds, one kind or their number", () => {
  expect(headlineKinds(totals, only())).toBe("all kinds");
  expect(headlineKinds(totals, only("rust"))).toBe("Rust");
  expect(headlineKinds(totals, only("rust", "nix-roots"))).toBe("2 kinds");
});

test("isToggle takes Cmd on macOS, else Ctrl", () => {
  const keys = { control: true, platform: false, alt: false, shift: false, altGraph: false };
  expect(isToggle(keys, "linux")).toBe(true);
  expect(isToggle(keys, "macos")).toBe(false);
});
