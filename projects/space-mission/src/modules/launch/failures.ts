import type { FailureCard } from "./content-types.ts";

// Abort systems and history cards. Figures are approximate where marked. Handled factually and respectfully.
export const FAILURES: FailureCard[] = [
  {
    id: "launch:fail-pad-abort",
    kind: "abort",
    title: "Pad abort",
    summary: "Something goes wrong on the pad: engines are shut down, or the crew is pulled away by an escape system.",
    what:
      "Before or at liftoff the vehicle is full of propellant, so a fire or explosion is the main danger. If there is time, the ground or flight computers shut the engines down and crews leave by an escape route such as a slide-wire or an emergency vehicle. If there is not, a launch-escape system fires a solid motor that carries the capsule up and away from the rocket, and parachutes bring it down.\n\nOn 26 September 1983 a fire engulfed a Soyuz rocket on the pad (Soyuz T-10-1). The escape system fired a few seconds before the rocket exploded, and the two cosmonauts landed alive after experiencing very high accelerations (roughly 15 to 17 g by commonly cited figures).",
    lesson:
      "Escape systems must work in seconds, and they must be tested, because the failure they guard against may give almost no warning.",
    facts: [
      "Soyuz T-10-1 (26 Sep 1983): the escape tower pulled the crew clear of a pad fire.",
      "Pad escape motors typically burn for only a few seconds but give very high acceleration.",
      "The abort decision can be automatic, because humans cannot react in the available time.",
      "Pad abort tests: Mercury, Apollo, Soyuz, Orion and Crew Dragon have all flown them.",
    ],
    triggerable: true,
  },
  {
    id: "launch:fail-les",
    kind: "abort",
    title: "Launch-escape system (LES)",
    summary: "A solid rocket motor pulls or pushes the crew capsule away from a failing rocket at any point on the early climb.",
    what:
      "Apollo, Soyuz and Orion use a tractor tower: a solid motor on top of the capsule pulls it away from the booster, then a smaller motor steers it and parachutes deploy. Crew Dragon and Starliner use a pusher design, with abort thrusters built into the capsule itself. The escape motors must give far more acceleration than the failing booster, so the capsule outruns any explosion or debris.\n\nOn 19 January 2020 SpaceX ran an in-flight abort test: a Falcon 9 carrying an uncrewed Crew Dragon was deliberately shut down around the point of maximum dynamic pressure, and the capsule separated and splashed down under parachutes.",
    lesson:
      "Max-Q is the hardest moment for an abort, because the aerodynamic loads are highest. This is why abort systems are tested there.",
    facts: [
      "Tractor towers are jettisoned once the rocket has climbed high enough that the abort is no longer needed.",
      "Crew Dragon in-flight abort test: 19 January 2020, near max-Q, uncrewed.",
      "A pusher system can in principle be reused for propulsive landing; tower systems are single-use.",
      "The escape motors fire for only a few seconds, but produce several g of acceleration.",
    ],
    triggerable: true,
  },
  {
    id: "launch:fail-rtls-tal",
    kind: "abort",
    title: "Shuttle abort modes: RTLS, TAL, AOA, ATO",
    summary: "The Space Shuttle had several abort options depending on when an engine failed during ascent.",
    what:
      "Return To Launch Site (RTLS) flew the Shuttle back to Kennedy after a failure early in the burn, and was considered the most difficult: after booster separation the stack performed a powered pitch-around to fly back toward the coast while still burning. Transoceanic Abort Landing (TAL) landed at a prepared runway across the Atlantic, with sites at Zaragoza and Moron in Spain and Istres in France. Abort Once Around (AOA) and Abort To Orbit (ATO) were used later in the burn when a low but usable orbit was reachable.\n\nThe Shuttle never flew an RTLS or TAL. One ATO happened on STS-51-F on 29 July 1985, when a main engine shut down early; the orbiter reached a lower orbit than planned and completed the mission.",
    lesson:
      "A good abort plan changes with time into flight: the right choice early is not the right choice late.",
    facts: [
      "Modes: RTLS, TAL, AOA, ATO, plus contingency aborts for multiple failures.",
      "TAL runway sites: Zaragoza and Moron (Spain), Istres (France).",
      "STS-51-F (29 Jul 1985): the only actual abort-to-orbit of the program.",
      "Shuttle had no launch-escape system for most of its flights.",
    ],
    triggerable: true,
  },
  {
    id: "launch:fail-engine-out",
    kind: "abort",
    title: "Engine out",
    summary: "With several engines, the loss of one need not lose the mission: the rest burn longer and the trajectory is re-planned.",
    what:
      "If a vehicle has thrust to spare, the remaining engines can still lift it, but the rocket accelerates more slowly and burns more propellant to gravity, so the guidance must lengthen the burn or fly a different path. On Falcon 9's CRS-1 mission in October 2012, one of nine first-stage engines shut down, and the vehicle still delivered the Dragon to orbit; the secondary payload was left in a lower orbit than planned. On Apollo 13 in April 1970, the Saturn V's centre second-stage engine shut down early because of POGO oscillation, and the remaining engines burned longer to reach orbit. Apollo 6 (April 1968, uncrewed) had two second-stage engines fail, and the third stage compensated.",
    lesson:
      "Redundancy buys margin, but only when there is enough thrust-to-weight and enough propellant to absorb the loss.",
    facts: [
      "Falcon 9 CRS-1 (Oct 2012): one engine lost, primary payload delivered.",
      "Apollo 13: centre J-2 engine on S-II shut down early because of POGO oscillation.",
      "POGO is a feedback between engine thrust and propellant-line pressure oscillation.",
      "Lower thrust means more gravity loss, so more delta-v is needed to reach orbit.",
    ],
    triggerable: true,
  },
  {
    id: "launch:fail-weather-scrub",
    kind: "scrub",
    title: "Weather scrub",
    summary: "The launch is stopped because lightning, clouds or winds break the launch commit criteria.",
    what:
      "Rockets can trigger lightning by flying through charged clouds, and strong upper-level winds can overload the structure at max-Q. Launch commit criteria forbid launching through thick clouds, near anvil clouds or with lightning nearby, and require upper winds within the vehicle's limits. A launch that fails these criteria is scrubbed and tried again later.\n\nOn 14 November 1969, Apollo 12 was struck by lightning twice shortly after liftoff; the crew and ground restored systems, and the mission continued. In March 1987 an Atlas-Centaur (AC-67) was hit by triggered lightning soon after launch, and range safety destroyed the vehicle after the guidance computer was disturbed.",
    lesson:
      "Weather rules exist because both outcomes happened: one crew recovered, one rocket was lost.",
    facts: [
      "Apollo 12: lightning struck twice about 36 and 52 seconds after liftoff (commonly cited).",
      "AC-67 (Mar 1987): triggered lightning, vehicle destroyed by range safety.",
      "Typical criteria cover cloud thickness, anvil clouds, electric field, and upper winds.",
      "Scrubs are normal: the cost of waiting is small compared with the cost of failure.",
    ],
    triggerable: true,
  },
  {
    id: "launch:fail-challenger",
    kind: "history",
    title: "Challenger (STS-51-L)",
    when: "28 January 1986",
    summary: "Space Shuttle Challenger broke apart 73 seconds after liftoff, and all seven crew members were lost.",
    what:
      "A rubber O-ring seal in a field joint of the right solid rocket booster lost its resilience in the unusually cold launch morning, about 36 degrees Fahrenheit. Hot gas leaked through the joint and burned into the external tank and the booster attachment, and the stack broke apart under aerodynamic loads.\n\nThe Rogers Commission investigated. Richard Feynman, a member, showed in a hearing how a piece of the O-ring material lost its elasticity in ice water. The investigation also found that earlier signs of joint damage had been accepted as normal, a pattern later called normalization of deviance.",
    lesson:
      "Warning signs that are explained away become routine. Engineers' concerns must reach decision makers, and launch rules must be respected.",
    facts: [
      "Seven crew members were lost; the mission included a teacher, Christa McAuliffe.",
      "The booster joint was redesigned before the Shuttle returned to flight in 1988.",
      "Launch temperature was about 36 F, well below previous launches.",
      "The Rogers Commission report was published in June 1986.",
    ],
  },
  {
    id: "launch:fail-columbia",
    kind: "history",
    title: "Columbia (STS-107)",
    when: "1 February 2003",
    summary: "Space Shuttle Columbia broke up during re-entry, and all seven crew members were lost.",
    what:
      "During launch on 16 January 2003, a piece of foam insulation from the external tank's left bipod ramp struck the leading edge of the left wing, damaging a reinforced carbon-carbon panel. During re-entry, hot gas entered the wing and the structure failed, and the orbiter broke up over Texas.\n\nThe Columbia Accident Investigation Board found both the physical cause and organisational causes, including how foam strikes had come to be accepted. After the loss, the program added inspection of the thermal protection in orbit, including a boom with sensors, and repair methods, and the Shuttle fleet was retired in 2011.",
    lesson:
      "Knowing the condition of the heat shield before re-entry is essential, because there is no second chance once the vehicle has begun to descend.",
    facts: [
      "Seven crew members were lost.",
      "Foam struck the wing about 82 seconds after liftoff (commonly cited).",
      "The Board's report was published in August 2003.",
      "Shuttle flights resumed in 2005 with new inspection procedures.",
    ],
  },
  {
    id: "launch:fail-apollo-1",
    kind: "history",
    title: "Apollo 1 (AS-204)",
    when: "27 January 1967",
    summary: "A fire in the command module during a launch-pad test took the lives of Gus Grissom, Ed White and Roger Chaffee.",
    what:
      "The crew was running a test with the rocket on the pad but without fuel. The cabin was filled with pure oxygen at a pressure a little above the outside air, about 16.7 psi, and contained a lot of flammable material. A fire started, spread very fast, and the inward-opening hatch could not be opened against the cabin pressure in time.\n\nThe investigation led to a redesign of the command module: a hatch that opens outward quickly, a nitrogen and oxygen mixture in the cabin on the pad, and flame-resistant materials. Apollo missions resumed in 1968.",
    lesson:
      "A test that looks safe because the rocket is not fuelled can still be dangerous. Hazards must be assessed for the whole system, including the cabin.",
    facts: [
      "Crew: Virgil 'Gus' Grissom, Edward White, Roger Chaffee.",
      "Cabin atmosphere: pure oxygen at about 16.7 psi.",
      "The hatch opened inward and needed several steps to release.",
      "The mission was later officially named Apollo 1 at the request of the families.",
    ],
  },
  {
    id: "launch:fail-apollo-13",
    kind: "history",
    title: "Apollo 13",
    when: "11-17 April 1970",
    summary: "An oxygen tank failed on the way to the Moon, and the crew returned safely using the lunar module as a lifeboat.",
    what:
      "On 13 April, about 56 hours into the flight, an oxygen tank in the service module exploded, taking away electrical power and water from the command module. The crew shut it down, moved into the lunar module and used it for power, oxygen and propulsion. The spacecraft was already on a path that, with a burn, would swing around the Moon and return to Earth.\n\nCarbon dioxide built up in the lunar module, whose filters were the wrong shape for those of the command module. Engineers on the ground worked out a way to adapt them using materials on board, and the crew made it home on 17 April.",
    lesson:
      "Planning for failure, including trajectories that return home on their own and spacecraft that can serve as lifeboats, can save a crew. It was called a successful failure.",
    facts: [
      "Crew: Jim Lovell, Jack Swigert, Fred Haise.",
      "The Moon landing was cancelled; the crew flew around the Moon and returned.",
      "The lunar module was designed for two people for two days, and supported three for about four.",
      "The cause was damaged wiring insulation in the oxygen tank.",
    ],
  },
  {
    id: "launch:fail-soyuz-ms-10",
    kind: "history",
    title: "Soyuz MS-10 abort",
    when: "11 October 2018",
    summary: "A booster failure shortly after launch triggered the escape system, and both crew members landed safely.",
    what:
      "About two minutes after liftoff, when the four side boosters separate from the core stage, one booster did not separate cleanly, because a sensor pin was bent during assembly, and it struck the core stage. The rocket's guidance detected the failure, and the launch-escape system fired and pulled the capsule away.\n\nThe capsule fell in a steep ballistic descent, with peak deceleration of about 6.7 g by commonly cited figures, and landed in Kazakhstan. Nick Hague and Aleksey Ovchinin were recovered in good condition, and the investigation led to improved inspection of the sensor.",
    lesson:
      "A launch-escape system that has been tested and kept ready can turn a failure of the rocket into a survivable event.",
    facts: [
      "Crew: Nick Hague (NASA) and Aleksey Ovchinin (Roscosmos), bound for the ISS.",
      "The failure was in the separation of one side booster at about two minutes.",
      "Descent was ballistic, with peak load of roughly 6.7 g (approximate).",
      "Soyuz flights with crew resumed in December 2018.",
    ],
  },
  {
    id: "launch:fail-vanguard-tv3",
    kind: "history",
    title: "Vanguard TV3",
    when: "6 December 1957",
    summary: "America's first satellite attempt rose about a metre, lost thrust and fell back onto the pad in front of the world's press.",
    what:
      "Vanguard TV3 was launched from Cape Canaveral a few weeks after the Soviet Sputnik. The first-stage engine lost thrust about two seconds after ignition, the rocket rose roughly 1.2 metres (about 4 feet), settled back and exploded. The small satellite, about 1.36 kg, was thrown clear and kept transmitting.\n\nThe press gave the event nicknames such as 'Flopnik'. On 31 January 1958 the US reached orbit with Explorer 1, launched by an Army and JPL team on a Juno I rocket.",
    lesson:
      "Early programs fail in public, and fast learning from failures matters. Vanguard rockets later flew successfully.",
    facts: [
      "Payload mass: about 1.36 kg (3 lb).",
      "The first attempt in a series of test vehicles, from the US Navy's Vanguard program.",
      "Explorer 1 reached orbit on 31 January 1958 on a Juno I.",
      "Vanguard 1, launched 17 March 1958, is the oldest human-made object still in orbit.",
    ],
  },
];
