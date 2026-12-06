import { useEffect } from "react";
import { bootSettings } from "./a11y";
import { ClassroomStage } from "./stage";

/** SceneDef component: teacher Present mode (own canvas and loop). */
export function PresentScene({ onExit }: { onExit: () => void }) {
  useEffect(() => bootSettings(), []);
  return <ClassroomStage mode="present" onExit={onExit} />;
}
