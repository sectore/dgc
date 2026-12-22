import { View } from "nsh";
import { Button, IconButton, ScanButton, Section, TextButton } from "../components";
import type { Store } from "../store";
import { FolderList } from "./folders-list";

export function Folders(props: { store: Store }) {
  const s = props.store;
  const empty = () => s.folders().length === 0;
  return (
    <Section
      title="Folders to scan"
      icon="folder"
      action={
        <View class="flex-row items-center gap-2">
          <If when={!empty()}>
            <If when={s.scope()?.of === "all"}>
              <TextButton label="Cancel" action="Cancel scan" onPress={s.cancel} />
            </If>
            <ScanButton
              action="Scan"
              tooltip="Scan selected folders"
              running={s.scope()?.of === "all"}
              disabled={s.scope() !== null || s.trashing() || s.toScan().length === 0}
              onPress={() => void s.scan()}
            />
          </If>
          <IconButton icon="plus" label="Add folder" onPress={() => void s.addFolder()} />
        </View>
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
