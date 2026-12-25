import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { report } from "@/modules/campaign/events";
import { DESTINATIONS, destinationById, nextDestination } from "@/modules/journeys/data";
import { assessArrival, DEG, journeyFor, missDistanceLabel, nextLaunchWindow, travelTimeLabel, type DestinationId } from "@/modules/journeys/physics";
import { improveStars, loadStars, saveStars, type Stars } from "@/modules/journeys/store";
import { FLIGHT_SECONDS, JourneyMap, type Flight } from "./journey-map";
import { JOURNEYS_STYLE } from "./styles";
import type { ProjectTarget } from "@/modules/project-entry";

type Phase = "choose" | "ready" | "flying" | "result";
export type JourneySnapshot = {
  phase: Phase; destination: DestinationId | null; departureDay: number; day: number;
  progress: number; durationDays: number | null; flightSeconds: number; windowGood: boolean;
  phaseErrorDeg: number | null; missKm: number | null; stars: number; savedStars: Stars; waitedDays: number;
};
declare global { interface Window { __apsisJourneys?: { snapshot: () => JourneySnapshot } } }

function waitLabel(days: number): string {
  if (days < 1 / 1_440) return "less than a minute";
  if (days < 1 / 24) return `${Math.round(days * 1_440)} minutes`;
  if (days < 1) return `${Math.round(days * 24)} hours`;
  return travelTimeLabel(days);
}

export default function JourneysScene({ onExit, entry }: { onExit: () => void; entry?: ProjectTarget }) {
  const start = DESTINATIONS.find((item) => item.id === entry?.view)?.id ?? null;
  const mainRef = useRef<HTMLElement>(null);
  const [phase, setPhase] = useState<Phase>(start ? "ready" : "choose");
  const [selectedId, setSelectedId] = useState<DestinationId | null>(start);
  const [epochDay, setEpochDay] = useState(0);
  const [departureDay, setDepartureDay] = useState(0);
  const [waitedDays, setWaitedDays] = useState(0);
  const [hasWaited, setHasWaited] = useState(false);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [progress, setProgress] = useState(0);
  const [stars, setStars] = useState<Stars>({});
  const starsRef = useRef<Stars>({});
  const [saved, setSaved] = useState(true);
  const destination = selectedId ? destinationById[selectedId] : null;
  const journey = useMemo(() => selectedId ? journeyFor(selectedId) : null, [selectedId]);
  const arrival = useMemo(() => journey ? assessArrival(journey, departureDay) : null, [journey, departureDay]);

  useEffect(() => { const value = loadStars(); starsRef.current = value; setStars(value); }, []);
  useEffect(() => {
    const exit = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); onExit(); }
    };
    window.addEventListener("keydown", exit, true);
    return () => window.removeEventListener("keydown", exit, true);
  }, [onExit]);

  const snapshotRef = useRef<() => JourneySnapshot>(() => ({ phase: "choose", destination: null, departureDay: 0, day: 0, progress: 0, durationDays: null, flightSeconds: FLIGHT_SECONDS, windowGood: false, phaseErrorDeg: null, missKm: null, stars: 0, savedStars: {}, waitedDays: 0 }));
  snapshotRef.current = () => {
    const liveProgress = phase === "ready" || phase === "choose" ? 0 : flight?.progress ?? progress;
    return {
      phase, destination: selectedId, departureDay, day: departureDay + (journey?.durationDays ?? 0) * liveProgress,
      progress: liveProgress, durationDays: journey?.durationDays ?? null, flightSeconds: FLIGHT_SECONDS,
      windowGood: arrival?.hit ?? false, phaseErrorDeg: arrival ? arrival.phaseErrorRad / DEG : null,
      missKm: arrival?.missKm ?? null, stars: phase === "result" ? arrival?.stars ?? 0 : 0,
      savedStars: { ...starsRef.current }, waitedDays,
    };
  };
  useEffect(() => {
    const hook = { snapshot: () => snapshotRef.current() };
    window.__apsisJourneys = hook;
    return () => { if (window.__apsisJourneys === hook) delete window.__apsisJourneys; };
  }, []);

  const choose = (id: DestinationId) => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
    setSelectedId(id); setDepartureDay(epochDay); setPhase("ready"); setFlight(null); setProgress(0); setWaitedDays(0); setHasWaited(false); setSaved(true);
  };
  const destinations = () => { if (mainRef.current) mainRef.current.scrollTop = 0; setPhase("choose"); setSelectedId(null); setFlight(null); setProgress(0); };
  const wait = () => {
    if (!journey) return;
    const window = nextLaunchWindow(journey, departureDay);
    setDepartureDay(window.day); setEpochDay(window.day); setWaitedDays(window.waitDays); setHasWaited(true);
  };
  const launch = () => {
    if (!journey || phase !== "ready") return;
    setFlight({ progress: 0, elapsedSeconds: 0, completed: false }); setProgress(0); setPhase("flying");
  };
  const onProgress = useCallback((value: number) => setProgress(value), []);
  const onComplete = useCallback(() => {
    if (!flight || flight.completed || !journey || !selectedId) return;
    flight.completed = true;
    const outcome = assessArrival(journey, departureDay);
    setProgress(1); setPhase("result"); setEpochDay(departureDay + journey.durationDays);
    if (outcome.hit) {
      const next = improveStars(starsRef.current, selectedId, outcome.stars);
      starsRef.current = next; setStars(next); setSaved(saveStars(next));
      report("journey", { id: selectedId });
      window.dispatchEvent(new CustomEvent("apsis:journey", { detail: { id: selectedId } }));
    }
  }, [flight, journey, selectedId, departureDay]);

  const next = selectedId ? nextDestination(selectedId) : null;
  const day = Math.round((journey?.durationDays ?? 0) * progress);

  return (
    <section className="journeys" aria-label="Journeys" data-journey-phase={phase}>
      <style>{JOURNEYS_STYLE}</style>
      <header className="journeys-header">
        <button className="journeys-button" type="button" onClick={onExit} aria-label="Exit">← Exit</button>
        <h1>Journeys</h1>
        {phase !== "choose" && <button className="journeys-button" type="button" onClick={destinations}>Destinations</button>}
      </header>
      <main className="journeys-main" ref={mainRef}>
        <div className="journeys-inner">
          {phase === "choose" ? (
            <>
              <div className="journeys-intro"><h2>Where shall we go?</h2><p>Pick a world. Find a green window. Watch your little ship go.</p></div>
              <div className="journeys-cards" aria-label="Choose a destination">
                {DESTINATIONS.map((item) => (
                  <button className="journeys-card" type="button" key={item.id} data-journey-destination={item.id} onClick={() => choose(item.id)} aria-label={item.name} aria-describedby={`journeys-card-${item.id}`}>
                    <span className="journeys-card-top"><span className="journeys-card-emoji" aria-hidden="true">{item.emoji}</span><span className="journeys-card-name">{item.name}</span></span>
                    <span className="journeys-card-time">About {travelTimeLabel(journeyFor(item.id).durationDays)}</span>
                    <span className="journeys-card-copy">{item.description}</span>
                    <span className="journeys-card-fact" id={`journeys-card-${item.id}`}>{item.fact}</span>
                    {stars[item.id] ? <span className="journeys-card-stars" aria-label={`${stars[item.id]} of 3 stars saved`}>{"★".repeat(stars[item.id]!)}</span> : null}
                  </button>
                ))}
              </div>
              <p className="journeys-note">Approximate trips, shown in 16 seconds. Every journey begins near Earth. The windows are a teaching example, not a real launch forecast.</p>
            </>
          ) : destination && journey && arrival ? (
            <div className="journeys-trip">
              <div className="journeys-heading"><h2>{destination.emoji} Reach {destination.id === "moon" ? "the Moon" : destination.name}</h2><p>{journey.centre === "earth" ? "From a little orbit 300 km above Earth." : "From Earth's orbit, around the Sun."} About {travelTimeLabel(journey.durationDays)}.</p></div>
              <JourneyMap journey={journey} destination={destination} departureDay={departureDay} phase={phase} flight={flight} onProgress={onProgress} onComplete={onComplete} />
              <div className="journeys-legend" aria-hidden="true"><span>Dashed line · your route</span><span>Hollow circle · there at arrival</span></div>

              {phase === "ready" && (
                <>
                  <div className="journeys-status" aria-live="polite">
                    <strong className={arrival.hit ? "journeys-good" : undefined}>{arrival.hit ? "● Green window — ready to go" : "Let's line up the arrival"}</strong>
                    <p>{hasWaited ? waitedDays > 0 ? `Skipped ${waitLabel(waitedDays)}. Your window is ready.` : "Already lined up. Launch when you're ready." : arrival.hit ? "Press Launch, then sit back and enjoy the trip." : "Tap “Wait for the best window” to meet your destination."}</p>
                  </div>
                  <div className="journeys-actions">
                    <button className="journeys-button journeys-button-primary" type="button" onClick={launch}>Launch</button>
                    <button className="journeys-button" type="button" onClick={wait}>Wait for the best window</button>
                  </div>
                </>
              )}
              {phase === "flying" && (
                <div className="journeys-status">
                  <div className="journeys-flight-row"><strong>On our way to {destination.name}</strong><span className="journeys-day">Day {day.toLocaleString("en-US")}</span></div>
                  <div className="journeys-progress" role="progressbar" aria-label="Journey progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}><div style={{ width: `${progress * 100}%` }} /></div>
                  <p>Time-lapse · just watch the journey.</p>
                </div>
              )}
              {phase === "result" && (
                <section className="journeys-result" aria-live="polite" aria-label="Journey result">
                  {arrival.hit ? <>
                    <h2>Reached {destination.id === "moon" ? "the Moon" : destination.name} in {travelTimeLabel(journey.durationDays)}</h2>
                    <div className="journeys-result-stars" aria-label={`${arrival.stars} of 3 stars`}>{"★".repeat(arrival.stars)}<span style={{ opacity: .25 }}>{"☆".repeat(3 - arrival.stars)}</span></div>
                    <p>{destination.fact}</p>
                    {next && <button className="journeys-button journeys-button-primary" type="button" onClick={() => choose(next.id)}>Next: {next.name}</button>}
                    <p className="journeys-save-note">{saved ? "Your best stars are saved on this device." : "Stars kept for this visit; this browser couldn't save them."}</p>
                  </> : <>
                    <h2>A little wide this time</h2>
                    <p>Missed by {missDistanceLabel(arrival.missKm)}. Wait for the green window and try again.</p>
                    <button className="journeys-button journeys-button-primary" type="button" onClick={() => choose(destination.id)}>Try again</button>
                  </>}
                </section>
              )}

              {phase !== "result" && <p className="journeys-fact">{destination.fact}</p>}
              <details className="journeys-details">
                <summary>How it works · approximate</summary>
                <p>Simplified Hohmann transfer, circular coplanar orbits. Distances are compressed and worlds enlarged; angles follow the model. The starting positions are illustrative, not today's sky.</p>
                <p>Two ideal speed changes total about {journey.totalDeltaVKmS.toFixed(1)} km/s. {journey.centre === "earth" ? "This matches an orbit at the Moon's distance around Earth; lunar gravity, landing and launch from the ground are not modelled." : "This counts changes around the Sun; escape from Earth, arrival at a planet, landing and gravity assists are not modelled."}</p>
                <p>For a friendly challenge, arriving within 8° earns a star; within 5° earns two, and within 2° earns three. Real spacecraft need much more precise aim.</p>
                <p><a href={destination.source} target="_blank" rel="noreferrer">Facts from NASA</a></p>
              </details>
            </div>
          ) : null}
        </div>
      </main>
    </section>
  );
}
