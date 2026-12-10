import { inputModality, keymap, LayoutAnimation, signal, Text, View } from "nsh";
import type { Store } from "./store";
import { KINDS } from "./model";
import { Button, Checkbox, hint, Icon, ListRow, Section, SizeBar } from "./ui";

type Box = "folders" | "kinds";

/** The swap: a soft start and a long, gentle settle (Material's standard curve). */
const SWAP = { duration: 320, update: { type: "bezier" as const, bezier: [0.4, 0, 0.2, 1] as [number, number, number, number] } };

/**
 * Folders and Kinds, one above the other. The active box gets 2/3 of the
 * height, the other 1/3 (users add kinds, so Kinds needs room too); each list
 * scrolls below its header. Nothing moves unless the user asks:
 *
 * - Click (or Space / Enter) on a title toggles: the small box grows, the
 *   large one shrinks. The title's icon says which (− shrinks, ⇕ grows).
 * - Keyboard: the focus coming into a box from the keyboard grows it (Tab,
 *   Alt+F, Alt+K: GTK's Alt+letter convention). A click does not: it would
 *   grow a box before its title's toggle runs.
 *
 * The swap animates.
 */
export function Sidebar(props: { store: Store; class?: string }) {
  const active = signal<Box>("folders");
  const activate = (box: Box) => {
    if (active() === box) return;
    LayoutAnimation.configureNext(SWAP);
    active.set(box);
  };
  const other = (box: Box): Box => (box === "folders" ? "kinds" : "folders");

  const toggle = (box: Box) => activate(active() === box ? other(box) : box);
  const focusIn = (box: Box) => {
    if (inputModality() === "keyboard") activate(box);
  };

  const titles: Partial<Record<Box, { focus(): void }>> = {};
  const jump = (box: Box) => {
    activate(box);
    titles[box]?.focus();
  };
  keymap.bind({
    "alt+f": () => jump("folders"),
    "alt+k": () => jump("kinds"),
  });

  const share = (box: Box) => ({ flexGrow: active() === box ? 2 : 1, flexBasis: 0 });

  return (
    <View class={`gap-3 ${props.class ?? ""}`}>
      <Section
        title="Folders"
        action={<Button icon="plus" size="icon" variant="ghost" accessibilityLabel="Add folder" onPress={() => {}} />}
        style={share("folders")}
        scroll
        onTitlePress={() => toggle("folders")}
        titleRef={(node) => (titles.folders = node)}
        titleTooltip="Alt+F"
        expanded={active() === "folders"}
        onFocusIn={() => focusIn("folders")}
      >
        <FolderList store={props.store} />
      </Section>
      <Section
        title="Kinds"
        style={share("kinds")}
        scroll
        onTitlePress={() => toggle("kinds")}
        titleRef={(node) => (titles.kinds = node)}
        titleTooltip="Alt+K"
        expanded={active() === "kinds"}
        onFocusIn={() => focusIn("kinds")}
      >
        <KindList store={props.store} />
      </Section>
    </View>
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
                        <Icon name="triangle-alert" size={14} tint="warning" />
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

/** One checkbox per kind. */
function KindList(props: { store: Store }) {
  const s = props.store;
  return (
    <View class="gap-2 px-2 pb-1">
      <Each of={KINDS}>
        {(kind) => (
          <Checkbox checked={s.kinds().has(kind().id)} label={kind().name} onChange={(on) => s.setKind(kind().id, on)} />
        )}
      </Each>
    </View>
  );
}
