# Journeys: science and scope

These are **approximate teaching journeys**, not current launch windows or real
mission predictions. Initial orbital phases are chosen for the activity, not
read from a live ephemeris. Every flight lasts 16 active, visible seconds in the
app; the displayed days come from the physical transfer calculation.

## Model

- A two-body Hohmann half-ellipse joins circular, coplanar departure and target
  orbits. The transfer uses `a = (r1 + r2) / 2`,
  `e = |r2 - r1| / (r1 + r2)`, and `T = π sqrt(a³ / μ)`.
- Planet trips begin on Earth's 1 AU solar orbit. Venus departs at aphelion;
  the outer planets depart at perihelion. Earth's escape, launch from the
  ground, target gravity, landing, and gravity assists are not included.
- The Moon trip begins 300 km above Earth's equatorial radius (6,378.137 km),
  with a target orbit radius of 384,400 km and a 27.32 day lunar period.
- The two ideal speed changes shown are departure and matching the circular
  target radius about the **central body**. They are not a complete rocket
  budget or lunar/planet orbit insertion calculation.
- Kepler's equation advances the craft in transfer time. The picture compresses
  radial distances only; directions remain exact within this circular model.
  Body sizes are enlarged for visibility.
- The activity accepts an angular miss below 8°. This deliberately generous
  allowance is for play, not a realistic gravitational capture radius. Ratings
  are 3 stars below 2°, 2 below 5°, and 1 below 8°.

## Primary references

- NASA JPL, *Mission Planning Guide, Chapter 7: Orbital Mechanics*, Hohmann
  transfer derivation and assumptions:
  <https://spsweb.fltops.jpl.nasa.gov/portaldataops/mpg/MPG_Docs/MPG%20Book/Release/Chapter7-OrbitalMechanics.pdf>
- NASA, planetary fact sheets (rounded mean orbital distances):
  <https://nssdc.gsfc.nasa.gov/planetary/factsheet/>
- Constants agree with the existing `src/modules/orbit/constants.ts`: IAU
  nominal AU, solar gravitational parameter, and IERS Earth values. Moon's
  observed period is the rounded 27.32 days specified for this activity.
- NASA Moon facts: <https://science.nasa.gov/moon/facts/>
- NASA Venus facts: <https://science.nasa.gov/venus/venus-facts/>
- NASA Mars facts: <https://science.nasa.gov/mars/facts/>
- NASA Jupiter facts: <https://science.nasa.gov/jupiter/jupiter-facts/>
- NASA Saturn facts: <https://science.nasa.gov/saturn/facts/>
- NASA Uranus facts: <https://science.nasa.gov/uranus/facts/>
- NASA Neptune facts: <https://science.nasa.gov/neptune/neptune-facts/>

The NASA fact pages were checked on 6 December 2026. Descriptions are short
paraphrases. The numbers and model are intentionally labelled approximate.
