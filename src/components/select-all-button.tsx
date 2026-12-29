import { Button } from "./button";

/**
 * Selects all rows of a box, or unselects them if all are selected. Off if there are none. `what` names the rows,
 * e.g. "folders".
 */
export function SelectAllButton(props: {
  selected: number;
  total: number;
  what: string;
  disabled?: boolean;
  onChange: (selected: boolean) => void;
}) {
  const all = () => props.total > 0 && props.selected === props.total;
  const label = () => (all() ? "Unselect all" : "Select all");
  return (
    <Button
      label={label()}
      accessibilityLabel={`${label()} ${props.what}`}
      size="xs"
      variant="ghost"
      flat
      edge
      disabled={props.disabled || props.total === 0}
      class="self-start"
      onPress={() => props.onChange(!all())}
    />
  );
}
