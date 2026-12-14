/* Silent website companion. Uses the current project's existing private tutor records. */
(function(){
const owner=()=>window.LouieAccessRole==='edit';
const project=()=>window.LouieWorkTeacherContext?.()?.id||window.LouieProjectScope?.project?.()||null;
const track=id=>{const customer=window.LouieWorkTeacherContext?.();return customer?.id===id?customer:db.personal.tracks.find(t=>t.id===id)};
let mini=false,lastMarkup='',opened=false,scope=null,history=null,loading=false,failure='',epoch=0,clickTimer=null;
let folded=false;try{folded=localStorage.getItem('louie-naiwa-folded')==='true'}catch{}
const root=document.createElement('div');root.id='naiwaCompanion';root.setAttribute('aria-label','奶蛙');root.setAttribute('role','complementary');document.body.append(root);
const workPage=()=>owner()&&page==='track'&&window.LouieProjectScope?.project?.()==='work';
window.LouieNaiwaMiniOpen=()=>mini&&opened&&workPage();
function setMarkup(markup){
 if(markup===lastMarkup)return;
 const active=document.activeElement?.id==='teacherQuestion';
 lastMarkup=markup;
 root.innerHTML=markup;
 const messages=root.querySelector('#teacherMessages');
 if(messages)messages.scrollTop=messages.scrollHeight;
 if(active)root.querySelector('#teacherQuestion')?.focus({preventScroll:true});
}
function drawMini(){
 const title=window.LouieWorkTeacherContext?.()?.name||'工作问答';
 const ready=teacherData?.projectId===scope;
 const body=loading?'<p class="naiwa-note" role="status">正在读取对话…</p>':
  failure?`<p class="naiwa-note" role="alert">${esc(failure)}</p><button type="button" onclick="openNaiwaMini(true)">重试</button>`:
  ready?teacherCompactView():'<p class="naiwa-note">正在读取对话…</p>';
 root.hidden=false;
 setMarkup(`<section class="naiwa-panel naiwa-chat-panel" role="dialog" aria-label="奶蛙工作问答">
  <div class="naiwa-heading"><strong>${esc(title)}</strong><div class="actions"><button type="button" onclick="workAiTools()">AI 工具</button>
   <button type="button" onclick="expandNaiwaMini()" aria-label="展开问答">展开</button>
   <button type="button" onclick="closeNaiwaMini()" aria-label="收起问答">×</button>
  </div></div>
  ${body}
 </section><button class="naiwa-avatar" onclick="naiwaAvatarClick(event)" ondblclick="hideNaiwa(event)" aria-label="收起奶蛙问答" aria-expanded="true"><img src="naiwa.png" alt="奶蛙" width="80" height="80" draggable="false"></button>`);
}
window.openNaiwaMini=async function(retry=false){
 if(!workPage())return;
 clearTimeout(clickTimer);
 if(folded){folded=false;try{localStorage.removeItem('louie-naiwa-folded')}catch{}}
 const id=project();
 const retain=teacherData?.projectId===id;
 if(mini&&opened&&scope===id&&loading)return;
 const ticket=++epoch;
 scope=id;mini=true;opened=true;failure='';history=null;loading=false;
 selectTeacherProject(id);
 if(retain&&!retry){draw();return}
 loading=true;draw();
 try{
  const result=await teacherRequest('/api/teacher');
  if(ticket!==epoch||!window.LouieNaiwaMiniOpen()||project()!==id)return;
  teacherData=result;
  teacherChatId=result.state.chats.at(-1)?.id||null;
 }catch(error){
  if(ticket===epoch)failure=error.message||'对话读取失败，请重试。';
 }finally{if(ticket===epoch){loading=false;draw()}}
};
window.closeNaiwaMini=function(){mini=false;opened=false;epoch++;loading=false;failure='';draw()};
window.expandNaiwaMini=function(){if(!window.LouieNaiwaMiniOpen())return;window.closeNaiwaMini();go('teacher')};
function draw(){if(window.LouieNaiwaMiniOpen()){drawMini();return}const t=track(scope);root.hidden=folded||['selfdiscipline','privateSpace'].includes(project());const markup=`<section class="naiwa-panel" ${opened?'':'hidden'} role="dialog" aria-label="奶蛙项目问答"><div class="naiwa-heading"><div><strong>奶蛙</strong><small>${esc(t?.name||'跟随当前项目')}</small></div>${owner()?'<button type="button" onclick="workAiTools()">AI 工具</button>':''}<button onclick="toggleNaiwa()" aria-label="关闭">×</button></div>${!owner()?'<p class="naiwa-note">奶蛙在这里陪您逛逛。问答只在个人模式开放。</p>':!t?`<p class="naiwa-note">选一个项目，接着聊。</p><div class="naiwa-projects">${db.personal.tracks.filter(t=>!['selfdiscipline','privateSpace'].includes(t.id)).map(t=>`<button onclick="chooseNaiwaProject('${esc(t.id)}')">${esc(t.name)}</button>`).join('')}</div>`:loading?'<p class="naiwa-note" role="status">正在找回这个项目的对话…</p>':failure?`<p class="naiwa-note" role="status">${esc(failure)}</p><button onclick="reloadNaiwa()">重试读取</button>`:`<div class="naiwa-history">${history?.state.chats.length?history.state.chats.slice().reverse().slice(0,5).map(c=>`<button onclick="openNaiwaChat('${esc(c.id)}')"><span>${esc(c.title)}</span><small>${esc(c.messages.at(-1)?.createdAt?.slice(0,10)||c.createdAt.slice(0,10))}</small></button>`).join(''):'<p class="naiwa-note">这个项目还没有对话。</p>'}</div><div class="naiwa-actions"><button class="primary" onclick="openNaiwaChat()">进入${esc(t.name)}问答</button><button onclick="openNaiwaChat('',true)">新对话</button></div>`}</section><button class="naiwa-avatar" onclick="naiwaAvatarClick(event)" ondblclick="hideNaiwa(event)" aria-expanded="${opened}" aria-label="打开奶蛙${t?' · '+esc(t.name):''}"><img src="naiwa.png" alt="奶蛙" width="80" height="80" draggable="false"></button>`;setMarkup(markup);}
async function read(){const id=scope;if(!opened||!owner()||!id||['selfdiscipline','privateSpace'].includes(id)||!track(id))return;const ticket=++epoch;loading=true;failure='';history=null;draw();try{const result=await teacherRequest('/api/teacher');if(ticket!==epoch||project()!==id||scope!==id||!owner())return;if(result.projectId!==id)throw Error('项目已切换，请重新打开奶蛙。');history=result}catch(e){if(ticket===epoch&&scope===id)failure=e.message||'对话读取失败，请重试。'}finally{if(ticket===epoch){loading=false;draw()}}}
function sync(){
 const next=project();
 if(mini&&!workPage()){mini=false;opened=false;loading=false;failure='';epoch++;draw();}
 if(next===scope){if(window.LouieNaiwaMiniOpen())draw();return}
 if(window.LouieNaiwaMiniOpen()){void window.openNaiwaMini();return}
 clearTimeout(clickTimer);scope=next;epoch++;history=null;loading=false;failure='';draw();if(opened)void read();
}
window.toggleNaiwa=function(){if(folded){folded=false;try{localStorage.removeItem('louie-naiwa-folded')}catch{}}opened=!opened;sync();draw();if(opened&&!loading)void read();};
window.foldNaiwa=function(){mini=false;opened=false;folded=true;epoch++;loading=false;history=null;try{localStorage.setItem('louie-naiwa-folded','true')}catch{}draw();};
window.hideNaiwa=function(event){event?.preventDefault();clearTimeout(clickTimer);window.foldNaiwa();if(page==='settings')render()};
window.showNaiwa=function(){mini=false;folded=false;opened=false;try{localStorage.removeItem('louie-naiwa-folded')}catch{}draw();if(page==='settings')render()};
window.naiwaAvatarClick=function(event){clearTimeout(clickTimer);if(event?.detail>1)return;const target=project();clickTimer=setTimeout(async()=>{if(folded||project()!==target)return;if(workPage()){if(window.LouieNaiwaMiniOpen())window.closeNaiwaMini();else void window.openNaiwaMini();return}if(!owner()||!target){window.toggleNaiwa();return}opened=true;history=null;await read();if(!folded&&project()===target&&history)await window.openNaiwaChat();},400)};
const previousSettings=settingsView;settingsView=function(){return previousSettings()+(folded?'<section class="card"><h2>奶蛙</h2><button onclick="showNaiwa()">显示奶蛙</button></section>':'')};
window.reloadNaiwa=()=>{if(owner())void read()};
window.chooseNaiwaProject=function(id){if(!owner()||!track(id))return;if(typeof teacherBusy!=='undefined'&&teacherBusy){toast('奶蛙正在回答，请稍候再切换。');return}openTrack(id);sync();};
window.openNaiwaChat=async function(id='',fresh=false){const current=scope;if(!owner()||!current||current!==project()||!track(current))return;if(teacherBusy){toast('奶蛙正在回答，请稍候。');return}if(!history){await read();if(!history)return}if(current!==project()||current!==scope)return;if(id&&!history.state.chats.some(c=>c.id===id))return;selectTeacherProject(current);teacherData=history;teacherTab='chat';teacherError='';teacherChatId=id||history.state.chats.at(-1)?.id||null;opened=false;draw();go('teacher');if(fresh)await newTeacherChat();};
const previousRender=render;render=function(){previousRender();sync();};
document.addEventListener('click',event=>{if(!event.composedPath().includes(root)){clearTimeout(clickTimer);if(opened&&!mini){opened=false;draw()}}});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&opened&&!document.querySelector('dialog[open]')){if(mini)window.closeNaiwaMini();else{opened=false;draw()}root.querySelector('.naiwa-avatar')?.focus()}});
const style=document.createElement('style');style.textContent=`body.qa-page #naiwaCompanion{bottom:100px}#naiwaCompanion{position:fixed;right:22px;bottom:18px;z-index:60;color:var(--ink,#2c3730);font-size:14px}.naiwa-avatar{display:flex;flex-direction:column;align-items:center;gap:2px;border:0!important;background:transparent!important;padding:0!important;box-shadow:none!important;color:inherit;cursor:pointer}.naiwa-avatar img{object-fit:contain;filter:drop-shadow(0 7px 8px #0002);transform-origin:50% 85%;transition:transform .2s}.naiwa-avatar:hover img{transform:translateY(-4px) rotate(-3deg)}.naiwa-avatar:active img{transform:scale(1.08,.9)}.naiwa-avatar span{font-size:11px;max-width:100px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:3px 9px;border:1px solid var(--line,#dce4dc);border-radius:20px;background:var(--paper,#fffdf7)}.naiwa-panel{position:absolute;right:0;bottom:92px;width:320px;max-width:calc(100vw - 32px);padding:20px;background:var(--paper,#fffdf7);border:1px solid var(--line,#dce4dc);border-radius:20px;box-shadow:0 16px 56px #182b2326;max-height:65dvh;overflow:auto}.naiwa-panel[hidden]{display:none}.naiwa-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}.naiwa-heading strong{font-size:19px}.naiwa-heading small{display:block;color:var(--muted);margin-top:4px}.naiwa-heading button{border:0;background:none;font-size:22px;padding:0 7px}.naiwa-note{color:var(--muted);line-height:1.7;margin:12px 0}.naiwa-projects{display:grid;grid-template-columns:1fr 1fr;gap:8px}.naiwa-projects button{text-align:left;padding:10px}.naiwa-history{display:grid;gap:6px;margin:10px 0 16px}.naiwa-history button{display:flex;align-items:center;gap:12px;justify-content:space-between;text-align:left;width:100%;padding:12px}.naiwa-history span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.naiwa-history small{font-size:11px;white-space:nowrap;color:var(--muted)}.naiwa-actions{display:flex;gap:8px;flex-wrap:wrap}.naiwa-actions button{padding:9px 12px}.naiwa-footer{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:16px;padding-top:12px;border-top:1px solid var(--line);font-size:11px;color:var(--muted)}.naiwa-footer button{border:0;background:none;padding:0;color:inherit;font-size:11px}.naiwa-folded .naiwa-avatar img{display:none}.naiwa-folded .naiwa-avatar span{font-size:12px;padding:7px 12px}body:has(dialog[open]) #naiwaCompanion{visibility:hidden}@media(max-width:600px){#naiwaCompanion{right:12px;bottom:12px}.naiwa-avatar img{width:64px;height:64px}.naiwa-panel{bottom:76px;width:300px}}@media(prefers-reduced-motion:reduce){.naiwa-avatar img{transition:none}.naiwa-avatar:hover img{transform:none}}
#naiwaCompanion .naiwa-chat-panel{width:430px;max-height:min(72dvh,680px);overflow:auto}
.naiwa-chat-panel .naiwa-heading{gap:10px}.naiwa-chat-panel .naiwa-heading strong{overflow-wrap:anywhere;min-width:0}
.naiwa-chat-panel .naiwa-heading .actions{gap:4px;flex-wrap:nowrap}
.naiwa-chat-panel .naiwa-heading button{font-size:13px;white-space:nowrap}
.naiwa-chat-tools,.naiwa-chat-compose{display:flex;align-items:center;gap:8px}
.naiwa-chat-tools select{flex:1;min-width:0;margin:0}
.naiwa-chat-messages{min-height:100px;max-height:min(43dvh,380px);overflow:auto;overscroll-behavior:contain;padding:8px 0}
.naiwa-chat-messages .teacher-message{max-width:100%;overflow-wrap:anywhere}
.naiwa-chat-compose textarea{flex:1;min-width:0;min-height:56px;margin:0;resize:vertical}
.naiwa-chat-compose button{flex:none}
@media(max-width:600px){#naiwaCompanion .naiwa-chat-panel{width:calc(100vw - 32px);max-height:70dvh}}
`;document.head.append(style);
scope=project();draw();window.LouieNaiwaReady=true;
})();
