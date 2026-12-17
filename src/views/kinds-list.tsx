import { Text, View } from "nsh";
import type { Store } from "../store";
import { Checkbox, Icon, ListRow } from "../components";

/** Scan kinds: select. Kinds are added and removed in `config.toml`, not in the app. Below them: why there are none. */
export function KindList(props: { store: Store }) {
  const s = props.store;
  const error = () => {
    const c = s.config();
    return c.state === "invalid" ? c.error : null;
  };
  return (
    <View>
      <Each of={s.kindList()} key={(k) => k.id}>
        {(kind, index) => (
          <ListRow first={index() === 0} onPress={() => s.setKind(kind().id, !s.kinds().has(kind().id))}>
            <View class="min-w-0 flex-1">
              <Checkbox
                checked={s.kinds().has(kind().id)}
                label={kind().name}
                onChange={(on) => s.setKind(kind().id, on)}
              />
            </View>
          </ListRow>
        )}
      </Each>
      <If when={error()}>
        {(message) => (
          <View class="gap-1.5">
            <View class="flex-row items-center gap-1.5">
              <Icon name="warning-circle-bold" tint="destructive" small />
              <Text class="text-xs uppercase text-destructive">Invalid config.toml found</Text>
            </View>
            <Text class="text-xs text-muted-foreground">{message()}</Text>
            <Text class="text-xs uppercase text-muted-foreground">Fix it and restart the app.</Text>
          </View>
        )}
      </If>
    </View>
  );
}
