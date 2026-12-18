import { Text, View } from "nsh";
import { Toggle } from "nsh/base";
import { ICON_SIZE, CONTROL_HEIGHT, SEGMENT, SEGMENT_PRESSED } from "./look";
import { Icon, type IconName } from "./icon";
import { hint } from "./tooltip";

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
        class={`${props.wide ? `${CONTROL_HEIGHT} w-8` : ICON_SIZE} ${SEGMENT} ${SEGMENT_PRESSED}`}
      >
        <Icon name={props.icon} tintClass="tint-muted-foreground group-aria-pressed:tint-foreground" />
      </Toggle>
    </View>
  );
}

/** A text toggle for a `ButtonBar`, as `IconToggle` with `wide`, wider for a longer text. `label` is for screen readers; without it, `text` names it. */
export function TextToggle(props: {
  text: string;
  label?: string;
  pressed: boolean;
  onChange: (pressed: boolean) => void;
}) {
  return (
    <Toggle
      pressed={props.pressed}
      accessibilityLabel={props.label ?? props.text}
      onChange={({ pressed }) => props.onChange(pressed)}
      class={`${CONTROL_HEIGHT} min-w-8 px-1.5 ${SEGMENT} ${SEGMENT_PRESSED}`}
    >
      <Text class="text-xs uppercase text-muted-foreground group-aria-pressed:text-foreground">{props.text}</Text>
    </Toggle>
  );
}
