import { signal, Text, View } from "nsh";
// The one feature on `nsh/base` directly: the bar is used once, a `ui/` wrapper would add nothing.
import { TitleBar as BaseTitleBar } from "nsh/base";
import { Menu } from "nsh/desktop";
import { popupMenu } from "../menu";
import type { Store } from "../store";
import { Button, TextButton } from "../components";
import { barShadow } from "../utils";

/**
 * Our own title bar (with `titleBar: { style: "hidden" }`): the app name, **Scan** (with **Cancel** while a scan
 * runs) and, with `menu`, the `☰` button for the main menu. The base bar moves the window, does what the system's
 * title bar does on a double click, and sets its own left and right padding to keep clear of the window buttons.
 * So our padding goes on an inner row: padding on the bar itself replaces those insets. No right padding next to
 * the `☰` button: its own padding is the gap, about the space between two window buttons. Without it (macOS),
 * `pr-4` keeps **Scan** off the edge. `z-10`: the content comes later and would paint over the shadow.
 */
export function TitleBar(props: { store: Store; menu: boolean }) {
  const s = props.store;
  const open = signal(false);
  const showMenu = async () => {
    open.set(true);
    try {
      await Menu.popup(popupMenu(s));
    } finally {
      open.set(false);
    }
  };
  return (
    <BaseTitleBar class="z-10 shrink-0 bg-background" style={{ boxShadow: barShadow("down") }}>
      <View class="min-h-10 flex-1 flex-row items-center justify-between pl-4">
        <Text class="text-sm font-semibold text-foreground">devgc</Text>
        <View class={`flex-row items-center gap-3 ${props.menu ? "" : "pr-4"}`}>
          <If when={s.progress() !== null}>
            <TextButton label="Cancel" action="Cancel scan" onPress={s.cancel} />
          </If>
          <Button
            label="Scan"
            size="sm"
            busy={s.progress() !== null}
            disabled={s.toScan().length === 0}
            accessibilityLabel="Scan"
            onPress={() => void s.scan()}
          />
          <If when={props.menu}>
            <Button
              icon="list"
              size="icon"
              variant="ghost"
              open={open()}
              accessibilityLabel="Main Menu"
              tooltip="Main Menu"
              onPress={showMenu}
            />
          </If>
        </View>
      </View>
    </BaseTitleBar>
  );
}
