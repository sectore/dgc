import { computed, setColorScheme, signal } from "nsh";
import type { Appearance } from "./menu";
import { formatBytes, formatShare } from "./utils/format";
import type { BarPart } from "./ui";
import { KINDS, type Kind, type KindId, type Project, projectKey, SAMPLE_FOLDERS, SAMPLE_LAST_SCAN, SAMPLE_PROJECTS } from "./model";

/** Totals of one kind over the shown results. */
export interface KindTotal {
  kind: Kind;
  bytes: number;
  /** Bytes of the selected projects in the list ("Clean frees"): 0 if the filter hides the kind. */
  selected: number;
  count: number;
}

const sum = (list: Project[]) => list.reduce((n, p) => n + p.bytes, 0);

/** A project is a folder: its rows of several kinds count once. */
const countProjects = (list: Project[]) => new Set(list.map((p) => p.path)).size;

/** The app's state. Step 1: in memory, from sample data. */
export function createStore() {
  const folders = signal(SAMPLE_FOLDERS);
  const kinds = signal(new Set<KindId>(KINDS.filter((k) => k.enabled).map((k) => k.id)));
  const filter = signal<KindId | null>(null);
  const selection = signal(new Set<string>());
  /** Step 2 saves it. */
  const appearance = signal<Appearance>("system");

  const activeKinds = computed(() => KINDS.filter((k) => kinds().has(k.id)));

  /** Results in selected folders, of selected kinds. */
  const results = computed(() => {
    const selected = new Set(folders().filter((f) => f.selected).map((f) => f.path));
    return SAMPLE_PROJECTS.filter((p) => selected.has(p.folder) && kinds().has(p.kind));
  });

  /** The project list: results of the filtered kind, largest first. */
  const visible = computed(() =>
    results()
      .filter((p) => filter() === null || p.kind === filter())
      .sort((a, b) => b.bytes - a.bytes),
  );

  const totals = computed<KindTotal[]>(() =>
    activeKinds().map((kind) => {
      const list = results().filter((p) => p.kind === kind.id);
      return {
        kind,
        bytes: sum(list),
        selected: sum(list.filter((p) => visible().includes(p) && selection().has(projectKey(p)))),
        count: list.length,
      };
    }),
  );

  const all = computed(() => ({
    bytes: totals().reduce((n, t) => n + t.bytes, 0),
    count: countProjects(results()),
    selected: totals().reduce((n, t) => n + t.selected, 0),
  }));

  /** Projects in the list, and those with a selected row. */
  const listed = computed(() => ({
    count: countProjects(visible()),
    selected: countProjects(visible().filter((p) => selection().has(projectKey(p)))),
  }));

  /** The kinds folder bars show: the filtered kind, else all selected kinds. */
  const barKinds = computed(() => activeKinds().filter((k) => filter() === null || k.id === filter()));

  /** Bar parts of one scan folder, one per kind of `barKinds`. */
  const folderParts = (path: string): BarPart[] =>
    barKinds().map((k) => {
      const list = results().filter((p) => p.folder === path && p.kind === k.id);
      return { bytes: sum(list), selected: sum(list.filter((p) => selection().has(projectKey(p)))) };
    });

  /** 100% of a folder bar: the total of `barKinds` over all folders. */
  const folderScale = computed(() => sum(results().filter((p) => barKinds().some((k) => k.id === p.kind))));

  const folderBytes = (path: string) => folderParts(path).reduce((n, p) => n + p.bytes, 0);

  /** What a folder's percent stands for, e.g. "27.3 GB of 52.5 GB total". */
  const folderShare = (path: string) => {
    const of = barKinds().find((k) => k.id === filter())?.name ?? "total";
    return `${formatBytes(folderBytes(path))} of ${formatBytes(folderScale())} ${of}`;
  };

  /** A folder's share of `folderScale`. */
  const folderPercent = (path: string) => formatShare(folderBytes(path), folderScale());

  return {
    folders,
    kinds,
    filter,
    selection,
    activeKinds,
    visible,
    listed,
    totals,
    all,
    folderParts,
    folderScale,
    folderPercent,
    folderShare,
    lastScan: SAMPLE_LAST_SCAN,
    appearance,

    setAppearance(a: Appearance) {
      appearance.set(a);
      setColorScheme(a);
    },

    setFolderSelected(path: string, selected: boolean) {
      folders.update((list) => list.map((f) => (f.path === path ? { ...f, selected } : f)));
    },
    removeFolder(path: string) {
      folders.update((list) => list.filter((f) => f.home || f.path !== path));
    },
    setKind(id: KindId, on: boolean) {
      kinds.update((set) => {
        const next = new Set(set);
        if (on) next.add(id);
        else next.delete(id);
        return next;
      });
      if (!on && filter() === id) filter.set(null);
    },
    setSelected(p: Project, on: boolean) {
      selection.update((set) => {
        const next = new Set(set);
        if (on) next.add(projectKey(p));
        else next.delete(projectKey(p));
        return next;
      });
    },
  };
}

export type Store = ReturnType<typeof createStore>;
