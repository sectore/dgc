import { Text, View } from "nsh";
import {
  CopyButton,
  Icon,
  MUTED_ICON,
  OpenButton,
  ROW_HOVER_ONLY,
  Section,
  SectionFooter,
  SelectAllButton,
} from "../components";
import type { Store } from "../store";
import { selectedCount } from "../utils";
import { KindList } from "./kinds-list";

export function Kinds(props: { store: Store }) {
  const s = props.store;
  const empty = () => s.kindList().length === 0;
  return (
    <Section
      title={empty() ? "Project kinds" : selectedCount(s.kinds().size, s.kindList().length, "project kind")}
      icon="stack"
      toolbar={
        <If when={!empty()}>
          <SelectAllButton
            selected={s.kinds().size}
            total={s.kindList().length}
            what="kinds"
            onChange={s.setAllKinds}
          />
        </If>
      }
      class="flex-1"
      scroll
      footer={
        <If when={s.configPath}>
          {(path) => (
            <SectionFooter>
              <View class="group min-w-0 flex-1 flex-row items-center">
                <Icon name="file-code" tint="muted-foreground" />
                <Text class="ml-1 min-w-0 shrink truncate text-xs text-muted-foreground">{path().shown}</Text>
                <View class={`-my-1 ml-1 flex-row ${ROW_HOVER_ONLY}`}>
                  <CopyButton text={path().full} label="Copy path" iconClass={MUTED_ICON} />
                  <OpenButton label="Open" onPress={() => s.openFolder(path().full)} iconClass={MUTED_ICON} />
                </View>
              </View>
            </SectionFooter>
          )}
        </If>
      }
    >
      <KindList store={s} />
    </Section>
  );
}
