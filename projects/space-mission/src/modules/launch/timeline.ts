import type { TimelineStep } from "./content-types.ts";

// Launch procedure timeline. Numbers are approximate and vary by vehicle and mission.
export const STEPS: TimelineStep[] = [
  // ---------------------------------------------------------------- PREP
  {
    id: "launch:step-rollout",
    group: "prep",
    title: "Rollout to the pad",
    clock: "T-2 days",
    summary: "The rocket is carried to the pad by crawler or rail, or driven out of a hangar on a transporter-erector.",
    explain:
      "Rockets are built horizontally or in a tall assembly building, away from the weather. Rollout moves the stacked vehicle to the launch pad. Saturn V and the Space Shuttle rode a crawler-transporter at about 1-2 km/h (about 5 km trip at KSC). Soyuz is rolled out lying on a railcar, then raised upright at the pad. SpaceX Falcon 9 is rolled out horizontally on a transporter-erector and raised just before launch.\n\nWhy move it so early? The pad is exposed to wind and lightning, so the vehicle spends as little time out there as it can, but the launch team needs hours to connect umbilicals (power, data, propellant lines, purge gases) and run leak and electrical checks.\n\nThe mass being moved is large: a loaded-for-assembly Saturn V on its mobile launcher was around 5,000-6,000 tonnes. That is why a slow, level crawler with hydraulic levelling is used.",
    facts: [
      "KSC crawler-transporters move at about 1-2 km/h, loaded (approximate)",
      "Soyuz is traditionally rolled out horizontally by rail and erected at the pad",
      "Falcon 9 is raised vertical only shortly before fuelling",
    ],
    watch: ["mass", "stage"],
  },
  {
    id: "launch:step-pad-ops",
    group: "prep",
    title: "Pad systems and safety",
    clock: "T-2 days to T-1 day",
    summary: "Flame trench, water deluge, lightning towers and hold-down arms: the pad is part of the rocket system.",
    explain:
      "A launch pad is not just a platform. The hold-down arms or clamps keep the vehicle fixed while engines build thrust. Below it, a flame trench or flame deflector steers a jet of exhaust, which is hot and supersonic, away from the vehicle and ground equipment. Without it the exhaust would reflect back up and damage the rocket.\n\nSound is dangerous too. Near the engines the acoustic level can exceed 180 dB, which can fatigue structures and damage the payload. Large pads dump hundreds of thousands of litres of water in seconds (the sound suppression system). The water absorbs and scatters acoustic energy and also cools the pad. Part of the white cloud at liftoff is steam from this water.\n\nTall lightning-protection towers and a catenary wire system give lightning a safe path to ground. Fixed service structures, umbilical towers and access arms supply propellant, power and cooling until seconds before liftoff, then retract.",
    formulas: [
      { label: "Sound pressure level", expr: "SPL = 20 · log10(p / 20 µPa)", note: "Every +6 dB doubles pressure. Rocket noise near the pad is around 180 dB or more (approximate)." },
    ],
    facts: [
      "Pad water deluge systems release on the order of hundreds of thousands of litres within a minute",
      "Lightning towers and wires protect the vehicle while it sits on the pad",
    ],
    watch: ["thrust"],
  },
  {
    id: "launch:step-propellant-loading",
    group: "prep",
    title: "Propellant loading",
    clock: "T-4 h to T-35 min",
    summary: "Fuel and oxidiser go aboard. Each pairing is a trade between Isp, density, storability and cost.",
    explain:
      "Propellant is most of the rocket: typically 85-95% of liftoff mass. The pair chosen is a trade between specific impulse (Isp, efficiency), density (tank size and mass) and handling.\n\nLOX/RP-1 (liquid oxygen and refined kerosene): Isp about 300-350 s, dense, cheap, easy to handle; used by Soyuz, Saturn V first stage, Falcon 9, Electron. LH2/LOX: Isp about 450 s in vacuum, the most efficient chemical pair, but hydrogen is very low density (large, heavy, insulated tanks) and boils at about 20 K; used by Saturn V upper stages, Shuttle main engines, SLS core, Ariane 5/6, H-IIA, H3. Methalox (LCH4/LOX): Isp about 330-380 s, denser than hydrogen, burns cleaner and can be made on Mars; used by Starship's Raptor. Solids: propellant cast in segments, stable and simple, high thrust, but cannot be shut off. Hypergolics (N2O4 with UDMH or hydrazine): ignite on contact and store for years, Isp about 285-320 s, but toxic; used on Proton, Long March 2 and many upper stages and spacecraft engines.\n\nCryogenic propellants boil continuously, so tanks are topped up until late. Before loading, lines and tanks are chilled down in steps to avoid thermal shock. SpaceX loads densified (sub-cooled) LOX and RP-1 to fit more mass in the same tanks, and loads late on crewed flights so astronauts board before or during loading procedures designed for that case. Ice forming on the outside of cold tanks is expected, and foam or insulation limits boil-off.",
    formulas: [
      { label: "Exhaust velocity", expr: "ve = Isp · g0", note: "g0 = 9.80665 m/s². Isp 300 s gives ve about 2.94 km/s." },
      { label: "Propellant mass fraction", expr: "ζ = mp / m0 = 1 − 1 / MR", note: "MR = m0/mf, the mass ratio." },
    ],
    facts: [
      "LOX boils at about 90 K, LH2 at about 20 K, liquid methane at about 112 K (approximate)",
      "Solid motors on Shuttle and SLS are cast and shipped in segments",
      "Hypergolic propellants need no igniter but are toxic and corrosive",
    ],
    watch: ["fuel", "mass"],
  },
  {
    id: "launch:step-launch-commit-criteria",
    group: "prep",
    title: "Launch commit criteria",
    clock: "T-24 h to T-0",
    summary: "Weather, winds aloft, lightning and range safety rules decide whether the launch can proceed.",
    explain:
      "Launch Commit Criteria (LCC) are pre-agreed rules that say what conditions are acceptable. They exist so the decision is made calmly in advance, not under pressure at T-0. Typical categories are: surface wind and temperature limits (cold affects seals and propellant), thick-cloud and anvil-cloud rules, precipitation and, above all, lightning.\n\nLightning rules are strict. Rockets can trigger lightning by flying through charged clouds, because the long exhaust plume acts as a conductor. Rules avoid flying through or near thick clouds, near cumulus with tops in freezing layers, near anvils, and when electric field mills show high readings. Launches are scrubbed for weather far more often than for hardware.\n\nUpper-level winds matter because the vehicle flies through shear near max-Q. Balloons and radar profile winds hours before launch, and the flight software may be updated with a wind-biased steering program. Range safety includes keeping boats and aircraft out of the hazard area, checking the flight termination system (FTS) can destroy a vehicle that strays from its corridor, and, for crewed flight, checking weather at abort landing sites downrange.",
    formulas: [
      { label: "Dynamic pressure", expr: "q = ½ · ρ · v²", note: "Wind shear at max-Q adds side loads: a bigger concern than steady wind on the pad." },
    ],
    facts: [
      "Weather is the most common reason for launch scrubs",
      "Crewed missions also require acceptable weather at emergency landing sites",
    ],
    watch: ["q", "mach"],
  },

  // ---------------------------------------------------------------- COUNTDOWN
  {
    id: "launch:step-countdown-checklist",
    group: "countdown",
    title: "Countdown checklist",
    clock: "T-24 h to T-0",
    summary: "A long sequence of tests, readiness reviews, fuelling and polls. Details vary by vehicle.",
    explain:
      "The countdown is a scripted timeline with built-in holds that give the team time to catch up or fix problems. It starts a day or more ahead and runs continuously on its clock. Times below are illustrative and differ between vehicles.\n\nThe early part is human work: walk-downs, inspections, closing out compartments, a Launch Readiness Review and tower operations. Mid countdown is propellant loading and crew activities (suit-up and boarding for crewed flights). The final part is increasingly automated: tank pressurisation, battery and guidance checks, then the handoff to automatic sequencers.\n\nIn the last seconds, humans can still stop it, but most of the work is done by computers monitoring thousands of measurements against red-line limits.",
    checklist: [
      { t: "T-24 h", item: "Pad walkdowns, readiness review, vehicle and range status check" },
      { t: "T-12 h to T-6 h", item: "Tower and service-structure operations, battery installs, final ordnance connections" },
      { t: "T-4 h to T-2 h", item: "Propellant loading begins; crew suit-up and boarding on crewed missions" },
      { t: "T-45 min", item: "Weather briefing and the first formal Go/No-Go poll" },
      { t: "T-35 min", item: "Propellant fill essentially complete; topping/replenish continues for cryogenics" },
      { t: "T-10 min", item: "Terminal countdown ready: final polls, guidance aligned, range confirms clear" },
      { t: "T-4 min", item: "Tank pressurisation begins; vehicle goes to internal power around this time" },
      { t: "T-1 min", item: "Flight termination system armed; flight computers take final control paths" },
      { t: "T-31 s", item: "Automatic launch sequence starts (on some vehicles)" },
      { t: "T-10 s", item: "Sound suppression water on; engine ignition sequence nears" },
      { t: "T-0", item: "Hold-downs release and liftoff" },
    ],
    facts: [
      "Built-in holds let a count be paused and resumed without starting over",
      "Exact times differ between Falcon 9, Soyuz, Ariane, Shuttle and others",
    ],
    watch: ["fuel", "stage"],
  },
  {
    id: "launch:step-go-no-go-poll",
    group: "countdown",
    title: "Go / No-Go poll",
    clock: "T-45 min",
    summary: "The Launch Director polls each console. Any single NO-GO stops the count.",
    explain:
      "A poll is a formal, spoken check. The Launch Director (or a Flight Director for crewed launches) asks each console lead in turn whether their system is ready: propulsion, avionics, range safety, weather, recovery forces and so on. Each answers 'go' or 'no-go' with a reason if no-go.\n\nIf any lead reports a problem that violates launch commit criteria, the count is held. The team troubleshoots, and the launch either resumes, is delayed within the launch window, or is scrubbed to another day. A launch window is the time when the target orbit plane passes over the launch site, so delays eat into a limited time.\n\nThe poll process is deliberately simple and loud so that no one assumes someone else caught a problem.",
    facts: [
      "A single NO-GO from any station can hold the count",
      "Launch windows may be seconds long (rendezvous) or a few hours (satellites)",
    ],
    watch: ["stage"],
  },
  {
    id: "launch:step-terminal-count",
    group: "countdown",
    title: "Terminal count",
    clock: "T-10 min to T-0",
    summary: "Automatic sequencers take over. Any red-line violation triggers an abort of the count.",
    explain:
      "In the terminal count the ground launch sequencer and the vehicle's flight computer run a fixed timeline. Thousands of parameters (pressures, temperatures, valve positions, battery voltages) are compared with red-line limits. If one is out of range, the sequencer holds or aborts automatically, usually faster than a human could.\n\nTank pressurisation lets propellant flow to the engines at a controlled pressure, and gives tank structure its stiffness (thin-walled tanks need internal pressure to hold shape). The flight computer switches to internal power and loads the final steering program. Range safety confirms the hazard area is clear and the termination system armed.\n\nAround T-10 s the sound suppression water starts, and the engine start sequence begins on large vehicles. On many modern vehicles, a single automatic abort can safely stop the count right up to engine ignition.",
    facts: [
      "Ground sequencers can abort faster than a human can react",
      "Tank pressure helps keep thin tank walls rigid",
    ],
    watch: ["fuel", "thrust"],
  },
  {
    id: "launch:step-engine-ignition",
    group: "countdown",
    title: "Engine ignition",
    clock: "T-6.6 s to T-0",
    summary: "Engines start in a planned order, and are health-checked before the rocket is allowed to leave.",
    explain:
      "Large rocket engines do not start instantly. Pumps spin up, valves open in sequence, and thrust ramps over a second or two. Starting the engines early lets computers check that every engine reaches full thrust before the vehicle is released.\n\nThe Space Shuttle's three main engines ignited in staggered order starting about 6.6 s before liftoff, about 120 ms apart. The vehicle rocked forward and back (the 'twang') as thrust built, then the solid rocket boosters were lit at T-0 to release it, because solids cannot be shut off. Falcon 9 starts its nine Merlin engines about 3 s before release and holds the rocket on the pad until the computer confirms full thrust; it can still abort. Saturn V ignited its five F-1 engines in a sequence beginning at about T-8.9 s.\n\nEngine start is risky: the start transient (a spike of pressure and temperature) can damage an engine. If one engine fails during startup, a controlled shutdown on the pad is much safer than a failure in flight.",
    formulas: [
      { label: "Thrust", expr: "F = ṁ · ve + (pe − pa) · Ae", note: "ṁ is mass flow; pe, pa are exit and ambient pressure; Ae is nozzle exit area." },
      { label: "Mass flow", expr: "ṁ = F / (Isp · g0)" },
    ],
    facts: [
      "Shuttle main engines lit starting about 6.6 s before liftoff (SRBs at T-0)",
      "Falcon 9 ignites about 3 s before release for an engine health check (approximate)",
    ],
    watch: ["thrust", "twr", "fuel"],
  },
  {
    id: "launch:step-hold-down-release",
    group: "countdown",
    title: "Hold-down release",
    clock: "T-0",
    summary: "Clamps release only after the computer confirms thrust well above weight.",
    explain:
      "Hold-down arms or clamps keep the rocket from rising while thrust builds. The vehicle is released only after the flight computer sees every engine at its required thrust, so it does not rise with less than it needs. For solid boosters there is no health check: once lit, they burn. Shuttle's hold-down posts held the stack until the SRBs lit; explosive bolts then released it.\n\nThe condition to leave the pad is simply thrust greater than weight: T > m · g. The ratio T / (m·g) is the thrust-to-weight ratio (TWR). At liftoff most rockets have a TWR of about 1.2-1.5. Lower than 1 and the rocket doesn't move; much higher, and acceleration (and structural loads) get large too early, when the vehicle is also heavy with propellant.\n\nSome vehicles use a soft-release that lets the clamps release gradually to avoid shocks. Others let go instantly.",
    formulas: [
      { label: "Thrust-to-weight ratio", expr: "TWR = F / (m · g0)", note: "Must exceed 1 at liftoff." },
      { label: "Net acceleration at liftoff", expr: "a = F/m − g = g0 · (TWR − 1)", note: "TWR 1.3 gives about 0.3 g0 = 2.9 m/s² of net upward acceleration." },
    ],
    facts: [
      "Typical liftoff TWR is about 1.2-1.5",
      "Crew feel about TWR in g at liftoff (their seat pushes with F/m)",
    ],
    watch: ["twr", "accel", "g", "thrust"],
  },

  // ---------------------------------------------------------------- ASCENT
  {
    id: "launch:step-liftoff",
    group: "ascent",
    title: "Liftoff",
    clock: "T+0",
    summary: "The rocket rises. Each second burns tonnes of propellant, so acceleration climbs as mass falls.",
    explain:
      "At liftoff the rocket is at its heaviest and its acceleration is lowest. Engines burn tens to thousands of kilograms of propellant per second. As the mass drops, the same thrust gives a rising acceleration: a = F/m − g.\n\nThis is why the first seconds look slow even though a huge thrust is applied: the Saturn V rose at only about 1.2 g of thrust over weight. At first, nearly all of the thrust holds the rocket up against gravity.\n\nBecause the rocket moves slowly near the ground, there is almost no aerodynamic drag at first. The vertical start also keeps it clear of the tower.",
    formulas: [
      { label: "Vertical acceleration", expr: "a = F/m − g(h)", note: "g(h) = μ / (R + h)². At the surface g is about 9.81 m/s²." },
      { label: "Mass flow", expr: "ṁ = F / (Isp · g0)", note: "For F = 7.6 MN and Isp = 263 s, ṁ is about 2,900 kg/s." },
    ],
    facts: ["Saturn V burned about 13 tonnes of propellant per second at liftoff (approximate)"],
    watch: ["alt", "speed", "accel", "g", "twr", "mass"],
  },
  {
    id: "launch:step-tower-clear",
    group: "ascent",
    title: "Tower clear",
    clock: "T+7 s",
    summary: "After rising about 100-150 m the rocket is clear of the tower, and can begin to roll and pitch.",
    explain:
      "For the first seconds the rocket flies straight up. It needs to clear the tower and umbilicals and not be pushed sideways into them by wind or an engine problem. Saturn V took about 12 s to clear the 120 m tower. Smaller, higher-TWR vehicles clear in well under 10 s.\n\nHigh TWR matters here. A rocket that barely lifts off hangs near the pad and is at greater risk if an engine fails: it can fall back onto the pad. After tower clear the call-out 'tower clear' passes control to the flight control team and the vehicle can start its roll and pitch program.\n\nA vertical rise also gets the vehicle above the densest air as quickly as possible, which reduces total drag loss and gravity loss only slightly, but gives a safe, simple, predictable start.",
    facts: [
      "Saturn V needed about 12 s to clear the tower (approximate)",
      "Control passes from the launch control team to mission control at tower clear on many programmes",
    ],
    watch: ["alt", "vspeed", "twr"],
  },
  {
    id: "launch:step-roll-pitch",
    group: "ascent",
    title: "Roll and pitch-over (gravity turn)",
    clock: "T+10 s to T+2 min",
    summary: "The rocket rolls to its launch azimuth, tips over slightly and lets gravity bend its path east.",
    explain:
      "Orbit needs about 7.8 km/s sideways, not just height. So after clearing the tower the rocket rolls so its pitch plane points along the launch azimuth, then pitches over by a small angle (a 'kick'). After that the rocket flies a gravity turn: thrust is kept along the velocity vector (zero angle of attack) and gravity itself slowly bends the path toward horizontal. Zero angle of attack keeps side loads on the structure low.\n\nMost launches go east because Earth rotates eastward. A launch site at latitude φ already moves at v = 465.1 · cos(φ) m/s relative to the stars. At Cape Canaveral (28.5°) that is about 408 m/s; at the equator about 465 m/s; at the poles zero. That 'free' speed saves a few percent of required delta-v. Due-east launches reach an orbit inclined by the latitude; other azimuths give other inclinations: cos(i) = cos(φ) · sin(az).\n\nRange safety also limits the allowed azimuths: launching over land or populated areas is not permitted, which is why sites sit on coasts. For example Vandenberg launches south over the Pacific for polar orbits, and Sriharikota launches east or south, avoiding Sri Lanka by dog-legging.",
    formulas: [
      { label: "Earth-rotation speed", expr: "v_rot = ω · R · cos(φ)", note: "ω = 7.292e-5 rad/s, R about 6378 km: 465 m/s at equator." },
      { label: "Inclination from azimuth", expr: "cos(i) = cos(φ) · sin(az)", note: "az measured clockwise from north; i can never be smaller than φ for a direct launch." },
    ],
    facts: [
      "Equatorial sites gain up to about 0.465 km/s from Earth rotation",
      "Direct launch inclination cannot be less than the site latitude",
    ],
    watch: ["alt", "speed", "vspeed", "q", "mach"],
  },
  {
    id: "launch:step-max-q",
    group: "ascent",
    title: "Max-Q",
    clock: "T+60 to T+90 s",
    summary: "Dynamic pressure peaks: speed is rising while air gets thinner. This is the moment of maximum aerodynamic stress.",
    explain:
      "Dynamic pressure q = ½ρv² measures the aerodynamic load on the vehicle. As the rocket speeds up, v grows; as it climbs, air density ρ falls roughly exponentially. The product peaks at a point called max-Q, typically at about 11-15 km altitude and around Mach 1.5-2.\n\nStructures are designed to withstand the combined loads of drag, wind shear and engine thrust at that point. The shape of the flight, including the thrust profile, is chosen to keep max-Q within limits. Engines are often throttled down just before (see throttle-down) so the rocket does not accelerate too fast through the thickest air at high speed.\n\nPast max-Q aerodynamic loads fall quickly, because the density keeps dropping while speed rises more slowly.",
    formulas: [
      { label: "Dynamic pressure", expr: "q = ½ · ρ · v²", note: "Max-Q usually lies around 30-35 kPa for large rockets (approximate)." },
      { label: "Drag force", expr: "D = q · Cd · A", note: "Cd peaks near Mach 1 (transonic drag rise)." },
      { label: "Density model", expr: "ρ(h) ≈ ρ0 · e^(−h / H)", note: "Scale height H about 7-8.5 km in the lower atmosphere." },
    ],
    facts: [
      "Falcon 9 max-Q is around T+1 min 10 s, near Mach 1.5 (approximate)",
      "Max-Q is a peak in pressure, not in speed or height",
    ],
    watch: ["q", "mach", "alt", "speed"],
  },
  {
    id: "launch:step-throttle-down",
    group: "ascent",
    title: "Throttle-down and throttle-up",
    clock: "T+50 s to T+1:30",
    summary: "Engines are throttled back through max-Q to limit loads, then back to full thrust.",
    explain:
      "Many rockets deliberately reduce thrust around max-Q (the 'throttle bucket'). Lower thrust means slower acceleration, so speed grows less quickly while the air is still thick, and the peak in q is lower. After the peak the engines return to full thrust.\n\nSolids can be shaped for the same effect. Shuttle and SLS boosters have grain geometry that cuts thrust partway through burn. The Shuttle's main engines also throttled to about 65-70% around max-Q.\n\nA second throttle-down comes later in the first stage: as propellant burns, mass falls and acceleration rises, so many rockets throttle back near the end to keep acceleration from exceeding a limit (about 3-4 g for crewed flight). Space Shuttle limited itself to 3 g.",
    formulas: [
      { label: "Acceleration limit", expr: "a = F / m, throttle so that F ≤ a_max · m", note: "a_max = 3 g0 on Shuttle (about 29 m/s²)." },
    ],
    facts: [
      "Shuttle throttled its main engines to about 65-70% near max-Q (approximate)",
      "Shuttle limited acceleration to about 3 g in the late ascent",
    ],
    watch: ["accel", "g", "q", "thrust", "fuel"],
  },
  {
    id: "launch:step-meco",
    group: "ascent",
    title: "Booster cut-off (MECO)",
    clock: "T+2:30 (Falcon 9), T+8:30 (Shuttle)",
    summary: "Main engine cut-off: the first stage has done its job. Speed is a few km/s and the air is almost gone.",
    explain:
      "MECO is when the main engines of the first stage (or the core stage) shut down. For Falcon 9 it comes at about T+2:30, when the rocket is at about 70 km and travelling at roughly 2 km/s; for Saturn V's S-IC about 2:40 at roughly 2.3 km/s; for the Shuttle at 8:30, near orbital speed.\n\nThe decision is made by the guidance computer, usually when propellant sensors show depletion approaching or the target velocity is reached. Stopping on time matters: running dry causes pump cavitation and damaged engines; cutting too early wastes performance.\n\nAt MECO the first stage has used most of its propellant. The upper stage and payload are far lighter, so the gain from dropping the dead mass is huge. That leap in performance is the reason for staging.",
    formulas: [
      { label: "Rocket equation (this stage)", expr: "Δv1 = Isp1 · g0 · ln(m0 / mf)", note: "m0 is the total mass at ignition; mf is total mass at burnout, including upper stages." },
    ],
    facts: [
      "Falcon 9 MECO about 2.5 minutes after liftoff, near 70 km altitude (approximate)",
      "Shuttle's main engines cut off at about 8.5 minutes",
    ],
    watch: ["alt", "speed", "fuel", "accel", "stage"],
  },
  {
    id: "launch:step-stage-sep",
    group: "ascent",
    title: "Stage separation",
    clock: "T+2:35",
    summary: "The spent stage is dropped. Dead mass no longer needs accelerating.",
    explain:
      "Once the first stage is empty, it is cut loose. Separation uses pneumatic pushers, springs or small solid motors, and pyrotechnic charges or pneumatic systems to release the connection. Often a short coast of a few seconds passes first so engine exhaust does not damage the stages. For 'hot staging' (as on Soyuz upper stages and on Starship), the upper engines light before the stages are fully apart.\n\nWhy staging works: the rocket equation is logarithmic, so extra velocity needs exponentially more propellant. A tall single stage drags its empty tanks to orbit. Dropping them means the next stage's engines accelerate a lighter vehicle, so the same Isp gives a bigger velocity gain. Two or three stages are enough for orbit with today's engines.\n\nWith parallel staging, as on Shuttle, SLS and Falcon Heavy, boosters burn alongside the core and drop off first.",
    formulas: [
      { label: "Staged delta-v", expr: "Δv = Σ Isp_i · g0 · ln(m0_i / mf_i)", note: "Each stage's mass ratio is computed with the payload and upper stages included." },
      { label: "Mass ratio", expr: "MR = m0 / mf = e^(Δv / ve)" },
    ],
    facts: [
      "Typical orbital rockets use 2-3 stages (some with parallel boosters)",
      "Hot staging lights the next stage before separation is complete",
    ],
    watch: ["stage", "mass", "twr", "speed"],
  },
  {
    id: "launch:step-fairing-jettison",
    group: "ascent",
    title: "Fairing jettison",
    clock: "T+3:00",
    summary: "The payload shroud is no longer needed once the air is thin enough that heating is negligible.",
    explain:
      "The fairing protects the payload from aerodynamic loads, heating, acoustics and contamination in the dense lower atmosphere. It is dead weight after that, so it is dropped as soon as it is safe. Every kilogram removed from the upper stage adds about a kilogram to payload (the upper stage's final stage mass fraction counts directly).\n\nThe usual rule is to jettison when the free-molecular heating rate falls below about 1,135 W/m² (a traditional threshold, about 0.1 BTU/ft²·s, taken from payload thermal limits). That generally happens above about 100-110 km altitude on a typical ascent, depending on speed.\n\nThe halves are usually released by pyrotechnic bolts and pushed apart with springs. SpaceX recovers fairing halves with parachutes, steerable gliders and ships with nets.",
    facts: [
      "Jettison threshold about 1,135 W/m² free-molecular heating (traditional guideline)",
      "A kilogram saved on the upper stage is almost a kilogram of extra payload",
    ],
    watch: ["alt", "q", "mass"],
  },
  {
    id: "launch:step-s2-burn",
    group: "ascent",
    title: "Second-stage burn",
    clock: "T+2:40 to T+8:30",
    summary: "The upper stage uses a vacuum-optimised engine to add most of the horizontal speed.",
    explain:
      "Above the atmosphere the upper stage burns with a vacuum-optimised engine: a much larger nozzle (expansion ratio of about 80-200 instead of about 16-40) gives a higher vacuum Isp (about 340-460 s) at the cost of being unusable at sea level.\n\nThe stage does most of the work to build horizontal speed. Guidance now steers to reach the target orbit, not through a gravity turn. The steering law is roughly: pitch the thrust to cancel climb and gradually flatten the path (a linear-tangent type program) so the rocket reaches orbit velocity at the target altitude with a near-horizontal path.\n\nGravity loss shrinks as the path flattens and velocity grows because the centrifugal effect v²/r offsets gravity. At orbital speed it cancels exactly: that is what 'orbit' means: continuously falling around Earth.",
    formulas: [
      { label: "Net vertical accel (rotating frame)", expr: "a_r = (F/m) · sin(θ) − g + v² / r", note: "θ is the pitch angle above the horizon." },
      { label: "Gravity loss", expr: "Δv_g = ∫ g · sin(γ) dt", note: "γ is the flight-path angle. Typical total is about 1.0-1.5 km/s." },
    ],
    facts: [
      "Total ascent delta-v to LEO is about 9.3-9.4 km/s including losses (approximate)",
      "Vacuum nozzles have large expansion ratios",
    ],
    watch: ["alt", "speed", "vspeed", "apogee", "perigee", "fuel", "accel"],
  },
  {
    id: "launch:step-seco",
    group: "ascent",
    title: "SECO and orbit insertion",
    clock: "T+8:40",
    summary: "Second-stage engine cut-off: the orbit is set by the velocity, position and direction at this instant.",
    explain:
      "At SECO the engine shuts off and the orbit is fixed: it depends only on the position and velocity vector at cut-off. The guidance computer cuts the engine when the predicted orbit matches the target, not at a preset time.\n\nIf cut-off occurs at orbital speed and horizontal flight at the target altitude, the orbit is circular. Many missions deliberately cut off on a lower, elliptical path (apogee at the target, perigee low) and circularise later: this is called a direct-ascent plus circularisation burn.\n\nA trajectory with perigee below roughly 100-150 km won't last: drag will bring it down within hours or orbits. Orbit insertion means the lowest point is high enough to avoid that.",
    formulas: [
      { label: "Orbital elements from state", expr: "ε = v²/2 − μ/r, a = −μ/(2ε), e = √(1 + 2εh²/μ²)", note: "h = r · v_tangential. Perigee = a(1−e), apogee = a(1+e)." },
      { label: "Circular orbital speed", expr: "v_c = √(μ / r)", note: "About 7.8 km/s at 200 km altitude; μ = 3.986e14 m³/s²." },
    ],
    facts: ["Orbit is fixed by state at cut-off: SECO is the moment of 'orbit insertion'"],
    watch: ["speed", "alt", "apogee", "perigee"],
  },

  // ---------------------------------------------------------------- ORBIT
  {
    id: "launch:step-coast",
    group: "orbit",
    title: "Coast",
    clock: "T+9 min to T+45 min",
    summary: "Engines off: the vehicle follows an ellipse. Speed is highest at perigee and lowest at apogee.",
    explain:
      "After SECO the vehicle coasts. With no thrust, orbital energy is conserved: it trades speed for height. Kinetic energy is greatest at perigee (low point) and smallest at apogee (high point). Kepler's second law says it sweeps equal areas in equal times, so it moves slowly at apogee.\n\nCoasting lets the stage wait until the right point on the orbit for the next burn, often the apogee, where a burn is most efficient for raising the perigee. A coast can last minutes (ISS-bound) or hours (parking orbit before a transfer burn).\n\nDuring a long coast, propellants in the upper stage can heat up or boil off, so stages carrying cryogenics are designed with limited coast durations; other stages use settling thrusters to keep propellant over the engine inlets.",
    formulas: [
      { label: "Vis-viva", expr: "v = √(μ · (2/r − 1/a))", note: "Speed at any radius r on an orbit of semi-major axis a." },
      { label: "Orbital period", expr: "T = 2π · √(a³ / μ)", note: "About 88-93 min for low Earth orbit." },
    ],
    facts: ["A 400 km circular orbit has a period of about 92.5 minutes (approximate)"],
    watch: ["alt", "speed", "apogee", "perigee"],
  },
  {
    id: "launch:step-circularisation",
    group: "orbit",
    title: "Circularisation burn",
    clock: "At apogee",
    summary: "A prograde burn at apogee raises perigee and turns the ellipse into a circle.",
    explain:
      "If the first burn left the vehicle on an ellipse with a low perigee, the vehicle coasts to apogee and burns prograde (along the direction of motion). A burn at apogee raises the opposite point of the orbit, the perigee, without changing apogee.\n\nThe needed speed change is the difference between the circular speed at that altitude and the speed you have there. For example, from a 200 × 400 km orbit, the apogee speed is about 7.6 km/s and circular speed there is about 7.67 km/s, so about 60-70 m/s is needed (approximate).\n\nThe same Hohmann idea is used to move up to a higher orbit: one burn at perigee raises apogee, a second burn at apogee circularises. Burning when moving fastest (low point) gives more orbital energy per unit of propellant than burning slowly: that's the Oberth effect.",
    formulas: [
      { label: "Δv at apogee", expr: "Δv = √(μ / ra) − √(μ · (2/ra − 1/a))", note: "ra = apogee radius, a = semi-major axis of the ellipse." },
      { label: "Hohmann transfer", expr: "Δv1 = √(μ/r1) · (√(2r2/(r1+r2)) − 1)", note: "Burn at the low orbit to raise apogee to r2." },
    ],
    facts: [
      "Shuttle used its OMS engines for OMS-2 circularisation after main engine cut-off",
      "Many direct-to-LEO launches skip this burn",
    ],
    watch: ["speed", "apogee", "perigee", "fuel", "accel"],
  },
  {
    id: "launch:step-payload-sep",
    group: "orbit",
    title: "Payload / capsule separation",
    clock: "T+9 to T+12 min",
    summary: "Springs push the payload away gently, in the right attitude, at a safe relative speed.",
    explain:
      "A payload is released in a planned orientation, often with a slow spin or pointed at the Sun. Spring pushers or a clamp-band release give a small relative speed, typically 0.3-1 m/s. The stage then performs a collision-avoidance manoeuvre or passivates, venting leftover propellant, so it does not break up later.\n\nCrew capsules (Dragon, Soyuz) separate similarly. After separation the crew capsule opens solar arrays and antennas and the vehicle begins its rendezvous with a station over a day or less.\n\nSatellite constellation missions release many satellites one after another, in a timed sequence, so they spread out along the orbit.",
    formulas: [
      { label: "Momentum conservation", expr: "m_payload · Δv_p = m_stage · Δv_s", note: "A light payload moves away faster than the heavy stage moves in the opposite direction." },
    ],
    facts: [
      "Separation speeds are typically well below 1 m/s (approximate)",
      "Spent upper stages are passivated to reduce debris risk",
    ],
    watch: ["alt", "speed", "apogee", "perigee", "mass"],
  },

  // ---------------------------------------------------------------- BOOSTER
  {
    id: "launch:step-booster-flip",
    group: "booster",
    title: "Booster flip",
    clock: "T+2:40",
    summary: "Cold-gas thrusters rotate the empty first stage to point its engines back along its path.",
    explain:
      "After separation the stage is tumbling slowly or moving engines-first away from the destination. Compressed nitrogen or helium cold-gas thrusters at the top of the stage produce a controlled rotation, flipping it by about 180° in several seconds. Once it is pointed with engines forward along the flight path (or toward the landing site), the engines can fire to reverse or brake its motion.\n\nThere is no air to push against at that altitude (about 70-100 km), so the stage turns by reaction control only. Angular momentum is conserved: a small thruster impulse with a long lever arm at the top of a tall stage gives the rotation.\n\nThe stage is nearly empty at this point; its only remaining propellant is reserved for the return burns.",
    formulas: [
      { label: "Angular acceleration", expr: "α = F · L / I", note: "F = thruster force, L = lever arm, I = moment of inertia about the pitch axis." },
    ],
    facts: ["Falcon 9 uses nitrogen cold-gas thrusters on the first-stage top section (approximate)"],
    watch: ["alt", "speed", "vspeed", "fuel"],
  },
  {
    id: "launch:step-boostback",
    group: "booster",
    title: "Boost-back burn",
    clock: "T+2:50 to T+3:20",
    summary: "A short burn cancels downrange speed so the booster can return toward the launch site.",
    explain:
      "After staging, the booster is still moving downrange at about 1.5-2 km/s. To land back at the launch site it must reverse its horizontal speed. A boost-back burn using a few engines for about 20-30 s makes the booster's path point back toward the pad.\n\nThis costs propellant that could have gone into payload, so heavier missions skip it: the booster instead lands on a droneship stationed downrange, with no boost-back at all. Heavy, high-energy missions may even expend the booster.\n\nGuidance stops the burn when the predicted ballistic impact point, taking drag into account, lands at the target. Mission planners trade payload mass against reusability.",
    formulas: [
      { label: "Δv needed to reverse", expr: "Δv ≈ vx_down + vx_back", note: "To return, the horizontal velocity must change sign, so Δv ≥ vx at staging." },
      { label: "Propellant used", expr: "mp = m0 · (1 − e^(−Δv / ve))" },
    ],
    facts: [
      "Droneship landings skip the boost-back burn",
      "Return-to-launch-site missions cost payload performance (approximate)",
    ],
    watch: ["speed", "fuel", "alt", "thrust"],
  },
  {
    id: "launch:step-entry-burn",
    group: "booster",
    title: "Re-entry burn",
    clock: "T+6:20",
    summary: "A short burn at about 70 km slows the booster before it hits thick air, limiting heating.",
    explain:
      "A booster falling back would hit the thick lower atmosphere at over 1 km/s, a heating and loads problem. Heating rate scales with the cube of velocity (q̇ ∝ √(ρ) v³) so reducing speed pays off enormously. An entry burn with a few engines about 70 km up cuts the speed to about 700-800 m/s, and the exhaust plume also shields the stage from the hottest part of the air flow.\n\nThe burn is timed so that the stage is slowed before the density becomes large. It is a compromise: more propellant used means less for the landing burn.\n\nWithout the entry burn, engines and the stage's base could be damaged by heat.",
    formulas: [
      { label: "Stagnation heat flux (Sutton-Graves)", expr: "q̇ = k · √(ρ / Rn) · v³", note: "k about 1.74e-4 in SI units for Earth air; Rn = nose radius." },
    ],
    facts: ["Heating flux grows with the cube of speed: halving speed cuts it by 8"],
    watch: ["speed", "alt", "q", "fuel"],
  },
  {
    id: "launch:step-grid-fins",
    group: "booster",
    title: "Grid fins and aerodynamic descent",
    clock: "T+6:30 to T+8:00",
    summary: "Grid fins steer the falling booster, which acts like a very big dart with lift.",
    explain:
      "When the air becomes thick enough, engines alone are not enough to steer. Grid fins (lattice-shaped wings) near the top of the stage give aerodynamic control. They work well at supersonic and transonic speeds, produce high control force for a small size, and fold flat when not deployed. They are usually made from steel or titanium so they survive the heat.\n\nBy adjusting fin angles the booster can steer its descent by tens of kilometres crosswind or along track and arrive precisely at the landing point. The stage flies slightly offset from vertical (non-zero angle of attack), giving a small amount of lift, which steers the glide.\n\nGrid fins are one of the key technologies of reusable boosters; the Starship's Super Heavy booster uses them too, but also uses its Raptor engines as a catch mechanism on the tower arms.",
    formulas: [
      { label: "Aerodynamic force", expr: "F = q · Cl · A", note: "Control force scales with dynamic pressure q, so fins get stronger as air thickens." },
    ],
    facts: [
      "Falcon 9 grid fins are titanium (approximate)",
      "Fins fold against the stage during ascent",
    ],
    watch: ["speed", "alt", "q", "mach"],
  },
  {
    id: "launch:step-landing-burn",
    group: "booster",
    title: "Landing burn",
    clock: "T+8:00 to T+8:30",
    summary: "A 'suicide burn': the engine lights as late as possible and reaches zero speed at ground level.",
    explain:
      "The landing burn uses a single engine, lit at the last possible moment, so that speed hits zero just as the stage touches down. This minimises gravity loss (propellant wasted holding the stage up).\n\nThe distance needed to stop is d = v² / (2 (a − g)), where a is the thrust acceleration. The computer predicts this and lights the engine when the stage's altitude equals d. The trouble is that even one engine at minimum throttle can have more thrust than the nearly empty stage weighs. The stage cannot hover (TWR at minimum throttle is above 1), so if it stops before the ground it begins rising again. This is why the burn must be timed so well, called the hover-slam problem: the engine must shut off exactly at touchdown.\n\nThe controller also steers the thrust vector to cancel horizontal drift and align the stage with the pad.",
    formulas: [
      { label: "Stopping distance", expr: "d = v² / (2 · (a − g))", note: "a = F/m with the engine at its (minimum) throttle." },
      { label: "Burn time", expr: "t = v / (a − g)" },
    ],
    facts: ["Deep-throttling engines reduce, but do not remove, the hover-slam problem"],
    watch: ["alt", "vspeed", "speed", "twr", "fuel", "thrust"],
  },
  {
    id: "launch:step-landing",
    group: "booster",
    title: "Landing",
    clock: "T+8:30",
    summary: "Legs deploy and the stage touches down on a pad or drone ship, at about 1-2 m/s.",
    explain:
      "A few seconds before touchdown the landing legs deploy. They are designed to absorb the final impact with crushable honeycomb. A touchdown speed of 1-2 m/s with the stage nearly vertical is the aim; faster, or tilted, and the stage can tip or be damaged.\n\nLanding on a pad has the benefit of fixed ground. A drone ship (autonomous spaceport drone ship) is a barge about 90 m long, kept in position by thrusters, which moves with the swell of the sea; the stage must touch down on a target only a few tens of metres wide.\n\nAfter landing, ground crews safe the stage, ship it back and inspect it. Reuse saves manufacturing the most expensive part, but needs extra propellant reserved for the return.",
    facts: [
      "Falcon 9 boosters have been reflown many times (approximate: dozens of flights per booster by the mid-2020s)",
      "Drone ships are positioned several hundred kilometres downrange",
    ],
    watch: ["alt", "vspeed", "speed", "fuel"],
  },

  // ---------------------------------------------------------------- CAPSULE
  {
    id: "launch:step-capsule-deorbit",
    group: "capsule",
    title: "Deorbit burn",
    clock: "Return minus 1 h",
    summary: "A short retrograde burn lowers perigee into the atmosphere. Then the trunk or service module is dropped.",
    explain:
      "To come home, a capsule needs to lower its orbit's perigee into the upper atmosphere. A burn against the direction of motion of about 100-130 m/s from low Earth orbit is enough (the exact value depends on the altitude and desired entry angle; approximate). That is small compared to the 7.8 km/s orbital speed because the atmosphere does the rest of the braking.\n\nAfter the burn, the service module (trunk, orbital module) is detached so that only the heat-shielded capsule goes through entry. Soyuz jettisons its orbital and instrument modules before entry, keeping only the descent module. Dragon drops its trunk.\n\nThe burn is aimed so the capsule reaches entry interface (about 120 km altitude) at a shallow angle of roughly 1.5-6.5° below the horizon, depending on the vehicle, and over the right landing area.",
    formulas: [
      { label: "Δv to lower perigee", expr: "Δv ≈ v_c · (1 − √(2 r_p / (r + r_p)))", note: "Burn retrograde at the circular radius r so that the new perigee is rp." },
      { label: "Circular speed", expr: "v_c = √(μ / r)" },
    ],
    facts: ["Deorbit burns from LEO are only about 100-130 m/s (approximate)"],
    watch: ["speed", "alt", "perigee", "fuel"],
  },
  {
    id: "launch:step-capsule-entry",
    group: "capsule",
    title: "Entry interface and peak g",
    clock: "Entry interface (120 km)",
    summary: "The capsule hits the air at about 7.8 km/s. Deceleration peaks near 3-4 g (ballistic) and heating peaks.",
    explain:
      "Entry interface (EI), at about 120 km, is the nominal start of noticeable atmosphere. The capsule has about 30 MJ per kilogram of kinetic energy, and nearly all of it must be converted to heat in the air flowing around it, not in the vehicle.\n\nA ballistic entry has no lift: Soyuz can fly this way in backup mode and then experiences much higher g (8-9 g). A lifting entry (Apollo, Soyuz, Dragon) uses an off-centre centre of gravity so that the capsule flies at an angle of attack and produces some lift. Rolling the capsule steers the lift vector: lift up extends the flight, lift down steepens it. That reduces g loads to about 3-4 g in normal entry and allows steering to the target.\n\nThe Allen-Eggers solution for ballistic entry shows that peak deceleration depends only on entry speed and entry angle, not on mass or size: a_max = v² · sin(γ) / (2 · e · H), with H about 7.2 km. Heating depends on speed cubed and nose radius.",
    formulas: [
      { label: "Peak deceleration (Allen-Eggers)", expr: "a_max = v_E² · sin(γ_E) / (2 · e · H)", note: "v_E entry speed, γ_E entry angle, H scale height about 7.2 km, e = 2.718." },
      { label: "Stagnation heat flux (Sutton-Graves)", expr: "q̇ = k · √(ρ / Rn) · v³", note: "k about 1.74e-4 (SI, Earth). Rn = nose radius of the heat shield." },
    ],
    facts: [
      "Kinetic energy at orbital speed is about 30 MJ per kg (v²/2, v = 7.8 km/s)",
      "Lifting entries keep crew loads to about 3-4 g; ballistic entries can reach 8-9 g",
    ],
    watch: ["alt", "speed", "g", "accel", "q", "mach"],
  },
  {
    id: "launch:step-heat-shield",
    group: "capsule",
    title: "Heat shield",
    clock: "Entry, 90 to 50 km",
    summary: "An ablative shield burns away on purpose, carrying the heat off with it.",
    explain:
      "Most of the heat does not come from friction. It comes from compression: the capsule drives a strong shock wave ahead of it, and the air behind the shock reaches several thousand kelvin. The heat shield faces forward, so the capsule is shielded from it.\n\nAn ablative shield (PICA, AVCOAT, others) is designed to char, melt and vaporise. The phase changes and the outflowing gases absorb and carry away heat, and the char layer insulates the structure beneath. The shield is single-use and sized with a safety margin. The Space Shuttle used a different idea: reusable silica tiles and reinforced carbon-carbon on the hottest parts, which re-radiate heat and conduct it slowly.\n\nHeat flux is the rate of heating, and total heat load is the integral over time. Shields are sized for both: the flux sets the material, and the total load sets its thickness.",
    formulas: [
      { label: "Heat load", expr: "Q = ∫ q̇ dt", note: "Total heat absorbed per unit area during entry." },
      { label: "Ablation", expr: "ṁ_abl ≈ q̇ / H_eff", note: "H_eff is the effective heat of ablation of the material." },
    ],
    facts: [
      "Reusable tiles (Shuttle) and ablators (Apollo, Dragon, Soyuz) work in very different ways",
      "Shock-layer temperatures reach several thousand kelvin (approximate)",
    ],
    watch: ["q", "speed", "alt", "g"],
  },
  {
    id: "launch:step-blackout",
    group: "capsule",
    title: "Plasma blackout",
    clock: "Entry, about 80 to 40 km",
    summary: "Hot ionised gas around the capsule blocks radio. Crews are out of contact for a few minutes.",
    explain:
      "At high speed the shock layer is hot enough to ionise air, producing a sheath of plasma around the vehicle. Radio waves at frequencies below the plasma frequency cannot pass through. The result is a communication blackout lasting from about one to several minutes for capsules, depending on trajectory, speed and antenna frequency.\n\nBlackout is a real issue because telemetry and voice are cut when you most want it. Some missions use relay satellites such as TDRS and higher-frequency links, which sometimes pass through the thinner part of the plasma, and different antenna locations can help. Apollo crews lost contact for about 3 minutes; Shuttle, with a longer entry, was out for a longer time (about 12-16 min approximate).\n\nBlackout ends as the vehicle slows and the plasma dissipates.",
    formulas: [
      { label: "Plasma frequency", expr: "f_p ≈ 8.98 · √(n_e) Hz", note: "n_e = electron density in m⁻³. Signals below f_p are reflected." },
    ],
    facts: [
      "Apollo lunar returns had about 3 minutes of blackout (approximate)",
      "Blackout length depends on entry speed, trajectory and frequency",
    ],
    watch: ["speed", "alt", "mach"],
  },
  {
    id: "launch:step-drogue",
    group: "capsule",
    title: "Drogue parachutes",
    clock: "About 5-9 km altitude",
    summary: "Small drogues stabilise the capsule and slow it from supersonic or high-subsonic speed.",
    explain:
      "By about 5-9 km, the capsule has slowed to a few hundred metres per second. Drogue parachutes (small, strong) are deployed first. They stabilise the capsule, which can oscillate or tumble at these speeds, and reduce speed to the range where the large main parachutes can open without tearing.\n\nDeploying a big parachute at high speed would produce a huge force. The opening shock load is proportional to dynamic pressure times the canopy's drag area, so a staged sequence (small, then large) manages the loads.\n\nOn Dragon, two drogues deploy at roughly 5.5 km. Orion's sequence is more elaborate: cover jettison, then two drogues, then three pilot chutes pulling out three mains.",
    formulas: [
      { label: "Parachute drag", expr: "D = ½ · ρ · v² · Cd · A", note: "Terminal speed: v_t = √(2 m g / (ρ · Cd · A))." },
    ],
    facts: [
      "Dragon drogues deploy at about 5.5 km (approximate)",
      "Staged chutes limit opening shock",
    ],
    watch: ["alt", "speed", "vspeed", "g"],
  },
  {
    id: "launch:step-main-chutes",
    group: "capsule",
    title: "Main parachutes",
    clock: "About 2-3 km altitude",
    summary: "Big mains cut descent speed to about 5-7 m/s. Soyuz fires soft-landing engines just above the ground.",
    explain:
      "The main parachutes deploy at roughly 2-3 km altitude. Capsules typically have three or four large canopies so that one failing is survivable. Descent speed falls from tens to about 5-7 m/s (a Dragon splashdown is typically at about 6 m/s; approximate).\n\nTerminal speed depends on mass and canopy area: bigger canopies, slower descent. At 6 m/s a ground impact would still be hard, which is why splashdown into water is gentler, whereas the Soyuz uses a different approach for ground landing in Kazakhstan: when the descent module is about 1 m above the ground (found by a gamma-ray altimeter), solid-fuel soft-landing engines fire and reduce speed to about 1.5 m/s or less.\n\nSeats on Soyuz are custom-moulded to each crew member and absorb impact.",
    formulas: [
      { label: "Terminal velocity", expr: "v_t = √(2 · m · g / (ρ · Cd · A))", note: "Four times the canopy area halves the terminal speed." },
    ],
    facts: [
      "Soyuz soft-landing engines fire about 1 m above ground (approximate)",
      "Capsules typically have redundant canopies (e.g. 3-4 mains)",
    ],
    watch: ["alt", "vspeed", "speed", "g"],
  },
  {
    id: "launch:step-splashdown",
    group: "capsule",
    title: "Splashdown or landing",
    clock: "Return plus about 30 min",
    summary: "Touchdown at about 5-7 m/s. Water is a forgiving surface; Soyuz lands on the steppe.",
    explain:
      "A splashdown is a controlled landing on water. Dragon, Apollo and Orion splash down in the ocean; Soyuz lands on land in Kazakhstan and Chinese Shenzhou capsules also land on land (Inner Mongolia). Boeing's Starliner was designed to land on land using airbags.\n\nThe capsule is designed to float upright (or right itself with air bags) and to take the impact load. The shape matters: a rounded, heat-shield-first surface spreads the load. Impact acceleration is typically a few g, short and mostly absorbed by the seats.\n\nWater landings need ocean areas with good weather, so the planners keep multiple landing zones and choose among them near the end, on the day.",
    facts: [
      "Apollo and Dragon: ocean; Soyuz and Shenzhou: land (approximate)",
      "Multiple landing zones are kept in play for weather",
    ],
    watch: ["alt", "vspeed", "g"],
  },
  {
    id: "launch:step-recovery",
    group: "capsule",
    title: "Recovery",
    clock: "Splashdown plus 0-60 min",
    summary: "Ships and helicopters arrive, check the capsule for hazardous vapours, and the crew is helped out.",
    explain:
      "Recovery teams position ships, aircraft and helicopters near the landing zone. Teams reach the capsule within minutes, first checking it for hazards. Capsules with hypergolic thruster propellant need sniffers that check for toxic vapour (nitrogen tetroxide, hydrazine) before the hatch is opened.\n\nThe capsule is hoisted onto a recovery ship (Dragon uses a ship with a crane and a 'nest') or crew are helped out and flown to a medical station. After long missions astronauts feel the effect of gravity again: heavy limbs, dizziness, reduced balance. Medical teams give checks soon after landing.\n\nThe capsule is then returned and examined. For Dragon the capsule is refurbished and reflown.",
    facts: [
      "Hypergolic propellant vapours must be ruled out before opening the hatch",
      "Crew often need help to walk after long stays in orbit",
    ],
    watch: ["alt"],
  },

  // ---------------------------------------------------------------- SHUTTLE
  {
    id: "launch:step-shuttle-deorbit",
    group: "shuttle",
    title: "Shuttle deorbit burn",
    clock: "About 1 h before landing",
    summary: "The OMS engines fire retrograde for a few minutes; the orbiter then turns nose-up for entry.",
    explain:
      "About an hour before landing the orbiter turned tail-first and fired its two OMS engines for a few minutes. The deorbit burn was about 90-100 m/s (approximate), enough to lower perigee into the atmosphere. Then the orbiter turned to put its belly forward and tilted the nose up for entry.\n\nFrom the burn to landing is around an hour. Unlike a capsule, the orbiter is a glider: after the OMS shut down, no engine would fire again. It had one landing, and the energy needed had to be dissipated by drag and steering.\n\nThe landing runway was chosen in advance, with alternatives at Edwards, White Sands and other sites, depending on weather.",
    formulas: [
      { label: "Δv to lower perigee", expr: "Δv ≈ v_c · (1 − √(2 r_p / (r + r_p)))" },
    ],
    facts: [
      "The deorbit burn was about 90-100 m/s (approximate)",
      "The orbiter had no engine power for landing: it glided",
    ],
    watch: ["speed", "alt", "perigee", "fuel"],
  },
  {
    id: "launch:step-shuttle-glide",
    group: "shuttle",
    title: "Shuttle entry and glide",
    clock: "Entry interface (about 122 km)",
    summary: "A nose-high glide at about 40° angle of attack with S-turns to bleed off 30 MJ/kg of energy.",
    explain:
      "Entry interface was at about 122 km altitude and 7.4 km/s. The orbiter flew with its nose about 40° above the flight path, so the flat belly met the air at a steep angle. This created a strong shock standing off the underside, which kept the heating spread out and limited peak temperatures to about 1,500 °C on the underside (approximate). The orbiter's lift-to-drag ratio was about 1 at hypersonic speeds and about 4.5 at subsonic speeds.\n\nTo control energy, the orbiter banked left and right. Rolling the lift vector away from vertical reduces the vertical lift component, steepening the descent and increasing drag. Bank reversals (S-turns) lengthened the flight path to waste excess energy, without using engines.\n\nThe Terminal Area Energy Management (TAEM) phase began at about 25 km, near Mach 2.5, where the orbiter lined up with the runway using a heading alignment cone (HAC) turn. The final glide slope was steep, about 19-20°, roughly seven times steeper than an airliner's 3°.",
    formulas: [
      { label: "Glide ratio", expr: "L/D = 1 / tan(γ)", note: "Steady glide at flight-path angle γ. Subsonic L/D about 4.5 gives about 12.5°; with speed brakes and gear the final slope was steeper." },
      { label: "Energy per unit mass", expr: "E = v²/2 + g · h", note: "All of it, about 30 MJ/kg from orbital speed, must be dissipated by drag." },
    ],
    facts: [
      "Entry interface about 122 km at about 7.4 km/s (approximate)",
      "Final glide slope about 19-20 degrees (approximate)",
      "The orbiter was an unpowered glider during landing",
    ],
    watch: ["alt", "speed", "mach", "g", "q"],
  },
  {
    id: "launch:step-shuttle-landing",
    group: "shuttle",
    title: "Flare, gear and touchdown",
    clock: "Landing",
    summary: "Gear down at about 90 m, touchdown at about 343 km/h, then drag chute and braking.",
    explain:
      "Near the runway the commander pulled up in a flare to reduce the steep descent angle to about 1.5° and to cut the sink rate. The landing gear was lowered when the orbiter was about 90 m above the ground, a few seconds before touchdown, because once down the drag is higher and the glide gets steeper.\n\nTouchdown speed was about 343 km/h (about 213 mph), much higher than an airliner. The drag chute deployed after the main gear touched, then the nose gear came down and the wheels braked to a stop on runways at KSC's Shuttle Landing Facility (about 4.5 km long) or Edwards Air Force Base.\n\nThere is only one landing attempt: with no engines there is no go-around.",
    facts: [
      "Touchdown at about 343 km/h (about 213 mph)",
      "Gear lowered at about 90 m altitude (approximate)",
      "No go-around: the orbiter had no landing engines",
    ],
    watch: ["alt", "vspeed", "speed"],
  },
];

export const STEP_BY_ID: Record<string, TimelineStep> = Object.fromEntries(STEPS.map((s) => [s.id, s]));
