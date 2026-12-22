import type { Store } from "../store";

import { Text, View } from "nsh";
import {
  Checkbox,
  CopyButton,
  hint,
  Icon,
  IconButton,
  ListRow,
  OpenButton,
  ROW_HOVER_ONLY,
  ScanButton,
  SizeBar,
  TextButton,
} from "../components";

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
  const scanning = (path: string) => {
    const scope = s.scope();
    return scope?.of === "folder" && scope.path === path;
  };
  // A press on a row toggles its checkbox, unless the checkbox is off: a missing folder, or a scan runs.
  const toggle = (path: string, selected: boolean) => {
    if (!s.missing().has(path) && s.progress() === null) s.setFolderSelected(path, !selected);
  };
  return (
    <View>
      <Each of={s.listedFolders()} key="index">
        {(folder, index) => (
          <ListRow first={index() === 0} onPress={() => toggle(folder().path, folder().selected)}>
            <View class="min-w-0 flex-1 gap-1">
              <View class="w-full flex-row items-center">
                <View class="group min-w-0 flex-1 flex-row items-center">
                  <View class="min-w-0 shrink">
                    <Checkbox
                      checked={folder().selected && !s.missing().has(folder().path)}
                      disabled={s.missing().has(folder().path) ? "all" : s.progress() !== null ? "box" : undefined}
                      label={folder().path}
                      onChange={(on) => s.setFolderSelected(folder().path, on)}
                    />
                  </View>
                  <View class={`ml-1 flex-row ${ROW_HOVER_ONLY}`}>
                    <CopyButton
                      text={s.fullPath(folder().path)}
                      label="Copy path"
                      iconClass="tint-muted-foreground transition-colors group-hover:tint-foreground"
                    />
                    <If when={!s.missing().has(folder().path)}>
                      <OpenButton
                        label="Open"
                        onPress={() => s.openFolder(folder().path)}
                        iconClass="tint-muted-foreground transition-colors group-hover:tint-foreground"
                      />
                    </If>
                  </View>
                </View>
                <If when={!s.missing().has(folder().path)}>
                  <ScanButton
                    action={`Scan ${folder().path}`}
                    tooltip="Scan folder"
                    running={scanning(folder().path)}
                    disabled={s.scope() !== null || s.trashing() || !folder().selected}
                    flat
                    class="-my-1.5 mr-1"
                    onPress={() => void s.scan(folder().path)}
                  />
                </If>
                <If
                  when={scanning(folder().path)}
                  else={
                    <IconButton
                      icon="x"
                      label={`Remove ${folder().path} from list`}
                      tooltip="Remove folder from list"
                      disabled={s.progress() !== null}
                      flat
                      class="-my-1.5 -mr-1"
                      onPress={() => s.removeFolder(folder().path)}
                    />
                  }
                >
                  <TextButton label="Cancel" action="Cancel scan" onPress={s.cancel} />
                </If>
              </View>
              <ScanLine store={s} path={folder().path} />
            </View>
          </ListRow>
        )}
      </Each>
    </View>
  );
}
