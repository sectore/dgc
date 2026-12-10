import { Image, token } from "nsh";
import arrowsClockwise from "./icons/arrows-clockwise.svg";
import check from "./icons/check.svg";
import githubLogo from "./icons/github-logo.svg";
import plus from "./icons/plus.svg";
import warning from "./icons/warning.svg";
import x from "./icons/x.svg";

// Phosphor icons, Regular (MIT, see `icons/LICENSE`), filled black and recolored by `tintColor`.
const ICONS = {
  "arrows-clockwise": arrowsClockwise,
  check,
  "github-logo": githubLogo,
  plus,
  warning,
  x,
};

export type IconName = keyof typeof ICONS;

/** A theme color token, e.g. "foreground". */
export type Tint = Parameters<typeof token>[0];

/**
 * One 16 pt icon in a theme color (the only size). `tintClass` takes `tint-*` classes instead
 * of `tint`, for colors that follow a state (e.g. `group-hover:tint-foreground`).
 */
export function Icon(props: { name: IconName; tint?: Tint; tintClass?: string }) {
  return (
    <Image
      src={ICONS[props.name]}
      class={props.tintClass}
      style={{
        width: 16,
        height: 16,
        // An inline tint would win over the classes.
        ...(props.tintClass ? {} : { tintColor: token(props.tint ?? "foreground") as string }),
        pointerEvents: "none",
      }}
    />
  );
}
