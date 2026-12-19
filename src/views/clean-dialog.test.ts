import { expect, test } from "nsh/test";
import { type CleanResult, type Root, type Row, toKindId } from "../model";
import type { Clean } from "../store";
import { chosenOf } from "../store";
import { cleanTitle, movedNix, outputMark, pathIn, rowHint, rowMark, stepOf } from "./clean-dialog";

/** A row of `count` projects, each with one output (Nix only at `nixAt`): only their number counts here. */
const rowOf = (count: number, nixAt = -1): Row => ({
  key: "~/w",
  name: "w",
  path: "~/w",
  kinds: [],
  bytes: 0,
  lastBuild: null,
  git: false,
  empty: false,
  projects: Array.from({ length: count }, (_, i) => {
    const root: Root = i === nixAt ? { is: "link", target: "/nix/store/x", targetBytes: 10 } : { is: "not" };
    return {
      path: `~/w/${i}`,
      kind: toKindId("rust"),
      bytes: 0,
      lastBuild: null,
      outputs: [{ path: `~/w/${i}/target`, bytes: 0, root }],
      git: false,
      folder: "~",
    };
  }),
});

test("pathIn gives a path inside its parent", () => {
  expect(pathIn("~/w", "~/w/target")).toBe("target");
  expect(pathIn("~/w", "~/w/crates/m/target")).toBe("crates/m/target");
  expect(pathIn("~/w", "~/wx/target")).toBe("~/wx/target");
});

test("outputMark: each output in the trash or failed; all kept if the project failed", () => {
  const someFailed: CleanResult = { state: "partial", outputs: [null, "x", null] };
  expect([0, 1, 2].map((i) => outputMark(someFailed, i))).toEqual(["removed", "failed", "removed"]);
  const projectFailed: CleanResult = { state: "failed", reason: "x" };
  expect(outputMark(projectFailed, 0)).toBe("kept");
  expect(outputMark({ state: "removed" }, 0)).toBe("removed");
  expect(outputMark({ state: "waiting" }, 0)).toBe(null);
});

test("stepOf: a result, the next one running, the rest waiting, or skipped at the end", () => {
  const failed: CleanResult = { state: "failed", reason: "a link" };
  const running: Clean = { state: "running", rows: [rowOf(3)], unchecked: new Set(), results: [failed] };
  expect([0, 1, 2].map((i) => stepOf(running, i).state)).toEqual(["failed", "running", "waiting"]);
  const done: Clean = { state: "done", rows: [rowOf(3)], unchecked: new Set(), results: [failed] };
  expect([0, 1, 2].map((i) => stepOf(done, i).state)).toEqual(["failed", "skipped", "skipped"]);
});

test("movedNix: only a Nix output in the trash asks for a GC", () => {
  const rows = [rowOf(2, 1)];
  const unchecked = new Set<string>();
  const chosen = chosenOf(rows, unchecked);
  const failed: CleanResult = { state: "failed", reason: "x" };
  const removed: CleanResult = { state: "removed" };
  expect(movedNix({ state: "done", rows, unchecked, results: [removed, failed] }, chosen)).toBe(false);
  expect(movedNix({ state: "done", rows, unchecked, results: [failed, removed] }, chosen)).toBe(true);
});

test("cleanTitle counts the projects with a checked output while the clean runs", () => {
  const rows = [rowOf(2), rowOf(1)];
  const unchecked = new Set(["~/w/1/target"]);
  expect(cleanTitle({ state: "confirming", rows, unchecked }, "2 projects")).toBe("Clean 2 projects");
  expect(cleanTitle({ state: "running", rows, unchecked, results: [] }, "")).toBe("Cleaning 1 of 2");
  expect(cleanTitle({ state: "stopping", rows, unchecked, results: [{ state: "removed" }] }, "")).toBe(
    "Cleaning 2 of 2",
  );
  expect(cleanTitle({ state: "done", rows, unchecked, results: [] }, "")).toBe("Done");
});

test("rowMark: a check only if all are removed; partial if some moved and some failed", () => {
  const removed: CleanResult = { state: "removed" };
  const failed: CleanResult = { state: "failed", reason: "x" };
  expect(rowMark([removed, removed])).toBe("removed");
  expect(rowMark([removed, { state: "running" }])).toBe("running");
  expect(rowMark([removed, failed])).toBe("partial");
  expect(rowMark([{ state: "partial", outputs: [null, "x"] }])).toBe("partial");
  expect(rowMark([failed, { state: "partial", outputs: ["x"] }])).toBe("failed");
  expect(rowMark([removed, { state: "skipped" }])).toBe(null);
  expect(rowMark([{ state: "waiting" }])).toBe(null);
});

test("rowHint: the reasons of failed projects, else that not all folders moved", () => {
  expect(
    rowHint([
      { state: "failed", reason: "a" },
      { state: "failed", reason: "b" },
    ]),
  ).toBe("a\nb");
  expect(rowHint([{ state: "partial", outputs: [null, "x"] }])).toBe("Not all folders moved");
});
