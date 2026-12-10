import { ResizablePanelGroup } from "nsh/base";
import type { JSX } from "nsh/jsx-runtime";

export { ResizablePanel } from "nsh/base";

/**
 * `ResizablePanel`s side by side (or stacked, `vertical`), with a hairline
 * between them that the user drags. `label` says what a handle resizes.
 */
export function Resizable(props: { vertical?: boolean; label: string; children?: JSX.Element }) {
  return (
    <ResizablePanelGroup
      axis={props.vertical ? "vertical" : "horizontal"}
      handleClass="bg-border group-hover:bg-ring group-active:bg-primary"
      handleAccessibilityLabel={props.label}
    >
      {props.children}
    </ResizablePanelGroup>
  );
}
