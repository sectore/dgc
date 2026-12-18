import { Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { Icon, type IconName, type Tint } from "./icon";
import { EDGE, fade, HOVER_RAISED, ICON_SIZE, SHADOW, SOFT, TEXT_HEIGHT } from "./look";
import { hint } from "./tooltip";

export type ButtonVariant = "primary" | "secondary" | "destructive" | "outline" | "ghost";
export type ButtonSize = "default" | "icon";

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
  | { size?: "default"; label: string; icon?: IconName; accessibilityLabel?: string }
);

const BASE =
  "flex-row items-center justify-center gap-1.5 rounded-md transition-all duration-150 ease-out " +
  "focus-visible:ring-2 focus-visible:ring-ring";

/** The variants with a fill. */
const FILLED: ReadonlySet<ButtonVariant> = new Set(["primary", "secondary", "destructive"]);

/** A disabled button with a fill: a flat muted surface, so it reads as off. Others fade. */
const OFF = { class: "bg-muted text-muted-foreground", tint: "muted-foreground" } as const;
const FADED = "opacity-50";

/** Hard 1px text shadow in the opposite color of the text: black under light text, white under dark text. */
const SHADOW_BLACK = "text-shadow-[0_1px_0_rgba(0,0,0,0.4)]";
const SHADOW_WHITE = "text-shadow-[0_1px_0_rgba(255,255,255,0.5)]";
const SHADOW_FOR_FG = `${SHADOW_WHITE} dark:text-shadow-[0_1px_0_rgba(0,0,0,0.4)]`;

// `primary` is the next step, in the highlight color. Disabled, a flat dimmed highlight: still the next step, not yet.
// `off`: the disabled look of a variant with a fill, if not `OFF`.
const VARIANTS: Record<
  ButtonVariant,
  { class: string; text: string; fade: string; tint: Tint; off?: { class: string; tint: Tint } }
> = {
  primary: {
    class: "bg-highlight text-highlight-foreground hover:bg-highlight/90 active:bg-highlight/80",
    text: `${SHADOW_BLACK} dark:text-shadow-[0_1px_0_rgba(255,255,255,0.5)]`,
    fade: fade(["white/25", "black/5"], ["white/25", "black/5"]),
    tint: "highlight-foreground",
    off: { class: "bg-highlight/40 text-highlight-foreground", tint: "highlight-foreground" },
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
  default: `${TEXT_HEIGHT} px-2.5`,
  icon: ICON_SIZE,
};

export function Button(props: ButtonProps) {
  const name = () => props.variant ?? "outline";
  const variant = () => VARIANTS[name()];
  const off = () => props.disabled === true && FILLED.has(name());
  const offLook = () => variant().off ?? OFF;
  const tint = (): Tint => (off() ? offLook().tint : variant().tint);
  const look = () => {
    if (off()) return offLook().class;
    const raised = props.flat ? `${HOVER_RAISED} ${props.edge ? EDGE : ""}` : `${SHADOW} ${variant().fade}`;
    return `${variant().class} ${props.open ? "bg-accent" : ""} ${raised} ${props.disabled ? FADED : ""}`;
  };
  return (
    <BaseButton
      onPress={props.onPress}
      disabled={props.disabled}
      accessibilityLabel={props.accessibilityLabel ?? props.label}
      tooltip={props.tooltip ? hint(props.tooltip) : undefined}
      class={`${BASE} ${look()} ${SIZES[props.size ?? "default"]} ${props.class ?? ""}`}
    >
      <If when={props.icon}>
        {(icon) => (
          // A new box when `iconClass` goes: an ended `animate-spin` keeps its last angle.
          <If when={props.iconClass} else={<Icon name={icon()} tint={tint()} />}>
            {(iconClass) => (
              <View class={iconClass()}>
                <Icon name={icon()} tint={tint()} />
              </View>
            )}
          </If>
        )}
      </If>
      <If when={props.label}>
        <Text class={`text-xs font-medium uppercase ${off() ? "" : variant().text}`}>{props.label}</Text>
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
