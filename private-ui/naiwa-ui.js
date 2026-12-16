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
function draw(){if(window.LouieNaiwaMiniOpen()){drawMini();return}const t=track(scope);root.hidden=folded||['selfdiscipline','privateSpace'].includes(project());const markup=`<section class="naiwa-panel" ${opened?'':'hidden'} role="dialog" aria-label="奶蛙项目问答"><div class="naiwa-heading"><div><strong>奶蛙</strong><small>${esc(t?.name||'跟随当前项目')}</small></div>${owner()?'<button type="button" onclick="workAiTools()">AI 工具</button>':''}<button onclick="toggleNaiwa()" aria-label="关闭">×</button></div>${owner()&&!window.LouiePrivatePage?'<button style="width:100%;margin:8px 0" onclick="naiwaAssistant()">奶蛙助手 · 快速记录</button>':''}${!owner()?'<p class="naiwa-note">奶蛙在这里陪您逛逛。问答只在个人模式开放。</p>':!t?`<p class="naiwa-note">选一个项目，接着聊。</p><div class="naiwa-projects">${db.personal.tracks.filter(t=>!['selfdiscipline','privateSpace'].includes(t.id)).map(t=>`<button onclick="chooseNaiwaProject('${esc(t.id)}')">${esc(t.name)}</button>`).join('')}</div>`:loading?'<p class="naiwa-note" role="status">正在找回这个项目的对话…</p>':failure?`<p class="naiwa-note" role="status">${esc(failure)}</p><button onclick="reloadNaiwa()">重试读取</button>`:`<div class="naiwa-history">${history?.state.chats.length?history.state.chats.slice().reverse().slice(0,5).map(c=>`<button onclick="openNaiwaChat('${esc(c.id)}')"><span>${esc(c.title)}</span><small>${esc(c.messages.at(-1)?.createdAt?.slice(0,10)||c.createdAt.slice(0,10))}</small></button>`).join(''):'<p class="naiwa-note">这个项目还没有对话。</p>'}</div><div class="naiwa-actions"><button class="primary" onclick="openNaiwaChat()">进入${esc(t.name)}问答</button><button onclick="openNaiwaChat('',true)">新对话</button></div>`}</section><button class="naiwa-avatar" onclick="naiwaAvatarClick(event)" ondblclick="hideNaiwa(event)" aria-expanded="${opened}" aria-label="打开奶蛙${t?' · '+esc(t.name):''}"><img src="naiwa.png" alt="奶蛙" width="80" height="80" draggable="false"></button>`;setMarkup(markup);}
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

// Shortcut input is untrusted. Only populate drafts; never save or send on navigation.
(function(){
 const allowed=()=>window.LouieAccessRole==='edit'&&!window.LouiePrivatePage&&location.pathname==='/';
 const el=id=>document.getElementById(id);
 function number(s){
  if(!s)return 0;
  if(/^\d+(\.\d+)?$/.test(s))return Number(s);
  let n=0,x=0;
  for(const c of s.replaceAll('两','二')){
   if(c==='百'||c==='十'){n+=(x||1)*(c==='百'?100:10);x=0}
   else x='零一二三四五六七八九'.indexOf(c);
  }
  return n+x;
 }
 function duration(s){
  const t=s.replace(/\s+/g,'').replace(/([零一二两三四五六七八九十百]+)(?=个?半?小时|分钟|分半|刻钟)/g,v=>number(v));
  const hours=t.match(/(\d+(?:\.\d+)?)个?(半)?小时/);
  const minutes=t.match(/(\d+)分(?:钟|半|$|[，。])/);
  const total=(hours?Number(hours[1])*60:0)+(/半个?小时|个半小时|小时半/.test(t)?30:0)+Number(minutes?.[1]||0)+Number(t.match(/(\d+)刻钟/)?.[1]||0)*15;
  return Number.isInteger(total)&&total>0&&total<=720?total:'';
 }
 const dateFor=s=>/前天/.test(s)?plusDay(-2):/昨天|昨日|昨晚/.test(s)?plusDay(-1):today();
 const workout=/健身|锻炼|力量训练|练(?:了|完)?(?:个)?[胸腿肩背臀腹臂]|撸铁|力量练习|平板支撑|引体向上|跳操|跑完|椭圆机|徒步|打了?羽毛球|举铁|跑步|跑了|慢跑|夜跑|晨跑|游泳|骑行|骑车|跳绳|拉伸|瑜伽|卧推|深蹲|硬拉|划船|爬楼|有氧|俯卧撑|快走|打球|羽毛球|篮球|运动记录/;
 const practice=/吉他|练琴|弹琴/;
 function session(s,id){
  openTrack(id);sessionForm(undefined,id);
  const form=el('personalSessionForm'),f=form.elements;
  f.minutes.value=duration(s);f.date.value=dateFor(s);f.note.value=s;
  const subject=id==='guitar'?(/和弦|基本功|音阶/.test(s)?'基本功':/弹唱/.test(s)?'弹唱':/指弹/.test(s)?'指弹':'曲目练习'):
   /拉伸|瑜伽/.test(s)?'拉伸':/恢复|散步/.test(s)?'活动恢复':/跑|游泳|骑|跳绳|有氧|球|爬楼|快走/.test(s)?'有氧':'力量训练';
  if([...f.subject.options].some(o=>o.value===subject))f.subject.value=subject;
  el('modal').querySelector('h2').textContent=id==='fitness'?'记录健身':'记录吉他练习';
  if(!f.minutes.value)f.minutes.placeholder='请补充时长';
 }
 function account(s){
  openTrack('savings');financeForm('entries','',/收入|工资|赚了/.test(s)?'income':'expense');
  const f=el('financeForm').elements;
  f.currency.value='CNY';f.currency.dispatchEvent(new Event('change',{bubbles:true}));
  f.date.value=dateFor(s);f.note.value=s.slice(0,f.note.maxLength>0?f.note.maxLength:160);
  const amount=s.match(/(\d+(?:\.\d{1,2})?|[一二两三四五六七八九十百零]+)\s*[元块]/)||s.match(/(?:花了?|消费|记账|收入|支付|付了?)\s*(\d+(?:\.\d{1,2})?)/);
  if(amount&&!/美元|欧元|日元|港币|美金/.test(s))f.amount.value=number(amount[1]);
  if(/吃|饭|咖啡|奶茶|餐/.test(s))f.category.value='餐饮';
 }
 function search(s){
  closeModal();window.openSiteSearch();
  const input=document.querySelector('#louieSiteSearch input');
  if(input){input.value=s.replace(/^(?:帮我)?(?:搜一下|搜索|查找|搜搜|搜|查一下|找一下)\s*/,'').slice(0,160);input.dispatchEvent(new Event('input'))}
 }
 function ask(s){
  show('<h2>问 ChatGPT</h2><p>只会带上下面的文字。问题会出现在 ChatGPT 链接中，可能留在浏览记录里，请勿填写敏感信息。</p><textarea id="nwQuestion" maxlength="1800" rows="5" aria-label="要发给 ChatGPT 的问题"></textarea><div class="actions"><button id="nwSend" class="primary">带着问题打开 ChatGPT</button><button id="nwCopy">复制问题</button></div><p class="muted">使用你在 ChatGPT 登录的账户。若问题没有自动填入，请复制后粘贴。回复留在 ChatGPT。</p>');
  const q=el('nwQuestion');q.value=s.replace(/^(?:帮我)?(?:问问?|咨询)\s*(?:chat\s*gpt|gpt|人工智能|ai)[，,：:\s]*/i,'');
  el('nwSend').onclick=()=>{if(q.value.trim())window.open('https://chatgpt.com/?q='+encodeURIComponent(q.value.trim()),'_blank','noopener,noreferrer');else q.focus()};
  el('nwCopy').onclick=async()=>{try{await navigator.clipboard.writeText(q.value);toast('已复制问题')}catch{q.select()}};
 }
 function agenda(){
  const tasks=db.tasks.filter(x=>x.date===today());
  show('<h2>今天的安排</h2>'+(tasks.map(t=>'<p>'+ (t.done?'✓ ':'○ ')+esc(t.title)+'</p>').join('')||'<p>今天暂时没有站内任务。</p>')+'<button id="nwBack">返回奶蛙助手</button>');
  el('nwBack').onclick=()=>panel('');
 }
 function stats(s){
  const days=/本周|这周/.test(s)?(new Date().getDay()+6)%7:/今天/.test(s)?0:6;
  const records=db.sessions.filter(v=>v.trackId==='fitness'&&v.date>=plusDay(-days)&&v.date<=today());
  show('<h2>健身记录</h2><p>'+plusDay(-days)+' 至 '+today()+'</p><h3>'+records.length+' 次 · '+records.reduce((a,b)=>a+Number(b.minutes),0)+' 分钟</h3>'+records.slice(-10).reverse().map(v=>'<p>'+esc(v.date)+' · '+esc(v.subject)+' · '+esc(v.minutes)+' 分钟</p>').join('')+'<button id="nwFitness">查看健身项目</button>');
  el('nwFitness').onclick=()=>{closeModal();openTrack('fitness')};
 }
 function route(s){
  if(!allowed())return;
  s=s.trim().slice(0,1800).replace(/^奶蛙助手[，,：:\s]+/,'');
  if(!s||/^(?:奶蛙助手|打开奶蛙助手|菜单|打开菜单)[。！]?$/.test(s))return panel('');
  if(/^(?:帮我)?(?:问问?|咨询)\s*(?:chat\s*gpt|gpt|人工智能|ai)/i.test(s))return ask(s);
  if(/^(?:帮我)?(?:搜|查找|找一下|查一下)/.test(s))return search(s);
  if(/导入账单|同步账单|微信账单|支付宝账单/.test(s)){openTrack('savings');return financeImport()}
  if(/今天.*(?:安排|待办|任务|计划)|今日安排/.test(s))return agenda();
  if(/旅行照片|添加照片|分享照片|^photo$/.test(s))return photos();
  if(/旅行星球|打开旅行/.test(s)){closeModal();return openTrack('travel')}
  if(/(?:健身|锻炼|训练|运动)/.test(s)&&/多久|几次|统计|汇总|多少|查看|一共/.test(s))return stats(s);
  if(/^(?:打开|进入|查看)/.test(s)&&/健身|账户|账本|工作|吉他/.test(s)){closeModal();return openTrack(/健身/.test(s)?'fitness':/工作/.test(s)?'work':/吉他/.test(s)?'guitar':'savings')}
  if(/记账|记一笔|花了|消费|收入|支付了|[元块]钱?$/.test(s)&&!/[？?]|多少/.test(s))return account(s);
  if(!/怎么|如何|建议|能不能|应该|[?？]/.test(s)){
   if(practice.test(s))return session(s,'guitar');
   if(workout.test(s)||/训练了|运动了/.test(s))return session(s,'fitness');
  }
  panel(s);
 }
 function panel(s){
  if(!allowed())return;
  show('<h2>奶蛙助手</h2><p class="muted">'+(s?'选一个处理方式，或修改后再试。':'轻点两下背面，或对 Siri 说「奶蛙助手」。')+'</p><form id="nwForm"><textarea aria-label="告诉奶蛙" id="nwText" rows="3" maxlength="1800" placeholder="例如，昨天跑步四十分钟"></textarea><div class="actions"><button class="primary">识别内容</button><button type="button" id="nwAsk">问 ChatGPT</button><button type="button" id="nwSearch">站内搜索</button></div></form><div id="nwGrid" style="display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:18px"></div>');
  const input=el('nwText');input.value=s;
  el('nwForm').onsubmit=e=>{e.preventDefault();route(input.value)};
  el('nwAsk').onclick=()=>ask(input.value);el('nwSearch').onclick=()=>search(input.value);
  for(const [title,fn] of [['记录健身',()=>session(input.value,'fitness')],['练习吉他',()=>session(input.value,'guitar')],['记一笔账',()=>account(input.value)],['导入账单',()=>route('导入账单')],['旅行照片',photos],['今日安排',agenda],['本周健身',()=>stats('本周')],['旅行星球',()=>route('旅行星球')]]){
   const btn=document.createElement('button');btn.textContent=title;btn.onclick=fn;el('nwGrid').append(btn);
  }
 }
 function photos(){
  const entries=[...(db.travel?.entries||[])].sort((a,b)=>b.date.localeCompare(a.date));
  show('<h2>分享旅行照片</h2><p class="muted">从相册分享后，点「粘贴照片」并允许粘贴。每次一张，确认后会压缩并保存到已有足迹。</p><div class="actions"><button id="nwPaste">粘贴照片</button><button id="nwSelect">从相册选择</button><input type="file" accept="image/*" hidden id="nwFile"></div><img id="nwPreview" hidden alt="待添加的照片" style="max-width:100%;max-height:34dvh;border-radius:12px;margin-top:12px"><label>添加到足迹<select id="nwTarget"><option value="">请选择足迹</option>'+entries.map(v=>'<option value="'+esc(v.id)+'">'+esc(v.place)+' · '+esc(v.date)+'</option>').join('')+'</select></label><p id="nwStatus" role="status"></p><button class="primary" id="nwSave" disabled>保存到旅行星球</button> <button id="nwTravel">去旅行星球</button>');
  const status=el('nwStatus'),preview=el('nwPreview'),target=el('nwTarget'),save=el('nwSave'),pick=el('nwFile'),paste=el('nwPaste'),select=el('nwSelect'),travel=el('nwTravel');
  let image='',ticket=0;
  if(!entries.length)status.textContent='还没有足迹，请先去旅行星球添加地点。';
  travel.onclick=()=>{closeModal();openTrack('travel')};
  function update(){save.disabled=!image||!target.value}
  target.onchange=update;
  async function read(blob){
   const seq=++ticket;
   image='';preview.hidden=true;update();
   if(!blob||!blob.type.startsWith('image/')||blob.size>32*1024*1024){status.textContent='请选择 32 MB 以内的照片。';return}
   const u=URL.createObjectURL(blob);
   try{
    const img=new Image();img.src=u;await img.decode();if(seq!==ticket||!preview.isConnected)return;
    const scale=Math.min(1,2048/Math.max(img.width,img.height)),c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    image=c.toDataURL('image/jpeg',.86);preview.src=image;preview.hidden=false;update();
    status.textContent=entries.length?'已生成预览，请核对照片和地点。':'请先去旅行星球添加足迹。';
   }catch{status.textContent='图片读取失败，请从相册选择 JPG 或 PNG。'}finally{URL.revokeObjectURL(u)}
  }
  select.onclick=()=>pick.click();pick.onchange=()=>read(pick.files[0]);
  paste.onclick=async()=>{
   try{
    const items=await navigator.clipboard.read();
    for(const item of items){const type=item.types.find(t=>t.startsWith('image/'));if(type)return read(await item.getType(type))}
    status.textContent='剪贴板里没有图片，请从相册选择。';
   }catch{status.textContent='未能粘贴，请点「从相册选择」。'}
  };
  save.onclick=async()=>{
   if(!allowed()||!target.value||!image||save.disabled||!guardTravelLeave())return;
   const id=target.value,data=image;
   for(const b of [save,paste,select,target,travel])b.disabled=true;
   status.textContent='正在保存…';
   try{
    await travelCommit(async(c,staged)=>{
     const entry=c.travel.entries.find(v=>v.id===id);
     if(!entry)throw Error('未找到这条足迹。');
     if(entry.photoIds.length>=12)throw Error('这条足迹已有 12 张照片。');
     const photo=await stageTravelPhoto(data,c,staged);
     if(entry.photoIds.includes(photo))throw Error('此照片已存在于这条足迹。');
     entry.photoIds.push(photo);entry.updatedAt=new Date().toISOString();
    });
    if(save.isConnected&&el('modal').open)closeModal();
    render();toast('照片已加入旅行足迹');
   }catch(e){status.textContent=e.message;for(const b of [save,paste,select,target,travel])b.disabled=false}
  };
  el('modal').addEventListener('close',()=>{ticket++;preview.removeAttribute('src');image='';pick.value=''},{once:true});
 }
 window.naiwaAssistant=()=>panel('');
 function receive(){
  if(!window.LouieAccessReady||!location.hash.startsWith('#naiwa='))return;
  const raw=location.hash.slice(7,18007);
  window.history.replaceState(window.history.state,'',location.pathname+location.search);
  if(!allowed())return;
  if(el('modal')?.open)return toast('请先关闭当前编辑窗口，再运行奶蛙助手。');
  try{route(decodeURIComponent(raw))}catch{panel('')}
 }
 window.addEventListener('hashchange',receive);
 window.addEventListener('naiwa-ready',receive,{once:true});
})();
