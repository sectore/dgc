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
  expect(texts).toContain("1 OF 7 PROJECTS");
});

test("a project with rows of two kinds counts once", async () => {
  const app = await openApp();
  expect(app.texts()).toContain("7 PROJECTS");
  await app.press("label:Select billing (Rust)");
  await app.press("label:Select billing (Node)");
  expect(app.texts()).toContain("1 OF 7 PROJECTS");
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

test("the menu switches the appearance and checks the choice", async () => {
  const app = await openApp();
  await app.press("label:Main Menu");
  const checked = () => app.menu()?.filter((e) => e.checked).map((e) => e.label);
  expect(app.menu()?.map((e) => e.label)).toEqual(["Appearance", "System", "Light", "Dark"]);
  expect(app.menu()?.[0].disabled).toBe(true);
  expect(checked()).toEqual(["System"]);
  await app.chooseMenuItem("Dark");
  await app.press("label:Main Menu");
  expect(checked()).toEqual(["Dark"]);
});

test("macOS has no menu button: the menu bar holds the menu", async () => {
  const app = await open("./App.tsx", { platform: "macos", width: 1100, height: 760 });
  await expect(app.press("label:Main Menu")).rejects.toMatchObject({ code: "ERR_NSH_TEST_NOT_FOUND" });
});
