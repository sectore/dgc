import { appInfo, Image, openUrl, Text, View } from "nsh";
// On `nsh/base` directly, as the title bar: the dialog is used once.
import { Dialog } from "nsh/base";
import { createCopy, IconButton, TextAction } from "../components";
import logo from "../components/icons/logo.svg";
import type { Store } from "../store";

const REPOSITORY = "https://github.com/sectore/devgc";

/** The About box: logo, name, version and the link to the repository. */
export function About(props: { store: Store }) {
  const s = props.store;
  const version = appInfo().version ?? "unknown";
  const { copied, copy } = createCopy(() => version);
  return (
    <Dialog
      open={s.aboutOpen()}
      onOpenChange={(e) => s.setAboutOpen(e.open)}
      animation="fade"
      accessibilityLabel="About DGC"
      class="m-auto w-80 items-center rounded-xl border border-border bg-card px-3 pt-3 pb-6 shadow-2xl"
      backdropClass="bg-black/40"
    >
      <View class="mb-1 self-end">
        <IconButton icon="x" label="Close" flat onPress={() => s.setAboutOpen(false)} />
      </View>
      <Image src={logo} style={{ width: 96, height: 96 }} />
      <Text class="mt-4 text-2xl font-semibold uppercase text-card-foreground">DGC</Text>
      <Text class="text-sm font-normal text-card-foreground">DEV GARBAGE COLLECTOR</Text>
      <TextAction
        icon={copied() ? "check" : "copy"}
        label={copied() ? "Copied" : "Copy version"}
        onPress={() => void copy()}
      >
        <Text class="text-sm font-bold uppercase text-card-foreground">{version}</Text>
      </TextAction>
      <TextAction
        icon="arrow-square-out"
        label="Open on GitHub"
        class="mt-6"
        iconClass="tint-muted-foreground group-hover:tint-foreground group-focus:tint-foreground group-active:tint-foreground"
        onPress={() => void openUrl(REPOSITORY)}
      >
        <Text class="text-sm font-normal uppercase text-muted-foreground group-hover:text-foreground group-focus:text-foreground group-active:text-foreground">
          Open source at GitHub
        </Text>
      </TextAction>
    </Dialog>
  );
}
