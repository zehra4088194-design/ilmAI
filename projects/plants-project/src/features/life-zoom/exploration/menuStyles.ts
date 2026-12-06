/** One calm scene, one side drawer. Scoped so an embedding host is unaffected. */
export const MENU_CSS = `
.lzm-hud{font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;zoom:1!important}
.lzm-hud [hidden]{display:none!important}
.lzm-topbar{position:absolute;top:max(22px,env(safe-area-inset-top));inset-inline:24px;z-index:12;pointer-events:none}
.lzm-toolbar{display:flex;align-items:center;gap:17px;min-width:0;width:100%;pointer-events:none}
.lzm-toolbar button{pointer-events:auto}
.lzm-menu-trigger{display:inline-flex;align-items:center;gap:10px;min-height:46px;padding:0 17px;border:1px solid #bddbd52c;border-radius:13px;color:#dcedeb;background:#0b191fe6;backdrop-filter:blur(16px);font-size:12px;font-weight:550;box-shadow:0 5px 25px #0002;cursor:pointer;touch-action:manipulation}
.lzm-menu-trigger:hover{background:#193432;border-color:#b0d3c854}
.lzm-menu-trigger svg{color:#a3cdbe}
.lzm-wordmark{font-size:10px;letter-spacing:2.7px;font-weight:600;color:#9bbcb4;text-shadow:0 1px 12px #07171d}
.lzm-wordmark>span{color:#e1eee8}
.lzm-stage-title{margin-inline-start:auto;color:#c4d9db;font-size:11px;font-weight:450;letter-spacing:.25px;text-shadow:0 1px 8px #000;max-width:40%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lzm-mission-status{display:flex;align-items:center;gap:8px;min-height:44px;border:1px solid #b0d3c826;border-radius:11px;background:#101f22e8;color:#b7d7c8;padding:0 13px;font-size:11px;cursor:pointer}
.lzm-camera-dock{position:absolute;bottom:max(24px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);z-index:12;max-width:calc(100% - 24px);pointer-events:none}
.lzm-backdrop{position:absolute;inset:0;z-index:65;pointer-events:auto;background:linear-gradient(90deg,#020b1280,#020b1215 68%);animation:lzm-fade .16s ease-out;touch-action:pan-y}
.lzm-panel{box-sizing:border-box;position:absolute;inset-block:12px;left:12px;width:min(420px,calc(100% - 24px));display:flex;flex-direction:column;overflow:hidden;border:1px solid #b5d3d22b;border-radius:22px;background:linear-gradient(155deg,#102129fc,#0a141dfc 80%);box-shadow:16px 0 80px #0006;backdrop-filter:blur(22px);color:#d5e5e7;outline:none;animation:lzm-slide .23s cubic-bezier(.2,.8,.2,1)}
.lzm-panel *{box-sizing:border-box}
.lzm-panel-header{flex:none;padding:22px 22px 0;border-bottom:1px solid #a2c2c516}
.lzm-panel-topline{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:21px}
.lzm-brand-link{display:flex;align-items:center;gap:11px;min-height:44px;border:0;padding:0;background:transparent;color:#c8dfd8;text-align:start;cursor:pointer}
.lzm-brand-link>span:last-child{font-size:11px;letter-spacing:2.2px;font-weight:600;line-height:1.5}
.lzm-brand-link small{display:block;color:#6d9593;font-size:8px;letter-spacing:1.9px;margin-top:2px;font-weight:500}
.lzm-brand-mark{position:relative;display:block;flex:none;width:34px;height:34px}
.lzm-brand-mark span{position:absolute;border:1px solid #8bbfac;border-radius:50%;width:29px;height:29px;left:2px;top:2px;transform:scaleX(.45) rotate(30deg)}
.lzm-brand-mark span:nth-child(2){transform:scaleX(.45) rotate(-30deg)}
.lzm-brand-mark span:nth-child(3){transform:rotate(90deg) scaleX(.45)}
.lzm-close,.lzm-back{display:grid;place-items:center;min-height:44px;min-width:44px;flex:none;border:1px solid #a3c4c61b;border-radius:12px;background:#bddcd006;color:#a3bbb9;cursor:pointer}
.lzm-close:hover,.lzm-back:hover{color:#e4f1e8;background:#bddcd012;border-color:#a3c4c63b}
.lzm-section-heading{display:flex;align-items:center;gap:12px;margin-bottom:18px}
.lzm-section-heading h2{font-size:27px;line-height:1.2;font-weight:450;letter-spacing:-.7px;color:#e1ece6;margin:0;outline:none}
.lzm-back{min-width:36px;width:36px;border:0;background:transparent;margin-inline-start:-8px}
.lzm-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;padding-bottom:12px}
.lzm-tabs button{display:flex;align-items:center;justify-content:center;gap:6px;min-height:44px;border:1px solid transparent;border-radius:10px;background:transparent;color:#7799a2;font-size:10px;cursor:pointer;min-width:0}
.lzm-tabs button[aria-current=page]{border-color:#91bdab2e;background:#8dc0a910;color:#c8e4d6}
.lzm-tabs button:hover{background:#a7cebd0a;color:#c8e4d6}
.lzm-search-field{display:flex;align-items:center;gap:9px;min-height:46px;min-width:0;margin:0 0 14px;padding-inline:12px 4px;border:1px solid #9dbfb52b;border-radius:12px;background:#020d1355;color:#91b5ac}
.lzm-search-field:focus-within{border-color:#a4cfb77a;box-shadow:0 0 0 3px #a4cfb709}
.lzm-search-field>svg{flex:none}
.lzm-search-field input{flex:1;min-width:0;width:100%;min-height:44px;padding:0;border:0;border-radius:0;outline:none!important;background:transparent;color:#dceae4;font:inherit;font-size:13px;box-shadow:none}
.lzm-search-field input::placeholder{color:#75999c;font-size:11px}
.lzm-search-field input::-webkit-search-cancel-button{-webkit-appearance:none}
.lzm-search-field>kbd{flex:none;display:grid;place-items:center;width:32px;color:#648681;font:11px ui-monospace,monospace}
.lzm-search-clear{display:grid;place-items:center;min-width:40px;min-height:40px;border:0;border-radius:9px;background:transparent;color:#97b6b1;cursor:pointer}
.lzm-search-clear:hover{background:#c1dbcb0b;color:#e7f1ec}
.lzm-search-filters{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}
.lzm-search-filters button{display:flex;align-items:center;justify-content:center;gap:4px;min-width:0;min-height:44px;padding:5px;border:1px solid #91bdab20;border-radius:10px;background:#b9d5ca04;color:#86aaa7;font:inherit;font-size:10px;cursor:pointer}
.lzm-search-filters button[aria-pressed=true]{background:#97c6ad1c;border-color:#9bcbb44f;color:#d3e9da}
.lzm-search-filters button>span{font-size:8px;opacity:.65}
.lzm-search-count{margin:13px 0 10px;color:#729d99;font-size:10px;line-height:1.6}
.lzm-search-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.lzm-search-list li{min-width:0}
.lzm-search-result{display:flex;align-items:center;gap:11px;width:100%;min-width:0;min-height:78px;padding:11px 9px;border:1px solid #95c0af18;border-radius:12px;background:#b9d5ca04;color:#d4e6de;text-align:start;cursor:pointer}
.lzm-search-result:hover{background:#a6cdb50d;border-color:#9dc3b43b}
.lzm-search-result:disabled{opacity:.45;cursor:wait}
.lzm-search-result>svg{flex:none;color:#72998d}
.lzm-search-result-mark{display:grid;place-items:center;flex:none;width:34px;height:38px;border-radius:10px;background:#92c3b810;color:#9fcbb6}
.lzm-search-result-mark.is-models{color:#a4c9de;background:#89bddc0c}
.lzm-search-result-mark.is-objects{color:#bdbda3;background:#cfce9509}
.lzm-search-result-copy{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;overflow-wrap:anywhere}
.lzm-search-result-copy>small{font-size:9px;line-height:1.5;color:#82b4a0}
.lzm-search-result-copy>b{font-size:12px;line-height:1.5;font-weight:550}
.lzm-search-result-copy>span{font-size:10px;line-height:1.65;color:#809fa5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.lzm-search-more{width:100%;min-height:44px;margin-top:12px;padding:9px 12px;border:1px solid #9ec7b52f;border-radius:10px;background:#a3c7b509;color:#bdd8c9;font:inherit;font-size:11px;cursor:pointer}
.lzm-search-empty{padding:25px 10px;text-align:center;color:#83a8a3}
.lzm-search-empty>svg{margin:0 auto 12px}
.lzm-search-empty h3{font-size:15px;font-weight:500;color:#c6dfd1;margin:0 0 8px}
.lzm-search-empty p{font-size:11px;line-height:1.85;margin:0}
.lzm-panel[dir=rtl] .lzm-search-result-copy>b{font-size:14px;line-height:1.8}
.lzm-panel[dir=rtl] .lzm-search-result-copy>span{font-size:12px;line-height:1.8}
.lzm-panel[dir=rtl] .lzm-search-filters button{font-size:11px}
.lzm-panel-body{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#83a89c3b transparent;padding:20px 22px 24px;scroll-padding-block:12px}
.lzm-section{min-width:0}
.lzm-current-card{position:relative;padding:18px;border:1px solid #9dbfb52a;border-radius:15px;background:radial-gradient(ellipse at 95% 0%,#4f99891a,transparent 70%),linear-gradient(135deg,#17343166,#11262c66);margin-bottom:17px;overflow:hidden}
.lzm-overline{display:flex;align-items:center;gap:7px;font-size:8px;letter-spacing:1.6px;font-weight:550;color:#88afa3;margin-bottom:12px}
.lzm-overline i,.lzm-panel-footer i{height:5px;width:5px;display:inline-block;flex:none;background:#99c9ad;border-radius:50%}
.lzm-current-card>strong{display:block;font-size:21px;line-height:1.3;font-weight:500;letter-spacing:-.45px;color:#dfebe3}
.lzm-current-card>p{font-size:11px;line-height:1.65;color:#9ab3b5;margin:7px 0 14px;max-width:285px}
.lzm-current-meta{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:5px;font-size:9px;color:#739a9b;margin:0 0 15px}
.lzm-current-meta>span:first-child{color:#bcb48e;font-family:ui-monospace,monospace}
.lzm-resume{min-height:44px;width:100%;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 14px;border:1px solid #b2d5b741;border-radius:10px;background:#a0cdb5;color:#102c22;font-size:11px;font-weight:600;cursor:pointer}
.lzm-resume:hover{background:#b4dcc5}
.lzm-home-links{display:flex;flex-direction:column;gap:4px}
.lzm-navigation-row,.lzm-selected-row{display:flex;align-items:center;gap:12px;text-align:start;width:100%;min-height:73px;border:1px solid transparent;border-radius:12px;background:transparent;padding:11px 10px;color:#c6dbda;cursor:pointer}
.lzm-navigation-row>span:nth-child(2),.lzm-selected-row>span{display:flex;flex-direction:column;min-width:0;flex:1;gap:4px}
.lzm-navigation-row b{font-size:13px;font-weight:500;line-height:1.4}
.lzm-navigation-row small{font-size:10px;line-height:1.55;color:#7f9ea6}
.lzm-navigation-row>svg,.lzm-selected-row>svg:last-child{color:#688e8d;flex:none;opacity:.8}
.lzm-navigation-row:hover{border-color:#aac9c018;background:#b6d7c706}
.lzm-row-icon{display:grid;place-items:center;flex:none;width:38px;height:38px;border:1px solid #9ab9b922;border-radius:11px;background:#b8d9ca06;color:#92bbab}
.lzm-selected-row{min-height:65px;padding:12px 13px;margin-bottom:12px;border-color:#88bdb02e;background:#85bb9e07}
.lzm-selected-row small{font-size:8px;letter-spacing:1.4px;color:#7eaa98}
.lzm-selected-row b{font-size:12px;font-weight:500;line-height:1.6;color:#cbe4d8}
.lzm-selected-row>svg:first-child{color:#90bca9;flex:none}
.lzm-journey{margin-top:18px;padding-top:15px;border-top:1px solid #a9c8c61b}
.lzm-journey summary{cursor:pointer;display:flex;align-items:center;gap:10px;justify-content:space-between;min-height:44px;color:#b1cbc8;font-size:11px;list-style:none}
.lzm-journey summary::before{content:'+';color:#729b95;font:18px ui-monospace,monospace}
.lzm-journey[open] summary::before{content:'−'}
.lzm-journey summary>span{font:9px ui-monospace,monospace;color:#729397;margin-inline-start:auto}
.lzm-journey nav{margin-top:8px}
.lzm-journey ol{display:flex;flex-direction:column;align-items:stretch;gap:2px;padding:0;border:0;background:transparent;box-shadow:none;backdrop-filter:none;white-space:normal;border-radius:0;overflow-x:hidden}
.lzm-journey li{min-width:0;width:100%;display:flex}
.lzm-journey li>span{display:none}
.lzm-journey li>button{width:100%;justify-content:space-between;border-radius:9px;font-size:11px;min-height:44px}
.lzm-journey li>button>span:first-child{max-width:70%;white-space:normal;text-align:start}
.lzm-journey li>button>span:last-child{display:inline;font-size:9px}
.lzm-section-intro{font-size:12px;line-height:1.8;color:#8da9b0;margin:0 0 20px}
.lzm-module-tools{display:flex;flex-direction:column;gap:10px;min-width:0}
.lzm-module-tools+.lzm-module-tools{margin-top:10px}
.lzm-module-tools>[role=group]{width:100%;display:flex;flex-direction:column;gap:10px;align-items:stretch}
.lzm-module-tools>.lzx-root{width:100%}
.lzm-scene-panels{display:flex;flex-direction:column;gap:14px;min-width:0}
.lzm-scene-panels:empty{display:none}
.lzm-local-controls-list:empty{display:none}
.lzm-local-controls-list{display:flex;flex-direction:column;gap:14px;margin-bottom:16px}
.lzm-local-controls{pointer-events:auto;min-width:0;max-width:100%}
.lzm-local-controls>div{position:static!important;inset:auto!important;transform:none!important;width:100%!important;max-width:100%!important}
.lzm-local-controls>div.absolute{padding:0!important}
.lzm-local-controls>div>section.absolute{position:static!important;inset:auto!important;width:100%!important;max-height:none;overflow-y:visible}
.lzm-local-controls>div>div.flex.items-start.justify-between{flex-direction:column;align-items:stretch}
.lzm-local-controls [class*="w-[min("],.lzm-local-controls [class*="max-w-"],.lzm-local-controls .w-44{max-width:100%;width:100%}
.lzm-local-controls [class*="max-h-"]{max-height:none;overflow-y:visible}
.lzm-local-controls .mb-14,.lzm-local-controls .mb-10{margin-bottom:0}
.lzm-local-controls button{max-width:100%;white-space:normal;font-size:11px;line-height:1.5}
.lzm-local-controls svg{max-width:100%}
.lzm-reset-row{margin-bottom:16px;border-color:#a9c5bf22;background:#9ac3b706;min-height:70px}
.lzm-reset-row:disabled{opacity:.4;cursor:default}
.lzm-reset-row kbd{color:#87a39c;font:10px ui-monospace,monospace;border:1px solid #9cc4b52d;border-radius:5px;padding:4px 7px}
.lzm-panel-footer{display:flex;align-items:center;gap:9px;flex:none;min-height:52px;border-top:1px solid #a2c2c516;padding:0 20px;color:#708e97;font-size:9px;background:#04101822}
.lzm-panel-footer>span{display:flex;align-items:center;gap:7px;flex:1}
.lzm-panel-footer button{display:grid;place-items:center;width:36px;min-height:44px;color:#80a5a1;border:0;background:transparent;border-radius:9px;cursor:pointer}
.lzm-panel-footer>kbd{border:1px solid #a4c2ba23;border-radius:4px;padding:3px 5px;font:9px ui-monospace,monospace;color:#728f8e}
.lzm-info{width:100%;max-width:100%;border:0;background:transparent;box-shadow:none;display:flex;flex-direction:column;overflow:visible}
.lzm-info>header{padding:0 0 16px}
.lzm-info>[role=tablist]{padding-inline:0;gap:3px}
.lzm-info>[role=tablist] button{padding-inline:8px;font-size:11px;min-height:44px}
.lzm-info #lz-tabpanel{max-height:none;overflow:visible;padding:18px 0;font-size:12px;line-height:1.85}
.lzm-info>div:last-child{padding-inline:0}
.lzm-empty{text-align:center;padding:32px 8px;color:#91aea9}
.lzm-empty>svg{margin:0 auto 18px;color:#8db6a5}
.lzm-empty h3{font-size:22px;font-weight:450;color:#d3e5da;margin:0 0 10px}
.lzm-empty p{font-size:12px;line-height:1.9;margin:0 0 24px;color:#87a1a6}
.lzm-panel .lzx-seg{border-radius:11px;background:#b3d8cd09;padding:3px;flex-wrap:wrap}
.lzm-panel .lzx-seg button{border-radius:8px;font-size:11px;min-height:44px;padding-inline:8px;flex:1;white-space:normal;line-height:1.5}
.lzm-panel .lzx-seg button[aria-checked=true]{color:#183a2c;background:#a3cbb5;font-weight:600}
.lzm-panel .lzx-btn{font-size:11px;border-radius:10px;background:#a1c8ba08;border-color:#91bcae29}
.lzm-panel [role=radiogroup]+p{font-size:10px}
.lzm-panel button,.lzm-panel input,.lzm-panel select,.lzm-menu-trigger{touch-action:manipulation}
.lzm-panel button:focus-visible,.lzm-panel input:focus-visible,.lzm-panel select:focus-visible,.lzm-panel summary:focus-visible,.lzm-menu-trigger:focus-visible,.lzm-mission-status:focus-visible{outline:2px solid #9ed1b8;outline-offset:3px}
.lzm-panel[dir=rtl]{font-family:var(--lz-urdu-font,"Noto Naskh Arabic",system-ui,sans-serif)}
.lzm-panel[dir=rtl] .lzm-section-heading h2{font-size:25px;letter-spacing:0;line-height:1.6}
.lzm-panel[dir=rtl] .lzm-navigation-row b{font-size:14px}
.lzm-panel[dir=rtl] .lzm-navigation-row small{font-size:12px;line-height:1.8}
.lzm-panel[dir=rtl] .lzm-tabs button{font-size:12px}
.lzm-hud[data-reduced=true] .lzm-backdrop,.lzm-hud[data-reduced=true] .lzm-panel{animation:none}
@keyframes lzm-fade{from{opacity:0}to{opacity:1}}
@keyframes lzm-slide{from{opacity:0;transform:translateX(-16px)}to{opacity:1;transform:none}}
@media(max-width:600px){
 .lzm-topbar{top:max(14px,env(safe-area-inset-top));inset-inline:14px}
 .lzm-toolbar{gap:12px}.lzm-wordmark{font-size:9px;letter-spacing:2px}.lzm-stage-title{display:none}
 .lzm-menu-trigger{min-height:44px;padding:0 13px;border-radius:12px;font-size:11px;gap:9px}
 .lzm-camera-dock{bottom:max(16px,env(safe-area-inset-bottom))}
 .lzm-backdrop{background:#020b1255}
 .lzm-panel{inset-block:0;left:0;width:min(410px,calc(100% - 14px));border-radius:0 20px 20px 0;border-block:0;border-inline-start:0;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}
 .lzm-panel-header{padding:16px 18px 0}.lzm-panel-topline{margin-bottom:16px}.lzm-section-heading{margin-bottom:15px}.lzm-section-heading h2{font-size:25px}
 .lzm-search-field input{font-size:16px}.lzm-search-result{gap:8px;padding-inline:8px}
 .lzm-panel-body{padding:18px 18px 23px}.lzm-panel-footer{padding-inline:18px}
 .lzm-current-card{padding:16px}.lzm-navigation-row{min-height:70px;padding-inline:6px;gap:10px}.lzm-navigation-row small{font-size:10px}
 .lzm-mission-status{margin-inline-start:auto;min-height:44px;padding-inline:10px;font-size:10px}
}
@media(max-width:350px){
 .lzm-panel{width:calc(100% - 10px)}.lzm-panel-header{padding-inline:14px}.lzm-panel-body{padding-inline:14px}.lzm-panel-footer{padding-inline:14px}
 .lzm-tabs button{font-size:9px;gap:4px}.lzm-tabs svg{width:14px}.lzm-current-card>strong{font-size:19px}.lzm-navigation-row b{font-size:12px}
 .lzm-row-icon{width:32px;height:36px}.lzm-navigation-row{gap:9px}.lzm-panel .lzx-seg button{font-size:10px;padding-inline:6px}
 .lzm-search-filters{grid-template-columns:repeat(2,minmax(0,1fr))}.lzm-search-result-mark{width:29px}.lzm-search-result>svg{width:13px}
}
@media(prefers-reduced-motion:reduce){.lzm-backdrop,.lzm-panel{animation:none}}
`;
