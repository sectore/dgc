import type { Store } from "../store";

import { Text, View } from "nsh";
import { Button, Checkbox, hint, Icon, ListRow, SizeBar } from "../components";

export function FolderList(props: { store: Store }) {
  const s = props.store;
  return (
    <View>
      <Each of={s.folders()} key="index">
        {(folder, index) => (
          <ListRow first={index() === 0}>
            <View class="min-w-0 flex-1 gap-1">
              <View class="w-full flex-row items-center gap-2">
                <View class="min-w-0 flex-1">
                  <If
                    when={s.missing().has(folder().path)}
                    else={
                      <Checkbox
                        checked={folder().selected}
                        label={folder().path}
                        onChange={(on) => s.setFolderSelected(folder().path, on)}
                      />
                    }
                  >
                    <View class="flex-row items-center gap-2">
                      <Checkbox
                        checked={false}
                        disabled
                        accessibilityLabel={`${folder().path} (folder not found)`}
                        onChange={() => {}}
                      />
                      <View tooltip={hint("Folder not found")} accessibilityLabel="Folder not found">
                        <Icon name="warning" tint="warning" />
                      </View>
                      <Text class="min-w-0 flex-1 truncate text-sm text-muted-foreground">{folder().path}</Text>
                    </View>
                  </If>
                </View>
                <If when={!folder().home}>
                  <Button
                    icon="x"
                    size="icon"
                    variant="ghost"
                    accessibilityLabel={`Remove ${folder().path}`}
                    tooltip="Remove from list"
                    class="-my-1.5 -mr-2"
                    onPress={() => s.removeFolder(folder().path)}
                  />
                </If>
              </View>
              <If when={!s.missing().has(folder().path)}>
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
