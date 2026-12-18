import { createAnimatedValue, type Modifiers, signal, token, View } from "nsh";
import { BASE, type BarPart, HIGHLIGHT } from "../model";
import { sumBytes } from "../utils";

type Percent = `${number}%`;

/** Nothing to show yet, work of unknown length, or the parts. */
type BarState = "idle" | "busy" | "done";

// Two grays, light to dark: the base and a highlighted kind. The selected projects are in the highlight color.
const SELECTED = "bg-highlight";

const STRIPE = 4;
const REPEAT = 2 * STRIPE * Math.SQRT2;

/** A width: `part` of `whole`, at most 100%; 0% of an empty whole. */
export const percent = (part: number, whole: number): Percent => `${whole > 0 ? Math.min(part / whole, 1) * 100 : 0}%`;

/** The parts with a segment, each with its index in `parts`. */
export const segments = (parts: BarPart[]) => parts.map((p, index) => ({ ...p, index })).filter((p) => p.bytes > 0);

/** Is a segment the middle gray? All are in a `track`, or if no `active` index has a segment. */
export const isLit = (shown: { index: number }[], index: number, active: number[], track?: boolean) =>
  track === true || active.includes(index) || !shown.some((p) => active.includes(p.index));

/** Stripes (/////) that move to the right. */
function Stripes() {
  const x = createAnimatedValue(0);
  void x.keyframes([-REPEAT, 0], { duration: 600, easing: "linear", iterations: "infinite" });
  return (
    <View
      class="absolute inset-y-0 left-0 opacity-35"
      style={{
        right: -REPEAT,
        backgroundImage: `repeating-linear-gradient(-45deg, ${token("muted-foreground")} 0 ${STRIPE}px, transparent ${STRIPE}px ${2 * STRIPE}px)`,
        transform: [{ translateX: x }],
      }}
    />
  );
}

/**
 * A horizontal bar. It fills its parent; `class` replaces that (e.g. `h-1`).
 * `idle` is the base gray, `busy` adds moving stripes, `done` shows the parts.
 *
 * `done`: one rectangle per kind with a 2 pt gap, in the order given. Its width
 * is `sum / max` of the bar (`max` defaults to the sum). `selected` bytes are
 * always the highlight color.
 *
 * Without `track` (the top bar): all segments are the middle gray. With
 * segments at the indices `highlight` or one under the mouse, only those are;
 * the others are the light base gray. With `track` (a folder bar, a meter):
 * the full width is the base gray (100%) and all segments are the middle gray.
 *
 * With `onSelect`, a press on a segment reports its index (in `parts`) and the
 * modifier keys; `segmentLabel` names it. `onHover` reports the segment under
 * the mouse, `null` when it leaves the bar. This is a mouse shortcut: give the
 * keyboard another way to the same choice.
 */
export function SizeBar(props: {
  state: BarState;
  parts?: BarPart[];
  max?: number;
  class?: string;
  track?: boolean;
  highlight?: number[];
  onSelect?: (index: number, modifiers: Modifiers) => void;
  segmentLabel?: (index: number) => string;
  onHover?: (index: number | null) => void;
}) {
  const parts = () => segments(props.parts ?? []);
  const sum = () => sumBytes(parts());
  const hovered = signal<number | null>(null);
  // Reset only when the mouse leaves the whole bar: the gaps between segments do not count.
  const hover = (index: number | null) => {
    hovered.set(index);
    props.onHover?.(index);
  };
  // The mouse adds its segment to the highlighted ones.
  const lit = (index: number) => {
    const under = hovered();
    const active = [...(props.highlight ?? []), ...(under === null ? [] : [under])];
    return isLit(parts(), index, active, props.track);
  };
  const bg = () => (props.state !== "done" || props.track ? BASE : "");
  return (
    <View class={`overflow-hidden ${bg()} ${props.class ?? "h-full w-full"}`} onMouseLeave={() => hover(null)}>
      <If when={props.state === "busy"}>
        <Stripes />
      </If>
      <If when={props.state === "done"}>
        <View class="h-full flex-row gap-0.5" style={{ width: percent(sum(), props.max ?? sum()) }}>
          <Each of={parts()} key="index">
            {(part) => (
              <View
                class={`h-full flex-row transition-colors ${lit(part().index) ? HIGHLIGHT : BASE}`}
                style={{ flexGrow: part().bytes, flexBasis: 0 }}
                onMouseEnter={() => hover(part().index)}
                onPress={props.onSelect && ((e) => props.onSelect?.(part().index, e.modifiers))}
                accessibilityLabel={props.segmentLabel?.(part().index)}
              >
                <If when={(part().selected ?? 0) > 0}>
                  <View class={`h-full ${SELECTED}`} style={{ width: percent(part().selected ?? 0, part().bytes) }} />
                </If>
              </View>
            )}
          </Each>
        </View>
      </If>
    </View>
  );
}
