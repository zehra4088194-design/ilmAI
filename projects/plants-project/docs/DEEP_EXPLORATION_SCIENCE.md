# Deep exploration: scientific scope and model notes

This upgrade adds material interiors, molecular specimens, neutral reference atoms, and selected atomic nuclei to the original photosynthesis explorer. It is an interactive teaching model. Camera movement is continuous within each scene; crossing a structural boundary opens another procedural model at a smaller reference scale. It is not a measured three-dimensional scan of the exact point under the pointer.

The model makes the source material explicit. A selected river can lead to water, a cell wall to cellulose, a protein to an amino-acid building block, and a mineral grain to a silicate motif. These are representative components. A complete river, tissue, protein, mineral assemblage, or living cell contains many more constituents than the displayed example.

## What the four added worlds show

| World | Representation | Main learning objective |
| --- | --- | --- |
| Inside matter (L11) | Twelve contextual specimen types: plant tissue, animal tissue, water, air, mineral, cellulose, protein, DNA, lipid, sugar, pigment, and plasma | A different material leads to an appropriate component; biological structures are not all the same |
| Molecules & bonds (L12) | Twelve selectable molecular or network examples; atoms can be selected separately | Molecules consist of atoms; composition and connectivity differ |
| Inside an atom (L13) | Thirteen selectable elements, neutral electron counts, schematic probability density, enlarged nucleus | An atom is not a solid coloured ball; electron probability differs from planetary tracks |
| Atomic nucleus (L14) | Protons and neutrons for one labelled representative isotope per element | Atomic number, mass number, isotopes, and the large difference between atomic and nuclear scales |

The four worlds add 32 bilingual quiz questions, basic and advanced fact cards, and region labels. The original ten photosynthesis scenes, missions, experiments, quizzes and learning tools remain part of the application.

## Molecular definitions

All coordinates are generated for teaching and interaction. They are not experimental coordinates, optimised conformers, or suitable inputs for computational chemistry. Atom counts and simple-molecule connectivity are checked separately from appearance.

| Selection | What is actually displayed | Important interpretation |
| --- | --- | --- |
| Water | H₂O, all three atoms; the H–O–H angle is 104.5° | Bond lengths are rescaled for presentation; real water fluctuates and interacts with neighbours. The angle agrees with NIST's experimental reference. [1] |
| Oxygen | O₂, both atoms; a double-bond convention | The ball-and-stick diagram does not show the full molecular orbital structure. |
| Nitrogen | N₂, both atoms; a triple-bond convention | The three drawn sticks are a diagram convention for bond order, not rigid rods. |
| Hydrogen molecule | H₂, both atoms | This is a molecular reference. It is not used to represent a free electron or ionised solar matter. |
| Carbon dioxide | CO₂, all three atoms; two double bonds and a linear 180° arrangement | NIST gives the corresponding linear geometry. [2] |
| Glucose | C₆H₁₂O₆, all 24 atoms with valid ordinary valences | The ring coordinates are illustrative. The visual is not a stereochemical or conformational measurement. |
| Cellulose | One C₆H₁₀O₅ repeat unit | Bonds connecting the repeat to adjacent polymer units are cut. This is not a complete isolated glucose molecule or a whole cellulose chain. |
| Protein building block | Neutral glycine, C₂H₅NO₂, all atoms | This is one amino acid, not a complete protein, active site, or a claim that a selected protein consists only of glycine. In aqueous biological conditions, protonation differs from this neutral reference. NIST and PubChem identify glycine's composition. [3] |
| DNA building block | Heavy-atom connectivity for 2′-deoxyadenosine 5′-monophosphate (dAMP); hydrogens omitted | The formula C₁₀H₁₄N₅O₆P includes the omitted hydrogens. The view is one nucleotide reference, not a whole DNA strand. RCSB/PubChem identify this nucleotide. [4] |
| Lipid | A schematic glycerophospholipid fragment with two shortened acyl tails and a phosphate/choline region | Hydrogens are omitted; a generic molecular formula is not assigned. This must not be presented as the exact composition of every lipid or plant cuticle. |
| Chlorophyll | The magnesium-containing macrocycle core | The phytol tail, side groups, and hydrogens are omitted. The core is not the complete C₅₅H₇₂O₅N₄Mg molecule. The scene caption says “core fragment.” |
| Silica | A SiO₄ tetrahedral motif | Oxygen is shared with adjoining tetrahedra in the extended network; this is not an isolated “SiO₂ molecule.” The displayed motif and bulk stoichiometry are different descriptions of the same network. |

Atom colours are identification aids. Actual isolated atoms are not coloured marbles. The same element keeps its colour in molecular views, while nucleon colours distinguish positive protons from neutral neutrons.

### Context transitions

The detailed molecule and its limitations are named on entering L12. If a specific biochemical compound does not have a dedicated geometry, the exploration graph can open an element actually present in that compound, rather than silently substituting a different complete molecule. A carbon reference from a larger carbon compound is an example of this rule.

The selected atom scene is always labelled **neutral atom**. Following potassium ions, a magnesium coordination site, an oxygen-containing network or an ionised plasma into L13 does not claim that the preceding bonded or ionic species has the electron distribution of an isolated neutral atom. Bonding and ionisation change electronic structure. The neutral state is a consistent reference for comparison. [5]

## Material interiors

- **Plant and animal tissue:** the new plant cutaway has a wall, a membrane, aqueous interior, proteins, and a cell nucleus; the animal version has no cellulose wall. The new generic plant cutaway does not assume every plant cell contains chloroplasts. The existing photosynthetic-cell and chloroplast scenes remain available on their relevant branches.
- **Water:** molecular neighbourhoods are generated procedurally. Motion illustrates rearrangement, not a molecular-dynamics simulation or a measured diffusion rate.
- **Air:** blue nitrogen pairs and pink oxygen pairs have separate exploration targets. The small illustrated sample is not an exact measurement of atmospheric composition or pressure, and trace gases are omitted from the neighbourhood drawing.
- **Minerals:** the scene combines a stylised grain/cutaway with an enlarged network motif. It does not identify an actual soil sample or reproduce a crystallographic unit cell.
- **Cellulose, proteins, DNA and lipids:** fibres, folds, helices and bilayers explain the type of organisation. Their geometry is not the molecular structure of a particular experimentally resolved protein, DNA sequence, or membrane.
- **Sugars and pigments:** the scene introduces an explicitly named representative building block or core, not every compound present in a storage tissue or pigment complex.
- **Plasma:** the illustrative sample distinguishes positively charged hydrogen ions from free electrons. A free electron is informational and has no “atom inside” route. Selecting an ion can open a labelled neutral hydrogen comparison. It is not a simulation of solar fusion, a complete solar mixture, or a measured ionisation equilibrium. [5]

A cell nucleus and an atomic nucleus are deliberately named separately. The former contains genetic material at a biological scale; the latter is the tiny central part of an individual atom.

## Atomic and nuclear models

### Electron cloud

The cloud is a deterministic set of spatial probability samples. Its dots are **not individual electrons**. A high quality setting displays more samples without changing the atom's actual electron count. The number displayed in the counter and shell list comes from the element catalogue.

Radial sampling gives a schematic shell-dependent density. It is not a numerical solution of the many-electron Schrödinger equation, and it does not reproduce exact p/d orbital lobes, nodes, molecular orbitals, excited states, or electron correlation. There are no drawn planetary electron tracks. The model is intended to communicate probability and relative inner/outer electron regions. DOE's electron explanation is the reference for this distinction. [5]

The nucleus is enlarged independently so it can be seen and selected. The relative sizes of the cloud, visible nucleon spheres and nucleus are not physically literal in the atomic view. The actual nucleus is vastly smaller than the atom. [6]

### Elements and isotopes

The available neutral element references are H, He, C, N, O, P, S, Mg, Si, K, Ca, Mn and Fe. The chosen isotope mass numbers are 1, 4, 12, 14, 16, 31, 32, 24, 28, 39, 40, 55 and 56, respectively. These are representative common isotopes, not weighted average atomic masses. NIST's isotope tables distinguish isotope masses, abundances, and standard atomic weights. [7]

For every selected isotope:

```text
atomic number Z = number of protons
mass number A = protons + neutrons
neutron number N = A − Z
neutral electron count = Z
```

Hydrogen-1 has one proton and no neutrons. The visible-neutron choice is hidden for this reference. Changing isotope would change neutron count without changing the element, but this version selects one isotope per element rather than providing a full isotope simulator.

### Nucleon arrangement and deepest scope

The nucleus uses a compact packing of coloured spheres to make the selected numbers of protons and neutrons countable. Their positions are illustrative. Real nuclei are quantum systems, not fixed stacks of solid balls. The faint connections are a visual guide to binding, not chemical sticks or a model of a physical force field. The nuclear cards distinguish electric repulsion between protons from binding by the residual strong interaction. [6]

The deepest interactive world is the nucleus. Information cards explain that protons and neutrons have quark and gluon substructure, but there is no rendered quark-level scene. A proton's uud and a neutron's udd valence-quark descriptions do not exhaust the internal dynamics of a nucleon. [8]

### Reference scales and radii

The ruler identifies orders of magnitude, not a calibrated microscope field of view. L11's reference scale changes with the selected material. Biological cells, molecular structures, atoms and nuclei are separately framed to remain usable on a phone. Some parts are deliberately exaggerated or separated to remain selectable.

The catalogue's `radiusPm` values are representative covalent radii associated with the Cordero et al. compilation, not hard physical boundaries of isolated atoms. Covalent, van der Waals, ionic and electron-density radii are different conventions. The rendered ball radii are adjusted for legibility and do not directly encode those catalogue numbers. [9]

## Navigation promises and truthful limits

Every exposed physical specimen should have an appropriate path to a molecular component or constituent element, followed by that element's neutral reference atom and nucleus. Arbitrary camera positions remain freely zoomable without forcing the next numerical lesson.

Signals, force/energy diagrams, probability-cloud annotations, free electrons and the terminal nuclear detail do not acquire invented “smaller atom interiors.” Those choices remain inspectable, with camera movement and explanatory cards. Empty background does not secretly stand for a random material.

This distinction preserves the intended freedom to explore while avoiding false statements such as a photon being made of atoms, every tissue being a mesophyll cell, or a free electron containing a hydrogen atom.

## Sources

Sources consulted 6 December 2026. The application uses procedural graphics; it does not download models, textures or coordinate files from these sources at runtime.

1. **NIST Computational Chemistry Comparison and Benchmark Database**, experimental water geometry: [H₂O, CAS 7732-18-5](https://cccbdb.nist.gov/listgeomexpx.asp?casno=7732185).
2. **NIST CCCBDB**, carbon dioxide Cartesian geometry and 180° angle: [CO₂ geometry](https://cccbdb.nist.gov/geom3x.asp?basis=3&casno=124389&method=66).
3. **NIST Chemistry WebBook**, [glycine](https://webbook.nist.gov/cgi/cbook.cgi?Name=glycine); **NIH PubChem**, [glycine, CID 750](https://pubchem.ncbi.nlm.nih.gov/compound/750).
4. **RCSB Protein Data Bank**, [DA ligand: 2′-deoxyadenosine 5′-monophosphate](https://www.rcsb.org/ligand/DA); **NIH PubChem**, [dAMP, CID 12599](https://pubchem.ncbi.nlm.nih.gov/compound/Deoxyadenosine-monophosphate).
5. **U.S. Department of Energy**, [DOE Explains… Electrons](https://www.energy.gov/science/doe-explainselectrons).
6. **U.S. Department of Energy**, [DOE Explains… Nuclei](https://www.energy.gov/science/doe-explainsnuclei); **Australian Radiation Protection and Nuclear Safety Agency**, [Atomic structure](https://www.arpansa.gov.au/understanding-radiation/what-is-radiation/ionising-radiation/atomic-structure).
7. **NIST Physical Measurement Laboratory**, [Atomic Weights and Isotopic Compositions for All Elements](https://physics.nist.gov/cgi-bin/Compositions/stand_alone.pl).
8. **U.S. Department of Energy**, [DOE Explains… Quarks and Gluons](https://www.energy.gov/science/doe-explainsquarks-and-gluons) and [DOE Explains… Protons](https://www.energy.gov/science/doe-explainsprotons).
9. **Cordero et al. (2008)**, *Covalent radii revisited*, Dalton Transactions, 2832–2838, [doi:10.1039/B801115J](https://pubs.rsc.org/en/content/articlelanding/2008/dt/b801115j/unauth).

## Validation

The added levels use the existing pure-data content contract and pass its strict checks for bilingual content, advanced cards, node IDs, target references and eight quizzes per world. Molecular regression tests in the main project check whole-molecule atom counts, ordinary valences and the water angle. Camera, touch, branch history and visual verification are reported separately in the main upgrade report.
