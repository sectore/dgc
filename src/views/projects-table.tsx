import { computed, signal, Text, View } from "nsh";
import { DataTable, type DataTableColumn, type DataTableHeaderCell } from "nsh/base";
import { barShadow, formatBytes, formatTime } from "../utils";
import type { Row } from "../model";
import type { Store } from "../store";
import { Checkbox, CopyButton, hint, Icon, OpenButton } from "../components";

type SortKey = (typeof SORT_KEYS)[number];
type Sort = {
  key: SortKey;
  direction: "ascending" | "descending";
};

/** What shows when no column is sorted: largest first. */
export const DEFAULT_SORT: Sort = { key: "bytes", direction: "descending" };

const SORT_KEYS = ["name", "kind", "lastBuild", "bytes"] as const;

/** Every row has this height: the name and the path in two lines. */
const ROW_HEIGHT = 48;

/** Column keys are `Row` fields (what `toSort` accepts), except `select`. */
const COLUMNS: DataTableColumn[] = [
  { key: "select", title: "", width: 40, fixed: "left", selectable: false, movable: false, headerClass: "border-l-0" },
  { key: "name", title: "Project", width: 280, grow: 1, minWidth: 140 },
  // Fixed, for two kinds ("Python, Rust"). Not `autoFit`: it fits once, to the first rows of a scan.
  { key: "kind", title: "Kind", width: 150 },
  { key: "lastBuild", title: "Last build", width: 110 },
  { key: "bytes", title: "Cleanable", width: 110 },
];

const SORT_ICON = { ascending: "arrow-up", descending: "arrow-down", none: "caret-up-down" } as const;

const isSortKey = (key: string): key is SortKey => SORT_KEYS.some((k) => k === key);

/** The sort of a table column `key`, or `undefined` for a column that does not sort. */
export const toSort = (key: string, direction: "ascending" | "descending"): Sort | undefined =>
  isSortKey(key) ? { key, direction } : undefined;

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

const kindText = (r: Row) => r.kinds.join(", ");

/** Compares two rows by one key. Kinds: by how many (names break ties, see `sortRows`). A missing date (`null`) counts as the oldest. */
function compare(a: Row, b: Row, key: SortKey): number {
  if (key === "name") return byText(a.name, b.name);
  if (key === "kind") return a.kinds.length - b.kinds.length;
  return (a[key] ?? 0) - (b[key] ?? 0);
}

const date = (ms: number | null) => (ms === null ? "—" : formatTime(ms));

/**
 * Why the list is empty: a scan runs, no folder to scan, none ran yet, hide empty hides all rows, or it found nothing
 * (also with all its kinds deselected).
 */
export function emptyText(scanning: boolean, folders: number, lastScan: number | null, allHidden: boolean): string {
  if (scanning) return "Scanning…";
  if (folders === 0) return "No folders to scan";
  if (lastScan === null) return "Not scanned yet";
  return allHidden ? "Nothing to clean" : "No projects found";
}

/**
 * A sorted copy, empty rows (0 B) last in any sort. The sort is stable: ties keep their order, so rows do not jump.
 * Rows with as many kinds are by their names, A to Z in both directions: the direction is for the count, as for a
 * price.
 */
export function sortRows(list: Row[], sort: Sort = DEFAULT_SORT): Row[] {
  const sign = sort.direction === "ascending" ? 1 : -1;
  const tie = (a: Row, b: Row) => (sort.key === "kind" ? byText(kindText(a), kindText(b)) : 0);
  const empty = (r: Row) => Number(r.bytes === 0);
  return [...list].sort((a, b) => empty(a) - empty(b) || sign * compare(a, b, sort.key) || tie(a, b));
}

/** What a press on a title asks for: ascending, descending, then unsorted again. */
export function nextSort(current: Sort | undefined, key: string | undefined): Sort | undefined {
  if (!key || !toSort(key, "ascending")) return current;
  if (current?.key !== key) return toSort(key, "ascending");
  return current.direction === "ascending" ? toSort(key, "descending") : undefined;
}

const ICON = "tint-muted-foreground transition-colors group-hover:tint-foreground";

/** Name and path in two lines, cut off with an ellipsis. Why a clean failed after the name; Copy and Open after the path. */
function NameCell(props: { store: Store; row: Row }) {
  const s = props.store;
  const failed = () => {
    const reasons = s.failuresOf(props.row);
    return reasons.length > 0 ? reasons.join("; ") : null;
  };
  return (
    <View class="h-full w-full min-w-0 justify-center">
      <View class="flex-row items-center gap-1">
        <Text class="min-w-0 shrink truncate text-sm font-medium text-foreground">{props.row.name}</Text>
        <If when={failed()}>
          {(reason) => (
            <View tooltip={hint(`Not removed: ${reason()}`)} accessibilityLabel={`Not removed: ${reason()}`}>
              <Icon name="warning-circle-bold" tint="destructive" small />
            </View>
          )}
        </If>
      </View>
      <View class="flex-row items-center">
        <Text class="min-w-0 shrink truncate text-xs text-muted-foreground">{props.row.path}</Text>
        <View class="ml-1 flex-row">
          <CopyButton text={s.fullPath(props.row.path)} label="Copy path" iconClass={ICON} />
          <OpenButton label="Open" onPress={() => s.openFolder(props.row.path)} iconClass={ICON} />
        </View>
      </View>
    </View>
  );
}

/** A column title with its sort icon. Both turn `foreground` while the pointer is on the cell (a `group`) and while it is sorted. */
function HeaderCell(props: { cell: DataTableHeaderCell }) {
  const sorted = () => props.cell.sort !== undefined;
  return (
    <View class="h-full w-full flex-row items-center gap-1">
      <Text
        class={`text-xs font-medium uppercase ${sorted() ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"}`}
      >
        {props.cell.title}
      </Text>
      <If when={toSort(props.cell.key, "ascending")}>
        <Icon
          name={SORT_ICON[props.cell.sort ?? "none"]}
          small
          tintClass={sorted() ? "tint-foreground" : "tint-muted-foreground group-hover:tint-foreground"}
        />
      </If>
    </View>
  );
}

/**
 * One row per project. The table shows and scrolls; we sort, and the selection is ours
 * (a set of projects), so the table's own selection is off. A press on a row (de)selects it.
 */
export function ProjectsTable(props: { store: Store }) {
  const s = props.store;
  const sort = signal<Sort | undefined>(undefined);
  const rows = computed(() => sortRows(s.visible(), sort()));

  return (
    <DataTable
      accessibilityLabel="Projects"
      class="flex-1"
      columns={COLUMNS}
      data={rows().map((r) => ({
        name: r.name,
        kind: kindText(r),
        lastBuild: date(r.lastBuild),
        bytes: formatBytes(r.bytes),
      }))}
      classes={{
        // A title is flat: the accent fill on hover, and on the sorted one. `z-10`: the rows come later and would
        // paint over the header's shadow.
        header: "z-10",
        headerCell: "group border-l border-border bg-background px-2 hover:bg-accent",
        headerCellSorted: "bg-accent",
        cell: "px-2",
        // A 1 pt gap between rows, in the app background color.
        row: "border-b border-background",
        // As a filter row on hover (`PressRow`).
        rowHover: "bg-accent",
      }}
      styles={{ header: { boxShadow: barShadow("down") } }}
      resizableColumns={false}
      rowHeight={ROW_HEIGHT}
      headerHeight={32}
      sort={sort()}
      renderHeaderCell={(cell) =>
        cell.key === "select" ? (
          <View class="h-full w-full items-center justify-center">
            <Checkbox
              checked={s.allSelected()}
              disabled={s.selectable().length === 0 ? "box" : undefined}
              accessibilityLabel="Select all"
              onChange={(on) => s.setAllSelected(on)}
            />
          </View>
        ) : (
          <HeaderCell cell={cell} />
        )
      }
      onColumnPress={({ column }) => sort.set(nextSort(sort(), COLUMNS[column]?.key))}
      rowSelectable={false}
      columnSelectable={false}
      selectOnModifierPress={false}
      rowClasses={rows().map((r) => (s.isSelected(r) ? "bg-accent" : ""))}
      onRowPress={({ row, column }) => {
        // The checkbox takes its own press; a press elsewhere on the row toggles it.
        const r = rows()[row];
        if (r && COLUMNS[column ?? -1]?.key !== "select") s.setSelected(r, !s.isSelected(r));
      }}
      renderCell={(cell) => {
        const r = rows()[cell.row];
        if (!r) return <View />;
        if (cell.key === "select" && s.isClean(r)) {
          return (
            <View class="items-center justify-center" accessibilityLabel={`${r.name}: nothing to clean`}>
              <Icon name="check-bold" tint="muted-foreground" />
            </View>
          );
        }
        if (cell.key === "select") {
          return (
            <View class="items-center justify-center">
              <Checkbox
                checked={s.isSelected(r)}
                accessibilityLabel={`Select ${r.name} (${kindText(r)})`}
                onChange={(on) => s.setSelected(r, on)}
              />
            </View>
          );
        }
        if (cell.key === "name") {
          return <NameCell store={s} row={r} />;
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
      empty={
        <Text class="px-2 py-6 text-center text-sm uppercase text-muted-foreground">
          {emptyText(s.progress() !== null, s.toScan().length, s.lastScan(), s.allHidden())}
        </Text>
      }
    />
  );
}
