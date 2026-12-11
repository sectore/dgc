import { Text } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { Icon, type IconName, type Tint } from "./icon";
import { hint } from "./tooltip";

export type ButtonVariant = "primary" | "secondary" | "destructive" | "outline" | "ghost";
export type ButtonSize = "default" | "sm" | "icon";

const BASE =
  "flex-row items-center justify-center gap-1.5 rounded-md transition-colors " +
  "focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

const VARIANTS: Record<ButtonVariant, { class: string; tint: Tint }> = {
  primary: {
    class: "bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80",
    tint: "primary-foreground",
  },
  secondary: {
    class: "bg-secondary text-secondary-foreground hover:bg-secondary/80 active:bg-secondary/70",
    tint: "secondary-foreground",
  },
  destructive: {
    class: "bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/80",
    tint: "destructive-foreground",
  },
  outline: {
    class: "border border-border bg-background text-foreground hover:bg-accent active:bg-accent/70",
    tint: "foreground",
  },
  ghost: {
    class: "text-foreground hover:bg-accent active:bg-accent/70",
    tint: "foreground",
  },
};

const SIZES: Record<ButtonSize, string> = {
  default: "h-8 px-3",
  sm: "h-7 px-2.5",
  icon: "size-7",
};

/**
 * A button with a label, an icon or both. An icon-only button needs
 * `accessibilityLabel`. `class` is for layout only (width, flex, margin).
 * `open` keeps it pressed while a menu or popup it opened shows.
 */
export function Button(props: {
  label?: string;
  icon?: IconName;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  open?: boolean;
  accessibilityLabel?: string;
  tooltip?: string;
  class?: string;
  onPress?: () => void;
}) {
  const variant = () => VARIANTS[props.variant ?? "outline"];
  return (
    <BaseButton
      onPress={props.onPress}
      disabled={props.disabled}
      accessibilityLabel={props.accessibilityLabel}
      tooltip={props.tooltip ? hint(props.tooltip) : undefined}
      class={`${BASE} ${variant().class} ${props.open ? "bg-accent" : ""} ${SIZES[props.size ?? "default"]} ${props.class ?? ""}`}
    >
      <If when={props.icon}>
        {(name) => <Icon name={name()} tint={variant().tint} />}
      </If>
      <If when={props.label}>
        <Text
          class={`font-medium uppercase ${props.size === "sm" ? "text-xs" : "text-sm"}`}
        >
          {props.label}
        </Text>
      </If>
    </BaseButton>
  );
}
