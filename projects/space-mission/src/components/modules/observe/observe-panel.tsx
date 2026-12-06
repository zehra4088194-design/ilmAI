import { useState } from "react";
import {
  C_KMS, diffractionLimitRad, distanceLowZ, fmt, fmtDistance, hubbleVelocity, parallaxToPc, radToArcsec, tempFromPeak, transitDepth, velocityFromZ, wienPeak, R_EARTH, R_SUN,
} from "@/modules/observe/physics";
import { Card, NumField, Stat } from "./ui";

/** Side-drawer quick calculators for the formulas behind the observe scene. */
export default function ObservePanel({ onClose }: { onClose: () => void }) {
  const [T, setT] = useState(5772);
  const [lamNm, setLamNm] = useState(500);
  const [pMas, setPMas] = useState(100);
  const [z, setZ] = useState(0.02);
  const [H0, setH0] = useState(70);
  const [lamUm, setLamUm] = useState(0.55);
  const [dM, setDM] = useState(2.4);
  const [rp, setRp] = useState(1);
  return (
    <div className="flex flex-col gap-3 text-fg">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-base font-semibold">Observer's toolkit</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-2">✕</button>
      </div>
      <Card title="Wien: temperature ↔ peak wavelength">
        <div className="grid grid-cols-2 gap-2">
          <NumField label="Temperature" unit="K" value={T} onChange={setT} />
          <NumField label="Peak wavelength" unit="nm" value={lamNm} onChange={setLamNm} />
          <Stat label="Peak at" value={T > 0 ? `${fmt(wienPeak(T) * 1e9)} nm` : "—"} />
          <Stat label="Temperature" value={lamNm > 0 ? `${fmt(tempFromPeak(lamNm * 1e-9))} K` : "—"} />
        </div>
      </Card>
      <Card title="Parallax → distance">
        <div className="grid grid-cols-2 gap-2">
          <NumField label="Parallax" unit="mas" value={pMas} onChange={setPMas} />
          <Stat label="Distance" value={pMas > 0 ? fmtDistance(parallaxToPc(pMas / 1000)) : "—"} />
        </div>
      </Card>
      <Card title="Redshift → speed and Hubble distance">
        <div className="grid grid-cols-2 gap-2">
          <NumField label="Redshift z" value={z} onChange={setZ} />
          <NumField label="H0" unit="km/s/Mpc" value={H0} onChange={setH0} />
          <Stat label="Speed (SR Doppler)" value={`${fmt(velocityFromZ(z) / 1000, 4)} km/s`} hint={`${fmt(velocityFromZ(z) / 1000 / C_KMS, 3)} c`} />
          <Stat label="Distance c·z/H0" value={z < 0.1 ? `${fmt(distanceLowZ(z, H0))} Mpc` : "use Redshift tab (z not small)"} hint={`check: v = H0·d = ${fmt(hubbleVelocity(distanceLowZ(z, H0), H0), 4)} km/s`} />
        </div>
      </Card>
      <Card title="Diffraction limit">
        <div className="grid grid-cols-2 gap-2">
          <NumField label="Wavelength" unit="µm" value={lamUm} onChange={setLamUm} />
          <NumField label="Aperture / baseline" unit="m" value={dM} onChange={setDM} />
          <Stat label="1.22 λ/D" value={lamUm > 0 && dM > 0 ? `${fmt(radToArcsec(diffractionLimitRad(lamUm * 1e-6, dM)))} arcsec` : "—"} />
        </div>
      </Card>
      <Card title="Transit depth (Sun-like star)">
        <div className="grid grid-cols-2 gap-2">
          <NumField label="Planet radius" unit="R⊕" value={rp} onChange={setRp} />
          <Stat label="Dip" value={rp > 0 ? `${fmt(transitDepth(rp * R_EARTH, R_SUN) * 100, 3)} %` : "—"} />
        </div>
      </Card>
      <p className="text-xs text-muted">Open Explore → How we know for the full interactive scene and missions.</p>
    </div>
  );
}
