import { Text } from "nsh";
import { Checkbox as BaseCheckbox } from "nsh/base";
import { Icon } from "./icon";

/**
 * A checkbox with an optional text label. Without `label`, give
 * `accessibilityLabel`. `class` is for layout only.
 */
export function Checkbox(props: {
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  label?: string;
  accessibilityLabel?: string;
  class?: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <BaseCheckbox
      checked={props.checked}
      indeterminate={props.indeterminate}
      disabled={props.disabled}
      accessibilityLabel={props.accessibilityLabel}
      onChange={({ checked }) => props.onChange(checked)}
      class={`flex-row items-center gap-2 rounded-sm focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 ${props.class ?? ""}`}
      indicatorClass={
        "size-4 shrink-0 items-center justify-center rounded-sm border border-input bg-background transition-colors " +
        "checked:border-primary checked:bg-primary indeterminate:border-primary indeterminate:bg-primary"
      }
      indicator={
        <If when={props.checked || props.indeterminate}>
          <Icon name={props.indeterminate ? "minus" : "check"} size={12} tint="primary-foreground" />
        </If>
      }
    >
      <If when={props.label}>
        <Text class="text-sm text-foreground">{props.label}</Text>
      </If>
    </BaseCheckbox>
  );
}
