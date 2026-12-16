import { platform } from "nsh";
import { isAvailable, type MenuItem } from "nsh/desktop";
import { APPEARANCES, type Appearance } from "./model";
import type { Store } from "./store";

/** One checked item per appearance: a check mark on `current`. */
export function appearanceItems(current: Appearance, choose: (a: Appearance) => void): MenuItem[] {
  return APPEARANCES.map(({ id, label }) => ({ label, checked: id === current, onSelect: () => choose(id) }));
}

/**
 * Where the app menu shows:
 * - "bar": macOS's menu bar (`Menu.setApplicationMenu`).
 * - "button": a `☰` button in our title bar (`Menu.popup`). Linux shows no application menu (NSH 0.10.0), and
 *   Windows hides it while the title bar is hidden.
 *   `☰`, not `⋯`: GNOME's primary menu is `☰` at the right end; GNOME uses `⋯` for secondary menus.
 * - "none": no windows and menus (a terminal).
 */
export function menuPlace(): "bar" | "button" | "none" {
  if (!isAvailable) return "none";
  return platform.os === "macos" ? "bar" : "button";
}

const scanAtStartItem = (s: Store): MenuItem => ({
  label: "Scan at Startup",
  checked: s.scanAtStart(),
  onSelect: () => s.setScanAtStart(!s.scanAtStart()),
});

/** The `☰` menu: Scan at Startup, then a section with a title that is not an item, as the NSH design guide shows. */
export function popupMenu(s: Store): MenuItem[] {
  return [
    scanAtStartItem(s),
    { type: "separator" },
    { label: "Appearance", disabled: true },
    ...appearanceItems(s.appearance(), s.setAppearance),
  ];
}

/** macOS's menu bar: the app menu with Scan at Startup, then View with Appearance as a submenu. */
export function applicationMenu(s: Store): MenuItem[] {
  return [
    { label: "devgc", submenu: [scanAtStartItem(s), { type: "separator" }, { role: "quit" }] },
    { label: "View", submenu: [{ label: "Appearance", submenu: appearanceItems(s.appearance(), s.setAppearance) }] },
  ];
}
