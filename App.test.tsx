// Only the wiring of views. Logic has its tests next to its file. Projects come from a scan of `tests/fixture`.
// Headless tests have no app data folder: the app touches no `config.toml`, the kinds are those of `defaults.toml`,
// and it reads no Nix roots.
// `texts()` returns text as drawn: titles and buttons with the `uppercase` class are upper case.
import { expect, open, test } from "nsh/test";

/** Python projects billing and chat-server, Haskell project docs-site: an absolute path, beside this file. */
const FIXTURE = decodeURIComponent(new URL("./tests/fixture", import.meta.url).pathname);

/**
 * The app with only the fixture selected and no scan at start: no test reads this machine's files.
 * `saved` adds or replaces saved settings. The default platform is an iOS phone (390x844): the right
 * column would be outside the screen.
 */
const openApp = (saved = {}, options = {}) => {
  const folders = [{ path: FIXTURE, selected: true }];
  const storage = { settings: JSON.stringify({ folders, scanAtStart: false, ...saved }) };
  return open("./App.tsx", { platform: "linux", width: 1100, height: 760, storage, ...options });
};

/** The app after a scan of the fixture. `kinds` are the saved kind states. */
async function openScanned(kinds = {}, projects = 3) {
  const app = await openApp({ kinds });
  await app.press("role:button[Scan]");
  // Until the folders box shows the last scan: a failed check below then shows what the app has (an error, a missing
  // folder).
  await app.waitUntil(() => app.texts().some((t) => t.startsWith("LAST SCAN")));
  expect(app.texts()).toContain(`0 OF ${projects} SELECTED`);
  return app;
}

test("before the first scan: Scan, folders not scanned, no projects", async () => {
  const app = await openApp();
  expect(app.count("role:button[Scan]")).toBe(1);
  expect(app.texts()).toContain("NOT SCANNED");
  expect(app.texts()).toContain("PROJECTS TO CLEAN");
  expect(app.texts()).toContain("NOT SCANNED YET");
});

test("with no folders: Add folder in the box, no Scan, no scan at start", async () => {
  const app = await openApp({ folders: [], scanAtStart: true });
  expect(app.texts()).toContain("ADD FOLDER");
  expect(app.count("role:button[Scan]")).toBe(0);
  expect(app.count("role:button[Select all folders]")).toBe(0);
  expect(app.texts()).toContain("NO FOLDERS ADDED");
});

test("Scan at Startup scans when the app opens", async () => {
  const app = await openApp({ scanAtStart: true });
  await app.waitUntil(() => app.texts().includes("0 OF 3 SELECTED"));
});

test("a scan lists the projects", async () => {
  const app = await openScanned();
  for (const name of ["billing", "chat-server", "docs-site"]) expect(app.texts()).toContain(name);
});

test("a deselected folder hides its projects", async () => {
  const app = await openScanned();
  // A name in brackets that starts with "/" is a regex.
  await app.press("role:checkbox[/tests.fixture$/]");
  expect(app.texts()).not.toContain("billing");
});

test("the Undo toast counts down, Undo brings the folder back", async () => {
  const app = await openApp({}, { clock: {} });
  // By the x's label: the toast shows the path too.
  const listed = () => app.count(`label:Remove ${FIXTURE} from list`);
  await app.press(`label:Remove ${FIXTURE} from list`);
  expect(listed()).toBe(0);
  expect(app.texts()).toContain("NO FOLDERS ADDED");
  expect(app.texts()).toContain("5 sec");
  await app.wait(2000);
  expect(app.texts()).toContain("3 sec");
  await app.press("role:button[Undo]");
  expect(listed()).toBe(1);
});

test("select all in the boxes: selects all until all are selected, then unselects all", async () => {
  const app = await openScanned();
  await app.press("role:button[Unselect all kinds]");
  expect(app.texts()).toContain("0 OF 6 SELECTED");
  await app.press("role:checkbox[Haskell]");
  expect(app.texts()).toContain("1 OF 6 SELECTED");
  await app.press("role:button[Select all kinds]");
  expect(app.texts()).toContain("6 OF 6 SELECTED");
  await app.press("role:button[Unselect all folders]");
  expect(app.texts()).toContain("0 OF 1 SELECTED");
  expect(app.texts()).toContain("NO FOLDERS TO SCAN");
  await app.press("role:button[Select all folders]");
  expect(app.texts()).toContain("1 OF 1 SELECTED");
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

test("Trash is enabled only with a selection; a selected row gets its own Trash", async () => {
  const app = await openScanned();
  expect(app.enabled("role:button[Trash]")).toBe(false);
  await app.press("label:Select billing (Python)");
  expect(app.enabled("role:button[/^Trash [0-9.]+ [kMG]?B$/]")).toBe(true);
  expect(app.enabled("role:button[/^Trash .+ of billing$/]")).toBe(true);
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
});

test("the menu switches the appearance, Scan at Startup and Ask to Run After Trash, and checks the choices", async () => {
  const app = await openApp();
  await app.press("label:Main Menu");
  const checked = () =>
    app
      .menu()
      ?.filter((e) => e.checked)
      .map((e) => e.label);
  const labels = app.menu()?.map((e) => e.label) ?? [];
  expect(labels.slice(0, 8)).toEqual([
    "Scan at Startup",
    "Appearance",
    "System",
    "Light",
    "Dark",
    "nix-store --gc",
    "Ask to Run After Trash",
    "Run Now",
  ]);
  expect(labels[8]).toBe("About DGC");
  expect(app.menu()?.[1]?.disabled).toBe(true);
  expect(app.menu()?.[5]?.disabled).toBe(true);
  expect(checked()).toEqual(["System"]);
  await app.chooseMenuItem("Dark");
  await app.press("label:Main Menu");
  await app.chooseMenuItem("Scan at Startup");
  await app.press("label:Main Menu");
  await app.chooseMenuItem("Ask to Run After Trash");
  await app.press("label:Main Menu");
  expect(checked()).toEqual(["Scan at Startup", "Dark", "Ask to Run After Trash"]);
});

test("the saved appearance is checked at start", async () => {
  const app = await openApp({ appearance: "dark" });
  await app.press("label:Main Menu");
  expect(
    app
      .menu()
      ?.filter((e) => e.checked)
      .map((e) => e.label),
  ).toEqual(["Dark"]);
});

test("macOS has no menu button: the menu bar holds the menu", async () => {
  const app = await openApp({}, { platform: "macos" });
  await expect(app.press("label:Main Menu")).rejects.toMatchObject({ code: "ERR_NSH_TEST_NOT_FOUND" });
});
