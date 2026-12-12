import { Store } from "../store";

import { Button, Section } from "../components";
import { FolderList } from "./folders-list";

export function Folders(props: { store: Store }) {
  const s = props.store;
  return (
    <Section
      title="Kinds"
      icon="stack"
      action={
        <Button
          icon="plus"
          size="icon"
          variant="ghost"
          accessibilityLabel="Add kind"
          tooltip="Add kind"
          onPress={() => {}}
        />
      }
      class="flex-1"
      scroll
    >
      <FolderList store={s} />
    </Section>
  );
}
