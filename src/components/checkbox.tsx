import { Text } from "nsh";
import { Checkbox as BaseCheckbox } from "nsh/base";
import type { JSX } from "nsh/jsx-runtime";
import type { Check } from "../model";
import { fade } from "./look";
import { Icon } from "./icon";
import { rowClass } from "./list-row";

// A flat box in the look of the buttons: checked like primary, unchecked like secondary, a softer gradient, no drop
// shadow. It reacts to the pointer anywhere on its checkbox (`group/box`), as a press does.
const BOX = "size-3.5 shrink-0 items-center justify-center rounded-sm border transition-all duration-150 ease-out";
const CHECKED =
  "border-primary bg-primary group-hover/box:bg-primary/90 group-active/box:bg-primary/80 " +
  fade(["white/10", "white/0"], ["white/20", "black/5"], "box");
const UNCHECKED =
  "border-input bg-secondary group-hover/box:bg-secondary/80 group-active/box:bg-secondary/70 " +
  fade(["white/20", "black/5"], ["white/10", "white/0"], "box");
const boxClass = (checked: Check) => `${BOX} ${checked ? CHECKED : UNCHECKED}`;

/**
 * A checkbox with an optional text label, truncated at the end when the space is too small. The label is bold
 * while checked; `labelClass` replaces its text style (size, weight, color). Without `label`, give
 * `accessibilityLabel`. `class` is for layout only. `disabled`: `"box"` fades only the box (the label stays readable),
 * `"all"` fades the label too. A press on "mixed" asks for unchecked.
 */
export function Checkbox(props: {
  checked: Check;
  disabled?: "box" | "all";
  label?: string;
  labelClass?: string;
  accessibilityLabel?: string;
  class?: string;
  onChange: (checked: boolean) => void;
}) {
  const text = () => props.labelClass ?? `text-sm text-foreground ${props.checked ? "font-semibold" : ""}`;
  return (
    <BaseCheckbox
      checked={props.checked === true}
      indeterminate={props.checked === "mixed"}
      disabled={props.disabled !== undefined}
      accessibilityLabel={props.accessibilityLabel}
      onChange={() => props.onChange(props.checked === false)}
      class={`group/box min-w-0 flex-row items-center gap-2 rounded-sm focus-visible:ring-2 focus-visible:ring-ring ${props.class ?? ""}`}
      indicatorClass={`${boxClass(props.checked)} ${props.disabled ? "opacity-50" : ""}`}
      indicator={<Mark checked={props.checked} />}
    >
      <If when={props.label}>
        <Text class={`min-w-0 shrink truncate ${text()} ${props.disabled === "all" ? "opacity-50" : ""}`}>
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
      class={`group/box ${rowClass(props.first)} transition-colors hover:bg-accent active:bg-accent/70 focus-visible:ring-2 focus-visible:ring-ring`}
      indicatorClass={boxClass(props.checked)}
      indicator={<Mark checked={props.checked} />}
    >
      {props.children}
    </BaseCheckbox>
  );
}

function Mark(props: { checked: Check }) {
  return (
    <If when={props.checked}>
      <Icon name={props.checked === "mixed" ? "minus-bold" : "check-bold"} small tint="primary-foreground" />
    </If>
  );
}
