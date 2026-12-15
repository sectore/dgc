import { Button, Section } from "../components";
import type { Store } from "../store";
import { FolderList } from "./folders-list";

export function Folders(props: { store: Store }) {
  const s = props.store;
  return (
    <Section
      title="Folders to scan"
      icon="folder"
      busy={s.progress() !== null}
      action={
        <Button
          icon="plus"
          size="icon"
          variant="ghost"
          accessibilityLabel="Add folder"
          tooltip="Add folder"
          onPress={() => void s.addFolder()}
        />
      }
      class="flex-1"
      scroll
    >
      <FolderList store={s} />
    </Section>
  );
}
