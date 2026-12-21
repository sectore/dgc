import { cleanup, signal, Text, View, type ViewRef } from "nsh";
// The one feature on `nsh/base` directly: the bar is used once, a `ui/` wrapper would add nothing.
import { TitleBar as BaseTitleBar } from "nsh/base";
import { Menu } from "nsh/desktop";
import { popupMenu } from "../menu";
import type { Store } from "../store";
import { Button, IconButton, ScanButton } from "../components";
import { barShadow } from "../utils";

type Cell = { index: number; ch: string; bold: boolean };

const SHORT = cells("DGC", true);
const LONG = cells("DEV GARBAGE COLLECTOR", false);
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
// Frame time (ms), random letters per char, frames over which the chars start.
const FRAME = 40;
const STEPS = 4;
const SPREAD = 6;

function cells(text: string, allBold: boolean): Cell[] {
  return [...text].map((ch, index) => ({ index, ch, bold: allBold || index === 0 || text[index - 1] === " " }));
}

const scramble = (cell: Cell | undefined, random: () => number): Cell | undefined =>
  cell && cell.ch !== " " ? { ...cell, ch: LETTERS[Math.floor(random() * LETTERS.length)] ?? cell.ch } : cell;

export function frame(from: Cell[], to: Cell[], starts: number[], t: number, random = Math.random): Cell[] {
  const out: Cell[] = [];
  for (let i = 0; i < Math.max(from.length, to.length); i++) {
    const start = starts[i] ?? 0;
    const shown = t < start ? from[i] : t >= start + STEPS ? to[i] : scramble(to[i] ?? from[i], random);
    if (shown) out.push(shown);
  }
  return out;
}

/** Hover shows the long name, leave the short one, char by char through random letters. */
function Name() {
  const shown = signal(SHORT);
  let target = SHORT;
  // The view's size, which onMouseLeave lacks: it tells a press from a real leave.
  let size = { width: 0, height: 0 };
  let timer: ReturnType<typeof setInterval> | undefined;
  const show = (to: Cell[]) => {
    if (to === target) return;
    const from = target;
    target = to;
    const starts = Array.from({ length: Math.max(from.length, to.length) }, () => Math.floor(Math.random() * SPREAD));
    const last = Math.max(...starts) + STEPS;
    let t = 0;
    clearInterval(timer);
    timer = setInterval(() => {
      shown.set(frame(from, to, starts, ++t));
      if (t >= last) clearInterval(timer);
    }, FRAME);
  };
  cleanup(() => clearInterval(timer));
  return (
    <View
      class="flex-1 flex-row items-center self-stretch"
      onLayout={(e) => (size = e.bounds.size)}
      onMouseEnter={() => show(LONG)}
      // A press on the bar (it drags the window) reports a leave inside the view.
      onMouseLeave={({ position: { x, y } }) => {
        if (x <= 0 || y <= 0 || x >= size.width || y >= size.height) show(SHORT);
      }}
    >
      <Each of={shown()} key="index">
        {(cell) => (
          <Text class={`text-sm text-foreground ${cell().bold ? "font-bold" : "font-normal"}`}>
            {cell().ch === " " ? "\u00a0" : cell().ch}
          </Text>
        )}
      </Each>
    </View>
  );
}

/**
 * Our own title bar (with `titleBar: { style: "hidden" }`): the app name, **Free** (the Nix GC, when Nix is found),
 * **Scan** and, with `menu`, the `☰` button for the main menu. The base bar moves the window, does what the system's
 * title bar does on a double click, and sets its own left and right padding to keep clear of the window buttons.
 * So our padding goes on an inner row: padding on the bar itself replaces those insets. No right padding next to
 * the `☰` button: its own padding is the gap, about the space between two window buttons. Without it (macOS),
 * `pr-4` keeps **Scan** off the edge. `z-10`: the content comes later and would paint over the shadow.
 */
export function TitleBar(props: { store: Store; menu: boolean }) {
  const s = props.store;
  const open = signal(false);
  let anchor: ViewRef | undefined;
  const showMenu = async () => {
    open.set(true);
    try {
      // Below the button, not at the pointer.
      const m = await anchor?.measure();
      const at = m ? { x: m.pagePosition.x, y: m.pagePosition.y + m.bounds.size.height } : undefined;
      await Menu.popup(popupMenu(s), at);
    } finally {
      open.set(false);
    }
  };
  return (
    <BaseTitleBar class="z-10 shrink-0 bg-background" style={{ boxShadow: barShadow("down") }}>
      <View class="min-h-10 flex-1 flex-row items-center justify-between pl-4">
        <Name />
        <View class={`flex-row items-center gap-3 ${props.menu ? "" : "pr-4"}`}>
          <If when={s.hasNix}>
            <Button
              label="Free"
              icon="nix"
              accessibilityLabel={s.gcWaits() ? "Run 'nix-store --gc' (Nix outputs wait)" : "Run 'nix-store --gc'"}
              tooltip="Run 'nix-store --gc'"
              variant="ghost"
              flat
              edge
              dot={s.gcWaits()}
              disabled={s.gc().state === "running"}
              iconClass={s.gc().state === "running" ? "animate-spin" : undefined}
              onPress={() => void s.runGc()}
            />
          </If>
          <ScanButton
            label="Scan"
            action="Scan"
            variant="ghost"
            flat
            edge
            running={s.scope()?.of === "all"}
            disabled={s.scope() !== null || s.trashing() || s.toScan().length === 0}
            onPress={() => void s.scan()}
          />
          <If when={props.menu}>
            <View ref={anchor}>
              <IconButton icon="list" label="Main Menu" flat open={open()} onPress={showMenu} />
            </View>
          </If>
        </View>
      </View>
    </BaseTitleBar>
  );
}
