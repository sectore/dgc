import { type InputRef, keymap, View } from "nsh";
import { Input } from "nsh/base";
import type { Store } from "../store";
import { FIELD, Icon } from "../components";

/** The search field. Ctrl+F focuses it. Escape clears the text. */
export function Search(props: { store: Store }) {
  const s = props.store;
  let field: InputRef | undefined;

  keymap.bind("mod+f", () => field?.focus());

  const clear = () => {
    if (s.search() === "") return;
    s.setSearch("");
    // Escape also takes the focus from the field: give it back.
    field?.focus();
  };

  return (
    <View class={`${FIELD} w-48 flex-row items-center pr-1.5`}>
      <Input
        ref={field}
        value={s.search()}
        placeholder="PROJECT NAME"
        accessibilityLabel="Search projects"
        autoCorrect={false}
        class="h-full min-w-0 flex-1 px-2 text-xs text-foreground placeholder:text-muted-foreground"
        onChange={({ value }) => s.setSearch(value)}
        onKeyPress={({ key }) => {
          if (key === "Escape") clear();
        }}
      />
      <Icon name="magnifying-glass" tint="muted-foreground" />
    </View>
  );
}
