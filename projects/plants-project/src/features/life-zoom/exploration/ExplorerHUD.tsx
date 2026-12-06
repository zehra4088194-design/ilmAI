'use client';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { getLevel, getLevels, getNode } from '../core/registry';
import { tx } from '../core/i18n';
import { useLZ } from '../core/store';
import { applyZoom, levelOverview, resetView, rig } from '../engine/rig';
import { useEngine } from '../engine/state';
import { useExp } from '../experience/store';
import { ELEMENTS, MATERIALS, MOLECULES } from './catalog';
import { chooseElement, chooseMolecule, exploreMaterial, exploreNode, inspectNode, jumpToLevel } from './navigation';
import { useExplore } from './state';
import { useMenu } from './menuState';
import { getVisibleNodes, scaleForLevel } from './selectors';
import { moleculeGeometry } from '../levels/L12-molecules/geometry';
import { EXPLORER_CSS } from './explorerStyles';
import { useLearn } from '../learning/lib/store';

export function ExplorerIcon({ name, size = 18 }: { name: 'map' | 'in' | 'out' | 'reset' | 'back' | 'arrow' | 'search' | 'close' | 'help' | 'atom'; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {name === 'map' && <><path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Z" /><path d="M9 3v16M15 5v16" /></>}
    {name === 'in' && <><path d="M5 12h14M12 5v14" /></>}
    {name === 'out' && <path d="M5 12h14" />}
    {name === 'reset' && <><path d="M3 11a9 9 0 1 1 2.5 7.2M3 4v7h7" /><path d="M12 8v4l3 2" /></>}
    {name === 'back' && <><path d="m9 5-7 7 7 7M3 12h11a6 6 0 0 1 6 6" /></>}
    {name === 'arrow' && <path d="M4 12h16m-6-6 6 6-6 6" />}
    {name === 'search' && <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>}
    {name === 'close' && <path d="m6 6 12 12M6 18 18 6" />}
    {name === 'help' && <><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 0 1 5 .5c0 2-2.5 2-2.5 4M12 17h.01" /></>}
    {name === 'atom' && <><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(55 12 12)" /><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-55 12 12)" /><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none" /></>}
  </svg>;
}

export function openExploreMap() {
  useLZ.getState().setOpenModal(null);
  useEngine.setState({ drawerOpen: false });
  useExp.getState().set({ introOpen: false, coachOpen: false });
  useLZ.getState().awardBadge('intro-seen');
  useLZ.getState().awardBadge('onboarding-seen');
  useExplore.getState().setMapOpen(false);
  useMenu.getState().openSection('explore');
}

export function ExplorerMapButton() {
  const lang = useLZ((s) => s.lang);
  const open = useMenu((s) => s.open && s.section === 'explore');
  return <button type="button" className="lze-map-button" onClick={() => open ? useMenu.getState().close() : openExploreMap()}
    aria-haspopup="dialog" aria-expanded={open} aria-controls="lz-side-menu" data-testid="explore-map-button">
    <ExplorerIcon name="map" /><span>{lang === 'ur' ? 'دریافت کریں' : 'Explore map'}</span>
  </button>;
}

function ZoomButton({ delta, label, disabled, children }: { delta: number; label: string; disabled: boolean; children: ReactNode }) {
  const repeat = useRef<ReturnType<typeof setInterval> | null>(null);
  const delay = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const stop = () => {
    if (repeat.current) clearInterval(repeat.current);
    if (delay.current) clearTimeout(delay.current);
    repeat.current = null; delay.current = null;
  };
  useEffect(() => {
    const cancel = () => { stop(); held.current = false; };
    const visibility = () => { if (document.hidden) cancel(); };
    window.addEventListener('blur', cancel);
    document.addEventListener('visibilitychange', visibility);
    return () => { cancel(); window.removeEventListener('blur', cancel); document.removeEventListener('visibilitychange', visibility); };
  }, []);
  useEffect(() => { if (disabled) { stop(); held.current = false; } }, [disabled]);
  return <button type="button" className="lze-icon-button" aria-label={label} title={label} disabled={disabled}
    onPointerDown={(e) => {
      if (e.button !== 0) return;
      held.current = false;
      e.currentTarget.setPointerCapture(e.pointerId);
      delay.current = setTimeout(() => { held.current = true; applyZoom(delta); repeat.current = setInterval(() => applyZoom(delta * 0.5), 100); }, 280);
    }}
    onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
    onClick={() => { if (!held.current) applyZoom(delta); held.current = false; }}>
    {children}
  </button>;
}

/** Only camera actions and a deliberate selection remain on the scene. Everything else lives in Menu. */
export function ExplorerDock() {
  const lang = useLZ((s) => s.lang);
  const current = useLZ((s) => s.currentLevel);
  const focused = useLZ((s) => s.focusedNode);
  const canBack = useLZ((s) => s.history.length > 0);
  const modal = useLZ((s) => s.openModal);
  const menuOpen = useMenu((s) => s.open);
  const tourOpen = useExp((s) => s.tourOpen);
  const gameActive = useLearn((s) => s.game !== null);
  const transitioning = useEngine((s) => s.transitioning);
  const material = useExplore((s) => s.material);
  const element = useExplore((s) => s.element);
  const [magnification, setMagnification] = useState(1);
  const hidden = menuOpen || !!modal || tourOpen || gameActive;
  useEffect(() => {
    if (hidden) return;
    const update = () => {
      if (document.hidden) return;
      const next = levelOverview(useLZ.getState().currentLevel).distance / Math.max(0.001, rig.curDist);
      setMagnification((prev) => Math.abs(prev - next) > 0.005 ? next : prev);
    };
    update();
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [hidden]);
  const level = getLevel(current);
  const node = focused ? getNode(focused) : undefined;
  const en = lang === 'en';
  const scale = level ? scaleForLevel(level, { ...useExplore.getState(), material, element }) : null;
  if (hidden) return null;
  return <section className={`lze-dock${node ? ' has-selection' : ''}`} aria-label={en ? 'Exploration controls' : 'دریافت کے کنٹرولز'} dir={en ? 'ltr' : 'rtl'}>
    {node && <div className="lze-selection">
      <span className="lze-selection-name" title={tx(node.label, lang)}>{tx(node.label, lang)}</span>
      <button type="button" className="lze-details-button" onClick={() => useMenu.getState().openSection('details')} aria-label={en ? `Details about ${tx(node.label, lang)}` : `${tx(node.label, lang)} کی تفصیل`}>
        {en ? 'Details' : 'تفصیل'}
      </button>
      {node.zoomTo && <button type="button" className="lze-enter-button" disabled={transitioning} onClick={() => exploreNode(node.id)} data-testid="explore-deeper">
        <span>{en ? 'Go inside' : 'اندر جائیں'}</span><ExplorerIcon name="arrow" size={16} />
      </button>}
    </div>}
    <div className="lze-compact-controls">
      <div className="lze-camera-tools" role="group" aria-label={en ? 'Camera controls' : 'کیمرا کنٹرولز'}>
        <button type="button" className="lze-icon-button" onClick={() => useLZ.getState().back()} disabled={!canBack || transitioning} aria-label={en ? 'Back to previous view' : 'پچھلے منظر پر واپس'} title={en ? 'Back to previous view' : 'پچھلے منظر پر واپس'}><ExplorerIcon name="back" /></button>
        <span className="lze-control-divider" />
        <ZoomButton delta={0.25} label={en ? 'Zoom out (hold for continuous zoom)' : 'باہر زوم کریں (دبائے رکھیں)'} disabled={transitioning}><ExplorerIcon name="out" /></ZoomButton>
        <ZoomButton delta={-0.25} label={en ? 'Zoom in (hold for continuous zoom)' : 'اندر زوم کریں (دبائے رکھیں)'} disabled={transitioning}><ExplorerIcon name="in" /></ZoomButton>
        <button type="button" className="lze-icon-button" onClick={resetView} disabled={transitioning} aria-label={en ? 'Reset camera view' : 'کیمرا واپس اپنی جگہ'} title={en ? 'Reset view · R' : 'منظر بحال کریں · R'}><ExplorerIcon name="reset" /></button>
      </div>
      <button type="button" className="lze-mini-scale" onClick={() => useMenu.getState().openSection('scene')} aria-label={en ? 'Open scene controls and model details' : 'منظر کے کنٹرولز اور ماڈل کی تفصیل کھولیں'}>
        <span dir="ltr">{scale?.label}</span>
        <small dir="ltr">{en ? 'VIEW' : 'زوم'} ×{magnification.toFixed(magnification >= 10 ? 1 : 2)}</small>
      </button>
    </div>
  </section>;
}

/** Full specimen controls are shown on demand, inside Menu → Scene. */
export function SpecimenControls() {
  const lang = useLZ((s) => s.lang);
  const current = useLZ((s) => s.currentLevel);
  const transitioning = useEngine((s) => s.transitioning);
  const material = useExplore((s) => s.material);
  const molecule = useExplore((s) => s.molecule);
  const element = useExplore((s) => s.element);
  const source = useExplore((s) => s.sourceLabel);
  const molecularModel = useMemo(() => moleculeGeometry(molecule), [molecule]);
  const en = lang === 'en';
  const atom = ELEMENTS[element];
  const reveal = (action: () => void) => { useMenu.getState().close(); action(); };
  if (!['L11', 'L12', 'L13', 'L14'].includes(current)) return null;
  const title = current === 'L13' || current === 'L14' ? tx(atom.name, lang) : current === 'L12' ? tx(molecularModel.title, lang) : tx(MATERIALS[material].label, lang);
  return <section className="lze-specimen" aria-label={en ? 'Specimen and model details' : 'نمونے اور ماڈل کی تفصیل'} dir={en ? 'ltr' : 'rtl'}>
    <div className="lze-specimen-heading"><span className="lze-eyebrow">{en ? 'CURRENT SPECIMEN' : 'موجودہ نمونہ'}</span><h3>{title}</h3>
      {source && <p>{en ? 'From' : 'ماخذ'} {tx(source, lang)}</p>}
    </div>
    {current === 'L11' && <label className="lze-selector-row">
      <span>{en ? 'Material' : 'مادہ'}</span>
      <select aria-label={en ? 'Choose material' : 'مادہ منتخب کریں'} value={material} disabled={transitioning} onChange={(e) => reveal(() => exploreMaterial(e.target.value as Parameters<typeof exploreMaterial>[0]))}>
        {Object.values(MATERIALS).map((m) => <option key={m.id} value={m.id}>{tx(m.label, lang)}</option>)}
      </select>
    </label>}
    {current === 'L12' && <label className="lze-selector-row">
      <span>{en ? 'Molecule' : 'مالیکیول'}</span>
      <select aria-label={en ? 'Choose molecule' : 'مالیکیول منتخب کریں'} value={molecule} disabled={transitioning} onChange={(e) => reveal(() => chooseMolecule(e.target.value as Parameters<typeof chooseMolecule>[0]))}>
        {Object.values(MOLECULES).map((m) => <option key={m.id} value={m.id}>{tx(m.label, lang)} · {m.formula}</option>)}
      </select>
    </label>}
    {(current === 'L13' || current === 'L14') && <>
      <label className="lze-selector-row"><span>{en ? 'Element' : 'عنصر'}</span>
        <select aria-label={en ? 'Choose element' : 'عنصر منتخب کریں'} value={element} disabled={transitioning} onChange={(e) => reveal(() => chooseElement(e.target.value as Parameters<typeof chooseElement>[0]))}>
          {Object.values(ELEMENTS).map((a) => <option key={a.symbol} value={a.symbol}>{a.symbol} · {tx(a.name, lang)}</option>)}
        </select>
      </label>
      <div className="lze-atom-counts" aria-label={en ? 'Particle counts' : 'ذرات کی تعداد'}>
        <span><b>{atom.number}</b>{en ? 'protons' : 'پروٹان'}</span>
        <span><b>{atom.massNumber - atom.number}</b>{en ? 'neutrons' : 'نیوٹران'}</span>
        {current === 'L13' && <span><b>{atom.number}</b>{en ? 'electrons' : 'الیکٹران'}</span>}
      </div>
    </>}
    <p className="lze-model-note">{current === 'L14'
      ? (en ? `Illustrative ${element}-${atom.massNumber} nucleus · nucleon positions are schematic.` : `نمائندہ ${element}-${atom.massNumber} مرکزہ · ذرات کی جگہیں خاکہ ہیں۔`)
      : current === 'L13'
        ? (en ? 'Neutral atom model · electron cloud shows probability; nucleus enlarged.' : 'غیر باردار ایٹم کا ماڈل · بادل امکان دکھاتا ہے؛ مرکزہ بڑا دکھایا گیا ہے۔')
        : current === 'L12'
          ? tx(molecularModel.note, lang)
          : (en ? 'Representative interior · choose a structure to reveal its molecules.' : 'نمائندہ اندرونی منظر · مالیکیول دیکھنے کے لیے کوئی ساخت چنیں۔')}
    </p>
  </section>;
}

type MapTab = 'here' | 'materials' | 'scales' | 'molecules' | 'atoms';

/** Browsable branching atlas. The drawer's shared search also covers every object in this atlas. */
export function ExplorerMapContent() {
  const context = useExplore();
  const lang = useLZ((s) => s.lang);
  const current = useLZ((s) => s.currentLevel);
  const plantType = useLZ((s) => s.sim.plantType);
  const busy = useEngine((s) => s.transitioning);
  const [tab, setTab] = useState<MapTab>('here');
  const en = lang === 'en';
  const close = () => useMenu.getState().close();
  const levels = getLevels();
  const level = getLevel(current);
  const nodes = useMemo(() => (level ? getVisibleNodes(level.id) : []).map((node) => ({ node, level: level! })), [level, context, plantType]);
  const materials = Object.values(MATERIALS);
  const molecules = Object.values(MOLECULES);
  const atoms = Object.values(ELEMENTS);
  const scales = levels.map((l) => ({ level: l, scale: scaleForLevel(l, context) }));
  const tabs: { id: MapTab; en: string; ur: string }[] = [
    { id: 'here', en: 'Around you', ur: 'آپ کے آس پاس' },
    { id: 'materials', en: 'Materials', ur: 'مادے' },
    { id: 'scales', en: 'All scales', ur: 'تمام پیمانے' },
    { id: 'molecules', en: 'Molecules', ur: 'مالیکیول' },
    { id: 'atoms', en: 'Elements', ur: 'عناصر' },
  ];

  const go = (action: () => void) => { close(); action(); };
  const show = (id: MapTab) => tab === id;
  return <div id="lze-map" className="lze-map lze-map-embedded" dir={en ? 'ltr' : 'rtl'}>
        <div className="lze-map-tabs" role="tablist" aria-label={en ? 'Explore categories' : 'دریافت کے زمرے'} onKeyDown={(e) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
          e.preventDefault();
          const i = tabs.findIndex((t) => t.id === tab);
          const forward = e.key === (en ? 'ArrowRight' : 'ArrowLeft');
          const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (forward ? 1 : -1) + tabs.length) % tabs.length;
          setTab(tabs[next].id); document.getElementById(`lze-tab-${tabs[next].id}`)?.focus();
        }}>
          {tabs.map((t) => <button key={t.id} id={`lze-tab-${t.id}`} type="button" role="tab" aria-selected={tab === t.id} tabIndex={tab === t.id ? 0 : -1} aria-controls="lze-map-results" onClick={() => setTab(t.id)}>{en ? t.en : t.ur}</button>)}
        </div>
        <div className="lze-map-results" id="lze-map-results" role="region" aria-busy={busy} aria-label={en ? tabs.find((t) => t.id === tab)?.en : tabs.find((t) => t.id === tab)?.ur}>
          {show('here') && nodes.length > 0 && <section className="lze-map-section">
            <h3>{level ? `${en ? 'Inside' : 'اندر'} ${tx(level.title, lang)}` : ''}<small>{nodes.length}</small></h3>
            <p className="lze-section-note">{en ? 'Choose an object to enter its next layer. You can also click it in the scene.' : 'اگلی تہہ میں جانے کے لیے کوئی چیز چنیں۔ منظر میں بھی اس پر کلک کر سکتے ہیں۔'}</p>
            <div className="lze-node-grid">{nodes.map(({ node: n }) => <button type="button" key={n.id} disabled={busy} className="lze-node-card" onClick={() => go(() => {
              if (n.zoomTo) exploreNode(n.id);
              else { inspectNode(n.id); useMenu.getState().openSection('details'); }
            })}>
              <span className="lze-node-mark" aria-hidden>{n.zoomTo ? '↘' : '◎'}</span>
              <span><b>{tx(n.label, lang)}</b><small>{n.zoomTo ? `${en ? 'Go inside' : 'اندر جائیں'} · ${getLevel(n.zoomTo) ? tx(getLevel(n.zoomTo)!.title, lang) : ''}` : (en ? 'Inspect this part' : 'اس حصے کو دیکھیں')}</small></span>
              {n.zoomTo && <ExplorerIcon name="arrow" size={16} />}
            </button>)}</div>
          </section>}
          {show('materials') && materials.length > 0 && <section className="lze-map-section">
            <h3>{en ? 'Different worlds inside matter' : 'مادے کے اندر الگ الگ دنیائیں'}</h3>
            <div className="lze-material-grid">{materials.map((m) => <button type="button" key={m.id} disabled={busy} className="lze-material-card" style={{ '--material-color': m.color } as CSSProperties} onClick={() => go(() => exploreMaterial(m.id))}>
              <span className={`lze-material-art art-${m.id}`} aria-hidden><i /><i /><i /><i /><i /><i /></span>
              <b>{tx(m.label, lang)}</b><span>{tx(m.description, lang)}</span><small>{en ? 'Explore interior' : 'اندر جائیں'} <ExplorerIcon name="arrow" size={14} /></small>
            </button>)}</div>
          </section>}
          {show('scales') && scales.length > 0 && <section className="lze-map-section">
            <h3>{en ? 'From sunlight to an atomic nucleus' : 'سورج کی روشنی سے ایٹمی مرکزے تک'}</h3>
            <div className="lze-scale-grid">{[...scales].sort((a, b) => b.scale.log10m - a.scale.log10m).map(({ level: l, scale }) => <button type="button" key={l.id} disabled={busy} className={`lze-scale-card ${l.id === current ? 'is-current' : ''}`} aria-current={l.id === current ? 'location' : undefined} onClick={() => go(() => jumpToLevel(l.id))}>
              <span className="lze-scale-orb" style={{ backgroundColor: l.theme.accent }} aria-hidden /><b>{tx(l.title, lang)}</b><span dir="ltr">{scale.label}</span><ExplorerIcon name="arrow" size={15} />
            </button>)}</div>
          </section>}
          {show('molecules') && molecules.length > 0 && <section className="lze-map-section">
            <h3>{en ? 'Meet the molecules' : 'مالیکیولوں سے ملیں'}</h3>
            <div className="lze-molecule-grid">{molecules.map((m) => <button type="button" key={m.id} disabled={busy} className="lze-molecule-card" onClick={() => go(() => chooseMolecule(m.id))}><span dir="ltr">{m.formula}</span><b>{tx(m.label, lang)}</b><small>{tx(m.description, lang)}</small></button>)}</div>
          </section>}
          {show('atoms') && atoms.length > 0 && <section className="lze-map-section">
            <h3>{en ? 'The elements of a living world' : 'زندہ دنیا کے عناصر'}</h3>
            <p className="lze-section-note">{en ? 'Explore a neutral atom, then enter its nucleus.' : 'غیر باردار ایٹم دیکھیں، پھر اس کے مرکزے میں جائیں۔'}</p>
            <div className="lze-element-grid">{atoms.map((a) => <button type="button" key={a.symbol} disabled={busy} className="lze-element-card" style={{ '--element-color': a.color } as CSSProperties} onClick={() => go(() => chooseElement(a.symbol))}><small>{a.number}</small><strong>{a.symbol}</strong><span>{tx(a.name, lang)}</span></button>)}</div>
          </section>}
        </div>
        {busy && <p className="lze-map-status" role="status">{en ? 'Preparing this view…' : 'منظر تیار ہو رہا ہے…'}</p>}
  </div>;
}

/** One CSS mount plus a compatibility bridge for older map-open calls. The drawer owns all overlays. */
export function ExplorerOverlay() {
  const legacyOpen = useExplore((s) => s.mapOpen);
  useEffect(() => {
    if (legacyOpen) openExploreMap();
  }, [legacyOpen]);
  return <style>{EXPLORER_CSS}</style>;
}

