import { View } from "nsh";
import { Button, Popover } from "nsh/base";
import type { JSX } from "nsh/jsx-runtime";
import { CONTROL_HEIGHT, ICON_SIZE, SEGMENT, SEGMENT_ON, SHADOW } from "./look";
import { Icon, type IconName } from "./icon";
import { hint } from "./tooltip";

/**
 * A raised icon button in the look of `IconToggle` that opens something: pressed while `open`. `dot` marks a set
 * value. `label` names it for screen readers and is its tooltip. Without `onPress`, a parent owns the presses (a
 * `Popover` trigger). `joined`: square on the left and as wide as an `IconToggle` with `wide`, for the end of a
 * field.
 */
export function OpenToggle(props: {
  icon: IconName;
  label: string;
  open: boolean;
  dot?: boolean;
  joined?: boolean;
  onPress?: () => void;
}) {
  return (
    // A button, not a view: it takes the keyboard focus, and Space and Enter press it.
    <Button
      tooltip={hint(props.label)}
      accessibilityLabel={props.dot ? `${props.label} (on)` : props.label}
      class={`${props.joined ? `${CONTROL_HEIGHT} w-8 rounded-r-md` : `${ICON_SIZE} rounded-md`} ${SHADOW} ${SEGMENT} ${props.open ? SEGMENT_ON : ""}`}
      onPress={props.onPress}
    >
      <Icon name={props.icon} tint={props.open ? "foreground" : "muted-foreground"} />
      <If when={props.dot}>
        <View class="absolute -right-1 -top-1 size-2 rounded-full bg-highlight" />
      </If>
    </Button>
  );
}

/** An `OpenToggle` that opens `children` below it. */
export function PopoverToggle(props: {
  icon: IconName;
  label: string;
  open: boolean;
  dot?: boolean;
  onOpenChange: (open: boolean) => void;
  children?: JSX.Element;
}) {
  return (
    <Popover
      open={props.open}
      onOpenChange={({ open }) => props.onOpenChange(open)}
      align="end"
      offset={6}
      margin={8}
      popupClass="rounded-lg border border-border bg-popover px-5 pb-7 pt-4 shadow-lg"
      trigger={<OpenToggle icon={props.icon} label={props.label} open={props.open} dot={props.dot} />}
    >
      {props.children}
    </Popover>
  );
}
