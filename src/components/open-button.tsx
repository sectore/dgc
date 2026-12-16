import { Button as BaseButton } from "nsh/base";
import { ICON_BUTTON } from "./copy-button";
import { Icon } from "./icon";
import { hint } from "./tooltip";

/** An icon button that opens a folder in the file manager, as `CopyButton` looks. */
export function OpenButton(props: { label: string; onPress: () => void; class?: string; iconClass?: string }) {
  return (
    <BaseButton
      onPress={props.onPress}
      accessibilityLabel={props.label}
      tooltip={hint(props.label)}
      class={`${ICON_BUTTON} ${props.class ?? ""}`}
    >
      <Icon name="arrow-square-out" tintClass={props.iconClass} />
    </BaseButton>
  );
}
