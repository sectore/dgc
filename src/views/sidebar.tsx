import type { Store } from "../store";
import { Resizable, ResizablePanel } from "../components";
import { Kinds } from "./kinds";
import { Folders } from "./folders";

/** Folders above Kinds; the user drags the line between them. Each list scrolls below its header. */
export function Sidebar(props: { store: Store }) {
  const s = props.store;
  return (
    <Resizable vertical label="Resize Folders and Kinds">
      <ResizablePanel minSize={160}>
        <Folders store={s} />
      </ResizablePanel>
      <ResizablePanel size={s.kindsHeight()} minSize={140} onResize={(e) => s.setKindsHeight(e.size)}>
        <Kinds store={s} />
      </ResizablePanel>
    </Resizable>
  );
}
