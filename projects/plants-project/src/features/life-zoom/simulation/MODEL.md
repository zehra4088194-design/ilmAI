# Photosynthesis simulation model (Session 8)

`computeSim(inputs)` is a **pure, deterministic** function (no state, no randomness, no history → no hysteresis).
Everything is continuous in the inputs; the only discrete output is the `limiting` label.
Units: CO₂ exchange in µmol CO₂ m⁻² s⁻¹, PAR in µmol photons m⁻² s⁻¹, CO₂ in ppm, conductance in mol H₂O m⁻² s⁻¹.

## 1. Sun and spectrum
* `daylight(h)` = s·smoothstep(0,0.15,s), s = sin(π(h−6)/12) for 6<h<18, else 0 (sunrise 6, sunset 18).
* Leaf PAR = 2000 · (lightPct/100) · daylight(h). `lightPct` = cloud/shade/lamp fraction of full noon sun. `isNight` = daylight < 0.03.
* `spectral(λ)` – relative photosynthetic effectiveness of equal photon flux in a narrow band (white = 1):
  Gaussians at 437 nm (σ22), 415 nm (σ14, Soret shoulder), 640 nm (σ22), 675 nm (σ20) + a 0.12 floor between 400–700 nm,
  cut off at 400 and 700–730 nm, normalised so the maximum single band = 0.88. Green/yellow trough ≈ 0.1.
* Blue-light stomatal opening weight: 0.15 + 0.85·exp(−½((λ−450)/45)²).

## 2. Light response – non-rectangular hyperbola
θA² − (a+b)A + ab = 0 → A = [(a+b) − √((a+b)² − 4θab)] / 2θ.
Electron transport: J = NRH(0.3·PAR·spectral, Jmax(T), θ) with θ = 0.7 (C3, CAM), 0.8 (C4). The same function with θ→0.95–0.98 is used as a smooth minimum.

## 3. C3 (Farquhar–von Caemmerer–Berry style)
* W_c = Vcmax·Ci/(Ci+Km), W_j = J·Ci/(4Ci+8Γ*), Vc = smin(W_c, W_j).
* Γ*(T) = 42.75·e^{0.049(T−25)} ppm, Km(T) = 710·e^{0.045(T−25)} ppm.
* Photorespiratory CO₂ loss = Vc·Γ*/Ci (0.5·Vo); **net A = Vc − Vc·Γ*/Ci − Rd**.
* Photorespiration fraction = loss / gross carboxylation → rises with T (Γ*↑) and at low Ci.
* Compensation point Γ ≈ 49 ppm at 25 °C (selftest: 40–50).
* Vcmax25 = 85, Jmax25 = 150, Rd25 = 0.75.

## 4. C4 (CO₂-concentrating mechanism)
* PEPC: Vp = smin(Vpmax·Ci/(Ci+80), Vpr); Vc = smin(Vp, Vcmax, 0.2·J). Compensation ≈ 0.7 ppm (selftest: ≤5).
* Bundle-sheath CO₂ Cbs = 3Ci + 2500·Vp/Vpmax → photorespiration fraction Γ*/Cbs ≈ 1–4 %.
* Saturates at Ci ≈ 150–250 ppm; higher quantum yield than C3 above ≈ 30 °C.

## 5. CAM
* Night: PEPC fixes CO₂ into malate: A = Vpmax·Ci/(Ci+80)·(1−0.8M²) − Rd, M = malate pool (0..1) from the clock
  (fills 18→6 h with saturating exponential, empties linearly 6→18 h; continuous at both ends).
* Stomata open in the dark: nf = 1/(1+(PAR_stoma/250)³); open ≈ gW·gCO₂·gT·(0.002+0.998·nf).
* Day (phase III): Calvin cycle at internal Ci ≈ 1200 ppm, limited by light (J) and by decarboxylation supply
  S = 0.9·(night PEPC capacity at current CO₂/T/water, M = 0.4)·smoothstep(0,0.2,M). Net air exchange ≈ −Rd.
* `grossRate` = carboxylation events now (PEPC at night + RuBisCO by day); `netRate` = exchange with the air.

## 6. Temperature
fT = exp(−((T−Topt)/w)²) · 1/(1+e^{(T−Tden)/1.6}), w = wLow below Topt, wHigh above.
C3: Topt 25 (17/20), Tden 45 · C4: 35 (15/8.5), 47 · CAM: 30 (14/10), 46.
Applied to Vcmax, Jmax, Vpmax. Rd = Rd25·2^{(min(T,45)−25)/10}. Net C3 optimum ≈ 20–25 °C, C4 ≈ 35 °C, CAM ≈ 30 °C; collapse above ≈ 42–45 °C.

## 7. Water → stomata → CO₂ supply
* Stomatal openness = gWater · gLight · gCO₂ · gTemp (0..1), gs = gmax·openness.
* gWater: logistic (ABA closure) with midpoint 35 % (C3), 30 % (C4), 12 % (CAM) – normalised to 0 at 0 % and 1 at 100 %.
* gLight = g0 + (1−g0)(1−e^{−I/250}); gCO₂ = 1/(1+max(0,Ca−420)/1100); gTemp: cold sluggish, closing 37→47 °C.
* Supply: A(Ci) = (gs/1.6)(Ca − Ci). A is increasing in Ci so there is a unique root, found by 34-step bisection.
* Non-stomatal drought effect on Vcmax/Jmax: 0.55 + 0.45·smoothstep(0,40,water).

## 8. Limiting factor (Blackman)
Relative gain in carbon gain if one factor is relieved: light ×1.3 + 120 µmol, CO₂ ×1.3, temperature ±4 °C (better of the two), water +20 %.
Metric: net rate (CAM: blend of night net uptake and day Calvin flux). Normalised by max(3, |metric|).
Largest gain > 0.05 → that factor, otherwise `'none'`. History-free, so no flicker from state.

## 9. Output mapping
`grossRate`, `netRate`, `photorespirationFrac` (0..1), `stomatalOpenness` (0..1), `o2Evolution` = J_used/Jref,
`lightReactionActivity` = J_potential/Jref, `calvinTurnover` = Vc/Vref, `isNight`, `limiting`.
J_used = 4Vc+8·loss (C3, CAM) or 5Vc (C4).

## 10. Extra exports (used by the UI and labs)
`evaluate`, `limitingGains`, `sweep`, `compensationPoint`, `spectral`, `daylight`, `camPool`, `nrh`, `FULL_SUN`.
