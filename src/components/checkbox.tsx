import { Text } from "nsh";
import { Checkbox as BaseCheckbox } from "nsh/base";
import type { JSX } from "nsh/jsx-runtime";
import { Icon } from "./icon";
import { rowClass } from "./list-row";

const BOX =
  "size-3.5 shrink-0 items-center justify-center rounded-sm border border-input bg-background transition-colors " +
  "checked:border-primary checked:bg-primary";

/**
 * A checkbox with an optional text label, truncated at the end when the space is too small. Without `label`, give
 * `accessibilityLabel`. `class` is for layout only. `disabled`: `"box"` fades only the box (the label stays readable),
 * `"all"` fades the label too.
 */
export function Checkbox(props: {
  checked: boolean;
  disabled?: "box" | "all";
  label?: string;
  accessibilityLabel?: string;
  class?: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <BaseCheckbox
      checked={props.checked}
      disabled={props.disabled !== undefined}
      accessibilityLabel={props.accessibilityLabel}
      onChange={({ checked }) => props.onChange(checked)}
      class={`min-w-0 flex-row items-center gap-2 rounded-sm focus-visible:ring-2 focus-visible:ring-ring ${props.class ?? ""}`}
      indicatorClass={`${BOX} ${props.disabled ? "opacity-50" : ""}`}
      indicator={<Mark checked={props.checked} />}
    >
      <If when={props.label}>
        <Text class={`min-w-0 shrink truncate text-sm text-foreground ${props.disabled === "all" ? "opacity-50" : ""}`}>
          {props.label}
        </Text>
      </If>
    </BaseCheckbox>
  );
}

/**
 * A list row that is one checkbox: the box, then `children` as its columns. A
 * press anywhere on the row toggles it.
 */
export function CheckRow(props: {
  first?: boolean;
  checked: boolean;
  accessibilityLabel: string;
  onChange: (checked: boolean) => void;
  children?: JSX.Element;
}) {
  return (
    <BaseCheckbox
      checked={props.checked}
      accessibilityLabel={props.accessibilityLabel}
      onChange={({ checked }) => props.onChange(checked)}
      class={`${rowClass(props.first)} transition-colors hover:bg-accent active:bg-accent/70 focus-visible:ring-2 focus-visible:ring-ring`}
      indicatorClass={BOX}
      indicator={<Mark checked={props.checked} />}
    >
      {props.children}
    </BaseCheckbox>
  );
}

function Mark(props: { checked: boolean }) {
  return (
    <If when={props.checked}>
      <Icon name="check-bold" small tint="primary-foreground" />
    </If>
  );
}
