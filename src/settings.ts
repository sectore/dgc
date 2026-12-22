import { Storage } from "nsh";
import {
  AGE_UNITS,
  type AgeUnit,
  APPEARANCES,
  type Appearance,
  type Filters,
  type KindStates,
  LIST_VIEWS,
  type ListView,
  NO_FILTERS,
  type ScanFolder,
  SIZE_UNITS,
  type SizeUnit,
} from "./model";

/** What the app keeps between runs. */
export type Settings = {
  appearance: Appearance;
  /** Box sizes. The `ResizablePanel` of a box keeps its size within the limits. */
  sidebarWidth: number;
  /** The Kinds box, below the folders. */
  kindsHeight: number;
  /** The Total box, above the projects. */
  totalsHeight: number;
  kinds: KindStates;
  folders: ScanFolder[];
  scanAtStart: boolean;
  /** Ask for the Nix GC after a trash. `null`: not chosen yet. */
  askGc: boolean | null;
  view: ListView;
  filters: Filters;
  ageUnit: AgeUnit;
  sizeUnit: SizeUnit;
};

export const DEFAULT_SETTINGS: Settings = {
  appearance: "system",
  sidebarWidth: 290,
  kindsHeight: 250,
  totalsHeight: 250,
  kinds: {},
  folders: [],
  scanAtStart: true,
  askGc: null,
  view: "compact",
  filters: NO_FILTERS,
  ageUnit: "days",
  sizeUnit: "MB",
};

const KEY = "settings";

const HOME = "~";

/** The saved settings, or the defaults if the storage can't be read. */
export async function loadSettings(): Promise<Settings> {
  try {
    return parseSettings(await Storage.getItem(KEY));
  } catch (error) {
    console.warn("settings: not loaded:", error);
    return DEFAULT_SETTINGS;
  }
}

/** Replaces all saved settings: nothing stale stays. */
export function saveSettings(settings: Settings): Promise<void> {
  return Storage.setItem(KEY, JSON.stringify(settings));
}

/** Saved settings. A missing or unknown value takes its default, the other values stay. */
export function parseSettings(json: string | null): Settings {
  const saved = parseObject(json);
  return {
    appearance: APPEARANCES.find((a) => a.id === saved.appearance)?.id ?? DEFAULT_SETTINGS.appearance,
    sidebarWidth: parseSize(saved.sidebarWidth) ?? DEFAULT_SETTINGS.sidebarWidth,
    kindsHeight: parseSize(saved.kindsHeight) ?? DEFAULT_SETTINGS.kindsHeight,
    totalsHeight: parseSize(saved.totalsHeight) ?? DEFAULT_SETTINGS.totalsHeight,
    kinds: parseKinds(saved.kinds),
    folders: parseFolders(saved.folders),
    scanAtStart: typeof saved.scanAtStart === "boolean" ? saved.scanAtStart : DEFAULT_SETTINGS.scanAtStart,
    askGc: typeof saved.askGc === "boolean" ? saved.askGc : DEFAULT_SETTINGS.askGc,
    view: LIST_VIEWS.find((v) => v === saved.view) ?? DEFAULT_SETTINGS.view,
    filters: parseFilters(saved.filters),
    ageUnit: AGE_UNITS.find((u) => u === saved.ageUnit) ?? DEFAULT_SETTINGS.ageUnit,
    sizeUnit: SIZE_UNITS.find((u) => u === saved.sizeUnit) ?? DEFAULT_SETTINGS.sizeUnit,
  };
}

const parseSize = (value: unknown) => (typeof value === "number" && value > 0 ? value : undefined);

/** The saved filters. A bad value turns its filter off. */
function parseFilters(value: unknown): Filters {
  const { hideEmpty, olderThan, minMB } = toObject(value);
  return {
    hideEmpty: typeof hideEmpty === "boolean" ? hideEmpty : NO_FILTERS.hideEmpty,
    olderThan: parseSize(olderThan) ?? null,
    minMB: parseSize(minMB) ?? null,
  };
}

/** The kind states, of any id: a kind that did not load now (e.g. an error in `config.toml`) keeps its state. A value that is not a boolean drops out. */
function parseKinds(value: unknown): KindStates {
  const states: KindStates = {};
  for (const [id, on] of Object.entries(toObject(value))) {
    if (typeof on === "boolean") states[id] = on;
  }
  return states;
}

/** A path as `ScanFolder` has it. */
const isFolderPath = (path: unknown): path is string =>
  typeof path === "string" && (path === HOME || path.startsWith(`${HOME}/`) || path.startsWith("/"));

/** The saved folders. A bad entry or a second one of a path drops out. */
function parseFolders(value: unknown): ScanFolder[] {
  const folders: ScanFolder[] = [];
  for (const item of Array.isArray(value) ? value : []) {
    const { path, selected } = toObject(item);
    if (isFolderPath(path) && typeof selected === "boolean" && !folders.some((f) => f.path === path)) {
      folders.push({ path, selected });
    }
  }
  return folders;
}

function parseObject(json: string | null): Record<string, unknown> {
  try {
    return toObject(JSON.parse(json ?? "{}"));
  } catch {
    return {};
  }
}

const toObject = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
