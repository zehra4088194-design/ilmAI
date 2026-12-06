import { useSyncExternalStore } from "react";
import { MISSIONS, type MissionId } from "@/modules/planetsci/missions";

const KEY = "planetsci:missions-done";
let done = new Set<string>();
const subs = new Set<() => void>();
let snapshot: string[] = [];
try {
  if (typeof localStorage !== "undefined") {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (Array.isArray(stored)) done = new Set(stored.filter((id): id is string => typeof id === "string" && MISSIONS.some((m) => m.id === id)));
    snapshot = [...done];
  }
} catch { /* storage may be unavailable */ }

export function completeMission(id: MissionId) {
  if (done.has(id)) return;
  done.add(id);
  snapshot = [...done];
  try { localStorage.setItem(KEY, JSON.stringify(snapshot)); } catch { /* ignore */ }
  subs.forEach((f) => f());
}
export function resetMissions() {
  done = new Set(); snapshot = [];
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  subs.forEach((f) => f());
}
export function useMissionsDone() {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => snapshot, () => snapshot);
}
