import { appInfo, View } from "nsh";
import { Link } from "../components";
import { barShadow } from "../utils";

const REPOSITORY = "https://github.com/sectore/devgc";

/** The app version, linked to the repository. */
export function Footer() {
  return (
    <View class="shrink-0 flex-row items-center gap-4 bg-background px-4 py-2" style={{ boxShadow: barShadow("up") }}>
      {/* `version` of nsh.json. Later: link to the release page. */}
      <Link label={`v${appInfo().version}`} icon="github-logo" url={REPOSITORY} />
    </View>
  );
}
