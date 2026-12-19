import { Scroll, Text, View } from "nsh";
import type { CleanResult, Project, Row } from "../model";
import { formatBytes, projectCount, sumBytes } from "../utils";
import type { Clean, Store } from "../store";
import { Button, hint, Icon, Modal } from "../components";

/** What the dialog shows for one project of a clean. */
export type Step = { state: "waiting" } | { state: "running" } | { state: "skipped" } | CleanResult;

/** A path inside the folder `parent` (`target`, `crates/m/target`); `path` itself if not inside. */
export const pathIn = (parent: string, path: string) =>
  path.startsWith(`${parent}/`) ? path.slice(parent.length + 1) : path;

/** The step of the project at `index` of the clean's projects. Without a result after the end: skipped by a cancel. */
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
      const total = c.rows.reduce((n, r) => n + r.projects.length, 0);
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

/** Each row with the index of its first project in the clean. */
function withStarts(rows: Row[]) {
  let start = 0;
  return rows.map((row) => {
    const entry = { row, start };
    start += row.projects.length;
    return entry;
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

/** A size, struck through once its folders are in the trash. */
function Bytes(props: { bytes: number; removed: boolean; textClass: string }) {
  return (
    <View class="relative">
      <Text class={`${props.textClass} ${props.removed ? "text-muted-foreground" : "text-foreground"}`}>
        {formatBytes(props.bytes)}
      </Text>
      {/* The font's line-through sits low on digits: a line of our own, in the middle. */}
      <If when={props.removed}>
        <View class="absolute inset-x-0 top-1/2 h-px bg-muted-foreground" />
      </If>
    </View>
  );
}

function ProjectLine(props: { row: Row; project: Project; step: Step }) {
  const reasonAt = (i: number) => (props.step.state === "partial" ? (props.step.outputs[i] ?? "") : "");
  return (
    <View class="pl-5.5">
      <Each of={props.project.outputs} key="index">
        {(o, i) => {
          const mark = () => outputMark(props.step, i());
          const tint = () => (mark() === "kept" ? "text-muted-foreground" : "text-foreground");
          return (
            <View class="flex-row items-center gap-2">
              <Mark mark={mark()} reason={reasonAt(i())} />
              <Text class={`min-w-0 flex-1 truncate text-xs ${tint()}`}>{pathIn(props.row.path, o().path)}</Text>
              <View class="w-20 items-end">
                <Bytes bytes={o().bytes} removed={mark() === "removed"} textClass="text-xs" />
              </View>
            </View>
          );
        }}
      </Each>
      <If when={props.step.state === "skipped"}>
        <Text class="text-xs uppercase text-muted-foreground">Skipped</Text>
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
  const rows = () => {
    const c = s.clean();
    return c.state === "idle" ? [] : c.rows;
  };
  const state = () => s.clean().state;
  const steps = (e: { row: Row; start: number }) => e.row.projects.map((_, i) => stepOf(s.clean(), e.start + i));
  const mark = (e: { row: Row; start: number }) => rowMark(steps(e));

  return (
    <Modal
      open={state() !== "idle"}
      title={cleanTitle(s.clean(), projectCount(s.countOf(rows().flatMap((r) => r.projects))))}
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
              label={`Trash ${formatBytes(sumBytes(rows()))}`}
              variant="primary"
              onPress={() => void s.runClean()}
            />
          </If>
          <If when={state() === "done"}>
            <Button label="OK" variant="primary" onPress={s.closeClean} />
          </If>
        </View>
      }
    >
      <Scroll class="max-h-[320px]">
        <Each of={withStarts(rows())} key={(e) => e.row.key}>
          {(e) => (
            <View class="gap-0.5 px-2 py-1.5">
              <View class="flex-row items-center gap-2">
                <Mark mark={mark(e())} reason={rowHint(steps(e()))} />
                <View class="min-w-0 flex-1">
                  <Text class="truncate text-sm font-medium text-foreground">{e().row.name}</Text>
                  <Text class="truncate text-xs text-muted-foreground">{e().row.path}</Text>
                </View>
                <View class="w-20 items-end">
                  <Bytes bytes={e().row.bytes} removed={mark(e()) === "removed"} textClass="text-sm font-medium" />
                </View>
              </View>
              <Each of={e().row.projects} key="index">
                {(p, i) => <ProjectLine row={e().row} project={p()} step={stepOf(s.clean(), e().start + i())} />}
              </Each>
            </View>
          )}
        </Each>
      </Scroll>
    </Modal>
  );
}
