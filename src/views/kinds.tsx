import { Button, Section } from "../components";
import { Store } from "../store";
import { KindList } from "./kinds-list";

export function Kinds(props: { store: Store }) {
  const s = props.store;
  return (
    <Section
      title="Kinds to scan"
      icon="stack"
      action={
        <Button
          icon="plus"
          size="icon"
          variant="ghost"
          accessibilityLabel="Add kind"
          tooltip="Add kind"
          onPress={() => {}}
        />
      }
      class="flex-1"
      scroll
    >
      <KindList store={s} />
    </Section>
  );
}
