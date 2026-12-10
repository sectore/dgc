import { Text } from "nsh";
import { Tooltip } from "nsh/base";

/**
 * A styled text hint for an element's `tooltip` prop (a bare string shows unstyled).
 *
 * `offset={12}`: on Linux (NSH 0.9.0) the popup surface reaches 12 pt past the bubble. With a
 * smaller gap it opens under the pointer, which leaves the element, and the hint flickers.
 */
export const hint = (text: string) => (
  <Tooltip offset={12} class="rounded-md bg-primary px-2 py-1">
    <Text class="text-xs text-primary-foreground">{text}</Text>
  </Tooltip>
);
