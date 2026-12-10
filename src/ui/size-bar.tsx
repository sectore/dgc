import { signal, View } from "nsh";

/** One segment of a size bar: the bytes of one kind, and how many of them the selection frees. */
export interface BarPart {
  bytes: number;
  selected?: number;
}

type Percent = `${number}%`;
const percent = (part: number, whole: number): Percent => `${whole > 0 ? Math.min(part / whole, 1) * 100 : 0}%`;

// Three grays, from light to dark: the base, a highlighted kind, the selected projects.
const BASE = "bg-muted-foreground/15";
const HIGHLIGHT = "bg-muted-foreground/35";
const SELECTED = "bg-muted-foreground";

/**
 * A horizontal bar of rectangles with a 2 pt gap, one per kind, in the order
 * given. Its width is `sum / scale` of the available width (`scale` defaults
 * to the sum). `selected` bytes are always the dark gray.
 *
 * Without `track` (the top bar): all segments are the middle gray. With a
 * segment under the mouse, else one at index `highlight`, only that one is; the
 * others are the light base gray. With
 * `track` (a folder bar, a meter): the full width is the base gray (100%) and
 * all segments are the middle gray.
 *
 * `large` is the top bar, else a thin bar. `onHover` reports the index (in
 * `parts`) of the segment under the mouse, `null` when it leaves. With
 * `onSelect`, a press on a segment reports its index; `segmentLabel` names it.
 * This is a mouse shortcut: give the keyboard another way to the same choice.
 */
export function SizeBar(props: {
  parts: BarPart[];
  scale?: number;
  large?: boolean;
  track?: boolean;
  highlight?: number;
  onHover?: (index: number | null) => void;
  onSelect?: (index: number) => void;
  segmentLabel?: (index: number) => string;
}) {
  const parts = () => props.parts.map((p, index) => ({ ...p, index })).filter((p) => p.bytes > 0);
  const sum = () => parts().reduce((n, p) => n + p.bytes, 0);
  const hovered = signal<number | null>(null);
  const hover = (index: number | null) => {
    hovered.set(index);
    props.onHover?.(index);
  };
  const lit = (index: number) => {
    const active = hovered() ?? props.highlight;
    return props.track || index === active || !parts().some((p) => p.index === active);
  };
  return (
    <View class={`w-full ${props.large ? "h-6" : "h-1"} ${props.track ? BASE : ""}`}>
      <View class="h-full flex-row gap-0.5" style={{ width: percent(sum(), props.scale ?? sum()) }}>
        <Each of={parts()} key="index">
          {(part) => (
            <View
              class={`h-full flex-row ${lit(part().index) ? HIGHLIGHT : BASE}`}
              style={{ flexGrow: part().bytes, flexBasis: 0 }}
              onMouseEnter={() => hover(part().index)}
              onMouseLeave={() => hover(null)}
              onPress={props.onSelect && (() => props.onSelect?.(part().index))}
              accessibilityLabel={props.segmentLabel?.(part().index)}
            >
              <If when={(part().selected ?? 0) > 0}>
                <View class={`h-full ${SELECTED}`} style={{ width: percent(part().selected ?? 0, part().bytes) }} />
              </If>
            </View>
          )}
        </Each>
      </View>
    </View>
  );
}
