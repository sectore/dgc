import {
  Folders,
  Kinds,
  Nix,
  type ProjectInfo,
  type Root as NativeRoot,
  type Rules,
  type TrashResult as NativeTrashResult,
} from "dgc-native";
import { effect, setColorScheme, View } from "nsh";
import { Application, Menu } from "nsh/desktop";
import { applicationMenu, menuPlace } from "./menu";
import { type FoundProject, type Root, toKindId, type TrashResult } from "./model";
import { loadSettings, saveSettings } from "./settings";
import { createStore, type Disk, type Gc, type Note, type Trashed } from "./store";
import { freedLabel, projectCount } from "./utils";
import { type Notice, Resizable, ResizablePanel, Toaster } from "./components";
import { Projects } from "./views/projects";
import { Totals } from "./views/total";
import { Sidebar } from "./views/sidebar";
import { TitleBar } from "./views/titlebar";
import { About } from "./views/about";

/** "4.2 GB moved to trash". */
const trashedLabel = (t: Trashed) => `${freedLabel(t.bytes, t.links)} moved to trash`;

/** The toast after a trash. After a failure it stays until pressed. */
function trashedNotice(id: string, t: Trashed): Notice {
  const ok = t.failed === 0;
  return {
    id,
    title: ok ? trashedLabel(t) : `Trash of ${projectCount(t.failed)} failed`,
    detail: null,
    error: !ok,
    action: "OK",
    keep: false,
    skip: null,
    timed: ok,
    countdown: ok,
    busy: false,
    copy: false,
  };
}

/** The GC toast of `gc`; `null` while no GC is asked for or ran. */
function gcNotice(id: string, gc: Gc): Notice | null {
  const base = { id, error: false, keep: false, skip: null, timed: false, countdown: false, busy: false, copy: false };
  switch (gc.state) {
    case "idle":
      return null;
    case "ask":
      return {
        ...base,
        title: trashedLabel(gc.trashed),
        detail: "Run 'nix-store --gc' to free the Nix store?",
        action: "Run",
        keep: true,
        skip: "Skip",
        timed: true,
        countdown: true,
      };
    case "running":
      return { ...base, title: "Running nix-store --gc", detail: gc.line, action: "Hide", busy: true };
    case "ended":
      return gc.ok
        ? { ...base, title: "Nix store freed", detail: gc.line, action: "OK", timed: true, countdown: true, copy: true }
        : { ...base, title: "Clean Nix store failed", detail: gc.line, error: true, action: "OK", copy: true };
  }
}

/**
 * The toast of a note: a removal with Undo; a folder already in the list, with OK (it only closes the toast); the end
 * of a trash, with OK; the Nix GC: asked for after a trash (Skip or Run), then running with Hide, then its end: it
 * stays after an error.
 */
function toNotice(note: Note | null, gc: Gc): Notice | null {
  if (note === null) return null;
  const id = `${note.of}-${note.id}`;
  switch (note.of) {
    case "removed":
      return {
        id,
        title: "Removed from list",
        detail: note.folder.path,
        error: false,
        action: "Undo",
        keep: false,
        skip: null,
        timed: true,
        countdown: true,
        busy: false,
        copy: false,
      };
    case "listed":
      return {
        id,
        title: "Already in the list",
        detail: note.path,
        error: false,
        action: "OK",
        keep: false,
        skip: null,
        timed: true,
        countdown: false,
        busy: false,
        copy: false,
      };
    case "trashed":
      return trashedNotice(id, note.trashed);
    case "gc":
      return gcNotice(id, gc);
  }
}

function toRoot(r: NativeRoot): Root {
  switch (r.is) {
    case "not":
      return { is: "not" };
    case "holds":
      return { is: "holds" };
    case "link":
      return { is: "link" };
  }
}

const toFoundProject = (p: ProjectInfo): FoundProject => ({
  path: p.path,
  kind: toKindId(p.kind),
  bytes: p.bytes,
  lastBuild: p.lastBuild ?? null,
  outputs: p.outputs.map((o) => ({ path: o.path, bytes: o.bytes, root: toRoot(o.root) })),
  git: p.git,
});

function toTrashResult(r: NativeTrashResult): TrashResult {
  switch (r.state) {
    case "removed":
      return { state: "removed" };
    case "failed":
      return { state: "failed", reason: r.reason };
    case "partial":
      return { state: "partial", outputs: r.outputs.map((o) => o ?? null) };
  }
}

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
  trashProjects: async (projects, folders, onResult) => {
    if (rules === null) throw new Error("No kinds loaded");
    const items = projects.map((p) => ({ path: p.path, kind: p.kind, outputs: p.outputs.map((o) => o.path) }));
    await rules.trash(items, folders, (r) => onResult(toTrashResult(r)));
  },
  openFolder: (path) => Folders.open(path),
  hasNix: () => Nix.found(),
  runGc: (onLine) => Nix.gc(onLine),
};

// `mount` waits for these `await`s: the first frame has the saved appearance, the kinds and the missing folders.
const settings = await loadSettings();
const store = createStore(settings, disk);
await store.loadKinds();
await store.checkFolders();
// Not awaited: the window opens at once and shows the scan running. With no folder to scan, `scan` does nothing.
if (store.scanAtStart() && store.kindList().length > 0) void store.scan();
setColorScheme(store.appearance());
// At module level: closing the window disposes what `App` owns. Ctrl+C in `nsh run` kills the app: nothing is saved.
Application.on("quit", () => saveSettings(store.toSettings()));

/** The window's content. */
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
      <About store={store} />
      <Toaster notice={toNotice(store.note(), store.gc())} onAction={store.noteAction} onClose={store.forgetNote} />
    </View>
  );
}
