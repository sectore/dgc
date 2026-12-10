import { appInfo, View } from "nsh";
import type { Store } from "./store";
import { Link, TextButton } from "./ui";

const REPOSITORY = "https://github.com/sectore/devgc";

/** Cast upward onto the content (`shadow-*` classes cast down, out of the window). */
const SHADOW = "0 -2px 8px rgba(0, 0, 0, 0.08)";

/** Left the app version, linked to the repository; right the scan state with Rescan (step 3: does nothing yet). */
export function Footer(props: { store: Store }) {
  return (
    <View class="shrink-0 flex-row items-center justify-between gap-4 bg-background px-4 py-2" style={{ boxShadow: SHADOW }}>
      {/* `version` of nsh.json. Later: link to the release page. */}
      <Link label={`v${appInfo().version}`} icon="github-logo" url={REPOSITORY} />
      <TextButton label={`Last scan: ${props.store.lastScan}`} icon="arrows-clockwise" action="Rescan" onPress={() => {}} />
    </View>
  );
}
