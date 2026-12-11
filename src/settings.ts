import { Storage } from "nsh";
import { APPEARANCES, type Appearance } from "./model";

/** What the app keeps between runs. */
export interface Settings {
  appearance: Appearance;
  /** Box sizes. The `ResizablePanel` of a box keeps its size within the limits. */
  sidebarWidth: number;
  /** The Kinds box, below the folders. */
  kindsHeight: number;
  /** The Total box, above the projects. */
  totalsHeight: number;
}

export const DEFAULT_SETTINGS: Settings = {
  appearance: "system",
  sidebarWidth: 290,
  kindsHeight: 250,
  totalsHeight: 250,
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
  };
}

const parseSize = (value: unknown) => (typeof value === "number" && value > 0 ? value : undefined);

function parseObject(json: string | null): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(json ?? "{}");
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
