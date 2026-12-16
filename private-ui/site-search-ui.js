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
const scopes={
 '工作':['工作笔记本','知识卡片','工作笔记','会议记录','工作记录','Cudy 询盘','ODM 客户','负责客户','项目事件','客户邮件','客户进展','工作附件'],
 '产品规格':['产品规格'],
 '项目与资料':['项目','资料','旅行日记','训练计划','书法字帖','语言句子','历史问答'],
 '个人账本':['收支记录'],
 '私密空间':['私密日记','私密文件','个人目标','私密记录']
};
const chipAliases={
 realtek:['realtek','瑞昱','瑞雨','ruiyu'],
 mediatek:['mediatek','联发科','mtk','filogic'],
 qualcomm:['qualcomm','高通','snapdragon'],
 broadcom:['broadcom','博通'],
 airoha:['airoha','达发','econet']
};
const aliases=Object.values(chipAliases);
const tokens=value=>normalize(value).replace(/\b(ax|be)\s+(\d{3,5})\b/g,'$1$2').split(/[\s,，、;；]+/).filter(Boolean);
let dialog,request,rows=[],matches=[],category='全部',sources=[],limit=30;

function index(chats=[],products=[]){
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
   if(!entry.archived)push('私密日记',entry.title||'无题日记',entry.date,[entry.content?.replace(/<[^>]*>/g,' ')],()=>{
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
  for(const entry of personal.disciplineEntries||[])push('私密记录',entry.date,'私密空间',[entry.note],()=>window.privateSpaceTab('discipline'));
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
  push(track==='work'?'工作附件':'资料',material.title,tracks.get(track)?.name||'', [material.fileName,material.subject,Array.isArray(material.tags)?material.tags.join(' '):material.tags,material.note],()=>{
   if(track==='work'&&window.workOpenSearchRecord)return window.workOpenSearchRecord('file',material.id);
   if(material.fileId||material.url)void openMaterial(material.id);
   else if(tracks.has(track)){setProjectContext(track);librarySearch=material.title;go('library')}
  });
 }
 if(canSee('fitness')&&tracks.has('fitness')){
  for(const plan of db.studio?.plans||[])if(!plan.archived)push('训练计划',plan.title,'健身',[plan.note,...(plan.exercises||[]).map(ex=>ex.name),...(plan.weekSchedule||[]).flatMap(day=>[day.title,...(day.exercises||[]).map(ex=>ex.name)])],()=>{
   if(typeof openStudio==='function'&&typeof selectFitnessPlan==='function'){openStudio('fitness');if(page==='fitnessStudio')selectFitnessPlan(plan.id)}
  });
 }
 if(canSee('calligraphy')&&tracks.has('calligraphy')&&typeof scriptModels!=='undefined'){
  for(const [id,model] of Object.entries(scriptModels))push('书法字帖',model.title,'书法',[model.author,model.description,model.note],()=>{
   if(typeof openStudio==='function'){openStudio('calligraphy');if(page==='calligraphyStudio'){selectScriptModel(id);setScriptTab('models')}}
  });
 }
 for(const entry of db.travel?.entries||[]){
  push('旅行日记',entry.title||entry.place,[entry.place,entry.date].filter(Boolean).join(' · '),[entry.story],()=>window.travelOpenSearchEntry(entry.id));
 }
 if(role()!=='edit')return out;
 if(typeof sentenceLanguages!=='undefined'){
  for(const entry of db.languages?.sentences||[]){
   const language=entry.language||'english',languageInfo=sentenceLanguages[language];
   if(!languageInfo||!tracks.has(language))continue;
   push('语言句子',entry.text,[languageInfo.name,entry.category,entry.date].filter(Boolean).join(' · '),[entry.translation,entry.reading,entry.note],()=>{
    openTrack(language);go(languageInfo.page);
    if(page===languageInfo.page){if(sentenceReviewOnly)toggleSentenceReview();sentenceCategory='all';filterSentences('all');searchSentences(entry.text.slice(0,100))}
   });
  }
 }
 for(const entry of personal.finance?.entries||[]){
  if(entry.archived||!tracks.has('savings'))continue;
  const kind=entry.refund?'退款冲减':({income:'收入',expense:'支出',saving:'攒钱存入'}[entry.kind]||'收支');
  push('收支记录',entry.name||entry.title||entry.category,[kind,entry.category,entry.date,entry.currency].filter(Boolean).join(' · '),[entry.note],()=>{
   openTrack('savings');window.financeTab('entries');window.financeMonth(entry.date.slice(0,7));window.financeForm('entries',entry.id);
  });
 }
 const work=personal.workSpace||{};
 const companyName=id=>work.companies?.find(company=>company.id===id)?.name||'工作';
 const books=new Map((work.notebooks||[]).map(book=>[book.id,book.title]));
 for(const [id,title] of books)push('工作笔记本',title,'工作',[],()=>window.workOpenSearchRecord('notebook',id));
 for(const card of work.knowledgeCards||[])push('知识卡片',card.term,companyName(card.companyId),[card.definition,card.usage,card.example],()=>window.workOpenSearchRecord('knowledge',card.id));
 for(const note of work.notes||[]){
  if(!note.archived)push(formatKinds[note.kind]||'工作记录',note.title,[companyName(note.companyId),books.get(note.notebookId),note.date].filter(Boolean).join(' · '),[note.content,note.actions],()=>window.workOpenSearchRecord('note',note.id));
 }
 for(const customer of work.customers||[]){
  const context=[customer.name,customer.country,customer.stage].filter(Boolean);
  push('Cudy 询盘',customer.name,context.slice(1).join(' · '),[customer.email,customer.contact,customer.background,customer.nextStep,customer.matchedModels],()=>window.workOpenSearchRecord('customer',customer.id));
  for(const mail of customer.history||[])push('客户邮件',mail.subject,[...context,mail.date].filter(Boolean).join(' · '),[mail.summary,mail.questions,mail.body,mail.translationZh,...(mail.attachments||[]).map(a=>a.name)],()=>window.workOpenSearchRecord('customer',customer.id,mail.id));
 }
 for(const customer of work.odmCustomers||[]){
  push('ODM 客户',customer.name,[customer.country,customer.status].filter(Boolean).join(' · '),[customer.models,customer.product,customer.note,customer.progress],()=>window.workOpenSearchRecord('odm',customer.id));
 }
 for(const client of work.myClients||[]){
  const context=[client.name,client.country,client.stage].filter(Boolean);
  push('负责客户',client.name,context.slice(1).join(' · '),[client.products,client.contact,client.currentProgress,client.ownerNote,client.opportunities,client.background],()=>window.workOpenSearchRecord('myClient',client.id));
  for(const event of client.events||[]){
   const project=[client.name,event.project,event.title,event.date].filter(Boolean);
   push('项目事件',event.title,[client.name,event.project,event.date].filter(Boolean).join(' · '),[event.summary,event.status,...(event.attachments||[]).map(a=>a.name)],()=>window.workOpenSearchRecord('myClient',client.id,event.id));
   for(const mail of event.emails||[])push('客户邮件',mail.subject,[...project.slice(0,3),mail.date].filter(Boolean).join(' · '),[mail.summary,mail.sender,mail.body,...(mail.attachments||[]).map(a=>a.name)],()=>window.workOpenSearchRecord('myClient',client.id,event.id,mail.id));
  }
  for(const log of client.logs||[])push('客户进展',log.title,[client.name,log.kind,log.date].filter(Boolean).join(' · '),[log.content],()=>window.workOpenSearchRecord('myClientLog',client.id,log.id));
 }
 for(const product of products){
  const chips=product.chips.map(([usage,part])=>usage+' '+part);
  const hardware=chips.join(' · ');
  push('产品规格',product.title,[product.category,hardware].filter(Boolean).join(' · '),[product.spec,...chips,...product.fields],()=>window.workOpenSearchRecord('catalog',product.id));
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
 const terms=tokens(dialog.querySelector('input').value);
 const list=dialog.querySelector('.site-search-results'),status=dialog.querySelector('.site-search-status'),more=dialog.querySelector('[data-search-more]');
 const pending=sources.filter(source=>source.status==='loading').map(source=>source.label);
 const failed=sources.filter(source=>source.status==='failed').map(source=>source.label);
 matches=[];more.hidden=true;
 if(!terms.length){list.replaceChildren();status.textContent=isPrivate()?'可搜标题、正文或分类名。':role()==='edit'?'可组合搜索，例如 IODATA B28、瑞昱 AX1500。':'可搜项目、资料和旅行日记。';return}
 const found=[];
 for(const row of rows){
  if(category!=='全部'&&row.type!==category&&!scopes[category]?.includes(row.type))continue;
  let score=0;
  for(const term of terms){
   const options=aliases.find(names=>names.includes(term))||[term];
   const weight=row.heading===term?24:options.some(t=>row.heading.includes(t))?10:options.some(t=>row.metadata.includes(t))?6:options.some(t=>row.body.includes(t))?2:0;
   if(!weight){score=0;break}
   score+=weight;
  }
  if(score)found.push({row,score});
 }
 matches=found.sort((a,b)=>b.score-a.score).slice(0,limit).map(item=>item.row);
 status.textContent=[
  found.length?(found.length>limit?'显示 '+limit+' / ':'找到 ')+found.length+' 项':pending.length?'正在搜索…':'没有找到相关内容。试试缩短关键词或切回「全部」。',
  pending.length?'正在读取'+pending.join('、')+'…':'',
  failed.length?failed.join('、')+'暂未读取，重新打开搜索可重试。':''
 ].filter(Boolean).join(' ');
 list.innerHTML=matches.map((row,i)=>`<li><button class="site-search-result" type="button" data-result="${i}"><strong>${esc(row.title)}</strong><small>${esc([row.type,row.meta].filter(Boolean).join(' · '))}</small>${row.detail.length?`<span>${esc(snippet(row,terms.flatMap(term=>aliases.find(group=>group.includes(term))||[term])))}</span>`:''}</button></li>`).join('');
 more.hidden=matches.length>=found.length;
}
function filterOptions(){
 const select=dialog.querySelector('select');
 const types=new Set(rows.map(row=>row.type));
 for(const source of sources)types.add(source.label);
 const groups=Object.entries(scopes).filter(([,items])=>items.some(type=>types.has(type))).map(([name])=>name);
 select.replaceChildren(...[...new Set(['全部',...groups,...types])].map(type=>new Option(type,type)));
 select.value=category;
}
function prepareSources(){
 if(isPrivate()||role()!=='edit')return [];
 return [
  {label:'产品规格',load:()=>window.workSearchCatalog?.()??[]},
  {label:'历史问答',load:async signal=>{
   const r=await fetch('/api/teacher/export',{cache:'no-store',signal});
   if(!r.ok)throw Error('历史问答暂未读取');
   return (await r.json()).state?.chats||[];
  }}
 ];
}
async function loadSources(){
 if(!sources.length||request)return;
 const controller=new AbortController();
 request=controller;
 const jobs=sources.map(async source=>{
  source.status='loading';
  try{source.data=await source.load(controller.signal);source.status='done'}
  catch{source.status='failed'}
  if(controller.signal.aborted||!available()||!dialog?.open||role()!=='edit'||isPrivate())return;
  rows=index(sources.find(item=>item.label==='历史问答')?.data,sources.find(item=>item.label==='产品规格')?.data);
  filterOptions();display();
 });
 display();await Promise.all(jobs);
}
function reset(){
 request?.abort();request=null;
 rows=[];matches=[];sources=[];category='全部';limit=30;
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
   <p class="site-search-status" aria-live="polite"></p><ul class="site-search-results"></ul><button type="button" class="site-search-more" data-search-more hidden>显示更多结果</button>`;
  document.body.append(dialog);
  const input=dialog.querySelector('input');
  input.addEventListener('input',()=>{limit=30;if(input.value.trim())void loadSources();display()});
  dialog.addEventListener('keydown',event=>{
   if(event.isComposing||!matches.length)return;
   const current=event.target.closest('[data-result]');
   if(event.target===input&&event.key==='Enter'){event.preventDefault();choose(0)}
   if((event.target===input||current)&&['ArrowUp','ArrowDown'].includes(event.key)){
    event.preventDefault();
    const index=current?Number(current.dataset.result)+(event.key==='ArrowDown'?1:-1):event.key==='ArrowDown'?0:matches.length-1;
    if(index<0)input.focus();
    else dialog.querySelector(`[data-result="${Math.min(index,matches.length-1)}"]`)?.focus();
   }
  });
  dialog.querySelector('select').addEventListener('change',event=>{category=event.target.value;limit=30;display()});
  dialog.addEventListener('click',event=>{
   const button=event.target.closest('button');
   if(button?.hasAttribute('data-search-more')){const first=matches.length;limit+=30;display();dialog.querySelector(`[data-result="${first}"]`)?.focus();return}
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
 rows=index();sources=prepareSources();filterOptions();dialog.showModal();display();dialog.querySelector('input').focus();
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
 button.id='louieGlobalSearchButton';
 const controls=document.querySelector('#louieAccessControls')||document.querySelector('main>header');
 controls?.prepend(button);
 const quick=button.cloneNode(true);quick.id='louieQuickSearchButton';quick.classList.add('site-search-quick');quick.addEventListener('click',openSearch);document.body.append(quick);
}
const style=document.createElement('style');
style.textContent=`
.site-search-trigger{display:inline-flex;align-items:center;justify-content:center;gap:8px;margin-inline-start:8px;flex-shrink:0}
.site-search-quick{display:none;position:fixed;left:14px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:30;min-height:42px}
body.hide-main-header .site-search-quick{display:inline-flex}
.site-search-icon{position:relative;width:12px;height:12px;border:1.5px solid currentColor;border-radius:50%;margin-right:3px}
.site-search-icon::after{content:'';position:absolute;top:8px;left:8px;width:6px;height:1.5px;background:currentColor;transform:rotate(45deg);transform-origin:left}
body #louieSiteSearch{width:min(680px,calc(100% - 24px));max-width:none;max-height:min(720px,84dvh);padding:20px;border:1px solid var(--line);border-radius:16px;background:var(--card,var(--paper));color:var(--ink);overflow:auto}
#louieSiteSearch::backdrop{background:#0b101880}
#louieSiteSearch .site-search-heading{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px}
#louieSiteSearch h2{margin:0;padding:0;font-size:20px}
#louieSiteSearch .site-search-fields{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px}
#louieSiteSearch :is(input,select){width:100%;min-width:0;margin:0}
#louieSiteSearch .site-search-status{font-size:12px;color:var(--muted);margin:10px 0}
#louieSiteSearch .site-search-more{display:block;margin:12px auto 0}
#louieSiteSearch .site-search-more[hidden]{display:none}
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
