import { View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { JSX } from "nsh/jsx-runtime";

const ROW = "min-h-9 flex-row items-center gap-3 px-2 py-1.5";

/** The layout of a list row, with a hairline above it unless it is the first. */
export const rowClass = (first?: boolean) => `${ROW} ${first ? "" : "border-t border-border"}`;

/** A row of a list, with a hairline above it unless it is the first. `class` is for layout only. */
export function ListRow(props: { first?: boolean; class?: string; children?: JSX.Element }) {
  return <View class={`${rowClass(props.first)} ${props.class ?? ""}`}>{props.children}</View>;
}

/** A pressable row that can be the selected one (e.g. a filter). Needs `accessibilityLabel` when its text is not enough. */
export function PressRow(props: {
  selected?: boolean;
  accessibilityLabel?: string;
  class?: string;
  onPress: () => void;
  children?: JSX.Element;
}) {
  return (
    <BaseButton
      selected={props.selected}
      accessibilityLabel={props.accessibilityLabel}
      onPress={props.onPress}
      class={
        `flex-row items-center gap-3 px-2 py-1 transition-colors hover:bg-accent active:bg-accent/70 selected:bg-accent ` +
        `focus-visible:ring-2 focus-visible:ring-ring ${props.class ?? ""}`
      }
    >
      {props.children}
    </BaseButton>
  );
}
