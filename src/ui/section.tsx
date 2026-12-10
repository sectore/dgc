import { Scroll, Text, View } from "nsh";
import type { JSX } from "nsh/jsx-runtime";

/**
 * A box with an optional title and an action on the right. `large` makes the
 * title a headline. `class` is for layout only. With `scroll`, the header stays and the content scrolls below
 * it (give the box a bounded height).
 */
export function Section(props: {
  title?: string;
  large?: boolean;
  action?: JSX.Element;
  class?: string;
  scroll?: boolean;
  children?: JSX.Element;
}) {
  return (
    <View class={`gap-2 bg-card p-4 ${props.class ?? ""}`}>
      <If when={props.title}>
        <View class={`flex-row items-center justify-between ${props.large ? "mb-2 h-8 px-2" : "h-7"}`}>
          <Text class={`font-semibold uppercase text-card-foreground ${props.large ? "text-2xl" : "text-sm"}`}>{props.title}</Text>
          {props.action}
        </View>
      </If>
      <If when={props.scroll} else={props.children}>
        <Scroll class="flex-1">{props.children}</Scroll>
      </If>
    </View>
  );
}
