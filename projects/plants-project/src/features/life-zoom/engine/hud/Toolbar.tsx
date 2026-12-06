'use client';
import { tx } from '../../core/i18n';
import { getLevel } from '../../core/registry';
import { useLZ } from '../../core/store';
import { useExp } from '../../experience/store';
import { useMenu } from '../../exploration/menuState';
import { MenuIcon } from '../../exploration/ExplorerMenu';
import { useView } from '../../exploration/viewState';

/** A single predictable entry point. All secondary actions live in the side menu. */
export function Toolbar() {
  const lang = useLZ((s) => s.lang);
  const current = useLZ((s) => s.currentLevel);
  const mission = useLZ((s) => s.mission);
  const modal = useLZ((s) => s.openModal);
  const tour = useExp((s) => s.tourOpen);
  const showControls = useView((s) => s.showControls);
  const open = useMenu((s) => s.open);
  const en = lang === 'en';
  const level = getLevel(current);
  const toggle = () => {
    useExp.getState().set({ introOpen: false, coachOpen: false });
    useLZ.getState().setOpenModal(null);
    useMenu.getState().setOpen(!open);
  };
  if (modal || tour) return null;
  return <div className="lzm-toolbar" dir={en ? 'ltr' : 'rtl'}>
    <button id="lz-menu-trigger" type="button" className="lzm-menu-trigger" onClick={toggle}
      aria-label={en ? 'Open menu' : 'مینو کھولیں'} aria-expanded={open} aria-controls="lz-side-menu" aria-haspopup="dialog" title={en ? 'Menu · M' : 'مینو · M'} data-testid="menu-button">
      <MenuIcon name="menu" /><span>{en ? 'Menu' : 'مینو'}</span>
    </button>
    {showControls && <span className="lzm-wordmark" aria-hidden><span>LIFE</span> ZOOM</span>}
    {mission && <button type="button" className="lzm-mission-status" onClick={() => useMenu.getState().openSection('scene')} aria-label={en ? 'Open active mission controls' : 'فعال مہم کے کنٹرول کھولیں'}><span className="lze-live-dot" />{en ? 'Mission' : 'مہم'}</button>}
    {showControls && level && <span className="lzm-stage-title">{tx(level.title, lang)}</span>}
  </div>;
}
