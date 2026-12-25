import { ResizablePanelGroup } from "nsh/base";
import type { JSX } from "nsh/jsx-runtime";

export { ResizablePanel } from "nsh/base";

/**
 * `ResizablePanel`s side by side (or stacked, `vertical`), with a 6 pt line
 * between them that the user drags. `label` says what a handle resizes.
 */
export function Resizable(props: { vertical?: boolean; label: string; children?: JSX.Element }) {
  return (
    <ResizablePanelGroup
      axis={props.vertical ? "vertical" : "horizontal"}
      handleClass={`${props.vertical ? "h-1.5" : "w-1.5"} bg-border/60 group-hover:bg-ring group-active:bg-primary`}
      handleAccessibilityLabel={props.label}
    >
      {props.children}
    </ResizablePanelGroup>
  );
}
