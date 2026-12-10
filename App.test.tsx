// Step 1: the layout with static sample data (`src/model.ts`).
// `texts()` returns text as drawn: titles and buttons with the `uppercase` class are upper case.
import { expect, open, test } from "nsh/test";

// The default is an iOS phone (390x844): the right column would be outside the screen.
const openApp = () => open("./App.tsx", { platform: "linux", width: 1100, height: 760 });

test("a removed folder hides its projects", async () => {
  const app = await openApp();
  await app.press("label:Remove ~/work");
  const texts = app.texts();
  expect(texts).not.toContain("~/work");
  expect(texts).not.toContain("billing");
  expect(texts).toContain("docs-site");
});

test("Clean shows only with a selection, with its size", async () => {
  const app = await openApp();
  expect(app.texts().some((t) => t.startsWith("CLEAN"))).toBe(false);
  await app.press("label:Select billing (Rust)");
  const texts = app.texts();
  expect(texts).toContain("CLEAN 21.7 GB");
  expect(texts).toContain("1 OF 9 PROJECTS");
});

test("a press on a bar segment selects its kind", async () => {
  const app = await openApp();
  await app.press("label:Show Rust");
  const texts = app.texts();
  expect(texts).toContain("RUST 44.7 GB");
  expect(texts).toContain("4 PROJECTS");
  expect(texts).not.toContain("docs-site");
});

test("Clean counts only selected projects in the list", async () => {
  const app = await openApp();
  const clean = () => app.texts().filter((t) => t.startsWith("CLEAN"));
  await app.press("label:Select billing (Rust)");
  await app.press("label:Show Node");
  expect(clean()).toEqual([]);
  await app.press("label:Show Rust");
  expect(clean()).toEqual(["CLEAN 21.7 GB"]);
});
