import { Text } from "nsh";
import { Section } from "../components";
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
        <If when={s.configPath}>{(path) => <Text class="truncate text-xs text-muted-foreground">{path()}</Text>}</If>
      }
    >
      <KindList store={s} />
    </Section>
  );
}
