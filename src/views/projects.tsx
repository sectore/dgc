import { formatBytes, projectCount } from "../utils";
import type { Store } from "../store";
import { Button, Section } from "../components";
import { ProjectsTable } from "./projects-table";

/** "7 projects", or with a selection "1 of 7 projects". */
export const projectsTitle = (selected: number, shown: number) =>
  selected > 0 ? `${selected} of ${projectCount(shown)}` : projectCount(shown);

/**
 * One row per project and kind. The table shows and scrolls; we sort, and the selection is ours
 * (a set of projects), so the table's own selection is off. A press on a row (de)selects it.
 * With a selection, the title row has Clean: it asks first.
 */
export function Projects(props: { store: Store }) {
  const s = props.store;

  return (
    <Section
      title={projectsTitle(s.listed().selected, s.listed().count)}
      busy={s.progress() !== null}
      large
      class="flex-1 pb-0"
      action={
        <If when={s.all().selected > 0}>
          <Button
            label={`Clean ${formatBytes(s.all().selected)}`}
            variant="primary"
            size="sm"
            disabled={s.scope() !== null || s.clean().state === "running"}
            onPress={s.askClean}
          />
        </If>
      }
    >
      <ProjectsTable store={s} />
    </Section>
  );
}
