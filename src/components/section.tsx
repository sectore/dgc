import { Scroll, Text, View } from "nsh";
import type { JSX } from "nsh/jsx-runtime";
import { Icon, type IconName } from "./icon";

/**
 * A box with an optional title (with an optional `icon` before it) and an action on the right. `large` makes the
 * title a headline. `class` is for layout only. With `scroll`, the header stays and the content scrolls below
 * it (give the box a bounded height). `footer` stays at the bottom, below the content.
 */
export function Section(props: {
  title?: string;
  icon?: IconName;
  large?: boolean;
  busy?: boolean;
  action?: JSX.Element;
  class?: string;
  scroll?: boolean;
  children?: JSX.Element;
  footer?: JSX.Element;
}) {
  return (
    <View class={`gap-2 bg-card p-4 ${props.class ?? ""}`}>
      <If when={props.title}>
        <View class={`h-8 flex-row items-center justify-between ${props.large ? "mb-2 px-2" : ""}`}>
          <View class="flex-row items-center gap-2">
            <If when={props.icon}>{(name) => <Icon name={name()} />}</If>
            <Text class={`font-semibold uppercase text-card-foreground ${props.large ? "text-2xl" : "text-sm"}`}>
              {props.title}
            </Text>
            <If when={props.busy}>
              <View class="animate-spin">
                <Icon name="arrows-clockwise" tint="muted-foreground" />
              </View>
            </If>
          </View>
          {props.action}
        </View>
      </If>
      <If when={props.scroll} else={props.children}>
        <Scroll class="flex-1">{props.children}</Scroll>
      </If>
      {props.footer}
    </View>
  );
}
