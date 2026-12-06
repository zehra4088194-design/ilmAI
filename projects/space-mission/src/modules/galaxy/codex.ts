import type { CodexEntry } from "../types.ts";

// Facts are rounded literature values (checked against GRAVITY 2020-22 papers, NRAO/VLBA and Gaia-era summaries).
// Distances to many objects are still debated; ranges are given where they matter. Values as of Nov 2026, approximate.
export const GALAXY_CODEX: CodexEntry[] = [
  {
    id: "galaxy:milky-way",
    title: "The Milky Way",
    category: "Galaxies",
    body: "Our home galaxy is a barred spiral: a bright central bulge and bar, a thin disc carrying spiral arms, and a faint, roughly spherical halo, all embedded in a much larger halo of dark matter.",
    facts: [
      "Stellar disc about 100,000 ly across (estimates up to ~150,000 ly for the faint outskirts) and only ~1,000 ly thick",
      "Roughly 100-400 billion stars; stellar mass about 5-6 × 10¹⁰ M☉",
      "Total mass including dark matter is estimated at 1-1.5 × 10¹² M☉",
      "Seen from inside, the disc looks like a band of light across the sky",
    ],
  },
  {
    id: "galaxy:barred-spiral",
    title: "Barred spiral structure",
    category: "Galaxies",
    body: "Infrared surveys show the Milky Way's inner disc has a bar of old stars. Gas funnelled along the bar feeds the centre, and the main spiral arms appear to start near the bar's ends.",
    facts: [
      "Bar roughly 25,000-30,000 ly long (estimates vary), tilted ~27° from the Sun-centre line",
      "In this scene the bar and arms co-rotate; in reality the bar probably turns faster than the spiral pattern",
      "Arm positions here are a stylised four-arm model, not a survey fit",
    ],
  },
  {
    id: "galaxy:spiral-arms",
    title: "Spiral arms",
    category: "Galaxies",
    body: "The Milky Way's arms are regions of higher star and gas density, rich in young blue stars and glowing nebulae. Radio and maser parallax surveys trace several major arms; how many are 'major' is still discussed.",
    facts: [
      "Main arms in this scene: Scutum-Centaurus, Sagittarius, Perseus, Outer",
      "The Sun is in the Orion Spur, a minor feature between the Sagittarius and Perseus arms",
      "Arm pitch angles are about 10-15°",
      "Arms are not fixed sets of stars: stars drift through them",
    ],
  },
  {
    id: "galaxy:orion-spur",
    title: "The Orion Spur (Local Arm)",
    category: "Galaxies",
    body: "A minor spur, about 3,500 ly wide and 10,000 ly long, lying between the Sagittarius and Perseus arms. The Sun, the Orion Nebula and most naked-eye stars belong to it.",
    facts: [
      "Parallax measurements show it is a real structure but probably smaller than the major arms",
      "Also called the Orion Arm or Local Arm",
    ],
  },
  {
    id: "galaxy:perseus-arm",
    title: "Perseus Arm",
    category: "Galaxies",
    body: "One of the two major arms. It lies on the far side of the Sun from the centre, roughly 6,500 ly outward from us in the direction of the constellation Perseus, and holds rich star-forming regions.",
    facts: [
      "The Crab Nebula lies on its inner edge",
      "Starts near the end of the bar in this model",
    ],
  },
  {
    id: "galaxy:scutum-centaurus-arm",
    title: "Scutum-Centaurus Arm",
    category: "Galaxies",
    body: "A major arm that leaves one end of the bar and passes inside the Sun's orbit, seen toward Scutum in one direction and Centaurus in the other.",
    facts: [
      "Hosts some of the Galaxy's most massive star-forming complexes",
      "Much of it is hidden from us by dust and the bulge",
    ],
  },
  {
    id: "galaxy:sagittarius-arm",
    title: "Sagittarius Arm",
    category: "Galaxies",
    body: "The arm just inside the Sun's orbit, seen toward Sagittarius and Carina. It contains many famous nebulae, including the Eagle and Lagoon nebulae and the Carina Nebula.",
    facts: [
      "About 4,000-5,000 ly closer to the centre than the Sun",
      "Classified as a minor arm in several recent models",
    ],
  },
  {
    id: "galaxy:outer-arm",
    title: "Outer Arm",
    category: "Galaxies",
    body: "The outermost clearly traced arm, beyond the Perseus Arm, thinning and warping toward the edge of the stellar disc.",
    facts: ["The outer disc is warped and flared, which this flat model does not show"],
  },
  {
    id: "galaxy:bulge",
    title: "Bulge and bar",
    category: "Galaxies",
    body: "A dense, boxy or peanut-shaped concentration of mostly old, reddish stars in the inner few thousand light-years, surrounding the central black hole.",
    facts: [
      "Dust hides it from visible light; infrared telescopes reveal it",
      "Contains a nuclear star cluster around Sgr A*",
    ],
  },
  {
    id: "galaxy:disc",
    title: "Thin and thick disc",
    category: "Galaxies",
    body: "Most stars orbit in a thin disc about 1,000 ly thick. An older, hotter thick disc, around three times as thick, holds fewer stars with lower heavy-element content.",
    facts: [
      "Thin disc: young and middle-aged stars, gas and dust",
      "Thick disc: older stars on more inclined orbits",
    ],
  },
  {
    id: "galaxy:halo",
    title: "Stellar halo",
    category: "Galaxies",
    body: "A sparse, roughly spherical swarm of very old stars and globular clusters surrounding the disc, including streams of stars torn from small galaxies that fell in long ago.",
    facts: [
      "Contains under 1% of the Galaxy's stars",
      "Stars here move on randomly oriented orbits",
    ],
  },
  {
    id: "galaxy:dark-matter",
    title: "Dark matter halo",
    category: "Physics",
    body: "Stars far from the centre orbit much faster than the visible matter can explain. The usual interpretation is a halo of unseen dark matter, which makes up most of the Galaxy's mass.",
    facts: [
      "Toggle it in Layers to see how the rotation curve changes",
      "The violet haze and dots here are an illustration; the real halo is invisible and smooth",
      "Dark matter is inferred from its gravity; its nature is unknown",
    ],
  },
  {
    id: "galaxy:rotation-curve",
    title: "Galactic rotation curve",
    category: "Physics",
    body: "Orbital speed against distance from the centre. With only visible matter the curve would fall off with distance, as planets' speeds do in the Solar System. Observed curves stay roughly flat at about 220-240 km/s.",
    facts: [
      "The model here is tuned to ~220 km/s at the Sun's distance",
      "The 'visible only' curve is a simple illustrative model, not a measurement",
      "Vera Rubin's work on galaxy rotation curves was central to the dark matter case",
    ],
  },
  {
    id: "galaxy:density-waves",
    title: "Density waves and star formation",
    category: "Physics",
    body: "In density-wave theory (Lin and Shu, 1960s) spiral arms are slowly moving pressure waves. Gas piling up as it enters an arm is compressed, collapses and forms stars, whose short-lived blue giants make the arms look bright.",
    facts: [
      "Stars orbit faster or slower than the pattern, so they drift through the arms",
      "HII regions glow where hot young stars ionise gas",
      "In this scene the Wave tool is a stylised ripple: HII regions and stars live far longer than in reality so you can see them",
    ],
  },
  {
    id: "galaxy:galactic-year",
    title: "The galactic year",
    category: "Physics",
    body: "The time the Sun takes to orbit the Galactic centre: about 225-250 million years. The Sun has made roughly 20 laps since it formed.",
    facts: [
      "Orbital speed about 220-240 km/s",
      "One galactic year ago, early dinosaurs were appearing",
      "This scene uses 225 Myr as the nominal value (the model gives ~220 Myr)",
    ],
  },
  {
    id: "galaxy:globular-clusters",
    title: "Globular clusters",
    category: "Stars",
    body: "Dense, ball-shaped clusters of hundreds of thousands to millions of very old stars orbiting in the halo and bulge. About 150-160 are known around the Milky Way.",
    facts: [
      "Ages around 10-13 billion years",
      "The ones in this scene are a random sample except for Omega Centauri",
    ],
  },
  {
    id: "galaxy:open-clusters",
    title: "Open clusters",
    category: "Stars",
    body: "Loose groups of a few dozen to a few thousand stars born together in the disc. Gravity binds them only weakly, so they disperse over a few hundred million years.",
    facts: [
      "Thousands are known; the Pleiades and Hyades are nearby examples",
      "The small blue dots near the arms in this scene are a random sample",
    ],
  },
  {
    id: "galaxy:hii-regions",
    title: "HII regions",
    category: "Nebulae",
    body: "Clouds of hydrogen ionised by ultraviolet light from hot young stars. Recombining electrons make them glow pink-red in hydrogen-alpha light, so they trace where stars are forming.",
    facts: [
      "Typically live only a few million years",
      "Examples: the Orion, Eagle and Carina nebulae",
    ],
  },
  {
    id: "galaxy:sun",
    title: "The Sun: you are here",
    category: "Stars",
    body: "Our star sits in the Orion Spur about 26,000 light-years from the Galactic centre, in the disc, close to the midplane. Seen from outside, it would be one dot among hundreds of billions.",
    facts: [
      "Distance to the centre: ~26,000-27,000 ly depending on the measurement (this scene uses 26,000)",
      "Orbits the centre at ~220-240 km/s, one lap per ~225 Myr",
      "Roughly 4.6 billion years old",
    ],
  },
  {
    id: "galaxy:sgr-a-star",
    title: "Sagittarius A*",
    category: "Black holes",
    body: "The supermassive black hole at the Galactic centre, with about 4.3 million times the Sun's mass. It is quiet by galactic standards, fed by a thin trickle of gas that makes it glow faintly and flare.",
    facts: [
      "Mass ≈ 4.3 million M☉; distance ≈ 8.3 kpc (about 27,000 ly)",
      "Event horizon radius ≈ 12 million km, smaller than Mercury's orbit",
      "Imaged in radio by the Event Horizon Telescope (published 2022)",
      "Glow, jets and size here are exaggerated; at this scale the real thing is invisible",
    ],
  },
  {
    id: "galaxy:s2-star",
    title: "S2: the star orbiting Sgr A*",
    category: "Stars",
    body: "S2 is a bright B-type star orbiting Sgr A* every 16.05 years on a highly elongated ellipse. Tracking it for three decades gave the black hole's mass and tested general relativity.",
    facts: [
      "Eccentricity ≈ 0.88; closest approach ≈ 120 AU (~1,400 Schwarzschild radii) at ≈ 7,700 km/s (2.6% of light speed)",
      "Last pericentre: May 2018",
      "GRAVITY detected gravitational redshift (2018) and Schwarzschild precession, ≈ 12′ per orbit (2020)",
      "Orbit shown face-on and to scale in shape; the real orbit is inclined to our line of sight. Playback: 1 s = 1 year",
    ],
  },
  {
    id: "galaxy:alpha-centauri",
    title: "Alpha Centauri",
    category: "Stars",
    body: "The nearest star system, 4.37 ly away: two Sun-like stars orbiting each other every ~80 years, plus faint red dwarf Proxima Centauri, which is slightly closer (4.24 ly) and hosts at least one planet.",
    facts: [
      "Alpha Centauri A is a G-type star like the Sun",
      "Proxima b is an Earth-mass planet in the habitable zone",
    ],
  },
  {
    id: "galaxy:sirius",
    title: "Sirius",
    category: "Stars",
    body: "The brightest star in Earth's night sky, 8.6 ly away: a white main-sequence star about twice the Sun's mass, orbited by a faint white dwarf companion, Sirius B.",
    facts: [
      "About 25 times the Sun's luminosity",
      "Sirius B was one of the first white dwarfs found",
    ],
  },
  {
    id: "galaxy:vega",
    title: "Vega",
    category: "Stars",
    body: "A blue-white star 25 ly away, about twice the Sun's mass and ~40 times as bright. It spins so fast it bulges at the equator and is surrounded by a dusty debris disc.",
    facts: [
      "Was the pole star ~12,000 years ago and will be again around 13,700 CE",
      "Long used as a reference for stellar brightness",
    ],
  },
  {
    id: "galaxy:polaris",
    title: "Polaris",
    category: "Stars",
    body: "The current North Star: a yellow supergiant Cepheid variable, several times the Sun's mass, with companions. Its distance is uncertain; about 430-450 ly is typical.",
    facts: [
      "Its brightness pulses over about four days",
      "Earth's axis precession will move the pole star on over millennia",
    ],
  },
  {
    id: "galaxy:betelgeuse",
    title: "Betelgeuse",
    category: "Stars",
    body: "A red supergiant in Orion, hundreds of times wider than the Sun, that will end as a supernova, probably within the next 100,000 years. Its distance is hard to pin down, with estimates of roughly 530-725 ly.",
    facts: [
      "Mass roughly 15-20 M☉",
      "Dimmed sharply in 2019-2020, the 'Great Dimming'",
      "Too bright for Gaia to measure well",
    ],
  },
  {
    id: "galaxy:pleiades",
    title: "The Pleiades",
    category: "Clusters",
    body: "A nearby open cluster about 444 ly away, with hundreds of hot blue stars (the 'Seven Sisters' are the brightest) wrapped in dust that reflects their light blue.",
    facts: ["About 100 million years old", "Will disperse over the next few hundred million years"],
  },
  {
    id: "galaxy:orion-nebula",
    title: "Orion Nebula (M42)",
    category: "Nebulae",
    body: "The closest large star-forming region, visible to the naked eye as the middle 'star' of Orion's sword. Radiation from the four hot Trapezium stars makes the gas glow, and the cloud is still forming stars.",
    facts: [
      "Distance ≈ 1,300 ly (recent measurements 1,260-1,350 ly)",
      "About 24 ly across; the cluster is only a few million years old",
      "Part of the Orion Spur, near the Sun's own arm",
    ],
  },
  {
    id: "galaxy:crab-nebula",
    title: "Crab Nebula (M1)",
    category: "Nebulae",
    body: "The remnant of a supernova that astronomers in China, Japan and elsewhere recorded in 1054 CE. At its heart is a pulsar, a neutron star spinning about 30 times a second.",
    facts: [
      "Distance ≈ 6,500 ly (about 2 kpc)",
      "About 11 ly across, expanding at ~1,500 km/s",
      "Powered by the pulsar's wind",
    ],
  },
  {
    id: "galaxy:pillars-of-creation",
    title: "Pillars of Creation",
    category: "Nebulae",
    body: "Towers of gas and dust in the Eagle Nebula (M16), where stars are being born inside the tips. Famous from Hubble's 1995 image and revisited in infrared by JWST in 2022.",
    facts: [
      "Distance ≈ 6,500-7,000 ly in the Sagittarius arm (estimates vary)",
      "The tallest pillar is roughly 4-5 ly high",
      "Erosion by nearby stars' radiation is shaping the pillars",
    ],
  },
  {
    id: "galaxy:eta-carinae",
    title: "Eta Carinae",
    category: "Stars",
    body: "A massive binary system, one star over 90 times the Sun's mass, in the Carina Nebula. It erupted in the 1840s, briefly becoming the second-brightest star in the sky, and will end as a supernova.",
    facts: [
      "Distance ≈ 7,500 ly",
      "Orbital period ≈ 5.5 years",
      "Surrounded by the Homunculus Nebula it ejected",
    ],
  },
  {
    id: "galaxy:cygnus-x-1",
    title: "Cygnus X-1",
    category: "Black holes",
    body: "A bright X-ray source: a black hole of about 21 Suns pulling gas from a blue supergiant companion. It was among the first objects widely accepted as a black hole.",
    facts: [
      "Distance ≈ 7,200 ly (2.2 kpc, from radio parallax)",
      "Gas swirls into a hot accretion disc before falling in",
    ],
  },
  {
    id: "galaxy:omega-centauri",
    title: "Omega Centauri",
    category: "Clusters",
    body: "The largest and most massive globular cluster of the Milky Way, with around 10 million stars. Its stars span multiple generations, so it may be the stripped core of a dwarf galaxy.",
    facts: [
      "Distance ≈ 17,000 ly",
      "A 2024 study found evidence for a black hole of at least ~8,000 M☉ at its centre",
      "Visible to the naked eye in the southern sky",
    ],
  },
  {
    id: "galaxy:lmc",
    title: "Large Magellanic Cloud",
    category: "Galaxies",
    body: "The Milky Way's largest satellite galaxy, about 160,000 ly away. It is forming stars vigorously and hosts the Tarantula Nebula and the site of SN 1987A.",
    facts: [
      "About 14,000 ly across; roughly 10 billion M☉",
      "Probably on its first pass by the Milky Way",
      "Position and size in this scene are approximate",
    ],
  },
  {
    id: "galaxy:smc",
    title: "Small Magellanic Cloud",
    category: "Galaxies",
    body: "A dwarf irregular galaxy about 200,000 ly away, orbiting with the LMC. Tides from the Milky Way and the LMC have pulled gas into the Magellanic Stream.",
    facts: [
      "About 7,000 ly across, a few billion solar masses",
      "Stretched along our line of sight",
    ],
  },
];
export const codexById = (id: string) => GALAXY_CODEX.find((c) => c.id === id);
