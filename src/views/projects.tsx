import { View } from "nsh";
import { formatBytes, projectCount } from "../utils";
import type { Store } from "../store";
import { Button, ButtonBar, IconToggle, Section } from "../components";
import { ProjectsTable } from "./projects-table";

const VIEWS = [
  { id: "compact", icon: "square-split-vertical", label: "Compact: nested projects in one row" },
  { id: "split", icon: "square-half-bottom", label: "Split: a row per project and kind" },
] as const;

/** "7 projects", or with a selection "1 of 7 projects". */
export const projectsTitle = (selected: number, shown: number) =>
  selected > 0 ? `${selected} of ${projectCount(shown)}` : projectCount(shown);

/** "Clean" with nothing selected, else with what the selection frees: "Clean 1.2 GB". */
export const cleanLabel = (selected: number, bytes: number) => (selected > 0 ? `Clean ${formatBytes(bytes)}` : "Clean");

/**
 * One row per project. The table shows and scrolls; we sort, and the selection is ours
 * (a set of projects), so the table's own selection is off. A press on a row (de)selects it.
 * The title row ends with the view toggle and Clean: Clean asks first, and needs a selection.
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
        <View class="flex-row items-center gap-3">
          <ButtonBar>
            {VIEWS.map((v) => (
              <IconToggle
                wide
                icon={v.icon}
                label={v.label}
                pressed={s.view() === v.id}
                onChange={(on) => {
                  // A press on the pressed one keeps it: one view is always on.
                  if (on) s.setView(v.id);
                }}
              />
            ))}
          </ButtonBar>
          <ButtonBar>
            <IconToggle icon="funnel" label="Hide empty projects" pressed={s.hideEmpty()} onChange={s.setHideEmpty} />
          </ButtonBar>
          <Button
            label={cleanLabel(s.listed().selected, s.all().selected)}
            variant="primary"
            size="sm"
            disabled={s.listed().selected === 0 || s.scope() !== null || s.clean().state !== "idle"}
            onPress={s.askClean}
          />
        </View>
      }
    >
      <ProjectsTable store={s} />
    </Section>
  );
}
