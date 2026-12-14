import type { Store } from "../store";

import { Text, View } from "nsh";
import { Button, Checkbox, CopyButton, hint, Icon, ListRow, SizeBar } from "../components";

export function FolderList(props: { store: Store }) {
  const s = props.store;
  return (
    <View>
      <Each of={s.folders()} key="index">
        {(folder, index) => (
          <ListRow first={index() === 0}>
            <View class="min-w-0 flex-1 gap-1">
              <View class="w-full flex-row items-center">
                <View class="min-w-0 shrink">
                  <Checkbox
                    checked={folder().selected && !s.missing().has(folder().path)}
                    disabled={s.missing().has(folder().path)}
                    label={folder().path}
                    onChange={(on) => s.setFolderSelected(folder().path, on)}
                  />
                </View>
                <CopyButton
                  text={s.fullPath(folder().path)}
                  label="Copy path"
                  class="-my-1.5 ml-1"
                  iconClass="tint-muted-foreground transition-colors group-hover:tint-foreground"
                />
                <View class="flex-1" />
                <If when={!folder().home}>
                  <Button
                    icon="x"
                    size="icon"
                    variant="ghost"
                    accessibilityLabel={`Remove ${folder().path} from list`}
                    tooltip="Remove from list"
                    class="-my-1.5 -mr-2"
                    onPress={() => s.removeFolder(folder().path)}
                  />
                </If>
              </View>
              <If
                when={!s.missing().has(folder().path)}
                else={
                  <View class="flex-row items-center gap-1.5">
                    <Icon name="warning-bold" tint="warning" small />
                    <Text class="text-xs uppercase text-warning">Folder not found</Text>
                  </View>
                }
              >
                <View class="flex-row items-center gap-2">
                  <View class="min-w-0 flex-1">
                    <SizeBar track parts={s.folderParts(folder().path)} scale={s.folderScale()} />
                  </View>
                  <Text
                    class="w-8 text-right text-xs text-muted-foreground"
                    tooltip={hint(s.folderShare(folder().path))}
                    accessibilityHint={s.folderShare(folder().path)}
                  >
                    {s.folderPercent(folder().path)}
                  </Text>
                </View>
              </If>
            </View>
          </ListRow>
        )}
      </Each>
    </View>
  );
}
