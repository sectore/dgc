// Step 1: the layout with static sample data (`src/model.ts`).
import { expect, open, test } from "nsh/test";

test("shows folders, kinds, totals and projects", async () => {
  const app = await open("./App.tsx");
  const texts = app.texts();
  expect(texts).toContain("Folders");
  expect(texts).toContain("v0.1.0");
  await app.press("label:Rescan");
  expect(texts).toContain("9 projects");
  expect(texts).toContain("billing");
  expect(texts).toContain("docs-site");
});

test("a removed folder hides its projects", async () => {
  const app = await open("./App.tsx");
  await app.press("label:Remove ~/work");
  const texts = app.texts();
  expect(texts).not.toContain("~/work");
  expect(texts).not.toContain("billing");
  expect(texts).toContain("docs-site");
});

test("Clean shows only with a selection, with its size", async () => {
  const app = await open("./App.tsx");
  expect(app.texts().some((t) => t.startsWith("Clean"))).toBe(false);
  await app.press("label:Select billing (Rust)");
  const texts = app.texts();
  expect(texts).toContain("Clean 21.7 GB");
  expect(texts).toContain("1 of 9 projects");
});

test("folder bars show their share of the total", async () => {
  const app = await open("./App.tsx");
  const texts = app.texts();
  expect(texts).toContain("52%");
  expect(texts).toContain("48%");
  expect(texts).toContain("1%");
});

test("a missing folder shows its path, without a warning text", async () => {
  const app = await open("./App.tsx");
  const texts = app.texts();
  expect(texts).toContain("/mnt/old-disk/src");
  expect(texts).not.toContain("Folder not found");
});

test("a press on a bar segment selects its kind", async () => {
  const app = await open("./App.tsx");
  await app.press("label:Show Rust");
  expect(app.texts()).toContain("Rust 44.7 GB");
  expect(app.texts()).toContain("4 projects");
});

test("Clean counts only selected projects in the list", async () => {
  const app = await open("./App.tsx");
  const clean = () => app.texts().filter((t) => t.startsWith("Clean"));
  await app.press("label:Select billing (Rust)");
  await app.press("label:Show Node");
  expect(clean()).toEqual([]);
  await app.press("label:Show Rust");
  expect(clean()).toEqual(["Clean 21.7 GB"]);
});
