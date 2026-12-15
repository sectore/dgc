import { appInfo, Text, View } from "nsh";
import type { ScanProgress } from "../model";
import type { Store } from "../store";
import { Link } from "../components";
import { barShadow, formatTime } from "../utils";

const REPOSITORY = "https://github.com/sectore/devgc";

export const progressText = (p: ScanProgress) =>
  p.sized === null ? `Finding projects… ${p.marked}` : `Sizing ${p.sized} of ${p.marked}`;

export const lastScanText = (time: number) => `Last scan: ${formatTime(time, true)}`;

/** Left the app version, linked to the repository; right the scan state (nothing before the first scan). */
export function Footer(props: { store: Store }) {
  const s = props.store;
  const text = () => {
    const p = s.progress();
    const time = s.lastScan();
    return p ? progressText(p) : time === null ? null : lastScanText(time);
  };
  return (
    <View
      class="shrink-0 flex-row items-center justify-between gap-4 bg-background px-4 py-2"
      style={{ boxShadow: barShadow("up") }}
    >
      {/* `version` of nsh.json. Later: link to the release page. */}
      <Link label={`v${appInfo().version}`} icon="github-logo" url={REPOSITORY} />
      <If when={text()}>{(t) => <Text class="text-xs uppercase text-muted-foreground">{t()}</Text>}</If>
    </View>
  );
}
