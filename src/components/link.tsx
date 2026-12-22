import { Text } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { hint } from "./tooltip";

// A quiet control: muted text, one step darker under the mouse.
const QUIET =
  "group flex-row items-center gap-1.5 rounded-sm text-muted-foreground transition-colors hover:text-foreground " +
  "focus-visible:ring-2 focus-visible:ring-ring";

/**
 * A small muted button with text only. `action` says what a press does (the tooltip, and
 * what screen readers say before the text).
 */
export function TextButton(props: { label: string; action: string; onPress: () => void }) {
  return (
    <BaseButton
      onPress={() => props.onPress()}
      accessibilityLabel={props.action}
      accessibilityHint={props.label}
      tooltip={hint(props.action)}
      class={QUIET}
    >
      <Text class="text-xs uppercase">{props.label}</Text>
    </BaseButton>
  );
}
