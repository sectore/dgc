import { ToggleGroup } from "nsh/base";
import type { JSX } from "nsh/jsx-runtime";
import { SHADOW } from "./button";

/**
 * Toggles (`IconToggle`) joined into one raised shape with a 1 px divider between them. The bar draws
 * the shadow (it stays while a segment is pressed) and the corners; the toggles draw their own fill. One Tab stop, arrow keys between the toggles.
 * `class` is for layout only.
 */
export function ButtonBar(props: { children?: JSX.Element; class?: string }) {
  return (
    <ToggleGroup
      axis="horizontal"
      class={`flex-row gap-px overflow-hidden rounded-md bg-border ${SHADOW} ${props.class ?? ""}`}
    >
      {props.children}
    </ToggleGroup>
  );
}
