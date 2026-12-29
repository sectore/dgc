import { createMotion, type MotionSpec, Text, View } from "nsh";
import {
  Button,
  Icon,
  IconButton,
  ScanButton,
  Section,
  SectionFooter,
  SelectAllButton,
  TextButton,
} from "../components";
import type { ScanProgress } from "../model";
import type { Store } from "../store";
import { formatTime, selectedCount } from "../utils";
import { FolderList } from "./folders-list";

/** The sand is high, then low (the same icon upside down), then the glass turns clockwise. */
const TURN: MotionSpec = {
  duration: 600,
  easing: "linear",
  iterations: "infinite",
  keyframes: [
    { rotate: 0, offset: 0 },
    { rotate: 0, offset: 1 / 3 },
    { rotate: 180, offset: 1 / 3 },
    { rotate: 180, offset: 2 / 3, easing: "easeInOut" },
    { rotate: 360, offset: 1 },
  ],
};

export const progressText = (p: ScanProgress) =>
  p.sized === null ? `Finding projects… ${p.marked}` : `Sizing ${p.sized} of ${p.marked}`;

export const lastScanText = (time: number) => `Last scan: ${formatTime(time, true)}`;

function Hourglass() {
  const motion = createMotion({ enter: TURN });
  return (
    <View style={motion.style}>
      <Icon name="hourglass-simple-high" small tint="muted-foreground" />
    </View>
  );
}

/** The scan state at the bottom of the box: the progress, else the last scan (nothing before the first scan). */
export function Folders(props: { store: Store }) {
  const s = props.store;
  const empty = () => s.folders().length === 0;
  const status = () => {
    const p = s.progress();
    const time = s.lastScan();
    return p ? progressText(p) : time === null ? null : lastScanText(time);
  };
  return (
    <Section
      title={empty() ? "Folders to scan" : `${selectedCount(s.toScan().length, s.folders().length, "folder")} to scan`}
      icon="folder"
      action={
        <View class="flex-row items-center gap-2">
          <If when={!empty()}>
            <If when={s.scope()?.of === "all"}>
              <TextButton label="Cancel" action="Cancel scan" onPress={s.cancel} />
            </If>
            <ScanButton
              action="Scan"
              tooltip="Scan selected folders"
              running={s.scope()?.of === "all"}
              disabled={s.scope() !== null || s.trashing() || s.toScan().length === 0}
              onPress={() => void s.scan()}
            />
          </If>
          <IconButton icon="plus" label="Add folder" onPress={() => void s.addFolder()} />
        </View>
      }
      toolbar={
        <If when={!empty()}>
          <SelectAllButton
            selected={s.toScan().length}
            total={s.foundFolders().length}
            what="folders"
            disabled={s.progress() !== null}
            onChange={s.setAllFolders}
          />
        </If>
      }
      class="flex-1"
      scroll={!empty()}
      footer={
        <If when={status()}>
          {(t) => (
            <SectionFooter>
              <If
                when={s.progress() !== null}
                else={
                  <View class="rotate-180">
                    <Icon name="hourglass-simple-high" small tint="muted-foreground" />
                  </View>
                }
              >
                <Hourglass />
              </If>
              <Text class="text-xs uppercase text-muted-foreground">{t()}</Text>
            </SectionFooter>
          )}
        </If>
      }
    >
      <If
        when={!empty()}
        else={
          <View class="flex-1 items-center justify-center">
            <Button label="Add folder" icon="plus" onPress={() => void s.addFolder()} />
          </View>
        }
      >
        <FolderList store={s} />
      </If>
    </Section>
  );
}
