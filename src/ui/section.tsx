import { Scroll, Text, View } from "nsh";
import type { JSX } from "nsh/jsx-runtime";

/**
 * A box with an optional title and an action on the right. `class` is for
 * layout only. With `scroll`, the header stays and the content scrolls below
 * it (give the box a bounded height).
 */
export function Section(props: {
  title?: string;
  action?: JSX.Element;
  class?: string;
  scroll?: boolean;
  children?: JSX.Element;
}) {
  return (
    <View class={`gap-2 bg-card p-4 ${props.class ?? ""}`}>
      <If when={props.title}>
        <View class="h-7 flex-row items-center justify-between">
          <Text class="text-sm font-semibold text-card-foreground">{props.title}</Text>
          {props.action}
        </View>
      </If>
      <If when={props.scroll} else={props.children}>
        <Scroll class="flex-1">{props.children}</Scroll>
      </If>
    </View>
  );
}
