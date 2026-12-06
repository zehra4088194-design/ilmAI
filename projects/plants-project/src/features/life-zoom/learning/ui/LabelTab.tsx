'use client';
import { LEVEL_IDS } from '../../core/ids';
import { T, tx, useLang } from '../../core/i18n';
import { getLevel } from '../../core/registry';
import { useLZ } from '../../core/store';
import type { LevelId } from '../../core/types';
import { getVisibleNodes } from '../../exploration/selectors';
import { useExplore } from '../../exploration/state';
import { LBL_PREFIX } from '../lib/stats';
import { useLearn } from '../lib/store';
import { Bar, Empty, L, SectionTitle, btnPrimary, card } from './common';

/** Launcher for the label-the-diagram game, which plays on the live 3D scene (see GameHud / GamePins). */
export function LabelTab() {
  const lang = useLang();
  const current = useLZ((s) => s.currentLevel);
  const quiz = useLZ((s) => s.progress.quiz);
  useExplore((s) => `${s.material}:${s.molecule}:${s.element}`);
  const level = getLevel(current);

  const play = (id: LevelId) => {
    const lz = useLZ.getState();
    if (lz.currentLevel !== id) lz.goToLevel(id);
    if (useLearn.getState().startGame(id)) lz.setOpenModal(null);
  };

  const targets = (id: LevelId) => {
    const active = new Set(getVisibleNodes(id).map((n) => n.id));
    return (getLevel(id)?.labelTargets ?? []).filter((nodeId) => active.has(nodeId));
  };
  const ready = (id: LevelId) => targets(id).length >= 2;
  const solved = (id: LevelId) => targets(id).filter((n) => quiz[LBL_PREFIX + n] === true).length;

  if (!level) return <Empty icon="🚧" title={L('Levels are loading…', 'درجے لوڈ ہو رہے ہیں…')} />;

  return (
    <div className="space-y-4">
      <div className={`${card} space-y-2`}>
        <h3 className="text-lg font-semibold text-teal-100">🏷️ <T v={L('Label the diagram', 'خاکے پر نام لکھیں')} /></h3>
        <p className="text-sm text-slate-300"><T v={L('Numbered pins appear on the live 3D scene. Tap a pin, then choose the correct name. Build a streak for bonus points!', 'تھری ڈی منظر میں نمبر والے پن آئیں گے۔ پن دبائیں اور درست نام چنیں۔ مسلسل درست جواب پر اضافی پوائنٹس ملتے ہیں!')} /></p>
        <p className="text-sm text-slate-400"><T v={L('Keyboard: Tab to a pin (or use the pin list), Enter to open it, then pick an answer.', 'کی بورڈ: Tab سے پن (یا پن کی فہرست) تک جائیں، Enter سے کھولیں اور جواب چنیں۔')} /></p>
        <button type="button" className={btnPrimary} disabled={!ready(current)} onClick={() => play(current)}>
          ▶︎ <T v={L('Play this level', 'اس درجے میں کھیلیں')} />: <T v={level.title} />
        </button>
        {!ready(current) && <p className="text-sm text-amber-200" role="status"><T v={L('This level has no label targets yet.', 'اس درجے میں ابھی نام لکھنے کے حصے نہیں ہیں۔')} /></p>}
      </div>

      <div>
        <SectionTitle><T v={L('Choose a level', 'درجہ منتخب کریں')} /></SectionTitle>
        <ul className="grid gap-2 sm:grid-cols-2">
          {LEVEL_IDS.map((id) => {
            const l = getLevel(id);
            const n = targets(id).length;
            const k = solved(id);
            return (
              <li key={id}>
                <button type="button" disabled={!ready(id)} onClick={() => play(id)} aria-current={id === current}
                  className={`flex min-h-14 w-full flex-col gap-1 rounded-xl border p-2 text-start transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-300 disabled:opacity-40 ${id === current ? 'border-teal-300/60 bg-teal-400/10' : 'border-white/10 bg-white/[0.03]'}`}>
                  <span className="flex items-center justify-between gap-2 text-sm"><span><span dir="ltr" className="font-mono text-xs text-slate-400">{id}</span> {l ? <T v={l.title} /> : id}</span><span dir="ltr" className="text-xs text-slate-400">{k}/{n}</span></span>
                  <Bar value={k} max={Math.max(n, 1)} tone="bg-amber-300" label={`${tx(L('Labels learned', 'سیکھے ہوئے نام'), lang)} ${id}`} />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
