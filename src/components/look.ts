// The look of the raised buttons: shadows and gradients as Tailwind class strings. Several components share it.

const SHADOW_LIGHT = "[inset_0_1px_0_rgba(255,255,255,0.2),0_1px_4px_rgba(0,0,0,0.3),0_0_0_1px_rgba(0,0,0,0.12)]";
const SHADOW_DARK = "[inset_0_1px_0_rgba(255,255,255,0.1),0_1px_4px_rgba(0,0,0,0.5),0_0_0_1px_rgba(0,0,0,0.4)]";

// Pressed: the hairline edge stays, the drop shadow shrinks and the highlight goes, so the button sinks.
const PRESSED_LIGHT = "[0_0_0_1px_rgba(0,0,0,0.12),0_0_1px_rgba(0,0,0,0.3)]";
const PRESSED_DARK = "[0_0_0_1px_rgba(0,0,0,0.4),0_0_1px_rgba(0,0,0,0.5)]";

/** The raised shadow: top highlight, soft drop shadow and a hairline edge. Press shrinks it to the edge. */
export const SHADOW =
  `shadow-${SHADOW_LIGHT} dark:shadow-${SHADOW_DARK} ` +
  `active:shadow-${PRESSED_LIGHT} dark:active:shadow-${PRESSED_DARK}`;

/** The gradient of a soft button on hover and press. Light: a lit top, then a shaded top. Dark: a faint light. */
const STATE_GRADIENT =
  "hover:bg-linear-to-b active:bg-linear-to-b hover:from-white/60 hover:to-black/5 active:from-black/10 active:to-white/40 " +
  "dark:hover:from-white/10 dark:hover:to-white/0 dark:active:from-white/0 dark:active:to-white/10";

/** The raised look of a soft gradient button, but only on hover and press: plain at rest (for rows). */
export const HOVER_RAISED =
  `${STATE_GRADIENT} hover:shadow-${SHADOW_LIGHT} active:shadow-${PRESSED_LIGHT} ` +
  `dark:hover:shadow-${SHADOW_DARK} dark:active:shadow-${PRESSED_DARK}`;

/** A hairline edge at rest, for a flat button that needs one. The raised hover look has the same edge. */
export const EDGE = "shadow-[0_0_0_1px_rgba(0,0,0,0.12)] dark:shadow-[0_0_0_1px_rgba(0,0,0,0.4)]";

/** A top-to-bottom gradient, light and dark theme. Hover and press swap its stops, so it animates. */
type Stops = [top: string, bottom: string];
export const fade = (light: Stops, dark: Stops) => {
  const one = (prefix: string, [a, b]: Stops) =>
    `${prefix}from-${a} ${prefix}to-${b} ` +
    ["hover:", "active:"].map((state) => `${prefix}${state}from-${b} ${prefix}${state}to-${a}`).join(" ");
  return `bg-linear-to-b hover:bg-linear-to-b active:bg-linear-to-b ${one("", light)} ${one("dark:", dark)}`;
};
/** The soft gradient at rest, with the hover and press gradient. */
export const SOFT = `bg-linear-to-b from-white/15 to-white/0 dark:from-white/10 dark:to-white/0 ${STATE_GRADIENT}`;
