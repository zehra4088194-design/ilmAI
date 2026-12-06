import type { CodexEntry } from "../types";

/** Concepts behind the polish layer. Figures are well-established; "about" marks rounded values. */
export const CODEX: CodexEntry[] = [
  {
    id: "polish:sonification",
    title: "Sonification: why space sounds are made up",
    category: "Physics",
    body: "Sound is a pressure wave and needs a medium to travel through. Interstellar space is an almost perfect vacuum, so sound does not cross it. The soundtrack here is generated live as art. Real 'space sounds' you may have heard are sonifications: telescope or spacecraft data (radio waves, plasma density, X-ray brightness) mapped to pitch and volume, or recordings of electromagnetic waves shifted into the audible range.",
    facts: ["Sound cannot propagate in a vacuum.", "Spacecraft such as Voyager recorded plasma waves as radio data, not as air sound.", "Sonification maps data to pitch, volume or timbre."],
  },
  {
    id: "polish:twinkling",
    title: "Why stars twinkle (and why they would not in space)",
    category: "Observation",
    body: "Stars twinkle because their light passes through turbulent pockets of air of different density, which bend it by tiny, changing amounts. This is called scintillation. Seen from space, with no atmosphere in the way, stars shine steadily. Planets usually twinkle less than stars because they appear as small discs rather than points, so the wobble averages out. The twinkling layer in Apsis is a cosmetic choice and can be switched off.",
    facts: ["Cause: refraction in Earth's turbulent atmosphere.", "Astronauts see steady, non-twinkling stars.", "Planets twinkle less because they are extended discs."],
  },
  {
    id: "polish:parallax",
    title: "Parallax",
    category: "Physics",
    body: "Parallax is the apparent shift of a nearer object against a farther background when your viewpoint moves. The star layers in the backdrop drift at different speeds to give depth. Astronomers use the same effect to measure distance: as Earth orbits the Sun, nearby stars shift slightly against distant ones. Friedrich Bessel made the first accepted stellar parallax measurement, for the star 61 Cygni, in 1838. One parsec is the distance at which a star shows a parallax of one arcsecond, about 3.26 light-years.",
    facts: ["First stellar parallax: Bessel, 61 Cygni, 1838.", "1 parsec is about 3.26 light-years.", "The backdrop is a visual effect, not real star positions."],
  },
  {
    id: "polish:nebulae",
    title: "Nebulae",
    category: "Galaxies",
    body: "A nebula is a cloud of gas and dust in space. Emission nebulae glow because nearby hot stars ionise their gas, as in the Orion Nebula, about 1,300 light-years away. Reflection nebulae shine by scattering starlight. Dark nebulae are dense dust clouds that block the light behind them, like the Horsehead. Planetary nebulae are shells shed by dying Sun-like stars and have nothing to do with planets. The coloured clouds behind the sandbox are procedural noise, not real objects, and colours in real images are often assigned from filters.",
    facts: ["Emission, reflection, dark and planetary nebulae are different physical things.", "The Orion Nebula is about 1,300 light-years away.", "Many published nebula colours are false colour."],
  },
  {
    id: "polish:bloom",
    title: "Bloom and diffraction spikes",
    category: "Observation",
    body: "Stars are so far away that they are effectively points of light. The glow around them in photos and in this game comes from optics: scattering and diffraction in a lens or telescope. The spikes on bright stars in James Webb Space Telescope images come from diffraction around its hexagonal mirror segments and the struts that hold the secondary mirror, giving six bright spikes plus two fainter ones. The bloom option adds a similar soft glow so stars read clearly on a small screen.",
    facts: ["A star's glow in images is an optical effect, not its size.", "JWST images show six main spikes from its hexagonal mirror segments and support struts.", "Bloom in Apsis is cosmetic."],
  },
  {
    id: "polish:colour-vision",
    title: "Colour-vision deficiency and safe palettes",
    category: "Physics",
    body: "Roughly 1 in 12 men and 1 in 200 women have a colour-vision deficiency, most often reduced red-green discrimination (figures vary by population). The Okabe-Ito palette, proposed by Masataka Okabe and Kei Ito in 2002, is a set of colours chosen to stay distinguishable under the common forms of colour blindness. Colour-blind mode uses it for trail colours, a blue-orange nebula and the interface accent. Pairing colour with another cue such as brightness or shape helps even more.",
    facts: ["About 8% of men and 0.5% of women are affected (approximate, population-dependent).", "Okabe and Ito published their palette in 2002.", "Blue and orange stay distinct for most colour-blind viewers."],
  },
];
