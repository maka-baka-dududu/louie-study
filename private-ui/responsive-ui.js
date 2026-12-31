(()=>{const style=document.getElementById("louie-responsive-layout")||document.createElement("style");style.id="louie-responsive-layout";style.textContent="/* Adapt layout to available space, without changing stored appearance or data. */\nhtml{-webkit-text-size-adjust:100%;text-size-adjust:100%}main,#view,.card,.two>*,.grid>*,.direction-grid>*,.pagehead>*,.teacher-layout>*{min-width:0}.pagehead,.finance-section{gap:12px}.pagehead h1{overflow-wrap:anywhere}.direction-card>div,.home-gateway-copy,.row>div:first-child{min-width:0}.direction-card h2,.row b,.resource h3,.session-note{overflow-wrap:anywhere}img,video,canvas{max-width:100%}.responsive-table{max-width:100%;overflow:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch}.responsive-table table{min-width:100%;margin:0}.teacher-message-body pre,pre code{max-width:100%;overflow-x:auto}.mobile-nav-backdrop{display:none}#naiwaCompanion[hidden]{display:none!important}\n@media(min-width:901px) and (max-width:1150px){body:not(.sidebar-folded)>aside{width:218px;padding-inline:16px}body:not(.sidebar-folded) main{margin-left:218px;padding-inline:24px}.qa-page .teacher-layout{grid-template-columns:190px minmax(0,1fr)}}\n@media(max-width:900px){\n body{font-size:14px;min-width:0;width:100%;overflow-x:hidden;overflow-x:clip}body>aside,body.sidebar-folded>aside,body.qa-page>aside,body.algo-page>aside{position:sticky;inset:0 0 auto;top:0;z-index:100;width:100%;height:auto;flex:none;display:block;overflow:visible;padding:10px max(14px,env(safe-area-inset-right)) 10px max(14px,env(safe-area-inset-left));border-right:0;border-bottom:1px solid var(--line);transition:none}\n body>aside .brand-row,body.sidebar-folded>aside .brand-row{display:flex;flex-direction:row;justify-content:space-between;align-items:center;gap:10px}body>aside .brand-row h2{font-size:19px;letter-spacing:-.5px;min-width:0}body.sidebar-folded .brand-full{display:inline}body.sidebar-folded .brand-mark{display:none}body>aside #sidebarToggle,body.sidebar-folded>aside #sidebarToggle{width:40px;height:40px;font:23px/1 system-ui;padding:0}body>aside>small,body>aside>footer{display:none}\n body>aside #nav,body.sidebar-folded>aside #nav{display:none;margin:0;position:fixed;top:var(--mobile-nav-top,62px);bottom:0;left:0;width:min(300px,85vw);padding:12px 12px max(22px,env(safe-area-inset-bottom));overflow-y:auto;overflow-x:hidden;scrollbar-width:none;background:inherit;box-shadow:8px 15px 36px #12251e22;align-content:start;flex:none}\n body.mobile-nav-open>aside #nav{display:grid}body.mobile-nav-open>aside .nav-label,body.mobile-nav-open.sidebar-folded .nav-label{display:inline;white-space:normal;overflow-wrap:anywhere}body>aside #nav button,body.sidebar-folded>aside #nav button{min-height:44px;justify-content:flex-start;padding:11px 14px;font-size:14px;gap:12px;text-align:left;white-space:normal}body>aside #nav .nav-section{font-size:11px;padding:12px 14px 4px}body>aside #nav .nav-glyph{flex:0 0 18px;font-size:15px}body.mobile-nav-open{overflow:hidden}\n .mobile-nav-backdrop:not([hidden]){position:fixed;inset:var(--mobile-nav-top,62px) 0 0;z-index:99;display:block;width:100%;height:auto;margin:0;padding:0;border:0;border-radius:0;background:#0b201a55;backdrop-filter:blur(2px)}\n body main,body.sidebar-folded main,body.qa-page main,body.algo-page main,body.travel-page main,body:has(#tripPlanner) main{width:100%;max-width:none;margin-left:0;padding:14px max(14px,env(safe-area-inset-right)) max(24px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left));transition:none}\n body main>header,body.access-editing main>header{display:flex;align-items:center;flex-wrap:wrap;gap:9px;padding:12px!important;min-height:0;border-radius:14px}header #crumb{max-width:none;min-width:0;flex:1 1 100%;font-size:12px;gap:6px}#crumb button{white-space:normal;text-align:left}#louieAccessControls{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-left:auto}#louieAccessControls button,body.access-editing #louieAccessControls button{min-height:40px;font-size:13px;padding:8px 11px;white-space:nowrap}\n .pagehead{margin:20px 0 16px;display:flex;flex-wrap:wrap;gap:12px;align-items:center}.pagehead h1{font-size:27px;margin:0;line-height:1.3}.pagehead .actions{max-width:100%;gap:8px}.pagehead button{min-height:40px}.card{padding:18px;border-radius:16px;margin-bottom:14px}.two,.grid,.direction-grid{gap:14px}.tabs{gap:7px;margin:18px 0}.tabs button,.track-actions button{min-height:40px}.track-actions{gap:8px;margin-bottom:18px}.track-actions button{padding:9px 12px}.actions{max-width:100%}.library-toolbar input,.library-toolbar select{min-width:0;max-width:100%}.library-toolbar input{flex-basis:100%}.formgrid{gap:12px}\n input,select,textarea{min-width:0;max-width:100%;font-size:16px}input:not([type=checkbox]):not([type=radio]):not([type=range]),select{min-height:44px}input[type=checkbox],input[type=radio]{flex:none}button,summary{touch-action:manipulation}label{overflow-wrap:anywhere}dialog,#modal{width:calc(100vw - 24px);max-width:620px;max-height:calc(var(--app-height,100dvh) - 28px);padding:20px;overscroll-behavior:contain;overflow:auto}dialog::backdrop{backdrop-filter:blur(3px)}dialog h2{padding-right:28px}dialog .actions{gap:8px}#toast{max-width:calc(100vw - 32px);width:max-content;bottom:max(18px,env(safe-area-inset-bottom));font-size:13px}\n .home-layout{padding-top:12px;gap:24px}.home-introduction{padding:12px 0}.home-introduction h1{font-size:clamp(32px,6vw,44px);letter-spacing:-1px}.home-gateway{padding:18px}.home-gateway-copy strong{font-size:16px}.direction-card{width:100%;padding:18px;gap:12px}.direction-card p{font-size:13px}.finance-row{align-items:flex-start}.finance-row .actions{justify-content:flex-end;flex-wrap:wrap}.finance-stats .card{padding:16px}.finance-stats strong{font-size:clamp(19px,4.8vw,28px)}.finance-section h2{font-size:18px}.finance-trend-ranges{flex-wrap:wrap;gap:5px}.finance-trend-ranges button{min-height:36px;padding:6px 10px}.finance-tabs button{font-size:13px;padding:8px 12px}.finance-sum{float:none;display:block;margin-top:5px}\n body.qa-page{display:flex;flex-direction:column;height:var(--app-height,100dvh);min-height:0;overflow:hidden}.qa-page main{display:flex;flex:1;flex-direction:column;height:auto;min-height:0;overflow:hidden;padding-block:10px}.qa-page main>header{flex:none}.qa-page #view{display:flex;flex-direction:column;flex:1;min-height:0}.qa-page .pagehead{flex:none;margin:12px 0 9px;min-height:0}.qa-page .pagehead h1{font-size:23px}.qa-page .teacher-tabs{flex:none;gap:6px;margin:0 0 10px;padding-bottom:8px;overflow-x:auto;flex-wrap:nowrap;scrollbar-width:none}.qa-page .teacher-tabs button{white-space:nowrap;padding:8px 12px;min-height:38px;font-size:13px}.qa-page .teacher-pane{flex:1;min-height:0;overflow:auto}.qa-page .chat-pane{overflow:hidden}.qa-page .teacher-layout{display:flex;flex-direction:column;gap:10px;height:100%;min-height:0}.qa-page .teacher-history{flex:none;height:auto;max-height:96px;padding:8px;display:flex;flex-direction:row;flex-wrap:wrap;align-items:center;gap:6px;margin:0;overflow:auto}.qa-page .teacher-new{width:auto;min-height:36px;margin:0;white-space:nowrap;padding:6px 9px;font-size:12px}.qa-page .teacher-thread-list{display:flex;flex-direction:row;flex:1;min-width:100px;max-height:42px;overflow-x:auto;overflow-y:hidden;gap:6px;scrollbar-width:none}.qa-page .teacher-thread{min-width:88px;max-width:150px;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;padding:7px 10px;margin:0;font-size:12px}.qa-page .teacher-delete-thread{padding:2px 6px;margin:0;font-size:11px;max-width:none;min-height:28px}.qa-page .teacher-conversation{flex:1;min-height:0;height:auto;display:flex;flex-direction:column;margin:0;padding:0;overflow:hidden}.qa-page .teacher-messages{flex:1;min-height:0;overflow:auto;padding:16px 13px;overscroll-behavior:contain}.qa-page .teacher-message{max-width:100%;padding:14px;font-size:15px;line-height:1.8}.qa-page .teacher-message-body{overflow-wrap:anywhere;min-width:0}.qa-page .teacher-message-body pre{max-width:100%;overflow:auto}.qa-page .teacher-composer{padding:10px 12px max(10px,env(safe-area-inset-bottom));flex:none}.qa-page .teacher-composer textarea{font-size:16px;height:64px;min-height:52px;max-height:100px}.qa-page .teacher-composer-tools{display:flex;flex-wrap:wrap;gap:7px;align-items:center}.qa-page .teacher-composer-tools select{flex:1;max-width:none;min-width:130px;font-size:14px;padding:7px;min-height:40px}.qa-page .teacher-inline-check{font-size:12px;margin:0;gap:5px;white-space:nowrap}.qa-page .teacher-composer-tools button{min-height:40px;padding:7px 14px}.qa-page .teacher-orb{display:none}.qa-page .teacher-welcome{margin:20px 0}.qa-page .teacher-welcome h2{font-size:22px}.qa-page .teacher-error{max-height:74px;flex:none}\n body.travel-page,body:has(#tripPlanner){display:flex;flex-direction:column;height:var(--app-height,100dvh);min-height:0;overflow:hidden}.travel-page main,body:has(#tripPlanner) main{height:auto;min-height:0;flex:1;display:flex;flex-direction:column;overflow:hidden;padding:10px}.travel-page #view{min-height:0;flex:1}.travel-frame-wrap{min-height:0}.travel-frame-wrap iframe{min-width:0;width:100%;height:100%}.travel-heading{flex-wrap:wrap;gap:8px}.travel-heading h1{font-size:21px}.travel-heading .actions{flex-wrap:wrap}.travel-heading button{min-height:38px;font-size:12px;padding:7px 10px}body:has(#tripPlanner) main>header{display:none}#tripPlanner{gap:10px}.trip-toolbar{gap:8px;flex-wrap:wrap}.trip-plan-choice{flex-basis:100%;max-width:none}.trip-plan-choice select{font-size:16px}.trip-toolbar-actions{width:100%;justify-content:flex-start;flex-wrap:wrap;gap:6px}.trip-toolbar-actions>button,.trip-route-menu>summary{min-height:40px;padding:8px 10px;font-size:12px}.trip-route-popover{position:fixed;left:12px;right:12px;top:calc(var(--mobile-nav-top,62px) + 110px);width:auto;margin:0;max-height:calc(var(--app-height,100dvh) - var(--mobile-nav-top,62px) - 140px)}.trip-route-popover .trip-stages{grid-template-columns:1fr 1fr}.trip-layout>.trip-list-panel{width:calc(100% - 16px);right:8px;top:8px;bottom:58px}.trip-full-legend{grid-template-columns:1fr 1fr}.trip-map-wrap{min-width:0}#tripPlanner .trip-map-wrap{min-height:180px}\n .algo-heading{flex-wrap:wrap;gap:10px}.algo-heading select{max-width:100%;width:100%;margin:0;flex-basis:100%;font-size:14px}.practice-toolbar,.studio-toolbar{flex-wrap:wrap}.practice-toolbar>*,.studio-toolbar>*{max-width:100%;min-width:0}#naiwaCompanion{right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom))}.mobile-keyboard #naiwaCompanion{visibility:hidden}.mobile-nav-open #naiwaCompanion{visibility:hidden}.naiwa-panel{max-width:calc(100vw - 24px);max-height:calc(var(--app-height,100dvh) - 120px)}\n}\n@media(max-width:600px){.two,.grid,.direction-grid,.home-gateways,.formgrid,.practice-grid,.studio-grid{grid-template-columns:minmax(0,1fr)}.finance-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.finance-trend svg text{font-size:15px}.home-gateway-copy strong{font-size:16px}.pagehead>.actions{width:100%}.row{gap:10px}.row>.actions{flex-shrink:0}.track-actions button{font-size:13px}.library-toolbar select{flex:1 1 130px}.trip-full-legend{grid-template-columns:1fr 1fr;gap:10px}.finance-section{align-items:flex-start}.storage-metrics{grid-template-columns:1fr 1fr}.teacher-question-card,.teacher-memory-card{padding:16px}#tripPlanner .trip-plan-choice select{font-size:14px}.naiwa-avatar img{width:60px;height:60px}}\n@media(max-width:360px){body main{padding-inline:10px}.card{padding:14px}.finance-stats strong{font-size:19px}.finance-tabs{gap:5px}.finance-tabs button{padding:8px 9px;font-size:12px}.qa-page .teacher-composer-tools select{flex-basis:100%;width:100%}.qa-page .teacher-composer-tools>button{margin-left:auto}.home-introduction h1{font-size:32px}.trip-route-popover .trip-stages{grid-template-columns:1fr}.storage-metrics{grid-template-columns:1fr}}\n@media(max-width:900px) and (max-height:500px){body.qa-page,body.travel-page,body:has(#tripPlanner){height:auto;min-height:100dvh;overflow-y:auto}.qa-page main,.travel-page main,body:has(#tripPlanner) main{height:auto;overflow:visible;flex:none}.qa-page #view{overflow:visible}.qa-page .teacher-pane{overflow:visible}.qa-page .teacher-layout{height:auto;min-height:520px}.qa-page .teacher-conversation{min-height:390px}.qa-page .teacher-messages{max-height:320px;min-height:200px}.travel-frame-wrap,#tripPlanner .trip-map-wrap{min-height:330px}}\n@media(prefers-reduced-motion:reduce){body>aside,body main,.mobile-nav-backdrop{transition:none!important}}\n\n@media(max-width:600px){.finance-tabs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding-bottom:3px}.finance-tabs button{flex:none;white-space:nowrap}}\n@media(max-width:600px){.qa-page .pagehead{flex-wrap:nowrap}.qa-page .pagehead>.actions{width:auto;margin-left:auto}.qa-page .pagehead>.actions button{font-size:12px;padding:7px 10px}}\n#view svg{max-width:100%}\n@media(max-width:900px){.practice-layout,.comparison-board,.guitar-basics-layout{min-width:0}.guitar-fretboard,.guitar-tab{max-width:100%;overflow-x:auto}.practice-layout>*,.comparison-board>*,.guitar-basics-layout>*{min-width:0}}\n@media(max-width:360px){.guitar-memory-grid{grid-template-columns:1fr}}\n\n/* Prevent iOS focus zoom without disabling pinch zoom. */\n@media(max-width:900px){body input:not([type=checkbox]):not([type=radio]):not([type=range]),body textarea,body select{font-size:16px!important}}\n";document.head.append(style)})();
/* Device-local navigation state; never writes learning records or theme preferences. */
(function(){
const media=matchMedia('(max-width:900px)');let mobileOpen=false,baselineHeight=innerHeight,lastWidth=document.documentElement.clientWidth;
const backdrop=document.createElement('button');backdrop.className='mobile-nav-backdrop';backdrop.hidden=true;backdrop.setAttribute('aria-label','关闭导航');backdrop.setAttribute('onclick','closeMobileNavigation()');document.body.append(backdrop);
function layout(){const active=media.matches,top=document.querySelector('body>aside')?.getBoundingClientRect().bottom||62;document.documentElement.style.setProperty('--mobile-nav-top',top+'px');document.body.classList.toggle('mobile-layout',active);document.body.classList.toggle('mobile-nav-open',active&&mobileOpen);backdrop.hidden=!(active&&mobileOpen);if(active){const button=document.querySelector('#sidebarToggle');if(button){button.textContent=mobileOpen?'×':'☰';button.setAttribute('aria-label',mobileOpen?'关闭导航':'打开导航');button.title=mobileOpen?'关闭导航':'打开导航';button.setAttribute('aria-expanded',String(mobileOpen))}}}
const oldApply=applySidebar;applySidebar=function(){oldApply();layout()};
const oldToggle=toggleSidebar;toggleSidebar=function(){if(media.matches){mobileOpen=!mobileOpen;layout()}else oldToggle()};
window.closeMobileNavigation=function(){mobileOpen=false;layout()};
const previousRender=render;render=function(){previousRender();document.querySelectorAll('#view table,#modal table').forEach(table=>{if(table.parentElement.classList.contains('responsive-table'))return;const wrap=document.createElement('div');wrap.className='responsive-table';wrap.setAttribute('role','region');wrap.setAttribute('aria-label','表格，可横向滚动');wrap.tabIndex=0;table.replaceWith(wrap);wrap.append(table)});layout()};
document.addEventListener('click',event=>{if(!media.matches||!mobileOpen)return;const button=event.target.closest('button[data-page]');if(button&&event.composedPath().some(node=>node?.id==='nav'))window.closeMobileNavigation()});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&mobileOpen){window.closeMobileNavigation();document.querySelector('#sidebarToggle')?.focus()}});
function viewport(){const width=document.documentElement.clientWidth;if(width!==lastWidth){lastWidth=width;window.LouieFinanceLayout?.()}const editing=/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||'');if(!editing)baselineHeight=Math.max(baselineHeight,innerHeight);const height=window.visualViewport?.height||innerHeight;document.documentElement.style.setProperty('--app-height',height+'px');document.body.classList.toggle('mobile-keyboard',media.matches&&editing&&height<baselineHeight*.76);layout()}
const mediaChanged=()=>{mobileOpen=false;baselineHeight=innerHeight;applySidebar();viewport()};if(media.addEventListener)media.addEventListener('change',mediaChanged);else media.addListener(mediaChanged);window.addEventListener('resize',viewport);window.visualViewport?.addEventListener('resize',viewport);document.addEventListener('focusin',viewport);document.addEventListener('focusout',viewport);
applySidebar();viewport();

/* Google × Antigravity Design Kit layer: Atmospheric Glass, Editorial Typography, Modern CSS Motion & WCAG AA+ Contrast. */
(()=>{
const dk=document.getElementById('louie-design-kit')||document.createElement('style');
dk.id='louie-design-kit';
dk.textContent=`
:root{
  --dk-ease:cubic-bezier(.16,1,.3,1);
  --dk-glass:rgba(255,255,255,.78);
  --dk-glass-strong:rgba(255,255,255,.88);
  --dk-specular:rgba(255,255,255,.84);
  --dk-shadow:0 10px 30px -16px rgba(18,30,48,.11),0 1px 2px rgba(18,30,48,.04);
  --dk-shadow-hover:0 18px 40px -18px rgba(18,30,48,.17),0 2px 6px rgba(18,30,48,.06);
  --ink:#1e2630;
  --muted:#515c68;
}
html{scroll-behavior:smooth;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility}
body{
  min-height:100dvh;
  font-feature-settings:'cv02','cv03','cv04','cv11';
  background-image:
    radial-gradient(ellipse 68% 52% at 94% -4%,color-mix(in srgb,var(--tint) 92%,transparent),transparent 62%),
    radial-gradient(ellipse 46% 38% at 4% 96%,color-mix(in srgb,var(--accent-soft) 72%,transparent),transparent 64%);
  background-repeat:no-repeat;
  background-attachment:fixed;
}
body:not(.qa-page):not(.algo-page):not(.travel-page):not(.private-shell) main{padding-bottom:112px}
h1,h2,h3,.home-introduction h1,.pagehead h1{text-wrap:balance}
p,.home-intro,.home-description,.about-copy{text-wrap:pretty}
.stat,.focus-number,.timer,.scorecard .stat,.storage-metrics strong,.work-stat-strip strong,.daycolumn small,.filemeta{font-variant-numeric:tabular-nums}

/* Skip link for keyboard accessibility (/a11y-debugging) */
.dk-skip-link{
  position:fixed;top:-64px;left:16px;z-index:2147483600;
  padding:10px 16px;border-radius:10px;
  background:var(--ink);color:#fff;font-size:13px;font-weight:600;text-decoration:none;
  box-shadow:0 10px 28px rgba(0,0,0,.22);
  transition:top .16s var(--dk-ease);
}
.dk-skip-link:focus-visible{top:14px;outline:3px solid var(--green);outline-offset:2px}

/* WCAG AA+ Eyebrow & Muted Contrast */
.eyebrow{color:var(--green);font-size:11px;letter-spacing:.18em;font-weight:700}
small,.muted,.home-kicker,.home-description,.direction-card p,.direction-card small,.home-gateway-copy>span{color:var(--muted)}
body.access-reading #nav button{color:#3c4654}
body.access-reading #nav button:hover{color:var(--ink);background:color-mix(in srgb,var(--accent-soft) 80%,transparent)}
body.access-reading #nav button.active{
  background:color-mix(in srgb,var(--accent-soft) 95%,#fff);
  color:var(--green);
  font-weight:600;
  box-shadow:inset 3px 0 0 var(--green),inset 0 1px 0 rgba(255,255,255,.75),0 2px 10px -4px rgba(18,30,48,.12);
}

/* Atmospheric Glass Shell & Cards (Reading Mode) */
body.access-reading aside{
  background:rgba(255,255,255,.88);
  border-right:1px solid color-mix(in srgb,var(--line) 82%,rgba(255,255,255,.9));
  box-shadow:inset -1px 0 0 rgba(255,255,255,.65),4px 0 28px -14px rgba(18,30,48,.09);
}
@media(min-width:901px){
  body.access-reading aside{
    background:rgba(255,255,255,.72);
    backdrop-filter:blur(22px) saturate(1.3);
    -webkit-backdrop-filter:blur(22px) saturate(1.3);
  }
}
body.access-reading main>header{
  padding:11px 16px;
  border:1px solid color-mix(in srgb,var(--line) 75%,rgba(255,255,255,.9));
  border-radius:14px;
  background:var(--dk-glass);
  backdrop-filter:blur(18px) saturate(1.25);
  -webkit-backdrop-filter:blur(18px) saturate(1.25);
  box-shadow:inset 0 1px 0 var(--dk-specular),0 6px 22px -14px rgba(18,30,48,.09);
}
body:not(.private-shell) .card,
body:not(.private-shell) .project-card,
body:not(.private-shell) .work-stat-strip,
body:not(.private-shell) .scorecard{
  background:var(--dk-glass);
  backdrop-filter:blur(16px) saturate(1.22);
  -webkit-backdrop-filter:blur(16px) saturate(1.22);
  border:1px solid color-mix(in srgb,var(--line) 84%,rgba(255,255,255,.9));
  border-radius:16px;
  box-shadow:inset 0 1px 0 var(--dk-specular),var(--dk-shadow);
  transition:border-color .2s var(--dk-ease),box-shadow .24s var(--dk-ease),transform .24s var(--dk-ease),background-color .2s var(--dk-ease);
}
body:not(.private-shell) .project-card:hover{
  transform:translateY(-2px);
  border-color:color-mix(in srgb,var(--green) 42%,var(--line));
  box-shadow:inset 0 1px 0 var(--dk-specular),var(--dk-shadow-hover);
}
body:not(.private-shell) .direction-card{
  background:transparent;
  border-radius:16px;
}
body:not(.private-shell) .direction-icon,
body:not(.private-shell) .home-gateway-icon{
  box-shadow:inset 0 1px 0 rgba(255,255,255,.75),0 4px 12px -6px color-mix(in srgb,var(--green) 35%,transparent);
  transition:transform .24s var(--dk-ease),background-color .2s var(--dk-ease);
}
.direction-arrow,.home-gateway-arrow{transition:transform .22s var(--dk-ease),color .18s}
.project-card:hover .direction-arrow,.direction-card:hover .direction-arrow,.home-gateway:hover .home-gateway-arrow{
  transform:translate(3px,-2px);
  color:var(--green);
}
.project-card:hover .direction-icon,.home-gateway:hover .home-gateway-icon{transform:scale(1.06)}

/* Tactile Controls & High-Contrast Focus */
button{
  border-radius:10px;
  transition:background-color .16s var(--dk-ease),border-color .16s var(--dk-ease),box-shadow .2s var(--dk-ease),transform .14s var(--dk-ease),color .16s;
}
button:active:not(:disabled){transform:scale(.985)}
button.primary{
  font-weight:600;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 6px 16px -8px color-mix(in srgb,var(--green) 58%,transparent);
}
button.primary:hover:not(:disabled){
  box-shadow:inset 0 1px 0 rgba(255,255,255,.32),0 10px 22px -10px color-mix(in srgb,var(--green) 68%,transparent);
}
button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,summary:focus-visible{
  outline:2px solid var(--green);
  outline-offset:2px;
}
input,select,textarea{border-radius:10px;transition:border-color .16s,box-shadow .16s,background-color .16s}
.tag{border-radius:999px;padding:3px 10px;font-weight:600;border:1px solid color-mix(in srgb,var(--green) 16%,transparent)}

/* Editorial Home Hero (gemini-frontend-design + Atmospheric Glass) */
.home-layout{position:relative;gap:40px 52px;padding-top:46px}
.home-introduction{position:relative;padding:24px 0 8px}
.home-introduction::before{
  content:'';position:absolute;left:-44px;top:-22px;width:min(460px,82vw);height:240px;
  border-radius:999px;pointer-events:none;z-index:-1;
  background:radial-gradient(ellipse at 32% 45%,color-mix(in srgb,var(--tint) 75%,transparent),transparent 72%);
  filter:blur(26px);opacity:.72;
}
.home-kicker{
  display:inline-flex;align-items:center;gap:9px;
  padding:6px 14px 6px 11px;border-radius:999px;
  background:var(--dk-glass);
  border:1px solid color-mix(in srgb,var(--line) 85%,rgba(255,255,255,.9));
  backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);
  box-shadow:inset 0 1px 0 var(--dk-specular),0 4px 14px -8px rgba(18,30,48,.12);
  font-size:12px;font-weight:600;letter-spacing:.08em;color:var(--ink);
}
.home-status-dot{animation:dkPulse 2.8s ease-in-out infinite}
.home-introduction h1{
  font-size:clamp(42px,5vw,68px);line-height:1.12;letter-spacing:-.04em;font-weight:650;
  margin:26px 0 20px;color:var(--ink);
}
.home-intro{font-size:clamp(16px,1.5vw,19px);line-height:1.78;color:var(--ink);opacity:.9;max-width:580px}
.home-description{font-size:13.5px;line-height:1.85;max-width:460px}
.home-gateways{
  padding-top:26px;
  border-top:1px solid color-mix(in srgb,var(--line) 82%,transparent);
  gap:20px;
}
.home-gateway{
  background:var(--dk-glass);
  backdrop-filter:blur(18px) saturate(1.25);
  -webkit-backdrop-filter:blur(18px) saturate(1.25);
  border:1px solid color-mix(in srgb,var(--line) 85%,rgba(255,255,255,.92));
  border-radius:18px;
  padding:24px 22px;
  box-shadow:inset 0 1px 0 var(--dk-specular),var(--dk-shadow);
  transition:transform .24s var(--dk-ease),border-color .2s var(--dk-ease),box-shadow .24s var(--dk-ease),background-color .2s;
}
.home-gateway:hover{
  background:var(--dk-glass-strong);
  border-color:color-mix(in srgb,var(--green) 52%,var(--line));
  transform:translateY(-3px);
  box-shadow:inset 0 1px 0 #fff,var(--dk-shadow-hover);
}
.home-gateway-icon{width:38px;height:38px;border-radius:11px;font-size:18px}
.home-gateway-copy strong{font-size:16.5px;letter-spacing:-.01em;color:var(--ink)}
.home-gateway-copy>span{font-size:12.5px;line-height:1.65}

/* Owner Editing Atelier (Warm Gold + Frosted Vellum + WCAG >= 6.4:1) */
body.access-editing{
  min-height:100dvh;
  --ink:#2d2417;
  --muted:#5f523c;
  --green:#8f6923;
  --accent-hover:#735216;
  --dk-glass:rgba(255,253,246,.82);
  --dk-glass-strong:rgba(255,252,242,.93);
  --dk-specular:rgba(255,250,234,.88);
  --dk-shadow:0 12px 32px -16px rgba(92,66,20,.14),0 1px 3px rgba(92,66,20,.05);
  --dk-shadow-hover:0 20px 42px -18px rgba(92,66,20,.20),0 2px 6px rgba(92,66,20,.08);
  background-color:#f4eedf;
  background-image:
    radial-gradient(ellipse 68% 52% at 94% -4%,rgba(223,200,148,.42),transparent 62%),
    radial-gradient(ellipse 46% 38% at 6% 96%,rgba(235,218,176,.35),transparent 62%);
  background-repeat:no-repeat;
  background-attachment:fixed;
}
body.access-editing aside{
  --muted:#c9b894;
  background:linear-gradient(168deg,rgba(48,41,29,.97),rgba(28,25,19,.99));
  box-shadow:inset -1px 0 0 rgba(236,211,157,.14),6px 0 32px -10px rgba(24,18,8,.28);
}
@media(min-width:901px){
  body.access-editing aside{
    backdrop-filter:blur(22px) saturate(1.2);
    -webkit-backdrop-filter:blur(22px) saturate(1.2);
  }
}
body.access-editing main>header{
  background:linear-gradient(108deg,rgba(53,48,34,.92),rgba(38,35,27,.94));
  backdrop-filter:blur(18px) saturate(1.2);
  -webkit-backdrop-filter:blur(18px) saturate(1.2);
  box-shadow:inset 0 1px 0 rgba(245,218,148,.22),0 10px 28px -14px rgba(36,26,10,.32);
}
body.access-editing #view .card,
body.access-editing #view .project-card,
body.access-editing #view .home-gateway,
body.access-editing #view .work-stat-strip{
  background:var(--dk-glass);
  border-color:rgba(207,181,127,.68);
}
body.access-editing #view .home-gateway:hover,
body.access-editing #view .project-card:hover{
  background:var(--dk-glass-strong);
  border-color:#b58d3f;
}
body.access-editing .home-kicker{
  background:rgba(255,252,242,.86);
  border-color:rgba(207,181,127,.72);
  color:#3c2e19;
}

/* Private Starlight Vault (Frosted Midnight Glass + WCAG >= 7.6:1) */
body.private-shell.private-shell{--muted:#a3aabf}
.private-shell .muted,.private-shell small{color:#a3aabf!important}
.private-shell .card,.private-shell dialog{
  background:rgba(20,23,34,.72)!important;
  backdrop-filter:blur(22px) saturate(1.35);
  -webkit-backdrop-filter:blur(22px) saturate(1.35);
  border:1px solid rgba(154,169,219,.18)!important;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.10),0 16px 40px -18px rgba(0,0,0,.62)!important;
}
.private-shell button.private-portal{
  background:linear-gradient(145deg,rgba(28,33,52,.72),rgba(14,17,28,.76))!important;
  backdrop-filter:blur(22px) saturate(1.38);
  -webkit-backdrop-filter:blur(22px) saturate(1.38);
  border:1px solid rgba(164,180,232,.22)!important;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 18px 44px -18px rgba(0,0,0,.68)!important;
  transition:transform .26s var(--dk-ease),border-color .22s,box-shadow .26s var(--dk-ease)!important;
}
.private-shell button.private-portal:hover{
  transform:translateY(-4px);
  border-color:rgba(188,202,248,.52)!important;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 24px 52px -18px rgba(0,0,0,.8),0 0 28px rgba(138,156,226,.16)!important;
}
.private-portal .portal-arrow{transition:transform .22s var(--dk-ease),color .2s}
.private-shell button.private-portal:hover .portal-arrow{transform:translate(4px,-2px);color:#dce5ff}
.private-portal .portal-description{color:#a3aabf}

/* Modern Native Dialog Choreography (@starting-style) */
dialog{
  border-radius:22px;
  background:var(--dk-glass-strong);
  backdrop-filter:blur(24px) saturate(1.3);
  -webkit-backdrop-filter:blur(24px) saturate(1.3);
  box-shadow:inset 0 1px 0 var(--dk-specular),0 28px 80px -20px rgba(14,22,40,.28);
  transition:opacity .22s var(--dk-ease),transform .24s var(--dk-ease),overlay .22s allow-discrete,display .22s allow-discrete;
}
dialog[open]{opacity:1;transform:translateY(0) scale(1)}
@starting-style{
  dialog[open]{opacity:0;transform:translateY(8px) scale(.975)}
}
dialog::backdrop{
  background:rgba(16,24,38,.42);
  backdrop-filter:blur(6px);
  -webkit-backdrop-filter:blur(6px);
  transition:opacity .22s ease,overlay .22s allow-discrete,display .22s allow-discrete;
}
@starting-style{
  dialog[open]::backdrop{opacity:0}
}

/* Native View Transitions & Staggered Reveal */
::view-transition-old(root){animation:dkVtOut .16s ease both}
::view-transition-new(root){animation:dkVtIn .24s var(--dk-ease) both}
@keyframes dkVtOut{from{opacity:1}to{opacity:0}}
@keyframes dkVtIn{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
@keyframes dkPulse{0%,100%{box-shadow:0 0 0 4px var(--accent-soft)}50%{box-shadow:0 0 0 7px color-mix(in srgb,var(--accent-soft) 50%,transparent)}}
@keyframes dkFadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.home-introduction{animation:dkFadeUp .42s var(--dk-ease) both}
.home-gateway{animation:dkFadeUp .44s var(--dk-ease) both}
.home-gateway:nth-child(2){animation-delay:60ms}
.home-gateway:nth-child(3){animation-delay:120ms}
.direction-grid>.project-card{animation:dkFadeUp .34s var(--dk-ease) both}
.direction-grid>.project-card:nth-child(2){animation-delay:35ms}
.direction-grid>.project-card:nth-child(3){animation-delay:70ms}
.direction-grid>.project-card:nth-child(4){animation-delay:105ms}
.direction-grid>.project-card:nth-child(5){animation-delay:140ms}
.direction-grid>.project-card:nth-child(6){animation-delay:175ms}

/* Scroll-Driven Subtle Lift for Below-the-Fold Cards (Progressive Enhancement) */
@supports (animation-timeline:view()){
  @keyframes dkScrollReveal{from{opacity:.35;transform:translateY(14px)}to{opacity:1;transform:none}}
  .materials>.material,.direction-grid>.project-card:nth-child(n+7){
    animation:dkScrollReveal linear both;
    animation-timeline:view();
    animation-range:entry 0% cover 18%;
  }
}

/* Mobile Polish (never set backdrop-filter on sticky aside so fixed #nav drawer stays viewport-scoped) */
@media(max-width:900px){
  body.access-reading aside #nav{background:rgba(255,255,255,.94);backdrop-filter:blur(20px) saturate(1.25);-webkit-backdrop-filter:blur(20px) saturate(1.25)}
  body.access-editing aside #nav{background:rgba(36,31,22,.97);backdrop-filter:blur(20px) saturate(1.2);-webkit-backdrop-filter:blur(20px) saturate(1.2)}
  .home-introduction::before{left:-16px;height:180px}
  .home-kicker{font-size:11px;padding:5px 11px}
}

/* Respect Reduced Motion Strictly */
@media(prefers-reduced-motion:reduce){
  html{scroll-behavior:auto}
  .home-introduction,.home-gateway,.home-status-dot,.direction-grid>.project-card,.materials>.material{animation:none!important}
  dialog,dialog::backdrop,button,.card,.project-card,.home-gateway,.direction-arrow,.home-gateway-arrow,.private-portal{transition:none!important}
  ::view-transition-old(root),::view-transition-new(root){animation:none!important}
}
`;
document.head.append(dk);

/* Skip-to-main keyboard landmark */
const mainEl=document.querySelector('main');
if(mainEl&&!mainEl.id)mainEl.id='mainContent';
if(mainEl&&!mainEl.hasAttribute('tabindex'))mainEl.setAttribute('tabindex','-1');
if(mainEl&&!document.querySelector('.dk-skip-link')){
  const skip=document.createElement('a');
  skip.className='dk-skip-link';
  skip.href='#mainContent';
  skip.textContent='跳到正文内容';
  document.body.prepend(skip);
}

/* Progressive-enhancement View Transitions on lightweight page switches */
const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const heavyPages=new Set(['aiHq','travelGlobe','travelPlan','travelJournal','algorithms','teacher']);
if(typeof go==='function'&&typeof document.startViewTransition==='function'&&!window.__louieVtPatched){
  window.__louieVtPatched=true;
  const origGo=go;
  go=function(target){
    const current=typeof page==='string'?page:'';
    if(reducedMotion()||window.LouiePrivatePage||heavyPages.has(target)||heavyPages.has(current)||target===current){
      return origGo.apply(this,arguments);
    }
    try{
      document.startViewTransition(()=>origGo.apply(this,arguments));
    }catch{
      return origGo.apply(this,arguments);
    }
  };
}
})();
window.LouieResponsiveReady=true;
})();
