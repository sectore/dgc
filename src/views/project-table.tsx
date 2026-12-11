import { computed, signal, Text, View } from "nsh";
import { DataTable, type DataTableColumn, type DataTableHeaderCell } from "nsh/base";
import { kindName } from "../utils/calc";
import { formatBytes } from "../utils/format";
import { type Project, projectKey } from "../model";
import { projectsTitle } from "./results.utils";
import { nextSort, type Sort, sortProjects, toSort } from "./project-table.utils";
import type { Store } from "../store";
import { Button, Checkbox, Icon, Section } from "../ui";

/** Every row has this height: the name and the path in two lines. */
const ROW_HEIGHT = 48;

/** Column keys are `Project` fields (what `toSort` accepts), except `select`. */
const COLUMNS: DataTableColumn[] = [
  { key: "select", title: "", width: 40, fixed: "left", selectable: false, movable: false },
  { key: "name", title: "Project", width: 280, grow: 1, minWidth: 140 },
  // Fits its widest name once, within 90 to 140, so a long kind never takes Project's space.
  { key: "kind", title: "Kind", width: 90, minWidth: 90, maxWidth: 140, autoFit: true, fitPadding: 16 },
  { key: "created", title: "Created", width: 110 },
  { key: "lastBuild", title: "Last build", width: 110 },
  { key: "bytes", title: "Size", width: 90 },
];

const SORT_ICON = { ascending: "arrow-up", descending: "arrow-down", none: "caret-up-down" } as const;

/** Name and path in two lines; both are cut off with an ellipsis when they do not fit. */
function NameCell(props: { project: Project }) {
  return (
    <View class="min-w-0 justify-center">
      <Text class="truncate text-sm font-medium text-foreground">{props.project.name}</Text>
      <Text class="truncate text-xs text-muted-foreground">{props.project.path}</Text>
    </View>
  );
}

/** A column title with its sort icon. Both turn `foreground` while the pointer is on the cell. */
function HeaderCell(props: { cell: DataTableHeaderCell }) {
  const hover = signal(false);
  return (
    <View
      class="h-full w-full flex-row items-center gap-1"
      onMouseEnter={() => hover.set(true)}
      onMouseLeave={() => hover.set(false)}
    >
      <Text class={`text-xs font-medium uppercase ${hover() ? "text-foreground" : "text-muted-foreground"}`}>{props.cell.title}</Text>
      <If when={toSort(props.cell.key, "ascending")}>
        <Icon
          name={SORT_ICON[props.cell.sort ?? "none"]}
          small
          tintClass={hover() ? "tint-foreground" : "tint-muted-foreground"}
        />
      </If>
    </View>
  );
}

/**
 * One row per project and kind. The table shows and scrolls; we sort, and the selection is ours
 * (a set of projects), so the table's own selection is off. A press on a row (de)selects it.
 * With a selection, the title row has Clean (step 5: does nothing yet).
 */
export function Projects(props: { store: Store }) {
  const s = props.store;
  const sort = signal<Sort | undefined>(undefined);
  const rows = computed(() => sortProjects(s.visible(), sort()));
  const toggle = (p: Project) => s.setSelected(p, !s.selection().has(projectKey(p)));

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
      <DataTable
        accessibilityLabel="Projects"
        class="flex-1"
        columns={COLUMNS}
        data={rows().map((p) => ({
          name: p.name,
          kind: kindName(p.kind),
          created: p.created ?? "—",
          lastBuild: p.lastBuild,
          bytes: formatBytes(p.bytes),
        }))}
        classes={{
          headerCell: "px-2",
          cell: "px-2",
          // A 1 pt gap between rows, in the app background color.
          row: "border-b border-background",
          // As a filter row on hover (`PressRow`).
          rowHover: "bg-accent",
        }}
        resizableColumns={false}
        rowHeight={ROW_HEIGHT}
        headerHeight={32}
        sort={sort()}
        renderHeaderCell={(cell) => <HeaderCell cell={cell} />}
        onColumnPress={({ column }) => sort.set(nextSort(sort(), COLUMNS[column]?.key))}
        rowSelectable={false}
        columnSelectable={false}
        selectOnModifierPress={false}
        rowClasses={rows().map((p) => (s.selection().has(projectKey(p)) ? "bg-accent" : ""))}
        onRowPress={({ row, column }) => {
          // The checkbox takes its own press; a press elsewhere on the row toggles it.
          const p = rows()[row];
          if (p && COLUMNS[column ?? -1]?.key !== "select") toggle(p);
        }}
        renderCell={(cell) => {
          const p = rows()[cell.row];
          if (!p) return <View />;
          if (cell.key === "select") {
            return (
              <View class="items-center justify-center">
                <Checkbox
                  checked={s.selection().has(projectKey(p))}
                  accessibilityLabel={`Select ${p.name} (${kindName(p.kind)})`}
                  onChange={(on) => s.setSelected(p, on)}
                />
              </View>
            );
          }
          if (cell.key === "name") {
            return <NameCell project={p} />;
          }
          if (cell.key === "bytes") {
            return (
              <View class="h-full w-full justify-center">
                <Text class="text-sm font-medium text-foreground">{cell.text}</Text>
              </View>
            );
          }
          return (
            <View class="h-full w-full justify-center">
              <Text class="truncate text-sm text-muted-foreground">{cell.text}</Text>
            </View>
          );
        }}
        empty={<Text class="px-2 py-6 text-center text-sm text-muted-foreground">No projects. Select folders and kinds, then rescan.</Text>}
      />
    </Section>
  );
}
