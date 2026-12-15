import type { Store } from "../store";

import { Text, View } from "nsh";
import { Button, Checkbox, CopyButton, hint, Icon, ListRow, SizeBar } from "../components";

const MAX_LISTED = 5;

export function unreadableText(paths: string[]): string {
  const more = paths.length > MAX_LISTED ? ["…"] : [];
  const title = `${paths.length} ${paths.length === 1 ? "folder" : "folders"} not readable:`;
  return [title, ...paths.slice(0, MAX_LISTED), ...more].join("\n");
}

/** A warning (the folder is missing) or an error (its scan failed), as the kinds box shows its error. */
function Problem(props: { level: "warning" | "error"; text: string; class?: string }) {
  const error = () => props.level === "error";
  return (
    <View class="flex-row items-center gap-1.5" tooltip={hint(props.text)}>
      <Icon name={error() ? "warning-circle-bold" : "warning-bold"} tint={error() ? "destructive" : "warning"} small />
      <Text
        class={`min-w-0 shrink truncate text-xs ${error() ? "text-destructive" : "text-warning"} ${props.class ?? ""}`}
      >
        {props.text}
      </Text>
    </View>
  );
}

function ScanLine(props: { store: Store; path: string }) {
  const s = props.store;
  const scan = () => s.scanOf(props.path);
  const done = () => {
    const x = scan();
    return x.state === "done" ? x : null;
  };
  const error = () => {
    const x = scan();
    return x.state === "error" ? x.error : null;
  };
  return (
    <If
      when={!s.missing().has(props.path)}
      else={<Problem level="warning" text="Folder not found" class="uppercase" />}
    >
      <If when={scan().state === "idle"}>
        <Text class="text-xs uppercase text-muted-foreground">Not scanned</Text>
      </If>
      <If when={scan().state === "running"}>
        <View class="h-4 justify-center">
          <SizeBar state="busy" class="h-1 w-full" />
        </View>
      </If>
      <If when={error()}>{(e) => <Problem level="error" text={e()} />}</If>
      <If when={done()}>
        {(d) => (
          <View class="flex-row items-center gap-2">
            <View class="min-w-0 flex-1">
              <SizeBar state="done" class="h-1 w-full" track parts={s.folderParts(props.path)} max={s.folderScale()} />
            </View>
            <Text
              class="w-8 text-right text-xs text-muted-foreground"
              tooltip={hint(s.folderShare(props.path))}
              accessibilityHint={s.folderShare(props.path)}
            >
              {s.folderPercent(props.path)}
            </Text>
            <If when={d().unreadable.length > 0}>
              <View tooltip={hint(unreadableText(d().unreadable))} accessibilityLabel={unreadableText(d().unreadable)}>
                <Icon name="warning-bold" tint="warning" small />
              </View>
            </If>
          </View>
        )}
      </If>
    </If>
  );
}

export function FolderList(props: { store: Store }) {
  const s = props.store;
  return (
    <View>
      <Each of={s.listedFolders()} key="index">
        {(folder, index) => (
          <ListRow first={index() === 0}>
            <View class="min-w-0 flex-1 gap-1">
              <View class="w-full flex-row items-center">
                <View class="min-w-0 shrink">
                  <Checkbox
                    checked={folder().selected && !s.missing().has(folder().path)}
                    disabled={s.missing().has(folder().path) ? "all" : s.progress() !== null ? "box" : undefined}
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
                <Button
                  icon="x"
                  size="icon"
                  variant="ghost"
                  accessibilityLabel={`Remove ${folder().path} from list`}
                  tooltip="Remove from list"
                  disabled={s.progress() !== null}
                  class="-my-1.5 -mr-2"
                  onPress={() => s.removeFolder(folder().path)}
                />
              </View>
              <ScanLine store={s} path={folder().path} />
            </View>
          </ListRow>
        )}
      </Each>
    </View>
  );
}
