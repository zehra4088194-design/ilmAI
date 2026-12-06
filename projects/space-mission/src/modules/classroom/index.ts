import type { ModuleDef } from "../types";
import { CODEX } from "./codex";
import { ClassroomPanel } from "@/components/modules/classroom/panel";
import { PresentScene } from "@/components/modules/classroom/scenes";

/**
 * Classroom: Teacher and student mode.
 * - Panel "classroom:panel": mode switch, lesson library, guided lessons, worksheets, quiz builder, class codes, progress, settings.
 * - Scene "classroom:present": full-screen presentation mode.
 * Other modules can use the i18n layer: import { t, registerStrings, getLang, onLang } from "@/modules/classroom/i18n".
 */
const def: ModuleDef = {
  id: "classroom",
  title: "Classroom",
  codex: CODEX,
  scenes: [{ id: "classroom:present", title: "Present (teacher)", scaleLabel: "classroom", Component: PresentScene }],
  panels: [{ id: "classroom:panel", title: "Classroom (teacher / student)", Component: ClassroomPanel }],
};

// Restore saved accessibility settings and handle #cc=<class code> links as soon as the app loads (client only).
if (typeof window !== "undefined") {
  const run = () => void import("@/components/modules/classroom/join").then((m) => m.bootClassroom());
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(run, 0), { once: true });
  else setTimeout(run, 0);
}

export default def;
