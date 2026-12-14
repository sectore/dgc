// Only the wiring of views, on static sample data (`src/model.ts`). Logic has its tests next to its file.
// Headless tests have no app data folder: the app touches no `config.toml`, the kinds are those of `defaults.toml`.
// `texts()` returns text as drawn: titles and buttons with the `uppercase` class are upper case.
import { expect, open, test } from "nsh/test";

// The default is an iOS phone (390x844): the right column would be outside the screen.
const openApp = () => open("./App.tsx", { platform: "linux", width: 1100, height: 760 });

test("a deselected folder hides its projects", async () => {
  const app = await openApp();
  expect(app.texts()).toContain("billing");
  await app.press("role:checkbox[~]");
  expect(app.texts()).not.toContain("billing");
});

test("the Undo toast counts down, Undo brings the folder back", async () => {
  const folders = [{ path: "~/code", selected: true }];
  const storage = { settings: JSON.stringify({ folders }) };
  const app = await open("./App.tsx", { platform: "linux", width: 1100, height: 760, storage, clock: {} });
  // By the x's label: the toast shows the path too.
  const listed = () => app.count("label:Remove ~/code from list");
  await app.press("label:Remove ~/code from list");
  expect(listed()).toBe(0);
  expect(app.texts()).toContain("5 sec");
  await app.wait(2000);
  expect(app.texts()).toContain("3 sec");
  await app.press("role:button[Undo]");
  expect(listed()).toBe(1);
});

test("a deselected kind hides its projects", async () => {
  const app = await openApp();
  await app.press("role:checkbox[Node]");
  expect(app.texts()).not.toContain("docs-site");
  expect(app.texts()).toContain("chat-server");
});

test("the kinds of defaults.toml show", async () => {
  const app = await openApp();
  for (const name of ["Rust", "Node", "Haskell", "Python"]) expect(app.count(`role:checkbox[${name}]`)).toBe(1);
});

test("Clean shows only with a selection", async () => {
  const app = await openApp();
  const clean = () => app.texts().some((t) => t.startsWith("CLEAN"));
  expect(clean()).toBe(false);
  await app.press("label:Select billing (Rust)");
  expect(clean()).toBe(true);
});

test("a press on a bar segment filters the list", async () => {
  const app = await openApp();
  await app.press("label:Show Rust");
  expect(app.texts()).not.toContain("docs-site");
});

test("Ctrl+press adds a kind to the filter", async () => {
  const app = await openApp();
  await app.press("label:Show Rust");
  await app.keyboard.down("ctrl");
  await app.press("label:Show Node");
  await app.keyboard.up("ctrl");
  expect(app.texts()).toContain("chat-server");
  expect(app.texts()).toContain("docs-site");
  expect(app.texts()).toContain("2 KINDS");
});

test("the menu switches the appearance and checks the choice", async () => {
  const app = await openApp();
  await app.press("label:Main Menu");
  const checked = () =>
    app
      .menu()
      ?.filter((e) => e.checked)
      .map((e) => e.label);
  expect(app.menu()?.map((e) => e.label)).toEqual(["Appearance", "System", "Light", "Dark"]);
  expect(app.menu()?.[0]?.disabled).toBe(true);
  expect(checked()).toEqual(["System"]);
  await app.chooseMenuItem("Dark");
  await app.press("label:Main Menu");
  expect(checked()).toEqual(["Dark"]);
});

test("the saved appearance is checked at start", async () => {
  const storage = { settings: JSON.stringify({ appearance: "dark" }) };
  const app = await open("./App.tsx", { platform: "linux", width: 1100, height: 760, storage });
  await app.press("label:Main Menu");
  expect(
    app
      .menu()
      ?.filter((e) => e.checked)
      .map((e) => e.label),
  ).toEqual(["Dark"]);
});

test("macOS has no menu button: the menu bar holds the menu", async () => {
  const app = await open("./App.tsx", { platform: "macos", width: 1100, height: 760 });
  await expect(app.press("label:Main Menu")).rejects.toMatchObject({ code: "ERR_NSH_TEST_NOT_FOUND" });
});
