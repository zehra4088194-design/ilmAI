// Scoped to this scene so its compact cards do not change any existing module.
export const JOURNEYS_STYLE = `
.journeys { --journey-good: #91cba3; --journey-gap: 1rem; display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--color-bg); color: var(--color-fg); }
.journeys * { box-sizing: border-box; }
.journeys-header { display: flex; align-items: center; gap: .5rem; flex: 0 0 auto; min-height: 4rem; padding: .5rem 1rem; border-bottom: 1px solid var(--color-border); background: var(--color-surface); }
.journeys-header h1 { flex: 1; min-width: 0; margin: 0; font-family: var(--font-display); font-size: 1.125rem; font-weight: 650; }
.journeys-button { min-height: 44px; border: 1px solid var(--color-border); border-radius: .75rem; padding: .625rem 1rem; background: var(--color-surface-2); color: var(--color-fg); font: inherit; font-size: .875rem; line-height: 1.4; font-weight: 550; transition: background-color .15s, border-color .15s, transform .15s; }
.journeys-button:hover { border-color: var(--color-muted); }
.journeys-button:active { transform: translateY(1px); }
.journeys-button-primary { border-color: var(--color-primary); background: var(--color-primary); color: var(--color-primary-fg); }
.journeys-button-primary:hover { border-color: var(--color-fg); }
.journeys-main { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; padding: 1rem 1rem max(1rem, env(safe-area-inset-bottom)); }
.journeys-inner { max-width: 60rem; margin: 0 auto; }
.journeys-intro { margin: .25rem 0 1.25rem; }
.journeys-intro h2, .journeys-heading h2, .journeys-result h2 { margin: 0 0 .375rem; font-family: var(--font-display); font-size: 1.5rem; font-weight: 650; line-height: 1.25; }
.journeys-intro p, .journeys-heading p { margin: 0; color: var(--color-muted); font-size: .875rem; line-height: 1.5; }
.journeys-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .75rem; }
.journeys-card { display: flex; flex-direction: column; align-items: flex-start; min-width: 0; min-height: 12rem; text-align: left; padding: 1rem; background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 1rem; color: var(--color-fg); font: inherit; transition: border-color .15s, transform .15s; }
.journeys-card:hover { border-color: var(--color-primary); transform: translateY(-2px); }
.journeys-card-top { display: flex; align-items: center; width: 100%; gap: .5rem; margin-bottom: .375rem; }
.journeys-card-emoji { font-size: 1.5rem; line-height: 1.4; }
.journeys-card-name { font-size: 1rem; font-weight: 600; }
.journeys-card-time { margin-bottom: .625rem; font-size: .75rem; color: var(--color-primary); }
.journeys-card-copy { margin: 0 0 .75rem; font-size: .8125rem; line-height: 1.45; }
.journeys-card-fact { margin-top: auto; color: var(--color-muted); font-size: .75rem; line-height: 1.45; }
.journeys-card-stars { display: block; color: var(--color-primary); font-size: .875rem; letter-spacing: .1em; margin-top: .5rem; }
.journeys-note { margin: 1rem 0 0; color: var(--color-muted); font-size: .75rem; line-height: 1.5; }
.journeys-trip { max-width: 47rem; margin: 0 auto; }
.journeys-heading { margin: .125rem 0 .875rem; }
.journeys-map { width: 100%; aspect-ratio: 1.3; border: 1px solid var(--color-border); border-radius: 1rem; overflow: hidden; background: var(--color-bg); }
.journeys-map canvas { display: block; width: 100%; height: 100%; }
.journeys[data-journey-phase="result"] .journeys-map { aspect-ratio: 1.5; }
.journeys-legend { display: flex; justify-content: center; flex-wrap: wrap; gap: .375rem 1rem; margin: .5rem 0 0; font-size: .6875rem; color: var(--color-muted); }
.journeys-status { margin: .875rem 0; min-height: 2.75rem; }
.journeys-status strong { display: block; font-size: 1rem; font-weight: 550; }
.journeys-status p { margin: .25rem 0 0; color: var(--color-muted); font-size: .8125rem; line-height: 1.45; }
.journeys-good { color: var(--journey-good); }
.journeys-actions { display: grid; grid-template-columns: 1fr; gap: .625rem; }
.journeys-actions .journeys-button { min-height: 48px; }
.journeys-fact { margin: 1rem 0 0; padding: .75rem 1rem; border-left: 2px solid var(--color-border); font-size: .8125rem; line-height: 1.5; color: var(--color-muted); }
.journeys-details { margin-top: .625rem; color: var(--color-muted); font-size: .75rem; line-height: 1.5; }
.journeys-details summary { min-height: 44px; padding: .75rem 0; cursor: pointer; }
.journeys-details p { margin: 0 0 .625rem; }
.journeys-details a { color: var(--color-fg); text-decoration: underline; text-underline-offset: 3px; }
.journeys-flight-row { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; }
.journeys-day { font-variant-numeric: tabular-nums; }
.journeys-progress { height: 4px; border-radius: 4px; overflow: hidden; margin-top: .75rem; background: var(--color-surface-2); }
.journeys-progress div { height: 100%; background: var(--color-primary); border-radius: inherit; }
.journeys-result { margin: 1rem 0 0; padding: 1rem; border: 1px solid var(--color-border); border-radius: 1rem; background: var(--color-surface); }
.journeys-result h2 { font-size: 1.25rem; }
.journeys-result p { margin: .375rem 0 1rem; font-size: .8125rem; line-height: 1.5; color: var(--color-muted); }
.journeys-result-stars { margin: .5rem 0; font-size: 1.75rem; letter-spacing: .2em; color: var(--color-primary); }
.journeys-save-note { font-size: .6875rem !important; margin-bottom: 0 !important; }
@media (min-width: 640px) { .journeys-main { padding: 1.5rem; } .journeys-cards { grid-template-columns: repeat(3, minmax(0, 1fr)); } .journeys-map { aspect-ratio: 1.8; } .journeys-actions { grid-template-columns: 1fr 1.4fr; } }
@media (min-width: 640px) { .journeys[data-journey-phase="result"] .journeys-map { aspect-ratio: 2.2; } }
@media (max-width: 359px) { .journeys-main { padding: .75rem; } .journeys-cards { gap: .5rem; } .journeys-card { padding: .75rem; } .journeys-header { padding-left: .75rem; padding-right: .75rem; } }
@media (prefers-reduced-motion: reduce) { .journeys-button, .journeys-card { transition: none; } .journeys-button:active, .journeys-card:hover { transform: none; } }
`;
