import type { DestinationId } from "./physics.ts";

export type Destination = {
  id: DestinationId;
  name: string;
  emoji: string;
  description: string;
  fact: string;
  colour: string;
  source: string;
};

export const DESTINATIONS: readonly Destination[] = [
  { id: "moon", name: "Moon", emoji: "🌙", description: "A little hop to our nearest neighbour.", fact: "The Moon keeps nearly the same face turned toward Earth.", colour: "#c9ccc8", source: "https://science.nasa.gov/moon/facts/" },
  { id: "venus", name: "Venus", emoji: "☁️", description: "Head sunward to a world wrapped in clouds.", fact: "Venus spins in the opposite direction to most planets.", colour: "#d9bd8d", source: "https://science.nasa.gov/venus/venus-facts/" },
  { id: "mars", name: "Mars", emoji: "🔴", description: "Send a tiny traveller to the red planet.", fact: "Mars has the tallest volcano in our solar system.", colour: "#c97759", source: "https://science.nasa.gov/mars/facts/" },
  { id: "jupiter", name: "Jupiter", emoji: "🌀", description: "Sail out to the biggest planet of them all.", fact: "About eleven Earths could fit across Jupiter.", colour: "#cba282", source: "https://science.nasa.gov/jupiter/jupiter-facts/" },
  { id: "saturn", name: "Saturn", emoji: "🪐", description: "Take the scenic route to those lovely rings.", fact: "Saturn's rings contain countless pieces of ice and rock.", colour: "#d3bd86", source: "https://science.nasa.gov/saturn/facts/" },
  { id: "uranus", name: "Uranus", emoji: "🧊", description: "Drift onward to a pale blue ice giant.", fact: "Uranus rolls around the Sun tipped almost onto its side.", colour: "#9dc9cb", source: "https://science.nasa.gov/uranus/facts/" },
  { id: "neptune", name: "Neptune", emoji: "🔵", description: "Make a long, quiet trip to the farthest planet.", fact: "One Neptune year lasts about 165 Earth years.", colour: "#658fc7", source: "https://science.nasa.gov/neptune/neptune-facts/" },
];

export const destinationById = Object.fromEntries(DESTINATIONS.map((d) => [d.id, d])) as Record<DestinationId, Destination>;

export function nextDestination(id: DestinationId): Destination {
  const index = DESTINATIONS.findIndex((d) => d.id === id);
  return DESTINATIONS[(index + 1) % DESTINATIONS.length]!;
}
