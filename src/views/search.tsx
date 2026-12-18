import { type InputRef, keymap, LayoutAnimation, type LayoutAnimationConfig, signal, View } from "nsh";
import { Input } from "nsh/base";
import type { Store } from "../store";
import { FIELD, FIELD_TEXT, OpenToggle } from "../components";

/** The field's right padding: the 32 pt button inside it, and a gap before it. */
const TEXT_END = 40;

/** The box grows from the button to its width; the text fades out on close. */
const SLIDE: LayoutAnimationConfig = {
  duration: 150,
  update: { type: "easeOut" },
  delete: { type: "easeIn", property: "opacity" },
};

/**
 * The search field and its icon. Open, the icon sits inside the field at its right end, so it keeps its place.
 * Ctrl+F opens and focuses the field. Escape clears the text, then closes the field. Closing keeps the text: the dot
 * shows it.
 */
export function Search(props: { store: Store }) {
  const s = props.store;
  const open = signal(false);
  let field: InputRef | undefined;

  const setOpen = (on: boolean) => {
    LayoutAnimation.configureNext(SLIDE);
    open.set(on);
  };

  keymap.bind("mod+f", () => {
    if (open()) field?.focus();
    else setOpen(true);
  });

  const onEscape = () => {
    if (s.search() === "") {
      setOpen(false);
      return;
    }
    s.setSearch("");
    // Escape also takes the focus from the field: give it back for the next Escape.
    field?.focus();
  };

  return (
    <View class="flex-row items-center">
      <View class={`${FIELD} overflow-hidden transition-opacity duration-150 ${open() ? "w-48" : "w-0 opacity-0"}`}>
        <If when={open()}>
          <Input
            ref={field}
            autoFocus
            value={s.search()}
            placeholder="PROJECT NAME"
            accessibilityLabel="Search projects"
            autoCorrect={false}
            class={`h-full w-48 shrink-0 px-2 ${FIELD_TEXT} placeholder:text-muted-foreground`}
            style={{ paddingRight: TEXT_END }}
            onChange={({ value }) => s.setSearch(value)}
            onKeyPress={({ key }) => {
              if (key === "Escape") onEscape();
            }}
          />
        </If>
      </View>
      <View class={open() ? "absolute right-0" : ""}>
        <OpenToggle
          icon="magnifying-glass"
          label="Search for project name"
          open={open()}
          dot={s.searching()}
          joined={open()}
          onPress={() => setOpen(!open())}
        />
      </View>
    </View>
  );
}
