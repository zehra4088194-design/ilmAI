import type { ModuleDef } from "../types";
import { SettingsPanel } from "@/components/modules/settings/settings-panel";

// One settings panel for the whole app. It hosts the Polish "Look" panel (sound, sky, access, perf) and the Classroom
// language / lite-mode switches, so there is a single place to go. The Polish panel stays registered but is hidden from the menu.
const def: ModuleDef = {
  id: "settings",
  title: "Settings",
  panels: [{ id: "settings:panel", title: "Settings", Component: SettingsPanel }],
};
export default def;
