import { View } from "nsh";
import { Toggle } from "nsh/base";
import { Icon, type IconName } from "./icon";
import { hint } from "./tooltip";

export { ToggleGroup } from "nsh/base";

/**
 * An icon toggle in the look of an icon button: pressed, it has the accent background. `label` names it for
 * screen readers and is its tooltip. Put several in a `ToggleGroup`: one Tab stop, arrow keys between them.
 */
export function IconToggle(props: {
  icon: IconName;
  label: string;
  pressed: boolean;
  onChange: (pressed: boolean) => void;
}) {
  return (
    <View tooltip={hint(props.label)}>
      <Toggle
        pressed={props.pressed}
        accessibilityLabel={props.label}
        onChange={({ pressed }) => props.onChange(pressed)}
        class="group size-7 items-center justify-center rounded-md transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-accent"
      >
        <Icon name={props.icon} tintClass="tint-muted-foreground group-aria-pressed:tint-foreground" />
      </Toggle>
    </View>
  );
}
