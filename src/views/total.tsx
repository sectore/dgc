import { type Modifiers, platform, Scroll, signal, Text, View } from "nsh";
import { formatBytes, projectCount, sumBytes } from "../utils";
import type { KindFilter, KindId, KindTotal } from "../model";
import type { Store } from "../store";
import { PressRow, Section, SizeBar } from "../components";

/** The headline size: the filtered kinds, else all. */
export const headline = (totals: KindTotal[], filter: KindFilter) =>
  sumBytes(filter.size === 0 ? totals : totals.filter((t) => filter.has(t.kind.id)));

/** What the headline size is of: the filtered kind, their number, or all. */
export function headlineKinds(totals: KindTotal[], filter: KindFilter) {
  if (filter.size === 0) return "all kinds";
  const [first, ...rest] = totals.filter((t) => filter.has(t.kind.id));
  return first && rest.length === 0 ? first.kind.name : `${filter.size} kinds`;
}

/** Does a press add to the selection? With Cmd on macOS, else with Ctrl. */
export const isToggle = (modifiers: Modifiers, os: string) => (os === "macos" ? modifiers.platform : modifiers.control);

function TotalRow(props: { name: string; upper?: boolean; count: number; bytes: number }) {
  return (
    <View class="flex-1 flex-row items-center gap-3">
      <Text class={`flex-1 text-sm text-foreground ${props.upper ? "uppercase" : ""}`}>{props.name}</Text>
      <Text class="w-24 text-right text-sm text-muted-foreground">{projectCount(props.count)}</Text>
      <Text class="w-20 text-right text-sm font-medium text-foreground">{formatBytes(props.bytes)}</Text>
    </View>
  );
}

/**
 * The headline (the size, "Space to free" and of which kinds), the bar, then one filter row per selected kind (these
 * scroll). Ctrl+press (Cmd on macOS) on a row or a segment filters to several kinds.
 */
export function Totals(props: { store: Store }) {
  const s = props.store;
  const bytes = () => headline(s.totals(), s.filter());
  const press = (id: KindId, modifiers: Modifiers) => s.pressKind(id, isToggle(modifiers, platform.os));
  /** The index of the bar segment under the mouse: its row is highlighted too. */
  const hovered = signal<number | null>(null);
  return (
    <Section class="flex-1">
      {/* One space (16 pt) above the title (the box's padding), below it and below the bar. */}
      <View class="gap-4 px-2">
        <View class="flex-row items-baseline gap-2">
          <Text class="text-2xl font-semibold uppercase text-card-foreground">{formatBytes(bytes())}</Text>
          <Text class="text-sm font-bold uppercase text-muted-foreground">Space to free</Text>
          <Text class="text-sm font-bold text-muted-foreground">•</Text>
          <Text class="text-sm font-bold uppercase text-muted-foreground">{headlineKinds(s.totals(), s.filter())}</Text>
        </View>
        <SizeBar
          state={s.all().count > 0 ? "done" : s.progress() !== null ? "busy" : "idle"}
          class="h-12 w-full"
          parts={s.totals().map((t) => ({ bytes: t.bytes, selected: t.selected }))}
          highlight={s.totals().flatMap((t, i) => (s.filter().has(t.kind.id) ? [i] : []))}
          onHover={(i) => hovered.set(i)}
          onSelect={(i, modifiers) => {
            const total = s.totals()[i];
            if (total) press(total.kind.id, modifiers);
          }}
          segmentLabel={(i) => `Show ${s.totals()[i]?.kind.name}`}
        />
      </View>
      <Scroll class="mx-2 mt-2 flex-1">
        <PressRow selected={s.filter().size === 0} onPress={() => s.pressKind(null, false)}>
          <TotalRow name="All kinds" upper count={s.all().count} bytes={s.all().bytes} />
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
