import { Scroll, signal, Text, View } from "nsh";
import { formatBytes, projectCount } from "./format";
import { KINDS, projectKey } from "./model";
import type { Store } from "./store";
import { Button, Checkbox, ListRow, PressRow, Section, SizeBar } from "./ui";

/**
 * The headline ("Total", or the kind under the mouse or the filtered kind), Rescan and
 * Clean, the bar, the scan state, then one filter row per selected kind.
 * Rescan (step 3) and Clean (step 5) do nothing yet.
 */
export function Totals(props: { store: Store }) {
  const s = props.store;
  const hovered = signal<number | null>(null);
  const headline = () => {
    const f = s.filter();
    const i = hovered() ?? (f === null ? null : s.totals().findIndex((t) => t.kind.id === f));
    const t = i === null ? undefined : s.totals()[i];
    return t ? `${t.kind.name} ${formatBytes(t.bytes, t.estimate)}` : `Total ${formatBytes(s.all().bytes, s.all().estimate)}`;
  };
  return (
    <Section>
      <View class="gap-2 px-2 pt-1">
        <View class="flex-row items-center gap-2">
          <Text class="min-w-0 flex-1 text-2xl font-semibold text-foreground">{headline()}</Text>
          <Button label="Rescan" variant="secondary" onPress={() => {}} />
          <Button
            label={s.all().selected > 0 ? `Clean ${formatBytes(s.all().selected, s.all().selectedEstimate)}` : "Clean"}
            variant="primary"
            disabled={s.all().selected === 0}
            tooltip={s.all().selected === 0 ? "Select projects to clean" : undefined}
            onPress={() => {}}
          />
        </View>
        <SizeBar
          large
          parts={s.totals().map((t) => ({ bytes: t.bytes, selected: t.selected }))}
          highlight={s.totals().findIndex((t) => t.kind.id === s.filter())}
          onHover={(i) => hovered.set(i)}
        />
        <Text class="text-xs text-muted-foreground">{`Last scan: ${s.lastScan}`}</Text>
      </View>
      <View class="gap-0.5">
        <PressRow selected={s.filter() === null} onPress={() => s.filter.set(null)}>
          <TotalRow name="Total" count={s.all().count} bytes={s.all().bytes} estimate={s.all().estimate} />
        </PressRow>
        <Each of={s.totals()} key={(t) => t.kind.id}>
          {(t) => (
            <PressRow selected={s.filter() === t().kind.id} onPress={() => s.filter.set(t().kind.id)}>
              <TotalRow name={t().kind.name} count={t().count} bytes={t().bytes} estimate={t().estimate} />
            </PressRow>
          )}
        </Each>
      </View>
    </Section>
  );
}

function TotalRow(props: { name: string; count: number; bytes: number; estimate: boolean }) {
  return (
    <View class="flex-1 flex-row items-center gap-3">
      <Text class="flex-1 text-sm text-foreground">{props.name}</Text>
      <Text class="w-24 text-right text-sm text-muted-foreground">{projectCount(props.count)}</Text>
      <Text class="w-20 text-right text-sm font-medium text-foreground">{formatBytes(props.bytes, props.estimate)}</Text>
    </View>
  );
}

/** "9 Projects total", or with a selection "2 of 9 Projects selected". */
const projectsTitle = (selected: number, shown: number) => {
  const noun = shown === 1 ? "Project" : "Projects";
  return selected > 0 ? `${selected} of ${shown} ${noun} selected` : `${shown} ${noun} total`;
};

const kindName = (id: string) => KINDS.find((k) => k.id === id)?.name ?? id;

/** One row per project and kind, largest first. */
export function Projects(props: { store: Store; class?: string }) {
  const s = props.store;
  return (
    <Section title={projectsTitle(s.selectedVisible(), s.visible().length)} class={props.class}>
      <View class="flex-row items-center gap-3 px-2">
        <View class="w-4" />
        <Header class="flex-1">Project</Header>
        <Header class="w-20">Kind</Header>
        <Header class="w-28">Restore with</Header>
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
              <ListRow first={index() === 0}>
                <Checkbox
                  checked={s.selection().has(projectKey(p()))}
                  accessibilityLabel={`Select ${p().name} (${kindName(p().kind)})`}
                  onChange={(on) => s.setSelected(p(), on)}
                />
                <View class="min-w-0 flex-1">
                  <Text class="text-sm font-medium text-foreground">{p().name}</Text>
                  <Text class="truncate text-xs text-muted-foreground">{p().path}</Text>
                </View>
                <Text class="w-20 text-sm text-muted-foreground">{kindName(p().kind)}</Text>
                <Text class="w-28 font-mono text-xs text-muted-foreground">{p().restore}</Text>
                <Text class="w-24 text-sm text-muted-foreground">{p().lastBuild}</Text>
                <Text class="w-20 text-right text-sm font-medium text-foreground">{formatBytes(p().bytes, p().estimate)}</Text>
              </ListRow>
            )}
          </Each>
        </If>
      </Scroll>
    </Section>
  );
}

function Header(props: { class: string; children: string }) {
  return <Text class={`text-xs font-medium text-muted-foreground ${props.class}`}>{props.children}</Text>;
}
