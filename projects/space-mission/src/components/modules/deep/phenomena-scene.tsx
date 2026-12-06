import { useEffect, useRef, useState } from "react";
import { PHENOMENA, phenomenonById, type PhenomenonId } from "@/modules/deep/data/phenomena";
import { KEY_FRAME, LOOP_SECONDS, drawPhenomenon } from "@/modules/deep/draw/phenomena-draw";
import { drawStarfield, makeStarfield } from "@/modules/deep/draw/primitives";
import { useCanvasLoop, usePrefersReducedMotion } from "./use-canvas";
import { Btn, Chip, ChipRow, Note, SceneShell, Slider } from "./ui";

const stars = makeStarfield(130, 41);

export default function PhenomenaScene({ onExit }: { onExit: () => void }) {
  const reduced = usePrefersReducedMotion();
  const [id, setId] = useState<PhenomenonId>("nova");
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [u, setU] = useState(0);
  const ph = phenomenonById(id);
  const uRef = useRef(0);
  const restart = useRef(true);
  const playRef = useRef(playing);
  playRef.current = playing;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const lastUi = useRef(0);

  // Reduced motion: start paused on a representative frame (the user can still press Play).
  useEffect(() => {
    if (reduced) {
      setPlaying(false);
      uRef.current = KEY_FRAME[id];
      setU(KEY_FRAME[id]);
    }
  }, [reduced]); // eslint-disable-line react-hooks/exhaustive-deps

  const select = (next: PhenomenonId) => {
    setId(next);
    restart.current = true;
    uRef.current = reduced ? KEY_FRAME[next] : 0;
    setU(uRef.current);
    if (reduced) setPlaying(false);
  };

  const { canvasRef } = useCanvasLoop((ctx, w, h, t, dt) => {
    ctx.fillStyle = "#05070a";
    ctx.fillRect(0, 0, w, h);
    drawStarfield(ctx, w, h, stars);
    if (playRef.current) {
      uRef.current = (uRef.current + (dt * speedRef.current) / LOOP_SECONDS) % 1;
      if (t - lastUi.current > 0.1) {
        lastUi.current = t;
        setU(uRef.current);
      }
    }
    drawPhenomenon(id, { ctx, w, h, u: uRef.current, t, dt, restart: restart.current });
    restart.current = false;
  });

  return (
    <SceneShell title="Phenomena Theatre" subtitle={`${ph.title}: ${ph.tagline}`} onExit={onExit}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <ChipRow>
          {PHENOMENA.map((p) => (
            <Chip key={p.id} active={p.id === id} onClick={() => select(p.id)}>{p.title}</Chip>
          ))}
        </ChipRow>
        <canvas ref={canvasRef} className="min-h-0 w-full flex-1 touch-none" role="img" aria-label={`${ph.title}: ${ph.tagline}. Animated illustration.`} />
        <div className="flex shrink-0 flex-wrap items-end gap-x-4 gap-y-1 border-t border-border bg-surface px-3 py-2">
          <Btn onClick={() => setPlaying(!playing)}>{playing ? "Pause" : "Play"}</Btn>
          <div className="min-w-32 flex-1">
            <Slider
              label="Time"
              value={u}
              min={0}
              max={0.999}
              step={0.001}
              onChange={(v) => {
                uRef.current = v;
                setU(v);
              }}
              format={(v) => `${Math.round(v * 100)}%`}
            />
          </div>
          <div className="w-28">
            <Slider label="Speed" value={speed} min={0.25} max={2} step={0.25} onChange={setSpeed} format={(v) => `${v}×`} />
          </div>
        </div>
      </div>
      <aside className="max-h-[42%] shrink-0 space-y-2 overflow-y-auto border-t border-border bg-surface p-3 md:max-h-none md:w-[22rem] md:border-l md:border-t-0">
        <h3 className="text-base font-semibold">{ph.title}</h3>
        <p className="text-xs text-muted">Real timescale: {ph.scale}</p>
        <p className="text-xs leading-snug">{ph.what}</p>
        <ul className="list-disc space-y-1 pl-4 text-xs leading-snug">
          {ph.numbers.map((n) => <li key={n}>{n}</li>)}
        </ul>
        <div>
          <p className="text-xs font-medium">Real examples</p>
          <ul className="list-disc space-y-1 pl-4 text-xs leading-snug text-muted">
            {ph.examples.map((n) => <li key={n}>{n}</li>)}
          </ul>
        </div>
        <Note tone="warn">Exaggerated for visibility: {ph.exaggerated}</Note>
        <p className="text-[10px] text-muted">Illustrations are schematic, with times compressed and sizes enlarged. Figures as of Nov 2026, approximate. All brightness changes are smooth ramps (no strobing).</p>
      </aside>
    </SceneShell>
  );
}
