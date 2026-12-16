import { Scroll, Text, View } from "nsh";
import { formatBytes, projectCount, sumBytes } from "../utils";
import type { Store } from "../store";
import { Button, Modal } from "../components";

/** An output as the confirmation lists it: its path in the project (`target`, `crates/m/target`). */
export const outputName = (project: string, output: string) =>
  output.startsWith(`${project}/`) ? output.slice(project.length + 1) : output;

/**
 * The confirmation of a clean: each row as the list shows it (name and path), with the size of its selected
 * projects, and below it each folder that moves to the trash.
 */
export function CleanDialog(props: { store: Store }) {
  const s = props.store;
  const rows = () => {
    const c = s.clean();
    return c.state === "confirming" ? c.rows : [];
  };

  return (
    <Modal
      open={s.clean().state === "confirming"}
      title={`Clean ${projectCount(s.countOf(rows().flatMap((r) => r.projects)))}`}
      onClose={s.cancelClean}
      actions={
        <View class="flex-row gap-2">
          <Button label="Cancel" variant="secondary" onPress={s.cancelClean} />
          <Button
            label={`Trash ${formatBytes(sumBytes(rows()))}`}
            variant="primary"
            onPress={() => void s.runClean()}
          />
        </View>
      }
    >
      <Scroll class="max-h-[320px]">
        <Each of={rows()} key={(r) => r.key}>
          {(r) => (
            <View class="gap-0.5 px-2 py-1.5">
              <View class="flex-row items-center gap-3">
                <View class="min-w-0 flex-1">
                  <Text class="truncate text-sm font-medium text-foreground">{r().name}</Text>
                  <Text class="truncate text-xs text-muted-foreground">{r().path}</Text>
                </View>
                <Text class="w-20 text-right text-sm font-medium text-card-foreground">{formatBytes(r().bytes)}</Text>
              </View>
              <Each of={r().projects.flatMap((p) => p.outputs)} key="index">
                {(o) => <Text class="truncate pl-3 text-xs text-foreground">{outputName(r().path, o())}</Text>}
              </Each>
            </View>
          )}
        </Each>
      </Scroll>
    </Modal>
  );
}
