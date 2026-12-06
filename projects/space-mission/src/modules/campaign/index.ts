import type { ModuleDef } from "../types";
import { CampaignPanel } from "@/components/modules/campaign/campaign-panel";
import { mountOverlay } from "@/components/modules/campaign/overlay";
import { Welcome } from "@/components/modules/campaign/welcome";
import { CODEX } from "./codex";
import { startRuntime } from "./runtime";

// Browser-only: hook the engine, load the save, mount toasts / mission HUD / first-run welcome.
startRuntime();
mountOverlay();

const def: ModuleDef = {
  id: "campaign",
  title: "Campaign",
  codex: CODEX,
  panels: [{ id: "campaign:panel", title: "Campaign", Component: CampaignPanel }],
  scenes: [{ id: "campaign:welcome", title: "Welcome", scaleLabel: "Start", Component: Welcome }],
};

export default def;
