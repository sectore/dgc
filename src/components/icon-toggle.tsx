import { View } from "nsh";
import { Toggle } from "nsh/base";
import { SOFT } from "./button";
import { Icon, type IconName } from "./icon";
import { hint } from "./tooltip";

// A flat segment with the soft gradient. A `ButtonBar` draws the shadow and the corners.
const TOGGLE =
  `${SOFT} group items-center justify-center bg-background transition-all duration-150 ease-out ` +
  "hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-accent " +
  "aria-pressed:shadow-[inset_0_1px_5px_rgba(0,0,0,0.2)] dark:aria-pressed:shadow-[inset_0_1px_5px_rgba(0,0,0,0.4)]";

/**
 * An icon toggle for a `ButtonBar` (also a bar of one): pressed, it has the accent background and an inset
 * shadow. `wide` adds room left and right of the icon (for a bar of several). `label` names it for screen readers and is its tooltip.
 */
export function IconToggle(props: {
  icon: IconName;
  label: string;
  pressed: boolean;
  wide?: boolean;
  onChange: (pressed: boolean) => void;
}) {
  return (
    <View tooltip={hint(props.label)}>
      <Toggle
        pressed={props.pressed}
        accessibilityLabel={props.label}
        onChange={({ pressed }) => props.onChange(pressed)}
        class={`${props.wide ? "h-6 w-8" : "size-6"} ${TOGGLE}`}
      >
        <Icon name={props.icon} tintClass="tint-muted-foreground group-aria-pressed:tint-foreground" />
      </Toggle>
    </View>
  );
}
