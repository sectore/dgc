import { Image, token } from "nsh";
import check from "./icons/check.svg";
import chevronsUpDown from "./icons/chevrons-up-down.svg";
import minus from "./icons/minus.svg";
import plus from "./icons/plus.svg";
import triangleAlert from "./icons/triangle-alert.svg";
import x from "./icons/x.svg";

// Lucide icons (ISC, see `icons/LICENSE`), drawn in black and recolored by `tintColor`.
const ICONS = {
  check,
  "chevrons-up-down": chevronsUpDown,
  minus,
  plus,
  "triangle-alert": triangleAlert,
  x,
};

export type IconName = keyof typeof ICONS;

/** A theme color token, e.g. "foreground". */
export type Tint = Parameters<typeof token>[0];

/**
 * One line icon in a theme color. `tintClass` takes `tint-*` classes instead
 * of `tint`, for colors that follow a state (e.g. `group-hover:tint-foreground`).
 */
export function Icon(props: { name: IconName; size?: number; tint?: Tint; tintClass?: string }) {
  return (
    <Image
      src={ICONS[props.name]}
      class={props.tintClass}
      style={{
        width: props.size ?? 16,
        height: props.size ?? 16,
        // An inline tint would win over the classes.
        ...(props.tintClass ? {} : { tintColor: token(props.tint ?? "foreground") as string }),
        pointerEvents: "none",
      }}
    />
  );
}
