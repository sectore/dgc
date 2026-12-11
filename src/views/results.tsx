import { type Modifiers, platform, Scroll, signal, Text, View } from "nsh";
import { formatBytes, projectCount } from "../utils/format";
import type { KindId } from "../model";
import type { Store } from "../store";
import { PressRow, Section, SizeBar } from "../ui";
import { headline, isToggle } from "./results.utils";

/**
 * The headline (size and what it is of), the bar, then one filter row per selected kind (these scroll).
 * Ctrl+press (Cmd on macOS) on a row or a segment filters to several kinds.
 */
export function Totals(props: { store: Store }) {
  const s = props.store;
  const title = () => headline(s.totals(), s.filter());
  const press = (id: KindId, modifiers: Modifiers) => s.pressKind(id, isToggle(modifiers, platform.os));
  /** The index of the bar segment under the mouse: its row is highlighted too. */
  const hovered = signal<number | null>(null);
  return (
    <Section class="flex-1">
      <View class="gap-2 px-2">
        <View class="flex-row items-baseline gap-2">
          <Text class="text-2xl font-semibold uppercase text-foreground">{formatBytes(title().bytes)}</Text>
          <Text class="text-sm font-bold uppercase text-muted-foreground">{title().label}</Text>
        </View>
        <SizeBar
          large
          parts={s.totals().map((t) => ({ bytes: t.bytes, selected: t.selected }))}
          highlight={s.totals().flatMap((t, i) => (s.filter().has(t.kind.id) ? [i] : []))}
          onHover={(i) => hovered.set(i)}
          onSelect={(i, modifiers) => press(s.totals()[i].kind.id, modifiers)}
          segmentLabel={(i) => `Show ${s.totals()[i]?.kind.name}`}
        />
      </View>
      <Scroll class="mx-2 flex-1">
        <PressRow selected={s.filter().size === 0} onPress={() => s.pressKind(null, false)}>
          <TotalRow name="Total" count={s.all().count} bytes={s.all().bytes} />
        </PressRow>
        <Each of={s.totals()} key={(t) => t.kind.id}>
          {(t, index) => (
            <PressRow
              selected={s.filter().has(t().kind.id)}
              highlighted={hovered() === index()}
              onPress={(e) => press(t().kind.id, e.modifiers)}
            >
              <TotalRow name={t().kind.name} count={t().count} bytes={t().bytes} />
            </PressRow>
          )}
        </Each>
      </Scroll>
    </Section>
  );
}

function TotalRow(props: { name: string; count: number; bytes: number }) {
  return (
    <View class="flex-1 flex-row items-center gap-3">
      <Text class="flex-1 text-sm text-foreground">{props.name}</Text>
      <Text class="w-24 text-right text-sm text-muted-foreground">{projectCount(props.count)}</Text>
      <Text class="w-20 text-right text-sm font-medium text-foreground">{formatBytes(props.bytes)}</Text>
    </View>
  );
}
