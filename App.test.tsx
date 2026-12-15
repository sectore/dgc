// Only the wiring of views. Logic has its tests next to its file. Projects come from a scan of `tests/fixture`.
// Headless tests have no app data folder: the app touches no `config.toml`, the kinds are those of `defaults.toml`.
// `texts()` returns text as drawn: titles and buttons with the `uppercase` class are upper case.
import { expect, open, test } from "nsh/test";

// The default is an iOS phone (390x844): the right column would be outside the screen.
const openApp = () => open("./App.tsx", { platform: "linux", width: 1100, height: 760 });

/** Python projects billing and chat-server, Haskell project docs-site: an absolute path, beside this file. */
const FIXTURE = decodeURIComponent(new URL("./tests/fixture", import.meta.url).pathname);

/** The app with only the fixture selected, after a scan of it. `kinds` are the saved kind states. */
async function openScanned(kinds = {}, projects = 3) {
  const folders = [
    { path: "~", selected: false },
    { path: FIXTURE, selected: true },
  ];
  const storage = { settings: JSON.stringify({ folders, kinds }) };
  const app = await open("./App.tsx", { platform: "linux", width: 1100, height: 760, storage });
  await app.press("role:button[Scan]");
  // Until the footer shows no progress: a failed check below then shows what the app has (an error, a missing folder).
  await app.waitUntil(() => app.count("role:button[Cancel]") === 0);
  expect(app.texts()).toContain(`${projects} PROJECTS`);
  return app;
}

test("before the first scan: Scan, folders not scanned, no projects", async () => {
  const app = await openApp();
  expect(app.count("role:button[Scan]")).toBe(1);
  expect(app.texts()).toContain("NOT SCANNED");
  expect(app.texts()).toContain("0 PROJECTS");
});

test("a scan lists the projects and offers Rescan", async () => {
  const app = await openScanned();
  for (const name of ["billing", "chat-server", "docs-site"]) expect(app.texts()).toContain(name);
  expect(app.count("role:button[Rescan]")).toBe(1);
});

test("a deselected folder hides its projects", async () => {
  const app = await openScanned();
  // A name in brackets that starts with "/" is a regex.
  await app.press("role:checkbox[/tests.fixture$/]");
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
  const app = await openScanned();
  await app.press("role:checkbox[Haskell]");
  expect(app.texts()).not.toContain("docs-site");
  expect(app.texts()).toContain("chat-server");
});

test("a scan finds all kinds: one selected later shows with no new scan", async () => {
  const app = await openScanned({ haskell: false }, 2);
  await app.press("role:checkbox[Haskell]");
  expect(app.texts()).toContain("docs-site");
});

test("the kinds of defaults.toml show", async () => {
  const app = await openApp();
  for (const name of ["Rust", "Node", "Haskell", "Python"]) expect(app.count(`role:checkbox[${name}]`)).toBe(1);
});

test("Clean shows only with a selection", async () => {
  const app = await openScanned();
  const clean = () => app.texts().some((t) => t.startsWith("CLEAN"));
  expect(clean()).toBe(false);
  await app.press("label:Select billing (Python)");
  expect(clean()).toBe(true);
});

test("a press on a bar segment filters the list", async () => {
  const app = await openScanned();
  await app.press("label:Show Python");
  expect(app.texts()).not.toContain("docs-site");
});

test("Ctrl+press adds a kind to the filter", async () => {
  const app = await openScanned();
  await app.press("label:Show Python");
  await app.keyboard.down("ctrl");
  await app.press("label:Show Haskell");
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
