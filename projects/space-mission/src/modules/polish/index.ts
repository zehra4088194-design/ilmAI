import type { ModuleDef } from "../types";
import { LookPanel } from "@/components/modules/polish/look-panel";
import { CODEX } from "./codex";

// Audio and visual polish. Everything attaches at runtime (see runtime.ts); no shared file is edited.
const def: ModuleDef = {
  id: "polish",
  title: "Audio and visual polish",
  codex: CODEX,
  panels: [{ id: "polish-look", title: "Look", Component: LookPanel }],
};

// Start the sky / audio / accessibility runtime in the browser only. Dynamic import keeps it out of SSR.
if (typeof window !== "undefined") {
  void import("./runtime").then((m) => m.startPolish());
}

export default def;
