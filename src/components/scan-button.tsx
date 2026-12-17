import { Button, IconButton, type ButtonVariant } from "./button";

const ICON = "arrows-clockwise";

/**
 * A scan button: the same icon everywhere, rotating while its scan runs. With `label`, a small button with the
 * icon and the text; without it, an icon button (which ignores `variant`). `action` names it for screen readers and is the icon button's
 * tooltip, unless `tooltip` is shorter.
 */
export function ScanButton(props: {
  label?: string;
  action: string;
  tooltip?: string;
  running: boolean;
  variant?: ButtonVariant;
  flat?: boolean;
  edge?: boolean;
  disabled?: boolean;
  class?: string;
  onPress: () => void;
}) {
  const iconClass = () => (props.running ? "animate-spin" : undefined);
  return (
    <If
      when={props.label}
      else={
        <IconButton
          icon={ICON}
          label={props.action}
          tooltip={props.tooltip}
          disabled={props.disabled}
          flat={props.flat}
          class={props.class}
          iconClass={iconClass()}
          onPress={props.onPress}
        />
      }
    >
      {(label) => (
        <Button
          label={label()}
          icon={ICON}
          size="sm"
          variant={props.variant}
          flat={props.flat}
          edge={props.edge}
          accessibilityLabel={props.action}
          disabled={props.disabled}
          class={props.class}
          iconClass={iconClass()}
          onPress={props.onPress}
        />
      )}
    </If>
  );
}
