import { Scroll, Text, View } from "nsh";
import type { JSX } from "nsh/jsx-runtime";
import { Icon, type IconName } from "./icon";
import { barShadow } from "../utils";

/**
 * A box with an optional title (with an optional `icon` before it) and an action on the right. `large` makes the
 * title a headline. `detail` is a small text after the title. `class` is for layout only. With `scroll`, the header
 * stays and the content scrolls below it (give the box a bounded height). `toolbar` stays between the two. `footer`
 * stays at the bottom, below the content (a `SectionFooter`).
 */
export function Section(props: {
  title?: string;
  detail?: string;
  icon?: IconName;
  large?: boolean;
  busy?: boolean;
  action?: JSX.Element;
  toolbar?: JSX.Element;
  class?: string;
  scroll?: boolean;
  children?: JSX.Element;
  footer?: JSX.Element;
}) {
  return (
    <View class={`gap-2 bg-card p-4 ${props.class ?? ""}`}>
      <If when={props.title}>
        <View class={`h-8 flex-row items-center justify-between gap-2 ${props.large ? "mb-2 px-2" : ""}`}>
          <View class="min-w-0 shrink flex-row items-center gap-2">
            <If when={props.icon}>{(name) => <Icon name={name()} />}</If>
            <View class="min-w-0 shrink flex-row items-baseline gap-2">
              <Text
                class={`min-w-0 shrink truncate font-semibold uppercase text-card-foreground ${props.large ? "text-2xl" : "text-sm"}`}
              >
                {props.title}
              </Text>
              <If when={props.detail}>
                <Text class="shrink-0 text-sm font-bold uppercase text-muted-foreground">{props.detail}</Text>
              </If>
            </View>
            <If when={props.busy}>
              <View class="animate-spin">
                <Icon name="arrows-clockwise" tint="muted-foreground" />
              </View>
            </If>
          </View>
          {props.action}
        </View>
      </If>
      {props.toolbar}
      <If when={props.scroll} else={props.children}>
        <Scroll class="flex-1">{props.children}</Scroll>
      </If>
      {props.footer}
    </View>
  );
}

/** A bar over the full width at the bottom of a `Section`, with a shadow onto the content. */
export function SectionFooter(props: { children?: JSX.Element }) {
  return (
    <View
      class="-mx-4 -mb-4 -mt-2 flex-row items-center gap-1 bg-card px-4 py-2"
      style={{ boxShadow: barShadow("up") }}
    >
      {props.children}
    </View>
  );
}
