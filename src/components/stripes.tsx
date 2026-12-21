import { createAnimatedValue, token, type Tokens, View } from "nsh";

const STRIPE = 4;
const REPEAT = 2 * STRIPE * Math.SQRT2;

/**
 * Stripes (/////) that move to the right, over the whole parent (give it `relative` or a size, and `overflow-hidden`).
 * `color`: the theme token of a stripe; the gaps are transparent. `class` is for the look (e.g. `opacity-35`).
 */
export function Stripes(props: { color: keyof Tokens; class?: string }) {
  const x = createAnimatedValue(0);
  void x.keyframes([-REPEAT, 0], { duration: 600, easing: "linear", iterations: "infinite" });
  return (
    <View
      class={`absolute inset-y-0 left-0 ${props.class ?? ""}`}
      style={{
        right: -REPEAT,
        backgroundImage: `repeating-linear-gradient(-45deg, ${token(props.color)} 0 ${STRIPE}px, transparent ${STRIPE}px ${2 * STRIPE}px)`,
        transform: [{ translateX: x }],
      }}
    />
  );
}
