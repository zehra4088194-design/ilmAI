'use client';
import { useEffect, useState } from 'react';
import { DebugOverlay } from '../overlays';
import { LzStyles } from './styles';
import { Toolbar } from './Toolbar';
import { Slot } from './ui';
import { ExplorerDock, ExplorerOverlay } from '../../exploration/ExplorerHUD';
import { ExplorerMenu } from '../../exploration/ExplorerMenu';
import { MENU_CSS } from '../../exploration/menuStyles';
import { useMenu } from '../../exploration/menuState';
import { useView } from '../../exploration/viewState';
import { useLZ } from '../../core/store';

/** The scene has one menu entry and a compact camera bar. Secondary panels live in the drawer. */
export function Hud() {
  const [debug, setDebug] = useState(false);
  const menuOpen = useMenu((s) => s.open);
  const showControls = useView((s) => s.showControls);
  const reduced = useLZ((s) => s.reducedMotion);
  useEffect(() => { setDebug(new URLSearchParams(window.location.search).get('debug') === '1'); }, []);
  return (
    <div className="lz-hud lzm-hud pointer-events-none absolute inset-0 z-10 text-slate-100" data-lz-ui data-reduced={reduced}>
      <LzStyles />
      <style>{MENU_CSS}</style>
      <header className="lzm-topbar lz-chrome" hidden={menuOpen}><Toolbar /></header>
      {showControls && <div className="lzm-camera-dock lz-chrome"><ExplorerDock /></div>}
      <ExplorerOverlay />
      <ExplorerMenu />
      <Slot slot="overlay" className="pointer-events-none absolute inset-0 z-40" />
      {debug && <DebugOverlay />}
    </div>
  );
}
