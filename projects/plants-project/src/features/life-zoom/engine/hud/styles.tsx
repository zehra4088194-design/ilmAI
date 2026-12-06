'use client';
/** Engine CSS (self-contained: app/globals.css is frozen). Grid areas implement the panel-slot layout strategy (see REPORT.md). */
export function LzStyles() {
  return (
    <style>{`
/* Urdu face: override with --lz-urdu-font on any ancestor. :where() keeps specificity 0 so a host's own .lz-ur rule wins. */
:where(.lz-ur){font-family:var(--lz-urdu-font,"Noto Nastaliq Urdu","Jameel Noori Nastaleeq","Noto Naskh Arabic",serif);line-height:2.1}
:where(.lz-ltr-token){font-family:var(--lz-latin-font,ui-sans-serif,system-ui,sans-serif);letter-spacing:normal;unicode-bidi:isolate}
.lz-wash{position:absolute;inset:0;z-index:5;pointer-events:none;will-change:opacity;
  background:radial-gradient(circle at var(--x,50%) var(--y,50%),var(--wash-glow,#134e4a) 0%,var(--wash-sky,#020617) 42%);
  -webkit-mask-image:radial-gradient(circle at var(--x,50%) var(--y,50%),#000 calc(var(--r,0%) - 30%),transparent var(--r,0%));
  mask-image:radial-gradient(circle at var(--x,50%) var(--y,50%),#000 calc(var(--r,0%) - 30%),transparent var(--r,0%))}
.lz-hide-scroll{scrollbar-width:none}.lz-hide-scroll::-webkit-scrollbar{display:none}
.lz-thin-scroll{scrollbar-width:thin;scrollbar-color:rgba(148,163,184,.4) transparent}
@keyframes lz-pop{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}
.lz-pop{animation:lz-pop .22s ease-out both}
@media (prefers-reduced-motion:reduce){.lz-pop{animation:none}}

/* ---- HUD layout: ONE DOM tree, CSS grid areas. Phone = top bar + bottom dock; md+ = left / right columns + bottom-centre. ---- */
.lz-grid{position:absolute;inset:0;display:grid;gap:.5rem;
  grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;grid-template-areas:"top" "mid" "dock";
  padding:max(.5rem,env(safe-area-inset-top)) max(.5rem,env(safe-area-inset-right)) max(.5rem,env(safe-area-inset-bottom)) max(.5rem,env(safe-area-inset-left))}
.lz-chrome{transition:opacity .6s ease}
.lz-hud[data-idle="1"] .lz-chrome{opacity:0}
.lz-hud[data-idle="1"] .lz-chrome,.lz-hud[data-idle="1"] .lz-chrome *{pointer-events:none!important}
@media (prefers-reduced-motion:reduce){.lz-chrome{transition:none}}
.lz-toolbar{scrollbar-width:none;touch-action:pan-x}.lz-toolbar::-webkit-scrollbar{display:none}.lz-toolbar>*{flex:none}
.lz-top{grid-area:top;display:flex;flex-direction:column-reverse;gap:.375rem;min-width:0}
.lz-dock{grid-area:dock;display:flex;flex-direction:column;gap:.5rem;min-width:0;max-height:58dvh;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}
.lz-dock>*{pointer-events:none}
.lz-dock>*>*{pointer-events:auto}
.lz-bottom,.lz-left,.lz-right{display:flex;flex-direction:column;gap:.5rem;min-width:0}
.lz-dock .lz-info{max-height:none}
.lz-ruler{position:absolute;z-index:1;pointer-events:none;left:max(.25rem,env(safe-area-inset-left));top:6.6rem;height:min(32dvh,14rem);width:2rem}
@media (min-width:768px){
  .lz-grid{gap:.75rem;grid-template-columns:auto minmax(0,1fr) auto;grid-template-rows:auto minmax(0,1fr) auto;
    grid-template-areas:"top top top" "left mid right" "left bottom right";padding:max(.75rem,env(safe-area-inset-top)) max(.75rem,env(safe-area-inset-right)) max(.75rem,env(safe-area-inset-bottom)) max(.75rem,env(safe-area-inset-left))}
  .lz-top{flex-direction:row;align-items:flex-start;justify-content:space-between;gap:.75rem}
  .lz-dock{display:contents}
  .lz-left{grid-area:left;align-self:end;margin-left:11.75rem;max-width:20rem;max-height:100%;overflow-y:auto}
  .lz-right{grid-area:right;align-self:stretch;width:max-content;max-width:min(26rem,34vw);max-height:100%;overflow-y:auto;overscroll-behavior:contain}
  .lz-bottom{grid-area:bottom;align-self:end;justify-self:center;max-width:100%;align-items:center}
  .lz-ruler{left:max(.75rem,env(safe-area-inset-left));top:5rem;height:min(44rem,calc(100dvh - 6.5rem));width:10.75rem}
}
/* big screens: scale the whole HUD (rem-based Tailwind sizes don't follow viewport) */
@media (min-width:1920px){.lz-hud{zoom:1.2}}
@media (min-width:2560px){.lz-hud{zoom:1.55}}
@media (min-width:3400px){.lz-hud{zoom:2.1}}
`}</style>
  );
}
