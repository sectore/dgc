import { cleanup, effect, Overlay, signal, Text, untracked, View } from "nsh";
import { Button as BaseButton, Toast, type ToastEntry, ToastManager, ToastStack } from "nsh/base";
import { CopyButton } from "./copy-button";
import { Icon } from "./icon";
import { MUTED_ICON } from "./look";
import { Stripes } from "./stripes";

/**
 * A short message with one action, e.g. "REMOVED FROM LIST" over "~/code" · "UNDO". A new `id` replaces the shown
 * one; a change with the same `id` updates its text in place.
 */
export type Notice = {
  id: string;
  /** What happened: the first line, upper case and bold. `null`: the detail alone, one line. */
  title: string | null;
  /** What it happened to, e.g. a path: the second line, truncated at the end. `null`: the title alone. */
  detail: string | null;
  /** Something failed: the title in the error color, after an icon. */
  error: boolean;
  action: string;
  /** The action keeps the toast open: its text changes in place. */
  keep: boolean;
  /** A secondary button before the action, e.g. "Skip": it closes the toast, as the time out does. */
  skip: string | null;
  /** It closes by itself after `DURATION`. */
  timed: boolean;
  /** Show the time left below `skip` if set, else below the action. */
  countdown: boolean;
  /** Something runs: a moving bar at the top. */
  busy: boolean;
  /** A copy button after the detail, for its text (e.g. an error to paste elsewhere). */
  copy: boolean;
};

/**
 * Shows `notice` at the top center, `timed` for `DURATION`; with `countdown`, the time left shows below a button. It slides out from behind
 * the title bar and back: the overlay starts below the bar and clips it.
 * `onAction`: the user pressed the action. `onClose`: the notice went away by itself or by `skip` (time out,
 * Escape, swipe).
 */
type ToasterProps = {
  notice: Notice | null;
  onAction: () => void;
  onClose: () => void;
};

/** How long a notice stays (ms). The time stands still while the pointer is on it. */
const DURATION = 5000;
/** How often the lifecycle advances while a toast is mounted (ms). */
const TICK = 50;
/** A frame's time (ms): the slide in starts then, if no frame came. */
const FRAME = 16;

export function Toaster(props: ToasterProps) {
  const manager = new ToastManager();
  /** The notices of the mounted toasts: an ending toast keeps its text after `notice` changed. */
  const notices = signal<ReadonlyMap<string, Notice>>(new Map());
  const shown = signal<ToastEntry[]>([]);
  const expanded = signal(false);
  /** Time left of the newest notice (ms). The manager has no timeout: it can't tell the time left. */
  const left = signal(DURATION);
  let ticking: ReturnType<typeof setInterval> | undefined;

  function tick() {
    const id = untracked(() => props.notice?.id);
    const timed = untracked(() => props.notice?.timed) === true;
    if (id !== undefined && timed && !expanded() && left() > 0) {
      left.set(left() - TICK);
      if (left() <= 0) dismiss(id);
    }
    const step = manager.advance(expanded());
    for (const gone of step.removed) {
      notices.update((map) => new Map([...map].filter(([id]) => id !== gone.id)));
      if (gone.id === untracked(() => props.notice?.id)) props.onClose();
    }
    if (step.changed) shown.set(manager.visible(1));
    if (manager.isEmpty() && ticking !== undefined) {
      clearInterval(ticking);
      ticking = undefined;
    }
  }

  function dismiss(id: string) {
    manager.dismiss(id);
    shown.set(manager.visible(1));
    ticking ??= setInterval(tick, TICK);
  }

  effect(() => {
    const notice = props.notice;
    untracked(() => {
      const shownBefore = notice === null ? undefined : notices().get(notice.id);
      if (notice !== null && shownBefore !== undefined) {
        notices.update((map) => new Map(map).set(notice.id, notice));
        if (notice.timed && !shownBefore.timed) left.set(DURATION);
        return;
      }
      manager.dismissAll();
      if (notice !== null) {
        notices.update((map) => new Map(map).set(notice.id, notice));
        manager.push(notice.id, notice.id);
        left.set(DURATION);
      }
      shown.set(manager.visible(1));
      ticking ??= setInterval(tick, TICK);
    });
  });

  cleanup(() => {
    clearInterval(ticking);
    manager.dispose();
  });

  return (
    <Overlay class="inset-x-0 top-10 items-center overflow-hidden px-4" style={{ pointerEvents: "box-none" }}>
      <ToastStack
        placement="topCenter"
        class="w-[520px] max-w-full"
        onExpandedChange={(e) => expanded.set(e.expanded)}
        onCancel={() => {
          const newest = shown()
            .filter((e) => e.status !== "ending")
            .at(-1);
          if (newest) dismiss(newest.id);
        }}
      >
        <Each of={shown()} key={(e: ToastEntry) => e.id}>
          {(entry) => {
            // The slide is on an inner view: `Toast` binds its own translate (for the swipe), over a class.
            const entered = signal(false);
            const enter = () => entered.set(true);
            requestAnimationFrame(enter);
            setTimeout(enter, FRAME);
            const out = () => !entered() || entry().status === "ending";
            return (
              <Toast
                transitionStatus={entry().status}
                accessibilityLabel={`${notices().get(entry().id)?.title ?? ""} ${notices().get(entry().id)?.detail ?? ""}`.trim()}
                onDismissRequest={() => dismiss(entry().id)}
                swipingClass="transition-none"
                swipeDirection="up"
              >
                <View
                  class={`pt-2 pb-6 transition-transform duration-200 ease-out ${out() ? "-translate-y-full" : ""}`}
                >
                  {/* `min-h-16`: room for two lines on either side, so a countdown that starts does not change the height. */}
                  <View class="min-h-16 flex-row overflow-hidden rounded-lg bg-card shadow-lg">
                    <View class="relative min-w-0 flex-1 items-center justify-center gap-0.5 px-4 py-2.5">
                      <If when={notices().get(entry().id)?.title}>
                        {(title) => (
                          <View class="max-w-full flex-row items-center gap-1.5">
                            <If when={notices().get(entry().id)?.error}>
                              <Icon name="warning-circle-bold" tint="destructive" />
                            </If>
                            <Text
                              class={`min-w-0 shrink text-sm font-bold uppercase ${notices().get(entry().id)?.error ? "text-destructive" : "text-card-foreground"}`}
                            >
                              {title()}
                            </Text>
                          </View>
                        )}
                      </If>
                      <If when={notices().get(entry().id)?.detail}>
                        {(detail) => (
                          <View class="max-w-full flex-row items-center gap-1">
                            <Text class="min-w-0 shrink truncate text-sm text-card-foreground">{detail()}</Text>
                            <If when={notices().get(entry().id)?.copy}>
                              <CopyButton text={detail()} label="Copy" iconClass={MUTED_ICON} />
                            </If>
                          </View>
                        )}
                      </If>
                      {/* A thin bar at the top edge, as an open-ended progress bar: the text keeps the focus. */}
                      <If when={notices().get(entry().id)?.busy}>
                        <View class="absolute inset-x-0 top-0 h-1 overflow-hidden">
                          <Stripes color="muted-foreground" class="opacity-35" />
                        </View>
                      </If>
                    </View>
                    <If when={notices().get(entry().id)?.skip}>
                      {(skip) => (
                        <BaseButton
                          accessibilityLabel={skip()}
                          onPress={() => dismiss(entry().id)}
                          class="w-20 items-center justify-center gap-0.5 bg-muted py-2.5 text-foreground transition-colors hover:bg-accent active:bg-accent/80 focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Text class="text-sm font-bold uppercase">{skip()}</Text>
                          <If when={notices().get(entry().id)?.countdown}>
                            <Text class="text-xs">{`${Math.ceil(left() / 1000)} sec`}</Text>
                          </If>
                        </BaseButton>
                      )}
                    </If>
                    <BaseButton
                      accessibilityLabel={notices().get(entry().id)?.action ?? ""}
                      onPress={() => {
                        if (!notices().get(entry().id)?.keep) dismiss(entry().id);
                        props.onAction();
                      }}
                      class="w-20 items-center justify-center gap-0.5 bg-primary py-2.5 text-primary-foreground transition-colors hover:bg-primary/90 active:bg-primary/80 focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Text class="text-sm font-bold uppercase">{notices().get(entry().id)?.action ?? ""}</Text>
                      <If when={notices().get(entry().id)?.countdown && !notices().get(entry().id)?.skip}>
                        <Text class="text-xs">{`${Math.ceil(left() / 1000)} sec`}</Text>
                      </If>
                    </BaseButton>
                  </View>
                </View>
              </Toast>
            );
          }}
        </Each>
      </ToastStack>
    </Overlay>
  );
}
