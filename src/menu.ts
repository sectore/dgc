import { platform } from "nsh";
import { isAvailable, type MenuItem } from "nsh/desktop";

/** The app's appearance: "system" follows the desktop. */
export type Appearance = "system" | "light" | "dark";

const APPEARANCES: { id: Appearance; label: string }[] = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

/** One checked item per appearance: a check mark on `current`. */
export function appearanceItems(current: Appearance, choose: (a: Appearance) => void): MenuItem[] {
  return APPEARANCES.map(({ id, label }) => ({ label, checked: id === current, onSelect: () => choose(id) }));
}

/**
 * Where the app menu shows:
 * - "bar": macOS's menu bar (`Menu.setApplicationMenu`).
 * - "button": a `☰` button in our title bar (`Menu.popup`). Linux shows no application menu (NSH 0.9.0), and
 *   Windows hides it while the title bar is hidden.
 *   `☰`, not `⋯`: GNOME's primary menu is `☰` at the right end; GNOME uses `⋯` for secondary menus.
 * - "none": no windows and menus (a terminal).
 */
export function menuPlace(): "bar" | "button" | "none" {
  if (!isAvailable) return "none";
  return platform.os === "macos" ? "bar" : "button";
}

/** The `☰` menu: a section with a title that is not an item, as the NSH design guide shows. */
export function popupMenu(current: Appearance, choose: (a: Appearance) => void): MenuItem[] {
  return [{ label: "Appearance", disabled: true }, ...appearanceItems(current, choose)];
}

/** macOS's menu bar: the app menu, then View with Appearance as a submenu. */
export function applicationMenu(current: Appearance, choose: (a: Appearance) => void): MenuItem[] {
  return [
    { label: "devgc", submenu: [{ role: "quit" }] },
    { label: "View", submenu: [{ label: "Appearance", submenu: appearanceItems(current, choose) }] },
  ];
}
