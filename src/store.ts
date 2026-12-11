import { computed, signal, untracked } from "nsh";
import { formatShare, shareText } from "./utils/format";
import {
  countProjects,
  filterAfter,
  filterOnPress,
  folderParts as partsOf,
  grandTotal,
  type KindFilter,
  kindTotals,
  listRows,
  rowsOfKinds,
  scaleName,
  scanResults,
  selectedRows,
  shownKinds,
  withFolderSelected,
  withMember,
  withoutFolder,
  withoutKind,
} from "./utils/calc";
import { sumBytes } from "./utils/bytes";
import {
  type Appearance,
  KINDS,
  type KindId,
  type Project,
  projectKey,
  SAMPLE_FOLDERS,
  SAMPLE_LAST_SCAN,
  SAMPLE_PROJECTS,
} from "./model";
import type { Settings } from "./settings";

/** The app's state: starts with the `saved` settings, the rest is sample data. */
export function createStore(saved: Settings) {
  const folders = signal(SAMPLE_FOLDERS);
  /** The kinds in the sidebar. */
  const kindList = signal(KINDS);
  /** The selected kinds. */
  const kinds = signal(new Set<KindId>(KINDS.filter((k) => k.enabled).map((k) => k.id)));
  const filter = signal<KindFilter>(new Set());
  const selection = signal(new Set<string>());
  const appearance = signal(saved.appearance);
  const sidebarWidth = signal(saved.sidebarWidth);
  const kindsHeight = signal(saved.kindsHeight);
  const totalsHeight = signal(saved.totalsHeight);

  const activeKinds = computed(() => kindList().filter((k) => kinds().has(k.id)));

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

  /** The kinds folder bars show: the filtered ones, else all selected kinds. */
  const barKinds = computed(() => shownKinds(activeKinds(), filter()));

  /** Bar parts of one scan folder, one per kind of `barKinds`. */
  const folderParts = (path: string) => partsOf(results(), path, barKinds(), selection());

  /** 100% of a folder bar: the total of `barKinds` over all folders. */
  const folderScale = computed(() => sumBytes(rowsOfKinds(results(), barKinds())));

  const folderBytes = (path: string) => sumBytes(folderParts(path));

  /** What a folder's percent stands for, e.g. "27.3 GB of 52.5 GB total". */
  const folderShare = (path: string) => shareText(folderBytes(path), folderScale(), scaleName(filter()));

  /** A folder's share of `folderScale`. */
  const folderPercent = (path: string) => formatShare(folderBytes(path), folderScale());

  return {
    folders,
    kindList,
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
    sidebarWidth,
    kindsHeight,
    totalsHeight,

    setAppearance(a: Appearance) {
      appearance.set(a);
    },
    setSidebarWidth(width: number) {
      sidebarWidth.set(width);
    },
    setKindsHeight(height: number) {
      kindsHeight.set(height);
    },
    setTotalsHeight(height: number) {
      totalsHeight.set(height);
    },
    /** What to save on exit. */
    toSettings(): Settings {
      return untracked(() => ({
        appearance: appearance(),
        sidebarWidth: sidebarWidth(),
        kindsHeight: kindsHeight(),
        totalsHeight: totalsHeight(),
      }));
    },

    pressKind(id: KindId | null, toggle: boolean) {
      filter.update((f) => filterOnPress(f, id, toggle));
    },
    setFolderSelected(path: string, selected: boolean) {
      folders.update((list) => withFolderSelected(list, path, selected));
    },
    removeFolder(path: string) {
      folders.update((list) => withoutFolder(list, path));
    },
    setKind(id: KindId, on: boolean) {
      kinds.update((set) => withMember(set, id, on));
      filter.set(filterAfter(filter(), id, on));
    },
    removeKind(id: KindId) {
      kindList.update((list) => withoutKind(list, id));
      kinds.update((set) => withMember(set, id, false));
      filter.set(filterAfter(filter(), id, false));
    },
    setSelected(p: Project, on: boolean) {
      selection.update((set) => withMember(set, projectKey(p), on));
    },
  };
}

export type Store = ReturnType<typeof createStore>;
