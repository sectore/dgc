import { expect, test } from "nsh/test";
import { type Kind, toKindId } from "../model";
import { headline, isToggle } from "./total";

const KINDS: Kind[] = [
  { id: toKindId("rust"), name: "Rust" },
  { id: toKindId("node"), name: "Node" },
  { id: toKindId("nix-roots"), name: "Nix roots" },
];
const totals = KINDS.map((kind) => ({ kind, bytes: kind.id.length, selected: 0, count: 0 }));
const only = (...ids: string[]) => new Set(ids.map(toKindId));

// Bytes: rust 4, node 4, nix-roots 9.
test("headline shows Total, one kind or several", () => {
  expect(headline(totals, only())).toEqual({ bytes: 17, label: "Total" });
  expect(headline(totals, only("rust"))).toEqual({ bytes: 4, label: "Rust" });
  expect(headline(totals, only("rust", "nix-roots"))).toEqual({ bytes: 13, label: "2 kinds" });
});

test("isToggle takes Cmd on macOS, else Ctrl", () => {
  const keys = { control: true, platform: false, alt: false, shift: false, altGraph: false };
  expect(isToggle(keys, "linux")).toBe(true);
  expect(isToggle(keys, "macos")).toBe(false);
});
