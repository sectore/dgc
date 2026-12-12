import type { Store } from "../store";
import { Button, Resizable, ResizablePanel, Section } from "../components";
import { Kinds } from "./kinds";
import { Folders } from "./folders";

/** Folders above Kinds; the user drags the line between them. Each list scrolls below its header. */
export function Sidebar(props: { store: Store }) {
  const s = props.store;
  return (
    <Resizable vertical label="Resize Folders and Kinds">
      <ResizablePanel minSize={120}>
        <Section
          title="Folders"
          icon="folder"
          action={
            <Button
              icon="plus"
              size="icon"
              variant="ghost"
              accessibilityLabel="Add folder"
              tooltip="Add folder"
              onPress={() => {}}
            />
          }
          class="flex-1"
          scroll
        >
          <Folders store={s} />
        </Section>
      </ResizablePanel>
      <ResizablePanel size={s.kindsHeight()} minSize={100} onResize={(e) => s.setKindsHeight(e.size)}>
        <Kinds store={s} />
      </ResizablePanel>
    </Resizable>
  );
}
