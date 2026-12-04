/* Search only the data already available to the current mode. */
(()=>{
'use strict';
const role=()=>window.LouieAccessRole;
const isPrivate=()=>window.LouiePrivatePage===true;
const available=()=>window.LouieGateway&&!window.LouiePrivateLocking&&(isPrivate()?role()==='edit':['edit','read'].includes(role()));
const lockedTracks=new Set(['privateSpace','selfdiscipline']);
const visitorTracks=new Set(['work','savings']);
const normalize=value=>String(value??'').normalize('NFKC').toLowerCase();
const field=value=>typeof value==='string'?value:'';
const formatKinds={study:'工作笔记',meeting:'会议记录',reflection:'工作记录'};
let dialog,request,rows=[],matches=[],category='全部',questionStatus='';

function index(chats=[]){
 const personal=db.personal||{},out=[],tracks=new Map((personal.tracks||[]).map(track=>[track.id,track]));
 const materials=db.materials||[];
 const push=(type,title,meta,fields,open)=>{
  if(!field(title).trim())return;
  const detail=fields.map(field).filter(Boolean);
  out.push({type,title,meta,detail,heading:normalize(title),metadata:normalize(meta),body:normalize(detail.join('\n')),open});
 };
 if(isPrivate()){
  const vault=personal.privateSpace||{};
  for(const entry of vault.diary||[]){
   if(!entry.archived)push('私密日记',entry.title||'无题日记',entry.date,[entry.content],()=>{
    window.privateSpaceTab('diary');window.privateDiarySelect(entry.id);
   });
  }
  const files=new Map(materials.filter(material=>material.trackId==='privateSpace').map(material=>[material.id,material]));
  for(const entry of vault.attachments||[]){
   const material=files.get(entry.materialId);
   if(!entry.archived&&material?.fileId){
    const name=vault.fileCategories?.find(item=>item.id===entry.categoryId)?.name;
    push('私密文件',material.title,[name,entry.date].filter(Boolean).join(' · '),[material.fileName],()=>window.privateOpenEncrypted(material.fileId));
   }
  }
  for(const goal of vault.goals||[]){
   if(!goal.archived)push('个人目标',goal.title,goal.deadline,[goal.why,goal.next,...(goal.steps||[]).map(step=>step.title)],()=>window.privateOpenSearchGoal(goal.id));
  }
  return out;
 }
 const canSee=id=>!lockedTracks.has(id)&&(role()==='edit'||!visitorTracks.has(id));
 const protectedIds=new Set(personal.privateSpace?.protectedMaterialIds||[]);
 for(const track of tracks.values()){
  if(canSee(track.id))push('项目',track.name,'项目',[track.description,track.summary],()=>openTrack(track.id));
 }
 for(const material of materials){
  const track=material.trackId||'exam';
  if(!canSee(track)||protectedIds.has(material.id)||protectedIds.has(material.fileId)||material.archived)continue;
  push('资料',material.title,tracks.get(track)?.name||'', [material.fileName,material.subject,material.tags,material.note],()=>{
   if(material.fileId||material.url)void openMaterial(material.id);
   else if(tracks.has(track)){setProjectContext(track);librarySearch=material.title;go('library')}
  });
 }
 for(const entry of db.travel?.entries||[]){
  push('旅行日记',entry.title||entry.place,[entry.place,entry.date].filter(Boolean).join(' · '),[entry.story],()=>window.travelOpenSearchEntry(entry.id));
 }
 if(role()!=='edit')return out;
 const work=personal.workSpace||{};
 const companyName=id=>work.companies?.find(company=>company.id===id)?.name||'工作';
 const books=new Map((work.notebooks||[]).map(book=>[book.id,book.title]));
 for(const [id,title] of books)push('工作笔记本',title,'工作',[],()=>window.workOpenSearchRecord('notebook',id));
 for(const card of work.knowledgeCards||[])push('知识卡片',card.term,companyName(card.companyId),[card.definition,card.usage,card.example],()=>window.workOpenSearchRecord('knowledge',card.id));
 for(const note of work.notes||[]){
  if(!note.archived)push(formatKinds[note.kind]||'工作记录',note.title,[companyName(note.companyId),books.get(note.notebookId),note.date].filter(Boolean).join(' · '),[note.content,note.actions],()=>window.workOpenSearchRecord('note',note.id));
 }
 for(const customer of work.customers||[]){
  push('Cudy 询盘',customer.name,[customer.country,customer.stage].filter(Boolean).join(' · '),[customer.email,customer.contact,customer.background,customer.nextStep,...(customer.history||[]).flatMap(item=>[item.subject,item.summary,item.content,item.body,item.translationZh])],()=>window.workOpenSearchRecord('customer',customer.id));
 }
 for(const customer of work.odmCustomers||[]){
  push('ODM 客户',customer.name,[customer.country,customer.status].filter(Boolean).join(' · '),[customer.models,customer.product,customer.note,customer.progress],()=>window.workOpenSearchRecord('odm',customer.id));
 }
 for(const chat of chats){
  const track=chat.projectId||'exam';
  if(!tracks.has(track)||!canSee(track))continue;
  push('历史问答',chat.title,tracks.get(track).name,(chat.messages||[]).map(message=>message.content),()=>openQuestion(track,chat.id));
 }
 return out;
}

function openQuestion(track,id){
 if(role()!=='edit'||isPrivate()||typeof teacherChatId==='undefined')return;
 openTrack(track);
 if(window.LouieProjectScope?.project()!==track||!['track','calligraphyStudio'].includes(page))return;
 teacherTab='chat';teacherChatId=id;
 go('teacher');
}
function snippet(row,terms){
 const source=row.detail.find(value=>terms.some(term=>normalize(value).includes(term)))||row.detail[0]||'';
 const text=source.replace(/\s+/g,' ').trim(),lower=normalize(text);
 const position=terms.map(term=>lower.indexOf(term)).find(i=>i>=0)??0;
 const start=Math.max(0,position-22);
 return (start?'…':'')+text.slice(start,start+115)+(text.length>start+115?'…':'');
}
function display(){
 if(!available()||!dialog?.open)return;
 const terms=normalize(dialog.querySelector('input').value).trim().split(/\s+/).filter(Boolean);
 const list=dialog.querySelector('.site-search-results'),status=dialog.querySelector('.site-search-status');
 matches=[];
 if(!terms.length){list.replaceChildren();status.textContent='输入关键词开始搜索。';return}
 const found=[];
 for(const row of rows){
  if(category!=='全部'&&row.type!==category)continue;
  let score=0;
  for(const term of terms){
   const weight=row.heading===term?12:row.heading.includes(term)?6:row.metadata.includes(term)?3:row.body.includes(term)?1:0;
   if(!weight){score=0;break}
   score+=weight;
  }
  if(score)found.push({row,score});
 }
 matches=found.sort((a,b)=>b.score-a.score).slice(0,40).map(item=>item.row);
 status.textContent=(found.length?(found.length>40?'显示前 40 项，共 ':'找到 ')+found.length+' 项':'没有找到相关内容。')+(questionStatus?' '+questionStatus:'');
 list.innerHTML=matches.map((row,i)=>`<li><button class="site-search-result" type="button" data-result="${i}"><strong>${esc(row.title)}</strong><small>${esc([row.type,row.meta].filter(Boolean).join(' · '))}</small>${row.detail.length?`<span>${esc(snippet(row,terms))}</span>`:''}</button></li>`).join('');
}
function filterOptions(){
 const select=dialog.querySelector('select');
 const options=['全部',...new Set(rows.map(row=>row.type)),...(!isPrivate()&&role()==='edit'&&!rows.some(row=>row.type==='历史问答')?['历史问答']:[])];
 select.replaceChildren(...options.map(type=>new Option(type,type)));
 select.value=category;
}
async function loadQuestions(){
 if(isPrivate()||role()!=='edit'||request||questionStatus)return;
 const controller=new AbortController();
 request=controller;questionStatus='正在读取历史问答…';display();
 try{
  const response=await fetch('/api/teacher/export',{cache:'no-store',signal:controller.signal});
  if(!response.ok)throw Error('历史问答暂未读取');
  const result=await response.json();
  if(controller.signal.aborted||!available()||!dialog?.open||isPrivate()||role()!=='edit')return;
  rows=index(result.state?.chats||[]);questionStatus='';filterOptions();display();
 }catch{
  if(!controller.signal.aborted){questionStatus='历史问答暂未读取，重新打开搜索可重试。';display()}
 }
}
function reset(){
 request?.abort();request=null;
 rows=[];matches=[];category='全部';questionStatus='';
 if(dialog){dialog.querySelector('input').value='';dialog.querySelector('.site-search-results').replaceChildren()}
}
function choose(i){
 if(!available()||!dialog.open)return;
 const selected=matches[i];
 if(selected){reset();dialog.close();selected.open()}
}
function openSearch(){
 if(!available()||document.querySelector('#modal')?.open)return;
 if(!dialog){
  dialog=document.createElement('dialog');dialog.id='louieSiteSearch';dialog.setAttribute('aria-labelledby','louieSearchTitle');
  dialog.innerHTML=`<div class="site-search-heading"><h2 id="louieSearchTitle">${isPrivate()?'搜索私密空间':'站内搜索'}</h2><button type="button" data-search-close aria-label="关闭搜索">×</button></div>
   <div class="site-search-fields"><input type="search" autofocus maxlength="160" aria-label="搜索关键词" placeholder="${isPrivate()?'搜索日记、文件、目标':'搜索项目、资料或记录'}"><select aria-label="筛选结果类型"></select></div>
   <p class="site-search-status" aria-live="polite"></p><ul class="site-search-results"></ul>`;
  document.body.append(dialog);
  const input=dialog.querySelector('input');
  input.addEventListener('input',()=>{if(input.value.trim())void loadQuestions();display()});
  input.addEventListener('keydown',event=>{
   if(event.isComposing||!matches.length)return;
   if(event.key==='Enter'){event.preventDefault();choose(0)}
   if(event.key==='ArrowDown'){event.preventDefault();dialog.querySelector('[data-result="0"]').focus()}
  });
  dialog.querySelector('select').addEventListener('change',event=>{category=event.target.value;display()});
  dialog.addEventListener('click',event=>{
   const button=event.target.closest('button');
   if(button?.hasAttribute('data-search-close')){dialog.close();return}
   if(button?.dataset.result!==undefined){choose(Number(button.dataset.result));return}
   if(event.target===dialog){
    const rect=dialog.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();
   }
  });
  dialog.addEventListener('close',()=>{if(!dialog.open)reset()});
 }
 if(dialog.open)return;
 rows=index();filterOptions();dialog.showModal();display();dialog.querySelector('input').focus();
}
window.openSiteSearch=openSearch;
document.addEventListener('keydown',event=>{
 if((event.metaKey||event.ctrlKey)&&!event.altKey&&event.key.toLowerCase()==='k'&&available()&&!document.querySelector('#modal')?.open){
  event.preventDefault();openSearch();
 }
});
window.addEventListener('pagehide',()=>{if(dialog?.open){reset();dialog.close()}});
if(!isPrivate()){
 const button=document.createElement('button');
 button.type='button';button.className='site-search-trigger';button.setAttribute('aria-label','站内搜索');button.title='站内搜索（Ctrl / ⌘ K）';
 button.innerHTML='<span class="site-search-icon" aria-hidden="true"></span><span>搜索</span>';
 button.addEventListener('click',openSearch);
 document.querySelector('#louieAccessControls')?.prepend(button);
}
const style=document.createElement('style');
style.textContent=`
.site-search-trigger{display:inline-flex;align-items:center;justify-content:center;gap:8px;margin-inline-start:8px;flex-shrink:0}
.site-search-icon{position:relative;width:12px;height:12px;border:1.5px solid currentColor;border-radius:50%;margin-right:3px}
.site-search-icon::after{content:'';position:absolute;top:8px;left:8px;width:6px;height:1.5px;background:currentColor;transform:rotate(45deg);transform-origin:left}
body #louieSiteSearch{width:min(680px,calc(100% - 24px));max-width:none;max-height:min(720px,84dvh);padding:20px;border:1px solid var(--line);border-radius:16px;background:var(--card,var(--paper));color:var(--ink);overflow:auto}
#louieSiteSearch::backdrop{background:#0b101880}
#louieSiteSearch .site-search-heading{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px}
#louieSiteSearch h2{margin:0;padding:0;font-size:20px}
#louieSiteSearch .site-search-fields{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px}
#louieSiteSearch :is(input,select){width:100%;min-width:0;margin:0}
#louieSiteSearch .site-search-status{font-size:12px;color:var(--muted);margin:10px 0}
#louieSiteSearch .site-search-results{list-style:none;margin:0;padding:0}
#louieSiteSearch .site-search-result{display:grid;gap:2px;width:100%;margin:0;padding:10px 8px;border:0;border-bottom:1px solid var(--line);border-radius:0;text-align:left;background:transparent;box-shadow:none;overflow-wrap:anywhere}
#louieSiteSearch .site-search-result:hover,#louieSiteSearch .site-search-result:focus-visible{background:var(--bg)}
#louieSiteSearch .site-search-result small,#louieSiteSearch .site-search-result span{color:var(--muted);font-size:12px}
.private-shell #louieSiteSearch{background:#171b25;color:#edf0f8;border-color:#424a60}
.private-shell #louieSiteSearch input,.private-shell #louieSiteSearch select{background:#202636!important;color:#edf0f8!important;border-color:#424a60!important}
.private-shell #louieSiteSearch .site-search-result{background:transparent!important;border-color:#323a4c!important}
.private-shell #louieSiteSearch .site-search-result:hover,.private-shell #louieSiteSearch .site-search-result:focus-visible{background:#252d3d!important}
.private-shell #louieSiteSearch .site-search-result small,.private-shell #louieSiteSearch .site-search-result span,.private-shell #louieSiteSearch .site-search-status{color:#aeb7cd}
@media(max-width:650px){
 body #louieSiteSearch{padding:14px}
 main>header .site-search-trigger{margin-inline-start:0;padding-inline:9px!important}
 main>header .site-search-trigger>span:last-child{display:none}
}
`;
document.head.append(style);
window.LouieSiteSearchReady=true;
})();
