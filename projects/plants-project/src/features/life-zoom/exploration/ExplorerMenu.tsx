'use client';
import { useEffect, useRef } from 'react';
import { getLevel, getNode } from '../core/registry';
import { tx } from '../core/i18n';
import { useLZ } from '../core/store';
import { useEngine } from '../engine/state';
import { resetView } from '../engine/rig';
import { Breadcrumb } from '../engine/hud/Breadcrumb';
import { InfoPanel } from '../engine/hud/InfoPanel';
import { Slot } from '../engine/hud/ui';
import { useExp } from '../experience/store';
import { HelpContent, SettingsContent } from '../experience/Sheets';
import { ExplorerMapContent, SpecimenControls } from './ExplorerHUD';
import { useExplore } from './state';
import { scaleForLevel } from './selectors';
import { useMenu, type MenuSection } from './menuState';
import { MenuSearchField, ModuleSearchResults } from './ModuleSearch';

export type MenuIconName = 'menu' | 'home' | 'explore' | 'learn' | 'scene' | 'settings' | 'help' | 'details' | 'close' | 'arrow' | 'back' | 'reset';
export function MenuIcon({ name, size = 20 }: { name: MenuIconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {name === 'menu' && <><path d="M4 6h16M4 12h12M4 18h16" /></>}
    {name === 'home' && <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>}
    {name === 'explore' && <><circle cx="12" cy="12" r="9" /><path d="m16 8-2.6 5.4L8 16l2.6-5.4Z" /></>}
    {name === 'learn' && <><path d="M12 6C9 3 5 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-3-1-7-1-10 2Zm0 0v15" /></>}
    {name === 'scene' && <><path d="M4 5h16M4 12h16M4 19h16" /><circle cx="8" cy="5" r="2" fill="currentColor" /><circle cx="16" cy="12" r="2" fill="currentColor" /><circle cx="10" cy="19" r="2" fill="currentColor" /></>}
    {name === 'settings' && <><path d="m9 3-.5 2.4-2 .9L4.3 5.5 2 9.5l1.8 1.7v1.6L2 14.5l2.3 4 2.2-.8 2 .9L9 21h6l.5-2.4 2-.9 2.2.8 2.3-4-1.8-1.7v-1.6L22 9.5l-2.3-4-2.2.8-2-.9L15 3Z" /><circle cx="12" cy="12" r="3" /></>}
    {name === 'help' && <><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 0 1 5 .5c0 2-2.5 2-2.5 4M12 17h.01" /></>}
    {name === 'details' && <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7h.01" /></>}
    {name === 'close' && <path d="m6 6 12 12M6 18 18 6" />}
    {name === 'arrow' && <path d="M4 12h16m-6-6 6 6-6 6" />}
    {name === 'back' && <path d="m14 5-7 7 7 7" />}
    {name === 'reset' && <><path d="M3 11a9 9 0 1 1 2.5 7.2M3 4v7h7" /></>}
  </svg>;
}

const SECTIONS: { id: Exclude<MenuSection, 'home' | 'details'>; en: string; ur: string; desc: string; descUr: string }[] = [
  { id: 'explore', en: 'Explore', ur: 'دریافت', desc: 'Places, materials, molecules & atoms', descUr: 'مقامات، مادے، مالیکیول اور ایٹم' },
  { id: 'learn', en: 'Learn & play', ur: 'سیکھیں اور کھیلیں', desc: 'Missions, quizzes, labs & guided tours', descUr: 'مہمات، سوالات، تجربات اور رہنمائی' },
  { id: 'scene', en: 'This scene', ur: 'یہ منظر', desc: 'Specimen, simulation & camera', descUr: 'نمونہ، سیمولیشن اور کیمرا' },
  { id: 'settings', en: 'Settings', ur: 'ترتیبات', desc: 'Language, graphics, sound & display', descUr: 'زبان، گرافکس، آواز اور منظر' },
  { id: 'help', en: 'How to explore', ur: 'دریافت کیسے کریں', desc: 'Mouse, touch & keyboard controls', descUr: 'ماؤس، ٹچ اور کی بورڈ کے طریقے' },
];

function HomeContent() {
  const lang = useLZ((s) => s.lang);
  const current = useLZ((s) => s.currentLevel);
  const focused = useLZ((s) => s.focusedNode);
  const historyLength = useLZ((s) => s.history.length);
  const visited = useLZ((s) => s.progress.visitedLevels.length);
  const context = useExplore();
  const level = getLevel(current);
  const node = focused ? getNode(focused) : undefined;
  const en = lang === 'en';
  const scale = level ? scaleForLevel(level, context) : null;
  return <>
    <div className="lzm-current-card">
      <span className="lzm-overline"><i />{en ? 'YOU ARE EXPLORING' : 'آپ کا موجودہ منظر'}</span>
      <strong>{level ? tx(level.title, lang) : 'Life Zoom'}</strong>
      <p>{level ? tx(level.tagline, lang) : ''}</p>
      <div className="lzm-current-meta"><span dir="ltr">{scale?.label}</span><span>{visited} / 14 {en ? 'worlds visited' : 'دنیائیں دیکھی گئیں'}</span></div>
      <button type="button" className="lzm-resume" onClick={() => useMenu.getState().close()}>{en ? 'Continue exploring' : 'دریافت جاری رکھیں'}<MenuIcon name="arrow" size={17} /></button>
    </div>
    {node && <button type="button" className="lzm-selected-row" onClick={() => useMenu.getState().openSection('details')}><MenuIcon name="details" /><span><small>{en ? 'SELECTED OBJECT' : 'منتخب چیز'}</small><b>{tx(node.label, lang)}</b></span><MenuIcon name="arrow" size={16} /></button>}
    <nav className="lzm-home-links" aria-label={en ? 'Menu sections' : 'مینو کے حصے'}>
      {SECTIONS.map((s) => <button type="button" key={s.id} className="lzm-navigation-row" onClick={() => useMenu.getState().openSection(s.id)}><span className="lzm-row-icon"><MenuIcon name={s.id} /></span><span><b>{en ? s.en : s.ur}</b><small>{en ? s.desc : s.descUr}</small></span><MenuIcon name="arrow" size={16} /></button>)}
    </nav>
    <details className="lzm-journey"><summary>{en ? 'Your journey' : 'آپ کا سفر'}<span>{historyLength + 1} {en ? 'stops' : 'مناظر'}</span></summary><Breadcrumb /></details>
  </>;
}

function DetailContent() {
  const focused = useLZ((s) => s.focusedNode);
  const lang = useLZ((s) => s.lang);
  if (focused && getNode(focused)) return <InfoPanel embedded />;
  return <div className="lzm-empty"><MenuIcon name="details" size={32} /><h3>{lang === 'en' ? 'A closer look' : 'قریب سے دیکھیں'}</h3><p>{lang === 'en' ? 'Select an object in the scene, then open Details to read its story, facts and formulas.' : 'منظر میں کوئی چیز منتخب کریں، پھر اس کی تفصیل، حقائق اور فارمولے یہاں دیکھیں۔'}</p><button type="button" className="lzm-resume" onClick={() => useMenu.getState().close()}>{lang === 'en' ? 'Choose an object' : 'کوئی چیز منتخب کریں'}<MenuIcon name="arrow" size={17} /></button></div>;
}

/** The drawer stays mounted so simulation clocks and active mission state survive closing it. */
export function ExplorerMenu() {
  const open = useMenu((s) => s.open);
  const section = useMenu((s) => s.section);
  const searching = useMenu((s) => !!s.searchQuery.trim());
  const lang = useLZ((s) => s.lang);
  const modal = useLZ((s) => s.openModal);
  const busy = useEngine((s) => s.transitioning);
  const tour = useExp((s) => s.tourOpen);
  const legacyDrawer = useEngine((s) => s.drawerOpen);
  const dialog = useRef<HTMLElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const en = lang === 'en';
  const currentSection = SECTIONS.find((s) => s.id === section);
  const heading = searching ? (en ? 'Search results' : 'تلاش کے نتائج') : section === 'home' ? (en ? 'Your universe.' : 'آپ کی دنیا۔') : section === 'details' ? (en ? 'Object details' : 'چیز کی تفصیل') : en ? currentSection?.en : currentSection?.ur;

  useEffect(() => {
    if (modal || tour) useMenu.getState().close();
  }, [modal, tour]);
  useEffect(() => {
    if (!legacyDrawer) return;
    useEngine.setState({ drawerOpen: false });
    useMenu.getState().openSection('explore');
  }, [legacyDrawer]);
  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      const search = e.key === '/';
      if ((!search && e.key.toLowerCase() !== 'm') || e.ctrlKey || e.altKey || e.metaKey || e.repeat || e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      if (target?.matches('input,textarea,select') || target?.isContentEditable || target?.closest('[role="dialog"]')) return;
      if (useLZ.getState().openModal || useExp.getState().tourOpen) return;
      e.preventDefault();
      useExp.getState().set({ introOpen: false, coachOpen: false });
      if (search) {
        useMenu.getState().setOpen(true);
        requestAnimationFrame(() => { if (useMenu.getState().open) document.getElementById('lzm-search-input')?.focus(); });
      } else if (useMenu.getState().open) useMenu.getState().close();
      else useMenu.getState().setOpen(true);
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, []);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const viewport = document.querySelector<HTMLElement>('.lz-viewport');
    const wasInert = viewport?.inert;
    if (viewport) viewport.inert = true;
    const first = dialog.current?.querySelector<HTMLButtonElement>('button');
    first?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault(); e.stopImmediatePropagation();
        if (useMenu.getState().searchQuery) {
          useMenu.getState().setSearchQuery('');
          document.getElementById('lzm-search-input')?.focus();
        } else useMenu.getState().close();
        return;
      }
      if (e.key !== 'Tab') return;
      const nodes = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],summary,[tabindex="0"]') ?? []).filter((el) => el.tabIndex >= 0 && el.getClientRects().length && !el.closest('[hidden]'));
      if (!nodes.length) { e.preventDefault(); dialog.current?.focus(); return; }
      const first = nodes[0], last = nodes[nodes.length - 1];
      const inside = dialog.current?.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !inside)) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      if (viewport) viewport.inert = wasInert ?? false;
      // Closing into a modal must leave focus to that modal's own effect.
      if (useLZ.getState().openModal || useExp.getState().tourOpen) return;
      const trigger = document.getElementById('lz-menu-trigger');
      const canRestore = previous && previous !== document.body && previous !== document.documentElement
        && (previous.tabIndex >= 0 || previous.isContentEditable) && !previous.matches(':disabled')
        && previous.isConnected && !previous.closest('[hidden],[inert]') && previous.getClientRects().length;
      const next = canRestore ? previous : trigger;
      next?.focus({ preventScroll: true });
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    scroll.current?.scrollTo({ top: 0 });
    title.current?.focus({ preventScroll: true });
  }, [section, open]);
  useEffect(() => {
    if (!open) return;
    scroll.current?.scrollTo({ top: 0 });
    // A result may reopen the same section. Its disappearing button must not strand focus on <body>.
    if (!searching && (document.activeElement === document.body || document.activeElement?.closest('.lzm-section[hidden]'))) title.current?.focus({ preventScroll: true });
  }, [searching, open]);

  return <div className="lzm-backdrop" hidden={!open} data-lz-ui onPointerDown={(e) => { if (e.currentTarget === e.target) useMenu.getState().close(); }}>
    <aside ref={dialog} id="lz-side-menu" className="lzm-panel" role="dialog" aria-modal="true" aria-labelledby="lzm-menu-title" tabIndex={-1} dir={en ? 'ltr' : 'rtl'} lang={lang} onKeyDown={(e) => e.stopPropagation()}>
      <header className="lzm-panel-header">
        <div className="lzm-panel-topline">
          <button type="button" className="lzm-brand-link" onClick={() => useMenu.getState().openSection('home')} aria-label={en ? 'Menu home' : 'مینو کا مرکزی صفحہ'}><span className="lzm-brand-mark"><span /><span /><span /></span><span>LIFE ZOOM<small>{en ? 'A WORLD WITHIN' : 'اندر کی دنیا'}</small></span></button>
          <button type="button" className="lzm-close" aria-label={en ? 'Close menu' : 'مینو بند کریں'} title={en ? 'Close · Esc' : 'بند کریں · Esc'} onClick={() => useMenu.getState().close()}><MenuIcon name="close" /></button>
        </div>
        <div className="lzm-section-heading">
          {section !== 'home' && <button type="button" className="lzm-back" onClick={() => useMenu.getState().openSection('home')} aria-label={en ? 'Back to menu' : 'مینو پر واپس'}><MenuIcon name="back" size={19} /></button>}
          <h2 ref={title} id="lzm-menu-title" tabIndex={-1}>{heading}</h2>
        </div>
        <MenuSearchField />
        {section !== 'home' && !searching && <nav className="lzm-tabs" aria-label={en ? 'Switch menu section' : 'مینو کا حصہ بدلیں'}>
          {SECTIONS.filter((s) => s.id !== 'help').map((s) => <button type="button" key={s.id} aria-current={section === s.id ? 'page' : undefined} onClick={() => useMenu.getState().openSection(s.id)}><MenuIcon name={s.id} size={16} /><span>{en ? s.id === 'learn' ? 'Learn' : s.id === 'scene' ? 'Scene' : s.en : s.id === 'learn' ? 'سیکھیں' : s.id === 'scene' ? 'منظر' : s.ur}</span></button>)}
        </nav>}
      </header>
      <div ref={scroll} className="lzm-panel-body">
        <section className="lzm-section" hidden={!searching}><ModuleSearchResults /></section>
        <section className="lzm-section" hidden={searching || section !== 'home'}><HomeContent /></section>
        <section className="lzm-section lzm-map-section" hidden={searching || section !== 'explore'}><ExplorerMapContent /></section>
        <section className="lzm-section" hidden={searching || section !== 'learn'}>
          <p className="lzm-section-intro">{en ? 'Follow a story, try an experiment, or test what you have discovered.' : 'ایک کہانی کے ساتھ چلیں، تجربہ کریں، یا اپنی دریافت کو آزمائیں۔'}</p>
          <Slot slot="left" className="lzm-module-tools lzm-missions" />
          <Slot slot="toolbar" className="lzm-module-tools" />
        </section>
        <section className="lzm-section" hidden={searching || section !== 'scene'}>
          <SpecimenControls />
          <div id="lz-scene-controls" className="lzm-local-controls-list" />
          <button type="button" className="lzm-navigation-row lzm-reset-row" disabled={busy} onClick={() => { resetView(); useMenu.getState().close(); }}><span className="lzm-row-icon"><MenuIcon name="reset" /></span><span><b>{en ? 'Reset camera' : 'کیمرا بحال کریں'}</b><small>{en ? 'Return to a clear view of this scene' : 'موجودہ منظر کو دوبارہ صاف دیکھیں'}</small></span><kbd>R</kbd></button>
          <Slot slot="bottom" className="lzm-scene-panels" />
          <Slot slot="right" className="lzm-scene-panels empty:hidden" />
        </section>
        <section className="lzm-section lzx-root" hidden={searching || section !== 'settings'}><SettingsContent /></section>
        <section className="lzm-section lzx-root" hidden={searching || section !== 'help'}><HelpContent /></section>
        <section className="lzm-section" hidden={searching || section !== 'details'}><DetailContent /></section>
      </div>
      <footer className="lzm-panel-footer"><span><i />{en ? 'Explore at your own pace' : 'اپنی رفتار سے دریافت کریں'}</span><button type="button" onClick={() => useMenu.getState().openSection('help')} aria-label={en ? 'How to explore' : 'دریافت کیسے کریں'}><MenuIcon name="help" size={17} /></button><kbd>Esc</kbd></footer>
    </aside>
  </div>;
}
