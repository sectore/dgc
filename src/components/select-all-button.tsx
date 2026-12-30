import { Text, View } from "nsh";
import { selectedCount } from "../utils";
import { Button } from "./button";

/**
 * How many rows of a box are selected ("4 of 5 selected"), then a button that selects all, or unselects them if all
 * are selected. Off if there are no rows. `what` names the rows, e.g. "folders".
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
    <View class="flex-row items-center gap-2">
      <Text class="text-xs font-normal uppercase text-card-foreground">
        {selectedCount(props.selected, props.total)}
      </Text>
      <Button
        label={label()}
        accessibilityLabel={`${label()} ${props.what}`}
        size="xs"
        variant="ghost"
        flat
        edge
        disabled={props.disabled || props.total === 0}
        onPress={() => props.onChange(!all())}
      />
    </View>
  );
}
