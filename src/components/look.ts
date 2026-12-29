// The look of the raised buttons: sizes, shadows and gradients as Tailwind class strings. Several components share it.

/** Every icon-only button or toggle: 24 pt square. */
export const ICON_SIZE = "size-6";

/** A row of controls: a toggle with text, a `ButtonBar` segment, a field next to them. As high as `ICON_SIZE`. */
export const CONTROL_HEIGHT = "h-6";

/** A text button: 28 pt high. */
export const TEXT_HEIGHT = "h-7";

/** An `xs` text button: 20 pt high, the least for its text. */
export const TEXT_HEIGHT_XS = "h-5";

/** A row button's `iconClass`: muted, `foreground` while the pointer is on the button. */
export const MUTED_ICON = "tint-muted-foreground transition-colors group-hover:tint-foreground";

/** Shows its content only while the pointer is on the `group` around it: the path buttons of a row. */
export const ROW_HOVER_ONLY = "opacity-0 transition-opacity group-hover:opacity-100";

const SHADOW_LIGHT = "[inset_0_1px_0_rgba(255,255,255,0.2),0_1px_4px_rgba(0,0,0,0.3),0_0_0_1px_rgba(0,0,0,0.12)]";
const SHADOW_DARK = "[inset_0_1px_0_rgba(255,255,255,0.1),0_1px_4px_rgba(0,0,0,0.5),0_0_0_1px_rgba(0,0,0,0.4)]";

// Pressed: the hairline edge stays, the drop shadow shrinks and the highlight goes, so the button sinks.
const PRESSED_LIGHT = "[0_0_0_1px_rgba(0,0,0,0.12),0_0_1px_rgba(0,0,0,0.3)]";
const PRESSED_DARK = "[0_0_0_1px_rgba(0,0,0,0.4),0_0_1px_rgba(0,0,0,0.5)]";

/** The raised shadow: top highlight, soft drop shadow and a hairline edge. */
const RAISED = `shadow-${SHADOW_LIGHT} dark:shadow-${SHADOW_DARK}`;

/** `RAISED`, and a press shrinks it to the edge. */
export const SHADOW = `${RAISED} active:shadow-${PRESSED_LIGHT} dark:active:shadow-${PRESSED_DARK}`;

/** The soft gradient of a button at rest. */
const REST_GRADIENT = "bg-linear-to-b from-white/15 to-white/0 dark:from-white/10 dark:to-white/0";

/**
 * A box around a text field, raised as a `ButtonBar`, as high as `CONTROL_HEIGHT`, without padding. The shadow draws
 * the edge; the border stays clear and shows the focus inside. A ring would draw outside and make the box look higher
 * than its neighbors.
 */
export const FIELD =
  `${CONTROL_HEIGHT} rounded-md border border-transparent bg-background focus-within:border-ring/30 ` +
  `${REST_GRADIENT} ${RAISED}`;

/** A text field's text. */
export const FIELD_TEXT = "text-sm text-foreground";

/** The gradient of a soft button on hover and press. Light: a lit top, then a shaded top. Dark: a faint light. */
const STATE_GRADIENT =
  "hover:bg-linear-to-b active:bg-linear-to-b hover:from-white/60 hover:to-black/5 active:from-black/10 active:to-white/40 " +
  "dark:hover:from-white/10 dark:hover:to-white/0 dark:active:from-white/0 dark:active:to-white/10";

/** The raised look of a soft gradient button, but only on hover and press: plain at rest (for rows). */
export const HOVER_RAISED =
  `${STATE_GRADIENT} hover:shadow-${SHADOW_LIGHT} active:shadow-${PRESSED_LIGHT} ` +
  `dark:hover:shadow-${SHADOW_DARK} dark:active:shadow-${PRESSED_DARK}`;

/** A hairline edge at rest, for a flat button that needs one. Light in the dark theme: black does not show there. */
export const EDGE = "shadow-[0_0_0_1px_rgba(0,0,0,0.12)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.12)]";

/**
 * A top-to-bottom gradient, light and dark theme. Hover and press swap its stops, so it animates. With `group`, it
 * follows the hover and press of that named group, not its own.
 */
type Stops = [top: string, bottom: string];
export const fade = (light: Stops, dark: Stops, group?: string) => {
  const states = group ? [`group-hover/${group}:`, `group-active/${group}:`] : ["hover:", "active:"];
  const one = (prefix: string, [a, b]: Stops) =>
    `${prefix}from-${a} ${prefix}to-${b} ` +
    states.map((state) => `${prefix}${state}from-${b} ${prefix}${state}to-${a}`).join(" ");
  return `bg-linear-to-b ${states.map((s) => `${s}bg-linear-to-b`).join(" ")} ${one("", light)} ${one("dark:", dark)}`;
};
/** The soft gradient at rest, with the hover and press gradient. */
export const SOFT = `${REST_GRADIENT} ${STATE_GRADIENT}`;

const INSET_LIGHT = "[inset_0_1px_5px_rgba(0,0,0,0.2)]";
const INSET_DARK = "[inset_0_1px_5px_rgba(0,0,0,0.4)]";

/** A flat segment of a `ButtonBar` with the soft gradient. A `ButtonBar` draws the shadow and the corners. */
export const SEGMENT =
  `${SOFT} group items-center justify-center bg-background transition-all duration-150 ease-out ` +
  "hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring";

/** A pressed segment: the accent background and an inset shadow. */
export const SEGMENT_ON = `bg-accent shadow-${INSET_LIGHT} dark:shadow-${INSET_DARK}`;

/** `SEGMENT_ON` while `aria-pressed` (a `Toggle`). */
export const SEGMENT_PRESSED = `aria-pressed:bg-accent aria-pressed:shadow-${INSET_LIGHT} dark:aria-pressed:shadow-${INSET_DARK}`;
