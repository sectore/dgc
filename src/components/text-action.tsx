import { Button as BaseButton } from "nsh/base";
import type { JSX } from "nsh/jsx-runtime";
import { Icon, type IconName } from "./icon";
import { hint } from "./tooltip";

/**
 * A line of text that is one button, with an icon after it. `label` says what a press does. `class` is for layout
 * only; `iconClass` takes `tint-*` classes for the icon (see `Icon`).
 */
export function TextAction(props: {
  icon: IconName;
  label: string;
  onPress: () => void;
  class?: string;
  iconClass?: string;
  children?: JSX.Element;
}) {
  return (
    <BaseButton
      onPress={() => props.onPress()}
      accessibilityLabel={props.label}
      tooltip={hint(props.label)}
      // `pl-5`: as wide as the icon and its gap, so the text stays centered.
      class={`group h-5 flex-row items-center gap-1 rounded-sm pl-5 focus-visible:ring-2 focus-visible:ring-ring ${props.class ?? ""}`}
    >
      {props.children}
      <Icon name={props.icon} tintClass={props.iconClass} />
    </BaseButton>
  );
}
