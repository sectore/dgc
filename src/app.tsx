import { Folders, Kinds, type ProjectInfo, type Rules } from "devgc-native";
import { effect, setColorScheme, View } from "nsh";
import { Application, Menu } from "nsh/desktop";
import { applicationMenu, menuPlace } from "./menu";
import { type CleanResult, type FoundProject, toKindId } from "./model";
import { loadSettings, saveSettings } from "./settings";
import { createStore, type Disk, type Note } from "./store";
import { type Notice, Resizable, ResizablePanel, Toaster } from "./components";
import { CleanDialog } from "./views/clean-dialog";
import { Footer } from "./views/footer";
import { Projects } from "./views/projects";
import { Totals } from "./views/total";
import { Sidebar } from "./views/sidebar";
import { TitleBar } from "./views/titlebar";

/** The toast of a note: a removal with Undo; a folder already in the list or a failed clean, with OK (it only closes the toast). */
function toNotice(note: Note | null): Notice | null {
  if (note === null) return null;
  const id = `${note.of}-${note.id}`;
  switch (note.of) {
    case "removed":
      return { id, title: "Removed from list", detail: note.folder.path, action: "Undo", countdown: true };
    case "listed":
      return { id, title: "Already in the list", detail: note.path, action: "OK", countdown: false };
    case "failed":
      return {
        id,
        title: `${note.failed} of ${note.total} not removed`,
        detail: "The list shows why",
        action: "OK",
        countdown: false,
      };
  }
}

const toFoundProject = (p: ProjectInfo): FoundProject => ({
  name: p.path.split("/").pop() ?? p.path,
  path: p.path,
  kind: toKindId(p.kind),
  bytes: p.bytes,
  lastBuild: p.lastBuild ?? null,
  outputs: p.outputs,
});

const toCleanResult = (r: { error?: string | null }): CleanResult =>
  r.error == null ? { state: "removed" } : { state: "failed", reason: r.error };

let rules: Rules | null = null;

const disk: Disk = {
  pickFolder: async () => (await Folders.pick()) ?? null,
  missingFolders: (folders) => Folders.missing(folders),
  fullPath: (folder) => Folders.full(folder),
  loadKinds: async () => {
    rules = await Kinds.load();
    return rules.kinds.map((k) => ({ id: toKindId(k.id), name: k.name }));
  },
  configPath: () => {
    const path = Kinds.path();
    return path ? { shown: path.shown, full: path.full } : null;
  },
  scanFolder: async (folder, onProgress) => {
    if (rules === null) throw new Error("No kinds loaded");
    const found = await rules.scan(folder, (p) =>
      onProgress({ marked: p.marked, sized: p.sized ?? null }, p.projects.map(toFoundProject)),
    );
    return { projects: found.projects.map(toFoundProject), unreadable: found.unreadable };
  },
  cancelScan: () => rules?.cancel(),
  cleanProjects: async (projects, folders) => {
    if (rules === null) throw new Error("No kinds loaded");
    const items = projects.map((p) => ({ path: p.path, kind: p.kind, outputs: p.outputs }));
    return (await rules.clean(items, folders)).map(toCleanResult);
  },
  openFolder: (path) => Folders.open(path),
};

// `mount` waits for these `await`s: the first frame has the saved appearance, the kinds and the missing folders.
const settings = await loadSettings();
const store = createStore(settings, disk);
await store.loadKinds();
await store.checkFolders();
// Not awaited: the window opens at once and shows the scan running. With no folder to scan, `scan` does nothing.
if (store.scanAtStart() && store.kindList().length > 0) void store.scan();
effect(() => setColorScheme(store.appearance()));
// At module level: closing the window disposes what `App` owns. Ctrl+C in `nsh run` kills the app: nothing is saved.
Application.on("quit", () => saveSettings(store.toSettings()));

/** The window's content. Export components only: a hot update then stops here (see `App.tsx`). */
export function App() {
  const place = menuPlace();
  if (place === "bar") effect(() => Menu.setApplicationMenu(applicationMenu(store)));
  return (
    <View class="flex-1 bg-background text-foreground">
      <TitleBar store={store} menu={place === "button"} />
      <View class="min-h-0 flex-1">
        <Resizable label="Resize the left column">
          <ResizablePanel
            size={store.sidebarWidth()}
            minSize={220}
            maxSize={480}
            onResize={(e) => store.setSidebarWidth(e.size)}
          >
            <Sidebar store={store} />
          </ResizablePanel>
          <ResizablePanel minSize={540}>
            <Resizable vertical label="Resize Total and Projects">
              <ResizablePanel size={store.totalsHeight()} minSize={160} onResize={(e) => store.setTotalsHeight(e.size)}>
                <Totals store={store} />
              </ResizablePanel>
              <ResizablePanel minSize={160}>
                <Projects store={store} />
              </ResizablePanel>
            </Resizable>
          </ResizablePanel>
        </Resizable>
      </View>
      <Footer store={store} />
      <CleanDialog store={store} />
      <Toaster notice={toNotice(store.note())} onAction={store.undoRemove} onClose={store.forgetNote} />
    </View>
  );
}
