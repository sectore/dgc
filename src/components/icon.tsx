import { Image, token, type Tokens } from "nsh";
import arrowDown from "./icons/arrow-down.svg";
import arrowSquareOut from "./icons/arrow-square-out.svg";
import arrowUp from "./icons/arrow-up.svg";
import arrowsClockwise from "./icons/arrows-clockwise.svg";
import caretUpDown from "./icons/caret-up-down.svg";
import check from "./icons/check.svg";
import checkBold from "./icons/check-bold.svg";
import copy from "./icons/copy.svg";
import fileCode from "./icons/file-code.svg";
import folder from "./icons/folder.svg";
import funnel from "./icons/funnel.svg";
import githubLogo from "./icons/github-logo.svg";
import hourglassSimpleHigh from "./icons/hourglass-simple-high.svg";
import list from "./icons/list.svg";
import magnifyingGlass from "./icons/magnifying-glass.svg";
import minusBold from "./icons/minus-bold.svg";
import plus from "./icons/plus.svg";
import squareHalfBottom from "./icons/square-half-bottom.svg";
import squareSplitVertical from "./icons/square-split-vertical.svg";
import stack from "./icons/stack.svg";
import trash from "./icons/trash.svg";
import warningBold from "./icons/warning-bold.svg";
import warningCircleBold from "./icons/warning-circle-bold.svg";
import x from "./icons/x.svg";

export type IconName = keyof typeof ICONS;

/** A theme color token, e.g. "foreground": the tokens with a string value (not `radius`). */
export type Tint = { [K in keyof Tokens]: Tokens[K] extends string ? K : never }[keyof Tokens];

// Phosphor icons, Regular or `-bold` (MIT, see `icons/LICENSE`), filled black and recolored by `tintColor`.
const ICONS = {
  "arrow-down": arrowDown,
  "arrow-square-out": arrowSquareOut,
  "arrow-up": arrowUp,
  "arrows-clockwise": arrowsClockwise,
  "caret-up-down": caretUpDown,
  check,
  "check-bold": checkBold,
  copy,
  "file-code": fileCode,
  folder,
  funnel,
  "github-logo": githubLogo,
  "hourglass-simple-high": hourglassSimpleHigh,
  list,
  "magnifying-glass": magnifyingGlass,
  "minus-bold": minusBold,
  plus,
  "square-half-bottom": squareHalfBottom,
  "square-split-vertical": squareSplitVertical,
  stack,
  trash,
  "warning-bold": warningBold,
  "warning-circle-bold": warningCircleBold,
  x,
};

/**
 * An icon in a theme color, 16 pt, or 12 pt with `small` (inside a 14 pt box). `tintClass` takes
 * `tint-*` classes instead of `tint`, for colors that follow a state (e.g. `group-hover:tint-foreground`).
 */
export function Icon(props: { name: IconName; small?: boolean; tint?: Tint; tintClass?: string }) {
  const size = () => (props.small ? 12 : 16);
  return (
    <Image
      src={ICONS[props.name]}
      class={props.tintClass}
      style={{
        width: size(),
        height: size(),
        // An inline tint would win over the classes.
        ...(props.tintClass ? {} : { tintColor: token(props.tint ?? "foreground") }),
        pointerEvents: "none",
      }}
    />
  );
}
