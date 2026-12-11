import { Storage } from "nsh";
import { APPEARANCES, type Appearance } from "./model";

/** What the app keeps between runs. */
export interface Settings {
  appearance: Appearance;
}

export const DEFAULT_SETTINGS: Settings = {
  appearance: "system",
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
  };
}

function parseObject(json: string | null): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(json ?? "{}");
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
