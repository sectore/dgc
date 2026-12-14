import { appInfo, View } from "nsh";
import type { ScanProgress } from "../model";
import type { Store } from "../store";
import { Link, TextButton } from "../components";
import { barShadow, formatTime } from "../utils";

const REPOSITORY = "https://github.com/sectore/devgc";

export const progressText = (p: ScanProgress) =>
  p.sized === null ? `Finding projects… ${p.marked}` : `Sizing ${p.sized} of ${p.marked}`;

export const lastScanText = (time: number | null) => (time === null ? "Scan" : `Last scan: ${formatTime(time, true)}`);

/** Left the app version, linked to the repository; right the scan state. */
export function Footer(props: { store: Store }) {
  const s = props.store;
  return (
    <View
      class="shrink-0 flex-row items-center justify-between gap-4 bg-background px-4 py-2"
      style={{ boxShadow: barShadow("up") }}
    >
      {/* `version` of nsh.json. Later: link to the release page. */}
      <Link label={`v${appInfo().version}`} icon="github-logo" url={REPOSITORY} />
      <If
        when={s.progress()}
        else={
          <TextButton
            label={lastScanText(s.lastScan())}
            icon="arrows-clockwise"
            action={s.lastScan() === null ? "Scan" : "Rescan"}
            onPress={() => void s.scan()}
          />
        }
      >
        {(p) => <TextButton label={progressText(p())} icon="x" action="Cancel" onPress={s.cancel} />}
      </If>
    </View>
  );
}
