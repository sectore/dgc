import { Text, View } from "nsh";
import type { Store } from "../store";
import { Button, Checkbox, hint, Icon, ListRow, Resizable, ResizablePanel, Section, SizeBar } from "../ui";

/** Folders above Kinds; the user drags the line between them. Each list scrolls below its header. */
export function Sidebar(props: { store: Store }) {
  const s = props.store;
  return (
    <Resizable vertical label="Resize Folders and Kinds">
      <ResizablePanel minSize={120}>
        <Section
          title="Folders"
          icon="folder"
          action={<Button icon="plus" size="icon" variant="ghost" accessibilityLabel="Add folder" tooltip="Add folder" onPress={() => {}} />}
          class="flex-1"
          scroll
        >
          <FolderList store={s} />
        </Section>
      </ResizablePanel>
      <ResizablePanel size={s.kindsHeight()} minSize={100} onResize={(e) => s.setKindsHeight(e.size)}>
        <Section
          title="Kinds"
          icon="stack"
          action={<Button icon="plus" size="icon" variant="ghost" accessibilityLabel="Add kind" tooltip="Add kind" onPress={() => {}} />}
          class="flex-1"
          scroll
        >
          <KindList store={s} />
        </Section>
      </ResizablePanel>
    </Resizable>
  );
}

/** Scan folders: add (folder picker, step 2), select, remove. */
function FolderList(props: { store: Store }) {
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
                    when={folder().missing}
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
              <If when={!folder().missing}>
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

/** Scan kinds: add (does nothing yet), select, remove. */
function KindList(props: { store: Store }) {
  const s = props.store;
  return (
    <View>
      <Each of={s.kindList()} key={(k) => k.id}>
        {(kind, index) => (
          <ListRow first={index() === 0}>
            <View class="min-w-0 flex-1">
              <Checkbox checked={s.kinds().has(kind().id)} label={kind().name} onChange={(on) => s.setKind(kind().id, on)} />
            </View>
            <Button
              icon="x"
              size="icon"
              variant="ghost"
              accessibilityLabel={`Remove ${kind().name}`}
              tooltip="Remove from list"
              class="-my-1.5 -mr-2"
              onPress={() => s.removeKind(kind().id)}
            />
          </ListRow>
        )}
      </Each>
    </View>
  );
}
