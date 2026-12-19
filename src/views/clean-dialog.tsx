import { computed, Scroll, Text, View } from "nsh";
import { type CleanResult, type Project, projectKey, type Row } from "../model";
import { formatBytes, freedLabel, linkCount, projectCount, sumBytes } from "../utils";
import { type Clean, chosenOf, type Store } from "../store";
import { Button, Checkbox, CopyButton, hint, Icon, Modal } from "../components";

/** What the dialog shows for one project of a clean. */
export type Step = { state: "waiting" } | { state: "running" } | { state: "skipped" } | CleanResult;

/** Frees the store paths that no GC root holds any more. */
const GC = "nix-store --gc";

/** The hint of the Nix icon. */
const NIX_HINT = `Nix root. After the trash, run '${GC}' to free its store`;

/** The icon of a copy button: it turns `foreground` on hover. */
const HOVER_ICON = "tint-muted-foreground transition-colors group-hover:tint-foreground";

/** A path inside the folder `parent` (`target`, `crates/m/target`); `path` itself if not inside. */
export const pathIn = (parent: string, path: string) =>
  path.startsWith(`${parent}/`) ? path.slice(parent.length + 1) : path;

/**
 * The step of the project at `index` of the clean's chosen projects (`chosenOf`). Without a result after the end:
 * skipped by a cancel.
 */
export function stepOf(c: Clean, index: number): Step {
  if (c.state === "idle" || c.state === "confirming") return { state: "waiting" };
  const result = c.results[index];
  if (result !== undefined) return result;
  if (c.state === "done") return { state: "skipped" };
  return index === c.results.length ? { state: "running" } : { state: "waiting" };
}

/** The dialog title: what the clean takes, how far it is, or that it ended. */
export function cleanTitle(c: Clean, projects: string): string {
  switch (c.state) {
    case "idle":
    case "confirming":
      return `Clean ${projects}`;
    case "running":
    case "stopping": {
      const total = chosenOf(c.rows, c.unchecked).length;
      return `Cleaning ${Math.min(c.results.length + 1, total)} of ${total}`;
    }
    case "done":
      return "Done";
  }
}

/**
 * The mark of a row: running if one of its projects is; partial if some outputs moved and some failed; failed if one
 * failed and none moved; removed only if all are; else none.
 */
export function rowMark(steps: Step[]): "running" | "partial" | "failed" | "removed" | null {
  if (steps.some((p) => p.state === "running")) return "running";
  const outputs = steps.flatMap((p) => (p.state === "partial" ? p.outputs : []));
  const failed = steps.some((p) => p.state === "failed") || outputs.some((o) => o !== null);
  const moved = steps.some((p) => p.state === "removed") || outputs.some((o) => o === null);
  if (failed) return moved ? "partial" : "failed";
  return steps.length > 0 && steps.every((p) => p.state === "removed") ? "removed" : null;
}

/** The hint of a failed or partial row: why its projects failed, else that its outputs did not all move. */
export function rowHint(steps: Step[]): string {
  const reasons = steps.flatMap((p) => (p.state === "failed" ? [p.reason] : []));
  return reasons.length > 0 ? reasons.join("\n") : "Not all folders moved";
}

/** The mark of output `index` of a project at `step`: in the trash, failed, kept (not tried), or none yet. */
export function outputMark(step: Step, index: number): "removed" | "failed" | "kept" | null {
  switch (step.state) {
    case "removed":
      return "removed";
    case "partial": {
      const error = step.outputs[index];
      if (error === undefined) return "kept";
      return error === null ? "removed" : "failed";
    }
    case "failed":
    case "skipped":
      return "kept";
    default:
      return null;
  }
}

/** Whether the clean moved a Nix output: its store paths are freed only by a GC. `chosen`: as `chosenOf` gives them. */
export function movedNix(c: Clean, chosen: Project[]): boolean {
  return chosen.some((p, i) => {
    const step = stepOf(c, i);
    return p.outputs.some((o, j) => o.root.is !== "not" && outputMark(step, j) === "removed");
  });
}

/** A fixed slot for the mark of a row or an output, empty without one. A failure or warning has `reason` as its hint. */
function Mark(props: { mark: ReturnType<typeof rowMark> | ReturnType<typeof outputMark>; reason: string }) {
  return (
    <View class="w-3.5 items-center">
      <If when={props.mark === "running"}>
        <View class="animate-spin">
          <Icon name="arrows-clockwise" tint="muted-foreground" small />
        </View>
      </If>
      <If when={props.mark === "removed"}>
        <Icon name="check-bold" tint="muted-foreground" small />
      </If>
      <If when={props.mark === "partial"}>
        <View tooltip={hint(props.reason)} accessibilityLabel={props.reason}>
          <Icon name="warning-bold" tint="warning" small />
        </View>
      </If>
      <If when={props.mark === "failed"}>
        <View tooltip={hint(props.reason)} accessibilityLabel={props.reason}>
          <Icon name="warning-circle-bold" tint="destructive" small />
        </View>
      </If>
    </View>
  );
}

/** A row of the dialog: while it confirms, a press toggles the row's checkbox. */
const PRESSABLE = "rounded-sm transition-colors hover:bg-accent active:bg-accent/70";

/** A size: struck through once its folders are in the trash, dimmed if they stay. */
function Bytes(props: { bytes: number; look: "plain" | "dim" | "struck"; textClass: string }) {
  return (
    <View class="relative">
      <Text class={`${props.textClass} ${props.look === "plain" ? "text-foreground" : "text-muted-foreground"}`}>
        {formatBytes(props.bytes)}
      </Text>
      {/* The font's line-through sits low on digits: a line of our own, in the middle. */}
      <If when={props.look === "struck"}>
        <View class="absolute inset-x-0 top-1/2 h-px bg-muted-foreground" />
      </If>
    </View>
  );
}

function ProjectLine(props: {
  store: Store;
  row: Row;
  project: Project;
  step: Step;
  unchecked: ReadonlySet<string>;
  confirming: boolean;
}) {
  // The step's results follow the checked outputs only.
  const checked = () => props.project.outputs.filter((o) => !props.unchecked.has(o.path));
  return (
    <View class="pl-5.5">
      <Each of={props.project.outputs} key="index">
        {(o) => {
          const isChecked = () => !props.unchecked.has(o().path);
          const index = () => checked().findIndex((c) => c.path === o().path);
          const mark = () => (isChecked() ? outputMark(props.step, index()) : null);
          const reason = () => (props.step.state === "partial" ? (props.step.outputs[index()] ?? "") : "");
          const dim = () => !isChecked() || mark() === "kept";
          const look = () => (mark() === "removed" ? "struck" : dim() || mark() === "failed" ? "dim" : "plain");
          const root = () => o().root;
          const link = () => {
            const r = root();
            return r.is === "link" ? r : null;
          };
          return (
            <View
              class={`flex-row items-center gap-2 px-2 py-1 ${props.confirming ? PRESSABLE : ""}`}
              onPress={props.confirming ? () => props.store.setChecked([o().path], !isChecked()) : undefined}
            >
              <If when={props.confirming} else={<Mark mark={mark()} reason={reason()} />}>
                <Checkbox
                  checked={isChecked()}
                  accessibilityLabel={`Trash ${o().path}`}
                  onChange={(on) => props.store.setChecked([o().path], on)}
                />
              </If>
              <View class="min-w-0 flex-1 flex-row items-center gap-1.5">
                <Text class={`min-w-0 truncate text-xs ${dim() ? "text-muted-foreground" : "text-foreground"}`}>
                  {pathIn(props.row.path, o().path)}
                </Text>
                <If when={link() !== null}>
                  <CopyButton
                    text={link()?.target ?? ""}
                    label={`Symlink to ${link()?.target ?? ""}`}
                    icon="link-simple"
                    class="-my-1"
                    iconClass={HOVER_ICON}
                  />
                </If>
              </View>
              <View class="flex-row items-center gap-1.5">
                <If when={root().is !== "not"}>
                  <CopyButton text={GC} label={NIX_HINT} icon="nix" class="-my-1" iconClass={HOVER_ICON} />
                </If>
                <View class="flex-row items-center gap-1.5">
                  <If when={link() !== null}>
                    <View class="flex-row gap-1.5">
                      <Text class="text-xs text-muted-foreground">{formatBytes(link()?.targetBytes ?? 0)}</Text>
                      <Text class="text-xs text-muted-foreground">/</Text>
                    </View>
                  </If>
                  <Bytes bytes={o().bytes} look={look()} textClass="text-xs" />
                </View>
              </View>
            </View>
          );
        }}
      </Each>
      <If when={props.step.state === "skipped"}>
        <Text class="px-2 text-xs uppercase text-muted-foreground">Skipped</Text>
      </If>
    </View>
  );
}

/**
 * The clean: the confirmation lists each row as the list shows it (name and path), with the size of its selected
 * projects and the folders that move to the trash. While it runs and after, each project shows its step.
 */
export function CleanDialog(props: { store: Store }) {
  const s = props.store;
  // Computed: each notifies only on a change. An `open` set again, even to `true`, shows the dialog again.
  const state = computed(() => s.clean().state);
  const rows = computed(() => {
    const c = s.clean();
    return c.state === "idle" ? [] : c.rows;
  });
  const unchecked = computed((): ReadonlySet<string> => {
    const c = s.clean();
    return c.state === "idle" ? new Set() : c.unchecked;
  });
  const chosen = computed(() => chosenOf(rows(), unchecked()));
  /** The step of `p`; a project without a checked output waits, as it is not cleaned. */
  const stepFor = (p: Project): Step => {
    const i = chosen().findIndex((c) => projectKey(c) === projectKey(p));
    return i < 0 ? { state: "waiting" } : stepOf(s.clean(), i);
  };
  const rowChosen = (row: Row) => chosenOf([row], unchecked());
  const steps = (row: Row) => rowChosen(row).map(stepFor);
  const mark = (row: Row) => rowMark(steps(row));
  const rowChecked = (row: Row) => rowChosen(row).length > 0;
  const rowBytes = (row: Row) => (rowChecked(row) ? sumBytes(rowChosen(row)) : row.bytes);
  const rowLook = (row: Row) => (mark(row) === "removed" ? "struck" : rowChecked(row) ? "plain" : "dim");
  const outputPaths = (row: Row) => row.projects.flatMap((p) => p.outputs.map((o) => o.path));

  return (
    <Modal
      open={state() !== "idle"}
      title={cleanTitle(s.clean(), projectCount(s.countOf(chosen())))}
      onClose={s.closeClean}
      actions={
        <View class="flex-row gap-2">
          <If when={state() !== "done"}>
            <Button
              label="Cancel"
              variant="ghost"
              flat
              edge
              disabled={state() === "stopping"}
              onPress={() => (state() === "confirming" ? s.closeClean() : s.stopClean())}
            />
          </If>
          <If when={state() === "confirming"}>
            <Button
              label={`Trash ${freedLabel(sumBytes(chosen()), linkCount(chosen().flatMap((p) => p.outputs)))}`}
              variant="primary"
              disabled={chosen().length === 0}
              onPress={() => void s.runClean()}
            />
          </If>
          <If when={state() === "done"}>
            <Button label="OK" variant="primary" onPress={s.closeClean} />
          </If>
        </View>
      }
    >
      <View class="gap-2">
        <Scroll class="max-h-[320px]">
          <Each of={rows()} key={(r) => r.key}>
            {(r) => (
              <View class="py-1">
                <View
                  class={`flex-row items-center gap-2 px-2 py-1 ${state() === "confirming" ? PRESSABLE : ""}`}
                  onPress={
                    state() === "confirming" ? () => s.setChecked(outputPaths(r()), !rowChecked(r())) : undefined
                  }
                >
                  <If when={state() === "confirming"} else={<Mark mark={mark(r())} reason={rowHint(steps(r()))} />}>
                    <Checkbox
                      checked={rowChecked(r())}
                      accessibilityLabel={`Trash all of ${r().name}`}
                      onChange={(on) => s.setChecked(outputPaths(r()), on)}
                    />
                  </If>
                  <View class="min-w-0 flex-1">
                    <Text class="truncate text-sm font-medium text-foreground">{r().name}</Text>
                    <Text class="truncate text-xs text-muted-foreground">{r().path}</Text>
                  </View>
                  <View class="w-20 items-end">
                    <Bytes bytes={rowBytes(r())} look={rowLook(r())} textClass="text-sm font-medium" />
                  </View>
                </View>
                <Each of={r().projects} key="index">
                  {(p) => (
                    <ProjectLine
                      store={s}
                      row={r()}
                      project={p()}
                      step={stepFor(p())}
                      unchecked={unchecked()}
                      confirming={state() === "confirming"}
                    />
                  )}
                </Each>
              </View>
            )}
          </Each>
        </Scroll>
        <If when={state() === "done" && movedNix(s.clean(), chosen())}>
          <View class="flex-row items-center gap-1 px-2">
            <Text class="text-sm uppercase text-foreground">To free the Nix store run</Text>
            <Text class="text-sm text-foreground">{`'${GC}'`}</Text>
            <CopyButton text={GC} label={`Copy ${GC}`} iconClass={HOVER_ICON} />
          </View>
        </If>
      </View>
    </Modal>
  );
}
