import { cleanup, Clipboard, signal } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { HOVER_RAISED, ICON_SIZE } from "./look";
import { Icon, type IconName } from "./icon";
import { hint } from "./tooltip";

/** The look of a small icon button that turns its icon `foreground` on hover (with `group-hover:` in `iconClass`). */
export const ICON_BUTTON =
  `group ${ICON_SIZE} items-center justify-center rounded-md transition-all duration-150 ease-out ` +
  `hover:bg-accent active:bg-accent focus-visible:ring-2 focus-visible:ring-ring ${HOVER_RAISED}`;

/** How long the check shows after a copy (ms). */
const COPIED_FOR = 2000;

/** Copies `text` to the clipboard; `copied` is then true for 2 s. Call it in a component. */
export function createCopy(text: () => string) {
  const copied = signal(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  cleanup(() => clearTimeout(timer));

  async function copy() {
    // Linux answers "requested": it does not say if the copy worked.
    if ((await Clipboard.writeText(text())) === "failed") return;
    copied.set(true);
    clearTimeout(timer);
    timer = setTimeout(() => copied.set(false), COPIED_FOR);
  }

  return { copied, copy };
}

/**
 * An icon button that copies `text` to the clipboard, then shows a check for 2 s. `icon`: the icon at rest (default:
 * copy). `class` is for layout only; `iconClass` takes `tint-*` classes for the icon (see `Icon`), e.g. `group-hover:`
 * for the button's hover.
 */
export function CopyButton(props: {
  text: string;
  label: string;
  icon?: IconName;
  class?: string;
  iconClass?: string;
}) {
  const { copied, copy } = createCopy(() => props.text);

  return (
    <BaseButton
      onPress={() => void copy()}
      accessibilityLabel={copied() ? "Copied" : props.label}
      tooltip={hint(copied() ? "Copied" : props.label)}
      class={`${ICON_BUTTON} ${props.class ?? ""}`}
    >
      <Icon name={copied() ? "check" : (props.icon ?? "copy")} tintClass={props.iconClass} />
    </BaseButton>
  );
}
