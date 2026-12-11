import { computed, setColorScheme, signal } from "nsh";
import type { Appearance } from "./menu";
import { formatBytes, formatShare } from "./utils/format";
import { countProjects, folderParts as partsOf, grandTotal, kindTotals, listRows, partsBytes, rowsOfKinds, scanResults, selectedRows, sumBytes } from "./calc";
import { KINDS, type KindId, type Project, projectKey, SAMPLE_FOLDERS, SAMPLE_LAST_SCAN, SAMPLE_PROJECTS } from "./model";

/** The app's state. Step 1: in memory, from sample data. */
export function createStore() {
  const folders = signal(SAMPLE_FOLDERS);
  const kinds = signal(new Set<KindId>(KINDS.filter((k) => k.enabled).map((k) => k.id)));
  const filter = signal<KindId | null>(null);
  const selection = signal(new Set<string>());
  /** Step 2 saves it. */
  const appearance = signal<Appearance>("system");

  const activeKinds = computed(() => KINDS.filter((k) => kinds().has(k.id)));

  const results = computed(() => scanResults(SAMPLE_PROJECTS, folders(), kinds()));

  /** The project list. */
  const visible = computed(() => listRows(results(), filter()));

  const totals = computed(() => kindTotals(results(), activeKinds(), filter(), selection()));

  const all = computed(() => grandTotal(results(), totals()));

  /** Projects in the list, and those with a selected row. */
  const listed = computed(() => ({
    count: countProjects(visible()),
    selected: countProjects(selectedRows(visible(), selection())),
  }));

  /** The kinds folder bars show: the filtered kind, else all selected kinds. */
  const barKinds = computed(() => activeKinds().filter((k) => filter() === null || k.id === filter()));

  /** Bar parts of one scan folder, one per kind of `barKinds`. */
  const folderParts = (path: string) => partsOf(results(), path, barKinds(), selection());

  /** 100% of a folder bar: the total of `barKinds` over all folders. */
  const folderScale = computed(() => sumBytes(rowsOfKinds(results(), barKinds())));

  const folderBytes = (path: string) => partsBytes(folderParts(path));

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
