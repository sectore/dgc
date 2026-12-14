import { createAnimatedValue, token, View } from "nsh";

const STRIPE = 4;
const REPEAT = 2 * STRIPE * Math.SQRT2;

/** Work of unknown length, as tall as a `SizeBar` (`large` too). */
export function BusyBar(props: { label: string; large?: boolean }) {
  const x = createAnimatedValue(0);
  void x.keyframes([-REPEAT, 0], { duration: 600, easing: "linear", iterations: "infinite" });
  return (
    <View
      class={`w-full overflow-hidden bg-muted-foreground/15 ${props.large ? "h-12" : "h-1"}`}
      accessibilityLabel={props.label}
    >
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
