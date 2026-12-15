import { Storage } from "nsh";
import { APPEARANCES, type Appearance, HOME, HOME_FOLDER, type KindStates, type ScanFolder } from "./model";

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
  /** The home folder first. */
  folders: ScanFolder[];
  scanAtStart: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  appearance: "system",
  sidebarWidth: 290,
  kindsHeight: 250,
  totalsHeight: 250,
  kinds: {},
  folders: [HOME_FOLDER],
  scanAtStart: true,
};

const KEY = "settings";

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
  };
}

const parseSize = (value: unknown) => (typeof value === "number" && value > 0 ? value : undefined);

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

/** The saved folders, home first. A bad entry or a second one of a path drops out. */
function parseFolders(value: unknown): ScanFolder[] {
  const folders: ScanFolder[] = [HOME_FOLDER];
  for (const item of Array.isArray(value) ? value : []) {
    const { path, selected } = toObject(item);
    if (!isFolderPath(path) || typeof selected !== "boolean") continue;
    if (path === HOME) folders[0] = { ...HOME_FOLDER, selected };
    else if (!folders.some((f) => f.path === path)) folders.push({ path, home: false, selected });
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
