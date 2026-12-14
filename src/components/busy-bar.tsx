import { createAnimatedValue, token, View } from "nsh";
import { BASE } from "../model";

const STRIPE = 4;
const REPEAT = 2 * STRIPE * Math.SQRT2;

/** Work of unknown length. Fills its parent's height; `class` replaces that (e.g. `h-1`). */
export function BusyBar(props: { label: string; class?: string }) {
  const x = createAnimatedValue(0);
  void x.keyframes([-REPEAT, 0], { duration: 600, easing: "linear", iterations: "infinite" });
  return (
    <View class={`w-full overflow-hidden ${BASE} ${props.class ?? "h-full"}`} accessibilityLabel={props.label}>
      <View
        class="absolute inset-y-0 left-0 opacity-35"
        style={{
          right: -REPEAT,
          backgroundImage: `repeating-linear-gradient(45deg, ${token("muted-foreground")} 0 ${STRIPE}px, transparent ${STRIPE}px ${2 * STRIPE}px)`,
          transform: [{ translateX: x }],
        }}
      />
    </View>
  );
}
