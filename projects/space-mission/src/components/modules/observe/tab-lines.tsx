import { useMemo, useState } from "react";
import { ELEMENTS, EMISSION_LINES, NEBULA_ELEMENTS, LINES, absorptionSpectrum, classFromTemp, emissionSpectrum, findDips, identifyElements, lineStrength } from "@/modules/observe/spectra";
import { blackbodyRGB, fmt, rgbCss } from "@/modules/observe/physics";
import { SpectrumStrip, type Overlay } from "./spectrum-strip";
import { Btn, Card, Chip, Note, Slider } from "./ui";

type Mode = "star" | "nebula" | "lamp";

export function LinesTab() {
  const [mode, setMode] = useState<Mode>("star");
  const [logT, setLogT] = useState(Math.log10(5772));
  const [z, setZ] = useState(0);
  const [shown, setShown] = useState<Set<string>>(new Set(["H"]));
  const [found, setFound] = useState<{ el: string; hits: number }[] | null>(null);
  const T = 10 ** logT;

  const view = useMemo(() => {
    if (mode === "nebula") return emissionSpectrum(740, z);
    if (mode === "lamp") {
      // a hot dense lamp: smooth continuum, no lines
      const f = new Float32Array(740);
      for (let i = 0; i < 740; i++) f[i] = Math.min(1, ((380 + (370 * i) / 739) / 750) ** 3 * 1.1 + 0.05);
      return f;
    }
    return absorptionSpectrum(T, 740, z);
  }, [mode, T, z]);

  const list = mode === "nebula" ? EMISSION_LINES : LINES;
  const elList = mode === "nebula" ? NEBULA_ELEMENTS : ELEMENTS;
  const overlays: Overlay[] = list
    .filter((l) => shown.has(l.el))
    .map((l) => ({ line: l, color: elList.find((e) => e.id === l.el)?.color ?? "#e7e2d6" }));

  const toggle = (id: string) => {
    setFound(null);
    setShown((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };
  const identify = () => {
    if (mode === "nebula") setFound(identifyElements(findDips(view.map((v) => 1 - v), 0.3), z, 3, EMISSION_LINES));
    else setFound(identifyElements(findDips(view), z, 3));
  };

  const rgb = blackbodyRGB(T);
  const strongest = ELEMENTS.map((e) => ({ e, s: lineStrength(e.id, T) })).filter((x) => x.s > 0.15).sort((a, b) => b.s - a.s);

  return (
    <div className="flex flex-col gap-3">
      <Card title="Read the fingerprint">
        <div className="mb-2 flex flex-wrap gap-1.5">
          <Chip active={mode === "star"} onClick={() => { setMode("star"); setFound(null); setShown(new Set(["H"])); }}>Star (dark lines)</Chip>
          <Chip active={mode === "nebula"} onClick={() => { setMode("nebula"); setFound(null); setShown(new Set(["H"])); }}>Glowing gas (bright lines)</Chip>
          <Chip active={mode === "lamp"} onClick={() => { setMode("lamp"); setFound(null); }}>Hot solid (smooth)</Chip>
        </div>
        <SpectrumStrip flux={view} overlays={overlays} z={mode === "lamp" ? 0 : z} emission={mode === "nebula"} label={mode === "star" ? `${fmt(T, 4)} K · class ${classFromTemp(T)}` : undefined} />
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {mode === "star" ? <Slider label="Surface temperature" value={logT} min={Math.log10(2800)} max={Math.log10(42000)} step={0.005} onChange={(v) => { setLogT(v); setFound(null); }} format={() => `${fmt(T, 4)} K`} /> : <div />}
          {mode !== "lamp" ? <Slider label="Redshift z (lines move right)" value={z} min={-0.01} max={0.06} step={0.0005} onChange={(v) => { setZ(v); setFound(null); }} format={(v) => v.toFixed(4)} /> : null}
        </div>
        {mode === "star" ? (
          <div className="mt-2 flex items-center gap-2 text-xs text-muted">
            <span className="inline-block size-4 rounded-full" style={{ background: rgbCss(rgb) }} aria-hidden />
            Colour of this star. Strongest lines now: {strongest.length ? strongest.slice(0, 3).map((s) => s.e.label).join(", ") : "none"}.
          </div>
        ) : null}
        <Note>
          {mode === "star" && "Cool gas in a star's atmosphere absorbs light at its own wavelengths, carving dark lines into the glow from below. Line strength depends on temperature, not just abundance (simplified model)."}
          {mode === "nebula" && "A hot, thin gas cloud emits light only at specific wavelengths. Brackets like [O III] mark 'forbidden' lines that only appear at very low density. Typical of planetary nebulae and H II regions."}
          {mode === "lamp" && "A hot, dense solid or gas gives a smooth, continuous spectrum with no lines (Kirchhoff's first law)."}
        </Note>
      </Card>

      <Card title="Element identifier">
        <p className="mb-2 text-xs text-muted">Switch on an element to overlay where its lines should fall. Matching ticks to dips (or bright lines) is how astronomers identify composition. Slide z to track a shifted spectrum.</p>
        <div className="flex flex-wrap gap-1.5">
          {elList.map((e) => (
            <Chip key={e.id} active={shown.has(e.id)} color={e.color} onClick={() => toggle(e.id)}>{e.label}</Chip>
          ))}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <Btn onClick={identify} disabled={mode === "lamp"}>Auto-identify</Btn>
          {found ? (
            <span className="text-sm">
              {found.length
                ? found.map((f) => `${elList.find((e) => e.id === f.el)?.label ?? f.el} (${f.hits})`).join(", ")
                : "No lines matched. Try adjusting z."}
            </span>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
