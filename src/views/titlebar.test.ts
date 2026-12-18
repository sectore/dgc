import { expect, test } from "nsh/test";
import { frame } from "./titlebar";

const cell = (index: number, ch: string) => ({ index, ch, bold: false });
const from = [cell(0, "A"), cell(1, "B")];
const to = [cell(0, "X"), cell(1, " "), cell(2, "Z")];
const text = (cells: { ch: string }[]) => cells.map((c) => c.ch).join("");

test("frame keeps the old chars before the start", () => {
  expect(text(frame(from, to, [2, 2, 2], 0))).toBe("AB");
});

test("frame shows random letters, a space stays", () => {
  expect(text(frame(from, to, [0, 0, 0], 1, () => 0))).toBe("A A");
});

test("frame shows the end chars, a shorter end drops chars", () => {
  expect(text(frame(from, to, [0, 0, 0], 99))).toBe("X Z");
  expect(text(frame(to, from, [0, 0, 0], 99))).toBe("AB");
});
