import { View } from "nsh";
import { Button, Popover } from "nsh/base";
import type { JSX } from "nsh/jsx-runtime";
import { ICON_SIZE, SEGMENT, SEGMENT_ON, SHADOW } from "./look";
import { Icon, type IconName } from "./icon";
import { hint } from "./tooltip";

/**
 * An icon button in the look of `IconToggle` that opens `children` below it. Pressed while open. `dot` marks a
 * set value. `label` names it for screen readers and is its tooltip.
 */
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
      popupClass="rounded-lg border border-border bg-popover px-6 pb-6 pt-4 shadow-lg"
      trigger={
        // A button, not a view: it takes the keyboard focus, and Space and Enter open the popover.
        <Button
          tooltip={hint(props.label)}
          accessibilityLabel={props.dot ? `${props.label} (on)` : props.label}
          class={`${ICON_SIZE} rounded-md ${SHADOW} ${SEGMENT} ${props.open ? SEGMENT_ON : ""}`}
        >
          <Icon name={props.icon} tint={props.open ? "foreground" : "muted-foreground"} />
          <If when={props.dot}>
            <View class="absolute -right-1 -top-1 size-2 rounded-full bg-highlight" />
          </If>
        </Button>
      }
    >
      {props.children}
    </Popover>
  );
}
