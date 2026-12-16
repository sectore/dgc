import { Text, View } from "nsh";
import { Dialog } from "nsh/base";
import type { JSX } from "nsh/jsx-runtime";

/**
 * A dialog in the middle of the window, over a dimmed backdrop: a title, the content, and `actions` at the bottom
 * right. Escape and a press on the backdrop call `onClose`.
 */
export function Modal(props: {
  open: boolean;
  title: string;
  onClose: () => void;
  children?: JSX.Element;
  actions?: JSX.Element;
}) {
  return (
    <Dialog
      open={props.open}
      animation="fade"
      role="alertdialog"
      accessibilityLabel={props.title}
      onOpenChange={(e) => {
        if (!e.open) props.onClose();
      }}
      backdropClass="bg-black/50"
      class="m-auto w-[520px] max-w-full gap-4 rounded-lg bg-card p-6 shadow-lg"
    >
      <Text class="text-lg font-semibold uppercase text-card-foreground">{props.title}</Text>
      {props.children}
      <View class="flex-row justify-end">{props.actions}</View>
    </Dialog>
  );
}
