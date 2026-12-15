import { View } from "nsh";
import { Button, Section } from "../components";
import type { Store } from "../store";
import { FolderList } from "./folders-list";

export function Folders(props: { store: Store }) {
  const s = props.store;
  const empty = () => s.folders().length === 0;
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
      scroll={!empty()}
    >
      <If
        when={!empty()}
        else={
          <View class="flex-1 items-center justify-center">
            <Button label="Add folder" icon="plus" onPress={() => void s.addFolder()} />
          </View>
        }
      >
        <FolderList store={s} />
      </If>
    </Section>
  );
}
