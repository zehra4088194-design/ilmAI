import { useState, useSyncExternalStore } from "react";
import { X } from "lucide-react";
import { getAudioSnapshot, getAudioEngine, play, subscribeAudio, unlockAudio, type EventName } from "@/modules/polish/audio";
import { createHaptics } from "@/modules/polish/haptics";
import { NEBULA } from "@/modules/polish/palettes";
import { DEFAULTS, FONT_SCALE_MAX, FONT_SCALE_MIN, PALETTES, resetSettings, updateSettings, type Palette, type QualitySetting, type TrailStyle } from "@/modules/polish/settings";
import { shortcutsStore, startTutorial, statsStore } from "@/modules/polish/ui-store";
import { ActionButton, Note, Section, Segmented, SliderRow, Switch, useSettings, useStore } from "./controls";

type Tab = "sky" | "sound" | "access" | "perf" | "help";
const TABS: Array<{ id: Tab; label: string }> = [
  { id: "sky", label: "Sky" },
  { id: "sound", label: "Sound" },
  { id: "access", label: "Access" },
  { id: "perf", label: "Perf" },
  { id: "help", label: "Help" },
];

const TRAILS: Array<{ id: TrailStyle; label: string }> = [
  { id: "classic", label: "Classic" },
  { id: "glow", label: "Glow" },
  { id: "comet", label: "Comet" },
  { id: "dotted", label: "Dotted" },
  { id: "speed", label: "Speed" },
];

const rgb = (c: number[]) => `rgb(${c[0]},${c[1]},${c[2]})`;

export function LookPanel({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("sky");
  return (
    <div className="flex min-h-full flex-col">
      <div className="mb-2 flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-semibold text-fg">Look</h2>
          <p className="text-xs text-muted">Sky, sound, access and performance</p>
        </div>
        <button type="button" aria-label="Close Look panel" onClick={onClose} className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted hover:text-fg">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <div className="chip-row mb-3" role="tablist" aria-label="Look sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`min-h-11 min-w-11 shrink-0 rounded-lg px-3 text-sm font-medium transition-colors ${tab === t.id ? "bg-surface-2 text-primary" : "text-muted hover:text-fg"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "sky" ? <SkyTab /> : null}
      {tab === "sound" ? <SoundTab /> : null}
      {tab === "access" ? <AccessTab /> : null}
      {tab === "perf" ? <PerfTab /> : null}
      {tab === "help" ? <HelpTab onClose={onClose} /> : null}
    </div>
  );
}

function SkyTab() {
  const s = useSettings();
  return (
    <>
      <Section title="Backdrop">
        <Switch label="Nebula" hint="Layered noise clouds behind the field" checked={s.nebula} onChange={(v) => updateSettings({ nebula: v })} />
        <div role="radiogroup" aria-label="Nebula palette" className="grid grid-cols-5 gap-1.5">
          {PALETTES.map((p: Palette) => {
            const n = NEBULA[p];
            const on = s.palette === p;
            return (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={n.label}
                title={n.label}
                onClick={() => updateSettings({ palette: p })}
                className={`h-11 rounded-lg border-2 transition-colors ${on ? "border-primary" : "border-border hover:border-primary/40"}`}
                style={{ background: `linear-gradient(135deg, ${rgb(n.base)} 0%, ${rgb(n.clouds[0])} 45%, ${rgb(n.clouds[1])} 75%, ${rgb(n.clouds[2])} 100%)` }}
              />
            );
          })}
        </div>
        {s.colorMode === "cvd" ? <Note>Colour-safe mode uses a blue/orange nebula regardless of palette.</Note> : null}
        <Switch label="Parallax stars" hint="Three star layers drift at different depths" checked={s.parallax} onChange={(v) => updateSettings({ parallax: v })} />
        <Switch label="Twinkling" hint="Real stars only twinkle seen through an atmosphere" checked={s.twinkle} onChange={(v) => updateSettings({ twinkle: v })} />
      </Section>
      <Section title="Light and film">
        <Switch label="Star bloom" hint="Soft glow around stars and remnants" checked={s.bloom} onChange={(v) => updateSettings({ bloom: v })} />
        <Switch label="Film grain" hint="Fine animated noise (High quality only)" checked={s.grain} onChange={(v) => updateSettings({ grain: v })} />
        <Switch label="Extra vignette" hint="Darker corners" checked={s.vignette} onChange={(v) => updateSettings({ vignette: v })} />
      </Section>
      <Section title="Orbit trail style">
        <Segmented label="Trail style" value={s.trailStyle} options={TRAILS} onChange={(v) => updateSettings({ trailStyle: v })} />
        <Note>Styles are drawn over the sandbox trail. Press T to hide the base trail. Speed colours slow to fast.</Note>
      </Section>
      <Note>
        The nebula, extra stars and glow are decorative and are not a map of the real sky. Bloom is an optical effect added for visibility: stars are
        points of light, not discs.
      </Note>
    </>
  );
}

const SCALES: Array<{ id: string; label: string }> = [
  { id: "sandbox", label: "Sandbox" },
  { id: "solar", label: "Solar" },
  { id: "stellar", label: "Stellar" },
  { id: "galaxy", label: "Galaxy" },
  { id: "universe", label: "Universe" },
  { id: "blackhole", label: "Black hole" },
];
const EVENTS: Array<{ id: EventName; label: string }> = [
  { id: "discovery", label: "Discovery" },
  { id: "missionComplete", label: "Mission complete" },
  { id: "supernova", label: "Star death" },
  { id: "blackHole", label: "Black hole" },
];

function SoundTab() {
  const s = useSettings();
  const audio = useSyncExternalStore(subscribeAudio, getAudioSnapshot, getAudioSnapshot);
  const engine = getAudioEngine();
  const preview = (id: EventName) => {
    unlockAudio();
    play(id, 1);
  };
  return (
    <>
      <Section title="Volume">
        <SliderRow label="Master" value={s.volume} min={0} max={1} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => engine.setVolume(v)} />
        <Switch label="Mute" hint="Applies to the ambient soundtrack and chimes from this module" checked={s.muted} onChange={(v) => engine.setMuted(v)} />
        <Note>
          {audio.unlocked ? (audio.running ? `Playing: ${audio.mood} mood.` : "Audio is paused.") : "Sound starts after your first tap or key press (browser rule)."} The sandbox picks its mood from what is on the field.
        </Note>
      </Section>
      <Section title="Preview a scale">
        <div className="grid grid-cols-3 gap-1.5">
          {SCALES.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => {
                unlockAudio();
                engine.setScale(sc.id);
              }}
              className={`min-h-11 rounded-lg border px-2 text-sm transition-colors ${audio.scale === sc.id ? "border-primary bg-surface-2 text-primary" : "border-border bg-surface-2 text-fg hover:border-primary/40"}`}
            >
              {sc.label}
            </button>
          ))}
        </div>
      </Section>
      <Section title="Try the sounds">
        <div className="grid grid-cols-2 gap-1.5">
          {EVENTS.map((e) => (
            <ActionButton key={e.id} onClick={() => preview(e.id)}>
              {e.label}
            </ActionButton>
          ))}
        </div>
      </Section>
      <Note>All sound is generated live with WebAudio, no audio files. Space itself is silent: sound needs a medium, so this is artistic sonification, not a recording.</Note>
    </>
  );
}

function AccessTab() {
  const s = useSettings();
  return (
    <>
      <Section title="Appearance">
        <Segmented
          label="Interface theme"
          value={s.theme}
          options={[
            { id: "dark", label: "Dark" },
            { id: "light", label: "Light" },
          ]}
          onChange={(v) => updateSettings({ theme: v })}
        />
        <Switch label="High contrast" hint="Stronger text and borders, plain black sky" checked={s.highContrast} onChange={(v) => updateSettings({ highContrast: v })} />
        <Switch label="Colour-blind safe" hint="Blue/orange accents, safe nebula, distinct trail colours" checked={s.colorMode === "cvd"} onChange={(v) => updateSettings({ colorMode: v ? "cvd" : "default" })} />
        <SliderRow label="Text size" value={s.fontScale} min={FONT_SCALE_MIN} max={FONT_SCALE_MAX} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => updateSettings({ fontScale: v })} />
      </Section>
      <Section title="Motion">
        <Switch label="Reduce motion" hint="No twinkle, grain or screen shake. Also follows your system setting." checked={s.reducedMotion} onChange={(v) => updateSettings({ reducedMotion: v })} />
      </Section>
      <Note>Colour-blind mode changes this panel's accents, the nebula and our trail styles. The colours of the worlds themselves come from the simulation and are unchanged.</Note>
    </>
  );
}

function PerfTab() {
  const s = useSettings();
  const stats = useStore(statsStore);
  const haptic = createHaptics(() => (typeof navigator !== "undefined" ? (navigator as unknown as { vibrate?: (p: number | number[]) => boolean }) : undefined));
  const supported = haptic.supported();
  return (
    <>
      <Section title="Quality">
        <Segmented<QualitySetting>
          label="Quality"
          value={s.quality}
          options={[
            { id: "auto", label: "Auto" },
            { id: "low", label: "Low" },
            { id: "med", label: "Med" },
            { id: "high", label: "High" },
          ]}
          onChange={(v) => updateSettings({ quality: v })}
        />
        <Note>
          Auto lowers detail (shorter trails, fewer star layers, no bloom) when the frame rate stays under 40 fps, and raises it again after a long stable stretch.
        </Note>
        <div className="rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm tabular-nums" role="status">
          <span className="font-semibold text-fg">{stats.fps} fps</span> <span className="text-muted">· {stats.ms.toFixed(1)} ms · {stats.tier}{s.quality === "auto" ? " (auto)" : ""}</span>
          {stats.drops > 0 ? <span className="text-muted"> · {stats.drops} change{stats.drops === 1 ? "" : "s"}</span> : null}
        </div>
        <Switch label="FPS counter on screen" hint="Shortcut: F" checked={s.showFps} onChange={(v) => updateSettings({ showFps: v })} />
      </Section>
      <Section title="Devices">
        <Switch label="Haptics" hint={supported ? "Short vibrations for launches, mergers and supernovae" : "Not available in this browser (iOS Safari has no vibration API)"} checked={s.haptics} disabled={!supported} onChange={(v) => updateSettings({ haptics: v })} />
        <Switch label="Gamepad" hint="Buttons map to the keyboard shortcuts" checked={s.gamepad} onChange={(v) => updateSettings({ gamepad: v })} />
      </Section>
    </>
  );
}

function HelpTab({ onClose }: { onClose: () => void }) {
  const s = useSettings();
  return (
    <>
      <Section title="Learn">
        <ActionButton primary onClick={() => {
          startTutorial();
          onClose();
          window.dispatchEvent(new CustomEvent("apsis:open-scene", { detail: { id: "sandbox" } }));
        }}>
          Replay the 5-step tutorial
        </ActionButton>
        <ActionButton onClick={() => shortcutsStore.set(true)}>Show controls and shortcuts (?)</ActionButton>
        <Switch label="Gesture hints" hint="A short tip after 20 s of no input, at most 3 per visit" checked={s.gestureHints} onChange={(v) => updateSettings({ gestureHints: v })} />
      </Section>
      <Section title="Reset">
        <ActionButton onClick={() => resetSettings()}>Reset Look settings to defaults</ActionButton>
        <Note>Defaults: Auto quality, dark theme, volume {Math.round(DEFAULTS.volume * 100)}%. The tutorial stays marked as seen.</Note>
      </Section>
    </>
  );
}
