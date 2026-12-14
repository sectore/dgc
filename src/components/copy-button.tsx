import { cleanup, Clipboard, signal, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { JSX } from "nsh/jsx-runtime";
import { Icon } from "./icon";
import { hint } from "./tooltip";

/** How long the check shows after a copy (ms). */
const COPIED_FOR = 2000;

/**
 * Copies `text` to the clipboard, then shows a check for 2 s. `children` (e.g. the text itself) come before the
 * icon and copy on press too; they can follow the hover with `group-hover:`. `class` is for layout only;
 * `iconClass` takes `tint-*` classes for the icon (see `Icon`).
 */
export function CopyButton(props: {
  text: string;
  label: string;
  class?: string;
  iconClass?: string;
  children?: JSX.Element;
}) {
  const copied = signal(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  cleanup(() => clearTimeout(timer));

  async function copy() {
    // Linux answers "requested": it does not say if the copy worked.
    if ((await Clipboard.writeText(props.text)) === "failed") return;
    copied.set(true);
    clearTimeout(timer);
    timer = setTimeout(() => copied.set(false), COPIED_FOR);
  }

  return (
    <BaseButton
      onPress={() => void copy()}
      accessibilityLabel={copied() ? "Copied" : props.label}
      tooltip={hint(copied() ? "Copied" : props.label)}
      class={`group min-w-0 flex-row items-center rounded-md transition-colors hover:bg-accent active:bg-accent/70 focus-visible:ring-2 focus-visible:ring-ring ${props.class ?? ""}`}
    >
      {props.children}
      <View class="size-7 items-center justify-center">
        <Icon name={copied() ? "check" : "copy"} tintClass={props.iconClass} />
      </View>
    </BaseButton>
  );
}
