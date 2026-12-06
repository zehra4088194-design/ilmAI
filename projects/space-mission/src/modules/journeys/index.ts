import type { ModuleDef } from "../types";
import JourneysScene from "@/components/modules/journeys/journeys-scene";
import { DESTINATIONS } from "./data";
import { journeyFor, travelTimeLabel } from "./physics";

const def: ModuleDef = {
  id: "journeys",
  title: "Journeys",
  scenes: [{ id: "journeys:scene", title: "Journeys", scaleLabel: "Earth to the Moon and planets", Component: JourneysScene }],
  codex: [
    {
      id: "journeys:transfers", title: "A well-timed journey", category: "Spacecraft",
      body: "A Hohmann transfer follows half an ellipse between two circular orbits. A destination keeps moving while you travel, so leave when it will reach the far end of the ellipse at the same time as your ship. Journeys uses an approximate two-body model with circular, coplanar orbits and illustrative starting positions, not real-time launch windows.",
      facts: ["The visible trip is compressed to 16 seconds.", "The Moon trip begins in a 300 km parking orbit; planet trips begin on Earth's solar orbit.", "A generous 8 degree arrival allowance is for the activity, not real gravitational capture.", "Derivation: NASA JPL Mission Planning Guide, Chapter 7. Full source links and limitations are in src/modules/journeys/SOURCES.md."],
    },
    ...DESTINATIONS.map((destination) => ({
      id: `journeys:${destination.id}`, title: `Journey to ${destination.name}`, category: "Spacecraft",
      body: `${destination.description} ${destination.fact}`,
      facts: [`Approximate ideal transfer: ${travelTimeLabel(journeyFor(destination.id).durationDays)}.`, "Simplified Hohmann transfer, circular coplanar orbits; no landing, gravity assists, or real launch forecast.", `Source: ${destination.source}`],
    })),
  ],
};

export default def;
