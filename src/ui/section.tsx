import { Scroll, Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { JSX } from "nsh/jsx-runtime";
import { Icon } from "./icon";
import { hint } from "./tooltip";

/**
 * A card with an optional title and an action on the right. `class` and
 * `style` are for layout only.
 *
 * With `scroll`, the header stays and the content scrolls below it (give the
 * card a bounded height). With `onTitlePress`, the title is a button: it
 * takes the keyboard focus (`titleRef`, e.g. for a shortcut) and shows
 * `titleTooltip`. `expanded` adds an icon after the title: a minus (it is
 * large, can shrink) or arrows out (it is small, can grow). `onFocusIn`
 * reports the focus coming into the card.
 */
export function Section(props: {
  title?: string;
  action?: JSX.Element;
  class?: string;
  /** Flex layout only, e.g. a share of the height. */
  style?: { flexGrow?: number; flexBasis?: number };
  scroll?: boolean;
  onTitlePress?: () => void;
  titleRef?: (node: { focus(): void }) => void;
  titleTooltip?: string;
  expanded?: boolean;
  onFocusIn?: () => void;
  children?: JSX.Element;
}) {
  const title = () => (
    <View class="flex-row items-center gap-1">
      <Text class="text-sm font-semibold text-card-foreground">{props.title}</Text>
      <If when={props.expanded !== undefined}>
        <Icon
          name={props.expanded ? "minus" : "chevrons-up-down"}
          size={16}
          tintClass="tint-muted-foreground transition-colors group-hover:tint-foreground"
        />
      </If>
    </View>
  );
  return (
    <View
      class={`gap-2 rounded-(--radius) border border-border bg-card p-3 ${props.class ?? ""}`}
      style={props.style}
      onFocusIn={props.onFocusIn}
    >
      <If when={props.title}>
        <View class="h-7 flex-row items-center justify-between">
          <If when={props.onTitlePress} else={title()}>
            <BaseButton
              ref={props.titleRef}
              onPress={() => props.onTitlePress?.()}
              tooltip={props.titleTooltip ? hint(props.titleTooltip) : undefined}
              expanded={props.expanded}
              class="group -mx-1 rounded-sm px-1 focus-visible:ring-2 focus-visible:ring-ring"
            >
              {title()}
            </BaseButton>
          </If>
          {props.action}
        </View>
      </If>
      <If when={props.scroll} else={props.children}>
        <Scroll class="flex-1">{props.children}</Scroll>
      </If>
    </View>
  );
}
