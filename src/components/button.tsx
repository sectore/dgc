import { Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { Icon, type IconName, type Tint } from "./icon";
import { EDGE, fade, HOVER_RAISED, ICON_SIZE, SHADOW, SOFT, TEXT_HEIGHT } from "./look";
import { hint } from "./tooltip";

export type ButtonVariant = keyof typeof VARIANTS;

/** A variant's look. `off`: its look while disabled, flat; a variant without it fades. */
type Variant = { class: string; text: string; fade: string; tint: Tint; off?: string };

/**
 * A button with a label, an icon or both. An icon-only button is `size="icon"` and needs `accessibilityLabel`; else
 * the label names it (as written, not as drawn in upper case). `class` is for layout only (width, flex, margin);
 * `iconClass` is for the icon's box (e.g. `animate-spin`). `flat` raises it only on hover and press (for rows), `edge`
 * adds a hairline edge at rest to a flat one. `open` keeps it pressed while a menu or popup it opened shows.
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

/** A hard 1px text shadow in the opposite color of the text. */
const UNDER_DARK_TEXT = "text-shadow-[0_1px_0_rgba(255,255,255,0.5)]";
const UNDER_LIGHT_TEXT = "text-shadow-[0_1px_0_rgba(0,0,0,0.4)]";

/** `primary` is the next step, in the highlight color. Disabled, a dimmed highlight: still the next step, not yet. */
const VARIANTS: Record<"primary" | "outline" | "ghost", Variant> = {
  primary: {
    class: "bg-highlight text-highlight-foreground hover:bg-highlight/90 active:bg-highlight/80",
    // White text in the light theme, dark text in the dark theme.
    text: `${UNDER_LIGHT_TEXT} dark:${UNDER_DARK_TEXT}`,
    fade: fade(["white/25", "black/5"], ["white/25", "black/5"]),
    tint: "highlight-foreground",
    off: "bg-highlight/40 text-highlight-foreground",
  },
  outline: {
    class: "bg-background text-foreground hover:bg-accent active:bg-accent",
    text: `${UNDER_DARK_TEXT} dark:${UNDER_LIGHT_TEXT}`,
    fade: SOFT,
    tint: "foreground",
  },
  ghost: {
    class: "text-foreground hover:bg-accent active:bg-accent",
    text: `${UNDER_DARK_TEXT} dark:${UNDER_LIGHT_TEXT}`,
    fade: SOFT,
    tint: "foreground",
  },
};

const SIZES = {
  default: `${TEXT_HEIGHT} px-2.5`,
  icon: ICON_SIZE,
};

export function Button(props: ButtonProps) {
  const variant = () => VARIANTS[props.variant ?? "outline"];
  const off = () => (props.disabled ? variant().off : undefined);
  const look = () => {
    const raised = props.flat ? `${HOVER_RAISED} ${props.edge ? EDGE : ""}` : `${SHADOW} ${variant().fade}`;
    return `${variant().class} ${props.open ? "bg-accent" : ""} ${raised} ${props.disabled ? "opacity-50" : ""}`;
  };
  return (
    <BaseButton
      onPress={props.onPress}
      disabled={props.disabled}
      accessibilityLabel={props.accessibilityLabel ?? props.label}
      tooltip={props.tooltip ? hint(props.tooltip) : undefined}
      class={`${BASE} ${off() ?? look()} ${SIZES[props.size ?? "default"]} ${props.class ?? ""}`}
    >
      <If when={props.icon}>
        {(icon) => (
          // A new box when `iconClass` goes: an ended `animate-spin` keeps its last angle.
          <If when={props.iconClass} else={<Icon name={icon()} tint={variant().tint} />}>
            {(iconClass) => (
              <View class={iconClass()}>
                <Icon name={icon()} tint={variant().tint} />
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
