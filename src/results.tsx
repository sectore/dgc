import { Scroll, signal, Text, View } from "nsh";
import { formatBytes, projectCount } from "./format";
import { KINDS, projectKey } from "./model";
import type { Store } from "./store";
import { Button, CheckRow, PressRow, Section, SizeBar } from "./ui";

/**
 * The headline ("Total", or the kind under the mouse or the filtered kind), the bar,
 * the scan state with Rescan, then one filter row per selected kind (these scroll).
 * Rescan (step 3) does nothing yet.
 */
export function Totals(props: { store: Store }) {
  const s = props.store;
  const hovered = signal<number | null>(null);
  const headline = () => {
    const f = s.filter();
    const i = hovered() ?? (f === null ? null : s.totals().findIndex((t) => t.kind.id === f));
    const t = i === null ? undefined : s.totals()[i];
    return t ? `${t.kind.name} ${formatBytes(t.bytes)}` : `Total ${formatBytes(s.all().bytes)}`;
  };
  return (
    <Section class="flex-1">
      <View class="gap-2 px-2 pt-1">
        <Text class="text-2xl font-semibold uppercase text-foreground">{headline()}</Text>
        <SizeBar
          large
          parts={s.totals().map((t) => ({ bytes: t.bytes, selected: t.selected }))}
          highlight={s.totals().findIndex((t) => t.kind.id === s.filter())}
          onHover={(i) => hovered.set(i)}
          onSelect={(i) => s.filter.set(s.totals()[i]?.kind.id ?? null)}
          segmentLabel={(i) => `Show ${s.totals()[i]?.kind.name}`}
        />
        <View class="flex-row items-center gap-3">
          <Text class="text-xs uppercase text-muted-foreground">{`Last scan: ${s.lastScan}`}</Text>
          <Button label="Rescan" variant="link" size="inline" onPress={() => {}} />
        </View>
      </View>
      <Scroll class="flex-1">
        <PressRow selected={s.filter() === null} onPress={() => s.filter.set(null)}>
          <TotalRow name="Total" count={s.all().count} bytes={s.all().bytes} />
        </PressRow>
        <Each of={s.totals()} key={(t) => t.kind.id}>
          {(t) => (
            <PressRow selected={s.filter() === t().kind.id} onPress={() => s.filter.set(t().kind.id)}>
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

/** "9 projects", or with a selection "1 of 9 projects". */
const projectsTitle = (selected: number, shown: number) => {
  const count = selected > 0 ? `${selected} of ${shown}` : `${shown}`;
  return `${count} ${shown === 1 ? "project" : "projects"}`;
};

const kindName = (id: string) => KINDS.find((k) => k.id === id)?.name ?? id;

/** One row per project and kind, largest first. A press anywhere on a row (de)selects it.
 * With a selection, the title row has Clean (step 5: does nothing yet). */
export function Projects(props: { store: Store }) {
  const s = props.store;
  return (
    <Section
      title={projectsTitle(s.selectedVisible(), s.visible().length)}
      large
      class="flex-1"
      action={
        <If when={s.all().selected > 0}>
          <Button label={`Clean ${formatBytes(s.all().selected)}`} variant="primary" size="sm" onPress={() => {}} />
        </If>
      }
    >
      <View class="flex-row items-center gap-3 px-2">
        <View class="w-4" />
        <Header class="flex-1">Project</Header>
        <Header class="w-20">Kind</Header>
        <Header class="w-24">Created</Header>
        <Header class="w-24">Last build</Header>
        <Header class="w-20 text-right">Size</Header>
      </View>
      <Scroll class="flex-1">
        <If
          when={s.visible().length > 0}
          else={<Text class="px-2 py-6 text-center text-sm text-muted-foreground">No projects. Select folders and kinds, then press Scan.</Text>}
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
