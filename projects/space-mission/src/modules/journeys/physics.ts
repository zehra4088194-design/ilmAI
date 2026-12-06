/**
 * Approximate two-body Hohmann transfers. Distances are km, times seconds unless
 * marked Days, and angles radians. These are teaching windows, not ephemerides.
 * Constants: IAU nominal AU / solar GM, IERS Earth GM; see SOURCES.md.
 */
export const AU_KM = 149_597_870.7;
export const DAY_S = 86_400;
export const YEAR_DAYS = 365.25;
export const MU_SUN = 132_712_440_018;
export const MU_EARTH = 398_600.4418;
export const EARTH_RADIUS_KM = 6_378.137;
export const TAU = 2 * Math.PI;
export const DEG = Math.PI / 180;
export const CAPTURE_ANGLE = 8 * DEG;

export const DESTINATION_IDS = ["moon", "venus", "mars", "jupiter", "saturn", "uranus", "neptune"] as const;
export type DestinationId = (typeof DESTINATION_IDS)[number];

export type Transfer = {
  r1Km: number;
  r2Km: number;
  mu: number;
  aKm: number;
  eccentricity: number;
  outward: boolean;
  durationSeconds: number;
  durationDays: number;
  departureDeltaVKmS: number;
  arrivalDeltaVKmS: number;
  totalDeltaVKmS: number;
};

export type Journey = Transfer & {
  id: DestinationId;
  centre: "earth" | "sun";
  sourceMeanMotion: number;
  targetMeanMotion: number;
  sourcePhase: number;
  targetPhase: number;
};

export type Arrival = {
  departureAngle: number;
  arrivalAngle: number;
  targetArrivalAngle: number;
  phaseErrorRad: number;
  missKm: number;
  captureRadiusKm: number;
  hit: boolean;
  stars: 0 | 1 | 2 | 3;
};

export const wrapAngle = (angle: number): number => ((angle % TAU) + TAU) % TAU;
export const signedAngle = (angle: number): number => wrapAngle(angle + Math.PI) - Math.PI;

function positive(value: number, name: string): void {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${name} must be finite and positive`);
}

function finite(value: number, name: string): void {
  if (!Number.isFinite(value)) throw new RangeError(`${name} must be finite`);
}

/** Two impulsive burns between circular coplanar orbits around the same body. */
export function hohmannTransfer(r1Km: number, r2Km: number, mu: number): Transfer {
  positive(r1Km, "Departure radius");
  positive(r2Km, "Target radius");
  positive(mu, "Gravitational parameter");
  const aKm = (r1Km + r2Km) / 2;
  const eccentricity = Math.abs(r2Km - r1Km) / (r1Km + r2Km);
  const durationSeconds = Math.PI * Math.sqrt(aKm ** 3 / mu);
  const departureDeltaVKmS = Math.abs(Math.sqrt(mu * (2 / r1Km - 1 / aKm)) - Math.sqrt(mu / r1Km));
  const arrivalDeltaVKmS = Math.abs(Math.sqrt(mu / r2Km) - Math.sqrt(mu * (2 / r2Km - 1 / aKm)));
  return {
    r1Km, r2Km, mu, aKm, eccentricity, outward: r2Km >= r1Km,
    durationSeconds, durationDays: durationSeconds / DAY_S,
    departureDeltaVKmS, arrivalDeltaVKmS,
    totalDeltaVKmS: departureDeltaVKmS + arrivalDeltaVKmS,
  };
}

// Rounded mean orbit radii. Every planet is idealised as circular and coplanar.
const RADIUS_AU: Record<Exclude<DestinationId, "moon">, number> = {
  venus: 0.723332, mars: 1.523679, jupiter: 5.203363,
  saturn: 9.53707, uranus: 19.191264, neptune: 30.068963,
};

export function journeyFor(id: DestinationId): Journey {
  const lunar = id === "moon";
  const transfer = hohmannTransfer(
    lunar ? EARTH_RADIUS_KM + 300 : AU_KM,
    lunar ? 384_400 : RADIUS_AU[id] * AU_KM,
    lunar ? MU_EARTH : MU_SUN,
  );
  const sourceMeanMotion = Math.sqrt(transfer.mu / transfer.r1Km ** 3);
  // The requested observed lunar period is retained in the simplified model.
  const targetMeanMotion = lunar ? TAU / (27.32 * DAY_S) : Math.sqrt(MU_SUN / transfer.r2Km ** 3);
  const sourcePhase = 30 * DEG;
  // Deliberately illustrative positions. Moon starts in a friendly window;
  // other destinations teach the one-tap "Wait" action. Never labelled "today".
  const offset = (lunar ? 1 : 32) * DEG;
  const targetPhase = wrapAngle(sourcePhase + Math.PI - targetMeanMotion * transfer.durationSeconds + offset);
  return { ...transfer, id, centre: lunar ? "earth" : "sun", sourceMeanMotion, targetMeanMotion, sourcePhase, targetPhase };
}

export function orbitAngles(journey: Journey, day: number): { source: number; target: number } {
  finite(day, "Day");
  return {
    source: wrapAngle(journey.sourcePhase + journey.sourceMeanMotion * day * DAY_S),
    target: wrapAngle(journey.targetPhase + journey.targetMeanMotion * day * DAY_S),
  };
}

/** Angular miss at the far end of the transfer, before any capture allowance. */
export function assessArrival(journey: Journey, departureDay: number): Arrival {
  const { source, target } = orbitAngles(journey, departureDay);
  const arrivalAngle = wrapAngle(source + Math.PI);
  const targetArrivalAngle = wrapAngle(target + journey.targetMeanMotion * journey.durationSeconds);
  const phaseErrorRad = signedAngle(targetArrivalAngle - arrivalAngle);
  const error = Math.abs(phaseErrorRad);
  const missKm = 2 * journey.r2Km * Math.sin(error / 2);
  const captureRadiusKm = 2 * journey.r2Km * Math.sin(CAPTURE_ANGLE / 2);
  const hit = missKm < captureRadiusKm;
  return {
    departureAngle: source, arrivalAngle, targetArrivalAngle, phaseErrorRad,
    missKm, captureRadiusKm, hit,
    stars: !hit ? 0 : error < 2 * DEG ? 3 : error < 5 * DEG ? 2 : 1,
  };
}

/**
 * First exact alignment on or after the supplied day. Solves the relative
 * angular motion analytically, so even Neptune never needs an unbounded search.
 */
export function nextLaunchWindow(journey: Journey, afterDay: number): { day: number; waitDays: number } {
  finite(afterDay, "Day");
  const error = assessArrival(journey, afterDay).phaseErrorRad;
  if (Math.abs(error) < 1e-10) return { day: afterDay, waitDays: 0 };
  const relativeRate = (journey.targetMeanMotion - journey.sourceMeanMotion) * DAY_S;
  if (Math.abs(relativeRate) < 1e-14) throw new RangeError("These orbits do not produce a new launch window");
  const travelAngle = wrapAngle(-error * Math.sign(relativeRate));
  const waitDays = travelAngle / Math.abs(relativeRate);
  return { day: afterDay + waitDays, waitDays };
}

/** Kepler's equation on [0, 2π], with a bounded Newton/bisection solve. */
function eccentricAnomaly(mean: number, eccentricity: number): number {
  if (mean <= 0) return 0;
  if (mean >= TAU) return TAU;
  let lo = 0, hi = TAU;
  let value = eccentricity < 0.8 ? mean : Math.PI;
  for (let i = 0; i < 32; i++) {
    const residual = value - eccentricity * Math.sin(value) - mean;
    if (Math.abs(residual) < 1e-12) break;
    if (residual > 0) hi = value; else lo = value;
    const candidate = value - residual / (1 - eccentricity * Math.cos(value));
    value = candidate > lo && candidate < hi ? candidate : (lo + hi) / 2;
  }
  return value;
}

/** Physical position at a fraction of transfer TIME; angles are never compressed. */
export function transferPosition(journey: Journey, departureDay: number, fraction: number): { radiusKm: number; angle: number; xKm: number; yKm: number } {
  finite(fraction, "Progress");
  const progress = Math.max(0, Math.min(1, fraction));
  const launchAngle = orbitAngles(journey, departureDay).source;
  const e = journey.eccentricity;
  const mean = (journey.outward ? 0 : Math.PI) + Math.PI * progress;
  const E = eccentricAnomaly(mean, e);
  const trueAnomaly = wrapAngle(Math.atan2(Math.sqrt(1 - e * e) * Math.sin(E), Math.cos(E) - e));
  const angle = wrapAngle(launchAngle + trueAnomaly - (journey.outward ? 0 : Math.PI));
  const radiusKm = journey.aKm * (1 - e * Math.cos(E));
  return { radiusKm, angle, xKm: radiusKm * Math.cos(angle), yKm: radiusKm * Math.sin(angle) };
}

/**
 * The same physical ellipse parameterised by angle for smooth drawing. Uniform
 * time samples undersample the fast periapsis arc of the eccentric Moon trip.
 * This function is for geometry only; the moving craft still uses Kepler time.
 */
export function transferPointAtAngle(journey: Journey, departureDay: number, sweptAngle: number): { radiusKm: number; angle: number; xKm: number; yKm: number } {
  finite(sweptAngle, "Swept angle");
  const swept = Math.max(0, Math.min(Math.PI, sweptAngle));
  const trueAnomaly = swept + (journey.outward ? 0 : Math.PI);
  const radiusKm = journey.aKm * (1 - journey.eccentricity ** 2) / (1 + journey.eccentricity * Math.cos(trueAnomaly));
  const angle = wrapAngle(orbitAngles(journey, departureDay).source + swept);
  return { radiusKm, angle, xKm: radiusKm * Math.cos(angle), yKm: radiusKm * Math.sin(angle) };
}

export function travelTimeLabel(days: number): string {
  return days < 400 ? `${Math.round(days)} days` : `${(days / YEAR_DAYS).toFixed(1)} years`;
}

export function missDistanceLabel(km: number): string {
  return km < 1_000_000 ? `${Math.round(km / 100) * 100} km` : `${(km / 1_000_000).toFixed(1)} million km`;
}
