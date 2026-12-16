import { Text } from "nsh";
import { Tooltip } from "nsh/base";

/** A styled text hint for an element's `tooltip` prop (a bare string shows unstyled). */
export const hint = (text: string) => (
  <Tooltip class="rounded-md bg-primary px-2 py-1">
    <Text class="text-xs text-primary-foreground">{text}</Text>
  </Tooltip>
);
