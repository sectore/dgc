import { View } from "nsh";
import { freedLabel, projectCount } from "../utils";
import type { Store } from "../store";
import { Button, ButtonBar, IconToggle, Section } from "../components";
import { Filters } from "./filters";
import { ProjectsTable } from "./projects-table";
import { Search } from "./search";

const VIEWS = [
  { id: "compact", icon: "square-split-vertical", label: "Compact: nested projects in one row" },
  { id: "split", icon: "square-half-bottom", label: "Split: a row per project and kind" },
] as const;

/** "7 projects", or with a selection "1 of 7 projects". */
export const projectsTitle = (selected: number, shown: number) =>
  selected > 0 ? `${selected} of ${projectCount(shown)}` : projectCount(shown);

/** What the selection frees: "1.2 GB", or "1 link" at 0 B; nothing without a selection (the icon alone). */
export const trashLabel = (selected: number, bytes: number, links: number) =>
  selected > 0 ? freedLabel(bytes, links) : undefined;

/**
 * One row per project. The table shows and scrolls; we sort, and the selection is ours
 * (a set of projects), so the table's own selection is off. A press on a row (de)selects it.
 * The title row ends with the search, the view toggle, the filters and Trash, for all selected projects in the list.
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
          <Search store={s} />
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
          <Filters store={s} />
          <Button
            icon="trash"
            label={trashLabel(s.listed().selected, s.listed().bytes, s.listed().links)}
            accessibilityLabel={`Trash ${trashLabel(s.listed().selected, s.listed().bytes, s.listed().links) ?? ""}`.trim()}
            tooltip="Trash"
            variant="primary"
            disabled={s.listed().selected === 0 || s.scope() !== null || s.trashing()}
            class="px-3"
            onPress={() => void s.trash(s.visible())}
          />
        </View>
      }
    >
      <ProjectsTable store={s} />
    </Section>
  );
}
