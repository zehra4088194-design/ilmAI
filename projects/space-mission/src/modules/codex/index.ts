import type { ModuleDef } from "../types.ts";
import { CODEX_ENTRIES } from "./entries.ts";
import { CodexPanel } from "../../components/modules/codex/codex-panel.tsx";
import { startWatcher } from "./watch.ts";

if (typeof window !== "undefined") startWatcher();

const def: ModuleDef = {
  id: "codex",
  title: "Codex and Atlas shell",
  codex: CODEX_ENTRIES,
  panels: [{ id: "codex:panel", title: "Codex", Component: CodexPanel }],
};
export default def;
