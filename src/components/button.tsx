import { Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { Icon, type IconName, type Tint } from "./icon";
import { hint } from "./tooltip";

export type ButtonVariant = "primary" | "secondary" | "destructive" | "outline" | "ghost";
export type ButtonSize = "default" | "sm" | "icon";

/**
 * A button with a label, an icon or both. An icon-only button is `size="icon"` and needs
 * `accessibilityLabel`; else the label names it (as written, not as drawn in upper case). `class` is for layout only (width, flex, margin); `iconClass` is for the
 * icon's box (e.g. `animate-spin`). `flat` raises it only on hover and press (for rows), `edge` adds a hairline edge at rest to a flat one. `open` keeps it pressed while a menu or popup it opened shows.
 */
type ButtonProps = {
  variant?: ButtonVariant;
  disabled?: boolean;
  open?: boolean;
  flat?: boolean;
  edge?: boolean;
  tooltip?: string;
  class?: string;
  iconClass?: string;
  onPress?: () => void;
} & (
  | { size: "icon"; icon: IconName; accessibilityLabel: string; label?: never }
  | { size?: "default" | "sm"; label: string; icon?: IconName; accessibilityLabel?: string }
);

const BASE =
  "flex-row items-center justify-center gap-1.5 rounded-md transition-all duration-150 ease-out " +
  "focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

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
const EDGE = "shadow-[0_0_0_1px_rgba(0,0,0,0.12)] dark:shadow-[0_0_0_1px_rgba(0,0,0,0.4)]";

/** Hard 1px text shadow in the opposite color of the text: black under light text, white under dark text. */
const SHADOW_BLACK = "text-shadow-[0_1px_0_rgba(0,0,0,0.4)]";
const SHADOW_WHITE = "text-shadow-[0_1px_0_rgba(255,255,255,0.5)]";
const SHADOW_FOR_FG = `${SHADOW_WHITE} dark:text-shadow-[0_1px_0_rgba(0,0,0,0.4)]`;
const SHADOW_FOR_INVERSE = `${SHADOW_BLACK} dark:text-shadow-[0_1px_0_rgba(255,255,255,0.5)]`;

/** A top-to-bottom gradient, light and dark theme. Hover and press swap its stops, so it animates. */
type Stops = [top: string, bottom: string];
const fade = (light: Stops, dark: Stops) => {
  const one = (prefix: string, [a, b]: Stops) =>
    `${prefix}from-${a} ${prefix}to-${b} ` +
    ["hover:", "active:"].map((state) => `${prefix}${state}from-${b} ${prefix}${state}to-${a}`).join(" ");
  return `bg-linear-to-b ${one("", light)} ${one("dark:", dark)}`;
};
/** The soft gradient at rest, with the hover and press gradient. */
export const SOFT = `bg-linear-to-b from-white/15 to-white/0 dark:from-white/10 dark:to-white/0 ${STATE_GRADIENT}`;

const VARIANTS: Record<ButtonVariant, { class: string; text: string; fade: string; tint: Tint }> = {
  primary: {
    class: "bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80",
    text: SHADOW_FOR_INVERSE,
    fade: fade(["white/15", "white/0"], ["white/40", "black/10"]),
    tint: "primary-foreground",
  },
  secondary: {
    class: "bg-secondary text-secondary-foreground hover:bg-secondary/80 active:bg-secondary/70",
    text: SHADOW_FOR_FG,
    fade: fade(["white/40", "black/10"], ["white/10", "white/0"]),
    tint: "secondary-foreground",
  },
  destructive: {
    class: "bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/80",
    text: SHADOW_BLACK,
    fade: SOFT,
    tint: "destructive-foreground",
  },
  outline: {
    class: "bg-background text-foreground hover:bg-accent active:bg-accent",
    text: SHADOW_FOR_FG,
    fade: SOFT,
    tint: "foreground",
  },
  ghost: {
    class: "text-foreground hover:bg-accent active:bg-accent",
    text: SHADOW_FOR_FG,
    fade: SOFT,
    tint: "foreground",
  },
};

const SIZES: Record<ButtonSize, string> = {
  default: "h-8 px-3",
  sm: "h-7 px-2.5",
  icon: "size-6",
};

export function Button(props: ButtonProps) {
  const variant = () => VARIANTS[props.variant ?? "outline"];
  return (
    <BaseButton
      onPress={props.onPress}
      disabled={props.disabled}
      accessibilityLabel={props.accessibilityLabel ?? props.label}
      tooltip={props.tooltip ? hint(props.tooltip) : undefined}
      class={`${BASE} ${variant().class} ${props.open ? "bg-accent" : ""} ${SIZES[props.size ?? "default"]} ${props.flat ? `${HOVER_RAISED} ${props.edge ? EDGE : ""}` : `${SHADOW} ${variant().fade}`} ${props.class ?? ""}`}
    >
      <If when={props.icon}>
        {(name) => (
          // A new box when `iconClass` goes: an ended `animate-spin` keeps its last angle.
          <If when={props.iconClass} else={<Icon name={name()} tint={variant().tint} />}>
            {(iconClass) => (
              <View class={iconClass()}>
                <Icon name={name()} tint={variant().tint} />
              </View>
            )}
          </If>
        )}
      </If>
      <If when={props.label}>
        <Text class={`font-medium uppercase ${variant().text} ${props.size === "sm" ? "text-xs" : "text-sm"}`}>{props.label}</Text>
      </If>
    </BaseButton>
  );
}

/** An icon-only ghost button. `label` names it for screen readers and is the tooltip, unless `tooltip` is shorter. */
export function IconButton(props: {
  icon: IconName;
  label: string;
  tooltip?: string;
  disabled?: boolean;
  open?: boolean;
  flat?: boolean;
  class?: string;
  iconClass?: string;
  onPress?: () => void;
}) {
  return (
    <Button
      icon={props.icon}
      size="icon"
      variant="ghost"
      accessibilityLabel={props.label}
      tooltip={props.tooltip ?? props.label}
      disabled={props.disabled}
      open={props.open}
      flat={props.flat}
      class={props.class}
      iconClass={props.iconClass}
      onPress={props.onPress}
    />
  );
}
