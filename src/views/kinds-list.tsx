import { View } from "nsh";
import type { Store } from "../store";
import { Button, Checkbox, ListRow } from "../components";

/** Scan kinds: add (does nothing yet), select, remove. */
export function KindList(props: { store: Store }) {
  const s = props.store;
  return (
    <View>
      <Each of={s.kindList()} key={(k) => k.id}>
        {(kind, index) => (
          <ListRow first={index() === 0}>
            <View class="min-w-0 flex-1">
              <Checkbox
                checked={s.kinds().has(kind().id)}
                label={kind().name}
                onChange={(on) => s.setKind(kind().id, on)}
              />
            </View>
            <Button
              icon="x"
              size="icon"
              variant="ghost"
              accessibilityLabel={`Remove ${kind().name} from list`}
              tooltip="Remove from list"
              class="-my-1.5 -mr-2"
              onPress={() => s.removeKind(kind().id)}
            />
          </ListRow>
        )}
      </Each>
    </View>
  );
}
