import { Text, View } from "nsh";
import { CopyButton, Section } from "../components";
import type { Store } from "../store";
import { KindList } from "./kinds-list";

export function Kinds(props: { store: Store }) {
  const s = props.store;
  return (
    <Section
      title="Kinds to scan"
      icon="stack"
      class="flex-1"
      scroll
      footer={
        <If when={s.configPath}>
          {(path) => (
            <View class="-my-1.5 -ml-2 flex-row">
              <CopyButton
                text={path().full}
                label="Copy path"
                class="shrink pl-2"
                iconClass="tint-muted-foreground transition-colors group-hover:tint-foreground"
              >
                <Text class="min-w-0 shrink truncate text-xs text-muted-foreground transition-colors group-hover:text-foreground">
                  {path().shown}
                </Text>
              </CopyButton>
            </View>
          )}
        </If>
      }
    >
      <KindList store={s} />
    </Section>
  );
}
