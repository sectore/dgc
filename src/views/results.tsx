import { type Modifiers, platform, Scroll, signal, Text, View } from "nsh";
import { kindName } from "../utils/calc";
import { formatBytes, projectCount } from "../utils/format";
import { type KindId, projectKey } from "../model";
import type { Store } from "../store";
import { Button, CheckRow, PressRow, Section, SizeBar } from "../ui";
import { headline, isToggle, projectsTitle } from "./results.utils";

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

/** One row per project and kind, largest first. A press anywhere on a row (de)selects it.
 * With a selection, the title row has Clean (step 5: does nothing yet). */
export function Projects(props: { store: Store }) {
  const s = props.store;
  return (
    <Section
      title={projectsTitle(s.listed().selected, s.listed().count)}
      large
      class="flex-1 pb-0"
      action={
        <If when={s.all().selected > 0}>
          <Button label={`Clean ${formatBytes(s.all().selected)}`} variant="primary" size="sm" onPress={() => {}} />
        </If>
      }
    >
      <View class="flex-row items-center gap-3 px-2">
        <View class="w-3.5" />
        <Header class="flex-1">Project</Header>
        <Header class="w-20">Kind</Header>
        <Header class="w-24">Created</Header>
        <Header class="w-24">Last build</Header>
        <Header class="w-20 text-right">Size</Header>
      </View>
      <Scroll class="flex-1">
        <If
          when={s.visible().length > 0}
          else={<Text class="px-2 py-6 text-center text-sm text-muted-foreground">No projects. Select folders and kinds, then rescan.</Text>}
        >
          <Each of={s.visible()} key={projectKey}>
            {(p, index) => (
              <CheckRow
                first={index() === 0}
                checked={s.selection().has(projectKey(p()))}
                accessibilityLabel={`Select ${p().name} (${kindName(p().kind)})`}
                onChange={(on) => s.setSelected(p(), on)}
              >
                <View class="min-w-0 flex-1">
                  <Text class="text-sm font-medium text-foreground">{p().name}</Text>
                  <Text class="truncate text-xs text-muted-foreground">{p().path}</Text>
                </View>
                <Text class="w-20 text-sm text-muted-foreground">{kindName(p().kind)}</Text>
                <Text class="w-24 text-sm text-muted-foreground">{p().created ?? "—"}</Text>
                <Text class="w-24 text-sm text-muted-foreground">{p().lastBuild}</Text>
                <Text class="w-20 text-right text-sm font-medium text-foreground">{formatBytes(p().bytes)}</Text>
              </CheckRow>
            )}
          </Each>
        </If>
      </Scroll>
    </Section>
  );
}

function Header(props: { class: string; children: string }) {
  return <Text class={`text-xs font-medium uppercase text-muted-foreground ${props.class}`}>{props.children}</Text>;
}
