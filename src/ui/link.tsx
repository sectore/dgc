import { openUrl, Text } from "nsh";
import { Button as BaseButton, Link as BaseLink } from "nsh/base";
import { Icon, type IconName } from "./icon";
import { hint } from "./tooltip";

// A quiet control: muted text and icon, one step darker under the mouse.
const QUIET =
  "group flex-row items-center gap-1.5 rounded-sm text-muted-foreground transition-colors hover:text-foreground " +
  "focus-visible:ring-2 focus-visible:ring-ring";
const TINT = "tint-muted-foreground transition-colors group-hover:tint-foreground";

/**
 * A small muted link to a web page, an icon before its text. No `href`: NSH's own
 * URL hint has the gap that flickers on Linux (see `hint`), so ours shows the URL.
 */
export function Link(props: { label: string; icon: IconName; url: string }) {
  return (
    <BaseLink onPress={() => void openUrl(props.url)} tooltip={hint(props.url)} class={QUIET}>
      <Icon name={props.icon} tintClass={TINT} />
      <Text class="text-xs underline">{props.label}</Text>
    </BaseLink>
  );
}

/**
 * A small muted button: its text, then an icon. `action` says what a press does
 * (the tooltip, and what screen readers say before the text).
 */
export function TextButton(props: { label: string; icon: IconName; action: string; onPress: () => void }) {
  return (
    <BaseButton
      onPress={() => props.onPress()}
      accessibilityLabel={props.action}
      accessibilityHint={props.label}
      tooltip={hint(props.action)}
      class={QUIET}
    >
      <Text class="text-xs uppercase">{props.label}</Text>
      <Icon name={props.icon} tintClass={TINT} />
    </BaseButton>
  );
}
