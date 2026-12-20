import { computed, signal, Text, View } from "nsh";
import { DataTable, type DataTableColumn, type DataTableHeaderCell } from "nsh/base";
import { barShadow, formatBytes, formatTime } from "../utils";
import type { Row } from "../model";
import type { Hidden, Store } from "../store";
import { Button, Checkbox, CopyButton, hint, Icon, type IconName, OpenButton } from "../components";

type Direction = "ascending" | "descending";
type ValueKey = (typeof VALUE_KEYS)[number];
/** A sort by a row value, or by the selection: the keys of the rows selected at the press of the title. */
type Sort =
  { key: ValueKey; direction: Direction } | { key: "select"; direction: Direction; picked: ReadonlySet<string> };

/** What shows when no column is sorted: largest first. */
export const DEFAULT_SORT: Sort = { key: "bytes", direction: "descending" };

/** The columns that sort by a `Row` field. */
const VALUE_KEYS = ["name", "kind", "git", "lastBuild", "bytes"] as const;

/** Every row has this height: the name and the path in two lines. */
const ROW_HEIGHT = 48;

/** Column keys are `Row` fields (what `toSort` accepts), except `select`. */
const COLUMNS: DataTableColumn[] = [
  { key: "select", title: "", width: 52, fixed: "left", selectable: false, movable: false, headerClass: "border-l-0" },
  { key: "name", title: "Project", width: 280, grow: 1, minWidth: 140 },
  // Fixed, for two kinds a line ("Python, Rust"), two lines. Not `autoFit`: it fits once, to the first rows of a scan.
  { key: "kind", title: "Kind", width: 150 },
  { key: "git", title: "Git", width: 56 },
  { key: "lastBuild", title: "Last build", width: 110 },
  { key: "bytes", title: "Cleanable", width: 110 },
];

const SORT_ICON = { ascending: "arrow-up", descending: "arrow-down", none: "caret-up-down" } as const;

/** Titles that show an icon instead of their text. */
const TITLE_ICON: Partial<Record<string, IconName>> = { git: "github-logo" };

const isValueKey = (key: string): key is ValueKey => VALUE_KEYS.some((k) => k === key);

/**
 * The sort of a table column `key`, or `undefined` for a column that does not sort. `picked`: the keys of the
 * selected rows, for the selection column.
 */
export function toSort(key: string, direction: Direction, picked: ReadonlySet<string> = new Set()): Sort | undefined {
  if (key === "select") return { key, direction, picked };
  return isValueKey(key) ? { key, direction } : undefined;
}

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

const kindText = (r: Row) => r.kinds.join(", ");

/** `kindText` as the Kind column wraps it: a name never splits across lines ("Nix build"). */
const kindWrap = (r: Row) => r.kinds.map((k) => k.replace(/ /g, "\u00a0")).join(", ");

/**
 * Compares two rows by one key, ascending. Kinds: by how many (names break ties, see `sortRows`). Selection and git:
 * checked first. A missing date (`null`) counts as the oldest.
 */
function compare(a: Row, b: Row, sort: Sort): number {
  switch (sort.key) {
    case "select":
      return Number(sort.picked.has(b.key)) - Number(sort.picked.has(a.key));
    case "git":
      return Number(b.git) - Number(a.git);
    case "name":
      return byText(a.name, b.name);
    case "kind":
      return a.kinds.length - b.kinds.length;
    default:
      return (a[sort.key] ?? 0) - (b[sort.key] ?? 0);
  }
}

/** What breaks a tie, the same in both directions: kind names A to Z, or largest first for a checked column. */
function tie(a: Row, b: Row, key: Sort["key"]): number {
  if (key === "kind") return byText(kindText(a), kindText(b));
  if (key === "select" || key === "git") return b.bytes - a.bytes;
  return 0;
}

const date = (ms: number | null) => (ms === null ? "—" : formatTime(ms));

/**
 * Why the list is empty: a scan runs, no folder to scan, none ran yet, the filters hide all rows (all empty, or
 * not), or it found nothing (also with all its kinds deselected).
 */
export function emptyText(scanning: boolean, folders: number, lastScan: number | null, hidden: Hidden | null): string {
  if (scanning) return "Scanning…";
  if (folders === 0) return "No folders to scan";
  if (lastScan === null) return "Not scanned yet";
  if (hidden === "empty") return "Nothing to clean";
  return hidden === "filtered" ? "No match" : "No projects found";
}

/** What the button under "No match" clears. */
const clearLabel = (searching: boolean, filtering: boolean) =>
  searching && filtering ? "Clear search and filters" : searching ? "Clear search" : "Clear filters";

/**
 * A sorted copy, empty rows (nothing to clean) last in any sort. The sort is stable: ties keep their order, so rows do not jump.
 * Ties break the same way in both directions (see `tie`): the direction is for the key, as for a price.
 */
export function sortRows(list: Row[], sort: Sort = DEFAULT_SORT): Row[] {
  const sign = sort.direction === "ascending" ? 1 : -1;
  const empty = (r: Row) => Number(r.empty);
  return [...list].sort((a, b) => empty(a) - empty(b) || sign * compare(a, b, sort) || tie(a, b, sort.key));
}

/**
 * What a press on a title asks for: ascending, descending, then unsorted again. `picked`: the rows selected now; the
 * selection sort keeps them, so a later checkbox press moves no row.
 */
export function nextSort(
  current: Sort | undefined,
  key: string | undefined,
  picked?: ReadonlySet<string>,
): Sort | undefined {
  if (!key || !toSort(key, "ascending")) return current;
  if (current?.key !== key) return toSort(key, "ascending", picked);
  return current.direction === "ascending" ? toSort(key, "descending", picked) : undefined;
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

/** The tint of a title part: `foreground` while the pointer is on the cell (a `group`) and while it is sorted. */
const titleTint = (cell: DataTableHeaderCell) =>
  cell.sort !== undefined ? "tint-foreground" : "tint-muted-foreground group-hover:tint-foreground";

function SortIcon(props: { cell: DataTableHeaderCell }) {
  return <Icon name={SORT_ICON[props.cell.sort ?? "none"]} small tintClass={titleTint(props.cell)} />;
}

/** A column title, as text or an icon, with its sort icon. */
function HeaderCell(props: { cell: DataTableHeaderCell }) {
  const icon = () => TITLE_ICON[props.cell.key];
  return (
    <View class="h-full w-full flex-row items-center gap-1">
      <If
        when={icon()}
        else={
          <Text
            class={`text-xs font-medium uppercase ${props.cell.sort !== undefined ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"}`}
          >
            {props.cell.title}
          </Text>
        }
      >
        {(name) => (
          <View accessibilityLabel={props.cell.title}>
            <Icon name={name()} tintClass={titleTint(props.cell)} />
          </View>
        )}
      </If>
      <If when={toSort(props.cell.key, "ascending")}>
        <SortIcon cell={props.cell} />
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
        git: r.git ? "yes" : "",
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
          <View class="h-full w-full flex-row items-center justify-between">
            <Checkbox
              checked={s.allSelected()}
              disabled={s.selectable().length === 0 ? "box" : undefined}
              accessibilityLabel="Select all"
              onChange={(on) => s.setAllSelected(on)}
            />
            <SortIcon cell={cell} />
          </View>
        ) : (
          <HeaderCell cell={cell} />
        )
      }
      onColumnPress={({ column }) => {
        const picked = new Set(rows().flatMap((r) => (s.isSelected(r) ? [r.key] : [])));
        sort.set(nextSort(sort(), COLUMNS[column]?.key, picked));
      }}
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
            <View class="items-start justify-center" accessibilityLabel={`${r.name}: nothing to clean`}>
              <Icon name="check-bold" tint="muted-foreground" />
            </View>
          );
        }
        if (cell.key === "select") {
          return (
            <View class="items-start justify-center">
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
        if (cell.key === "git") {
          return (
            <View class="h-full w-full justify-center">
              <If when={r.git}>
                <View accessibilityLabel="In git">
                  <Icon name="check" tint="muted-foreground" />
                </View>
              </If>
            </View>
          );
        }
        if (cell.key === "kind") {
          return (
            <View class="h-full w-full justify-center">
              <Text class="line-clamp-2 text-ellipsis text-sm text-muted-foreground">{kindWrap(r)}</Text>
            </View>
          );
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
        <View class="items-center gap-2 px-2 py-6">
          <Text class="text-center text-sm uppercase text-muted-foreground">
            {emptyText(s.progress() !== null, s.toScan().length, s.lastScan(), s.hidden())}
          </Text>
          <If when={s.hidden() === "filtered"}>
            <Button label={clearLabel(s.searching(), s.filtering())} variant="ghost" flat edge onPress={s.clearAll} />
          </If>
        </View>
      }
    />
  );
}
