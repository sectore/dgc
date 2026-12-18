import { Scroll, Text, View } from "nsh";
import type { CleanResult, Project, Row } from "../model";
import { formatBytes, projectCount, sumBytes } from "../utils";
import type { Clean, Store } from "../store";
import { Button, Icon, Modal } from "../components";

/** What the dialog shows for one project of a clean. */
export type Step = { state: "waiting" } | { state: "running" } | { state: "skipped" } | CleanResult;

/** An output as the dialog lists it: its path in the project (`target`, `crates/m/target`). */
export const outputName = (project: string, output: string) =>
  output.startsWith(`${project}/`) ? output.slice(project.length + 1) : output;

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

/** The mark of a row: running or failed if one of its projects is, removed only if all are; else none. */
export function rowMark(steps: Step[]): "running" | "failed" | "removed" | null {
  if (steps.some((p) => p.state === "running")) return "running";
  if (steps.some((p) => p.state === "failed")) return "failed";
  return steps.length > 0 && steps.every((p) => p.state === "removed") ? "removed" : null;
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

function RowMark(props: { mark: NonNullable<ReturnType<typeof rowMark>> }) {
  return (
    <View>
      <If when={props.mark === "running"}>
        <View class="animate-spin">
          <Icon name="arrows-clockwise" tint="muted-foreground" small />
        </View>
      </If>
      <If when={props.mark === "removed"}>
        <Icon name="check-bold" tint="muted-foreground" small />
      </If>
      <If when={props.mark === "failed"}>
        <Icon name="warning-circle-bold" tint="destructive" small />
      </If>
    </View>
  );
}

function ProjectLine(props: { row: Row; project: Project; step: Step }) {
  const reason = () => (props.step.state === "failed" ? props.step.reason : null);
  return (
    <View class="pl-3">
      <Each of={props.project.outputs} key="index">
        {(o) => <Text class="truncate text-xs text-foreground">{outputName(props.row.path, o())}</Text>}
      </Each>
      <If when={reason()}>{(r) => <Text class="text-xs text-destructive">{r()}</Text>}</If>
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
  const mark = (e: { row: Row; start: number }) =>
    rowMark(e.row.projects.map((_, i) => stepOf(s.clean(), e.start + i)));
  const removed = (e: { row: Row; start: number }) => mark(e) === "removed";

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
              <View class="flex-row items-center gap-3">
                <View class="min-w-0 flex-1">
                  <View class="flex-row items-center gap-1">
                    <If when={mark(e())}>{(m) => <RowMark mark={m()} />}</If>
                    <Text class="min-w-0 shrink truncate text-sm font-medium text-foreground">{e().row.name}</Text>
                  </View>
                  <Text class="truncate text-xs text-muted-foreground">{e().row.path}</Text>
                </View>
                <View class="w-20 items-end">
                  <View class="relative">
                    <Text
                      class={`text-sm font-medium ${removed(e()) ? "text-muted-foreground" : "text-card-foreground"}`}
                    >
                      {formatBytes(e().row.bytes)}
                    </Text>
                    {/* The font's line-through sits low on digits: a line of our own, in the middle. */}
                    <If when={removed(e())}>
                      <View class="absolute inset-x-0 top-1/2 h-px bg-muted-foreground" />
                    </If>
                  </View>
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
