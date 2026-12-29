/* Personal work notebook. Attachments use the existing authenticated Drive uploader. */
(()=>{
const project='work',owner=()=>window.LouieAccessRole==='edit',kinds={study:'学习笔记',meeting:'会议记录',reflection:'收获复盘'},state=()=>db.personal.workSpace||{notes:[]};let tab='overview',query='',company='all',notebook='',customerId='',myClientId='',myClientRole='all',myClientProj='all',inboxViewId='',openedReplyKey='',custCountry='all',custStage='all',custSort='first_desc',odmRegion='all',odmStatus='all',odmOwner='all',catData=null,catLoading=false,catError='',catCategory='all',catWifi='all',catCell='all',catPort='all',catRam='all',catFlash='all',catCert='all',catChip='all',catOnlyNoted=false,catFeats=new Set(),catSubFeats=new Set(),catCompare=[],catLimit=60,triggerStatusText='',triggerChecked=false,lastTriggerCompletedAt='',lastFollowupReport=null,triggerPollTimer=null,triggerPollCount=0,watchingInquiryTrigger=false,lastCommitError='',queue=Promise.resolve(),optBase=null,optPending=[],optTimer=null,optFlushing=null,optBadgeTimer=null;
function setWorkSavePill(mode,text=''){
 if(typeof document==='undefined'||!document.body)return;
 if(optBadgeTimer){clearTimeout(optBadgeTimer);optBadgeTimer=null}
 let el=document.getElementById('workSavePill');
 if(!mode){el?.remove();return}
 if(!el){el=document.createElement('div');el.id='workSavePill';el.className='work-save-pill';el.setAttribute('role','status');document.body.appendChild(el)}
 el.className='work-save-pill is-'+mode;
 el.innerHTML=(mode==='saving'?'<i class="work-save-dot"></i>':'')+esc(text);
 if(mode==='saved'){optBadgeTimer=setTimeout(()=>{el.remove();optBadgeTimer=null},1800)}
}
if(typeof window!=='undefined'&&typeof window.addEventListener==='function'){
 window.addEventListener('beforeunload',e=>{if(optTimer||optFlushing||optPending.length){e.preventDefault();e.returnValue=''}});
}
function saveFailMsg(fallback='尚未保存，请重试。'){
 const err=String(lastCommitError||(typeof diskError==='string'?diskError:'')||'').trim();
 if(!err)return fallback;
 if(/访客密码|查看权限|401|403/.test(err))return '个人模式登录已过期，请刷新页面重新验证后再保存。';
 return '尚未保存：'+err;
}
const companyDefaults=[['les-nanjing','南京莱斯信息科技有限公司'],['cudy','Cudy']];
function companies(data=db){const rows=data.personal?.workSpace?.companies||[];return [...companyDefaults.map(([id,name])=>[id,rows.find(c=>c.id===id)?.name||name]),...rows.filter(c=>!companyDefaults.some(([id])=>id===c.id)).map(c=>[c.id,c.name])]}
const companyOK=(value,data=db)=>value===undefined||value===''||companies(data).some(([id])=>id===value),companyName=value=>companies().find(([id])=>id===value)?.[1]||'未分类',matchesCompany=item=>company==='all'||(company==='_unassigned'?!item.companyId:item.companyId===company),defaultCompany=()=>companies().some(([id])=>id===company)?company:'';
const monthOK=v=>typeof v==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v),monthLabel=v=>{const [year,month]=v.split('-');return year+'年'+Number(month)+'月'},companyExperience=id=>(state().companies||[]).find(c=>c.id===id);
function companyPeriod(id){const e=companyExperience(id);if(!e||!monthOK(e.startMonth))return '';return e.endMonth?monthLabel(e.startMonth)+'—'+monthLabel(e.endMonth)+(e.role?' · '+e.role:''):e.role==='实习'?monthLabel(e.startMonth)+'—至今 · 实习':monthLabel(e.startMonth)+'入职 · 至今'}

const companyOptions=(value,all=false,compact=false)=>(all?'<option value="all">全部公司</option>':'')+companies().map(([id,label])=>`<option value="${id}" ${value===id?'selected':''}>${esc(label)}${!compact&&companyPeriod(id)?' · '+esc(companyPeriod(id)):''}</option>`).join('')+`<option value="${all?'_unassigned':''}" ${value===(all?'_unassigned':'')?'selected':''}>未分类</option>`;
window.workCompany=function(value){if(!owner()||!['all','_unassigned',...companies().map(([id])=>id)].includes(value))return;company=value;query='';render()};
const dateOK=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
const notebooks=(data=db)=>data.personal?.workSpace?.notebooks||[],notebookOK=(id,data=db)=>id===undefined||id===''||notebooks(data).some(b=>b.id===id);
function noteOK(n,data=db){return n&&typeof n.id==='string'&&/^[\w-]{1,100}$/.test(n.id)&&Object.hasOwn(kinds,n.kind)&&dateOK(n.date)&&typeof n.title==='string'&&n.title.trim().length>0&&n.title.length<=160&&typeof n.content==='string'&&n.content.length<=30000&&typeof n.actions==='string'&&n.actions.length<=5000&&typeof n.archived==='boolean'&&typeof n.updatedAt==='string'&&companyOK(n.companyId,data)&&notebookOK(n.notebookId,data)}
const customerStages=['新询盘','已回复','跟进中','样品阶段','报价跟进','已成交','暂停'];
const validCustomerStages=new Set([...customerStages,'样品验证','商务洽谈','已合作','暂缓']);
const contactKinds=['客户来信','我方回复','电话／会议','跟进备注'];
const odmStatuses=['已合作','跟进中','待开发'];
const odmOwners=['Louie','Michael','Daniel'];
const parseOdmOwners=v=>String(v||'').split(/[,，/、]+/).map(s=>s.trim()).filter(Boolean);
const odmRows=()=>state().odmCustomers||[];
const odmRowOK=r=>r&&workIdOK(r.id)&&workTextOK(r.region,40)&&workTextOK(r.country,60)&&workTextOK(r.name,120)&&r.name.trim()
 &&odmStatuses.includes(r.status)&&workTextOK(r.owner||'',80)&&workTextOK(r.type||'',60)&&workTextOK(r.progress||'',160)&&workTextOK(r.product||'',300)
 &&workTextOK(r.models||'',600)&&workTextOK(r.opportunity||'',400)&&workTextOK(r.volume||'',80)&&workTextOK(r.shipment26||'',80)
 &&workTextOK(r.potential||'',80)&&workTextOK(r.contact||'',100)&&workTextOK(r.contactInfo||'',200)&&workTextOK(r.note||'',1000);
const odmRowsOK=rows=>Array.isArray(rows)&&rows.length<=1000&&rows.every(odmRowOK)&&new Set(rows.map(r=>r.id)).size===rows.length;
const myClientRoles=['主责负责','跟随学习','协助支持'];
const myClientStages=['量产维护','项目开发中','样品/认证','商务/报价','跟进学习','暂停'];
const myClientLogKinds=['项目进展','会议/沟通','跟学心得','待办事项'];
const myClientEvStatuses=['进行中','待客户确认','已完成','已暂停'];
const myClientEmKinds=['客户来信','我方回复','内部协调'];
const myClientRows=()=>state().myClients||[];
const myClientAttOK=a=>a&&workIdOK(a.fileId)&&workTextOK(a.name,200)&&a.name.trim()&&(a.size===undefined||Number.isFinite(a.size)&&a.size>=0)&&(a.mime===undefined||workTextOK(a.mime,120));
const myClientAttsOK=items=>items===undefined||Array.isArray(items)&&items.length<=40&&items.every(myClientAttOK);
const myClientEmailOK=em=>em&&workIdOK(em.id)&&dateOK(em.date)&&myClientEmKinds.includes(em.kind)&&workTextOK(em.sender||'',200)&&workTextOK(em.subject,200)&&em.subject.trim()&&workTextOK(em.summary||'',1200)&&workTextOK(em.body||'',12000)&&myClientAttsOK(em.attachments);
const myClientEventOK=ev=>ev&&workIdOK(ev.id)&&workTextOK(ev.project,80)&&ev.project.trim()&&workTextOK(ev.title,160)&&ev.title.trim()&&myClientEvStatuses.includes(ev.status)&&dateOK(ev.date)&&workTextOK(ev.summary||'',4000)&&myClientAttsOK(ev.attachments)&&Array.isArray(ev.emails)&&ev.emails.length<=60&&ev.emails.every(myClientEmailOK);
const myClientLogOK=l=>l&&workIdOK(l.id)&&dateOK(l.date)&&myClientLogKinds.includes(l.kind)&&workTextOK(l.title,160)&&l.title.trim()&&workTextOK(l.content||'',6000);
const myClientOK=r=>r&&workIdOK(r.id)&&workTextOK(r.name,120)&&r.name.trim()&&myClientRoles.includes(r.role)&&myClientStages.includes(r.stage)
 &&workTextOK(r.country||'',80)&&workTextOK(r.ownerNote||'',400)&&workTextOK(r.products||'',800)&&workTextOK(r.opportunities||'',600)
 &&workTextOK(r.contact||'',300)&&workTextOK(r.currentProgress||'',1200)&&workTextOK(r.background||'',3000)
 &&Array.isArray(r.logs)&&r.logs.length<=200&&r.logs.every(myClientLogOK)&&new Set(r.logs.map(x=>x.id)).size===r.logs.length
 &&(r.events===undefined||Array.isArray(r.events)&&r.events.length<=80&&r.events.every(myClientEventOK)&&new Set(r.events.map(x=>x.id)).size===r.events.length);
const myClientsOK=rows=>Array.isArray(rows)&&rows.length<=200&&rows.every(myClientOK)&&new Set(rows.map(r=>r.id)).size===rows.length;
const customerRows=()=>state().customers||[];
const inquiryInboxRows=()=>state().inquiryInbox||[];
const inquiryInboxItemOK=item=>item&&typeof item==='object'&&typeof item.id==='string'&&/^[\w-]{1,100}$/.test(item.id)&&typeof item.messageId==='string'&&item.messageId.length>0&&item.messageId.length<=240&&(item.fingerprint===undefined||inquiryFingerprintOK(item.fingerprint))&&typeof item.subject==='string'&&item.subject.length<=200&&typeof item.sender==='string'&&item.sender.length<=200&&typeof item.mail==='string'&&item.mail.length>0&&item.mail.length<=12000&&(item.translationZh===undefined||typeof item.translationZh==='string'&&item.translationZh.length<=12000)&&(item.date===''||dateOK(item.date))&&(item.folder===undefined||typeof item.folder==='string'&&item.folder.length<=120);
const inquiryInboxOK=rows=>Array.isArray(rows)&&rows.length<=100&&new Set(rows.map(r=>r?.id)).size===rows.length&&rows.every(inquiryInboxItemOK);
const inquiryHandledOK=ids=>Array.isArray(ids)&&ids.length<=2000&&ids.every(x=>typeof x==='string'&&x.length>0&&x.length<=240);
const workIdOK=value=>typeof value==='string'&&/^[\w-]{1,100}$/.test(value);
const workTextOK=(value,limit)=>typeof value==='string'&&value.length<=limit;
function sourceLinkOK(value){
 if(!workTextOK(value,1000))return false;
 if(!value)return true;
 try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password}catch{return false}
}
function contactOK(entry){
 return entry&&workIdOK(entry.id)&&dateOK(entry.date)&&contactKinds.includes(entry.kind)
  &&workTextOK(entry.subject,160)&&entry.subject.trim()&&workTextOK(entry.summary,4000)
  &&(entry.questions===undefined||workTextOK(entry.questions,2000))
  &&workTextOK(entry.body,12000)&&sourceLinkOK(entry.source)
  &&(entry.inquiryFingerprint===undefined||inquiryFingerprintOK(entry.inquiryFingerprint))
  &&myClientAttsOK(entry.attachments);
}
function customerOK(row){
 return row&&workIdOK(row.id)&&workTextOK(row.name,120)&&row.name.trim()
  &&workTextOK(row.country,80)&&workTextOK(row.contact,100)&&workTextOK(row.email,200)
  &&(row.volume===undefined||workTextOK(row.volume,120))
  &&(row.revenue===undefined||workTextOK(row.revenue,160))
  &&(row.scale===undefined||workTextOK(row.scale,160))
  &&(row.customs===undefined||workTextOK(row.customs,400))
  &&(row.matchedModels===undefined||workTextOK(row.matchedModels,1000))
  &&workTextOK(row.background,4000)&&sourceLinkOK(row.website)&&validCustomerStages.has(row.stage)
  &&workTextOK(row.nextStep,6000)&&(row.followUp===''||dateOK(row.followUp))
  &&Array.isArray(row.history)&&row.history.length<=200&&row.history.every(contactOK)
  &&new Set(row.history.map(entry=>entry.id)).size===row.history.length;
}
function customersOK(rows){
 return Array.isArray(rows)&&rows.length<=2000&&rows.every(customerOK)
  &&new Set(rows.map(row=>row.id)).size===rows.length&&JSON.stringify(rows).length<=15000000;
}
const externalWorkLink=(value,label)=>value&&sourceLinkOK(value)?`<a href="${esc(value)}" target="_blank" rel="noopener noreferrer">${label}</a>`:'';
function inquiryMatches(fields){
 const normalize=value=>String(value??'').normalize('NFKC').toLowerCase().replace(/[\s‐‑–—_-]+/g,'');
 const terms=query.trim().split(/\s+/).map(normalize).filter(Boolean);
 if(!terms.length)return true;
 const text=fields.map(normalize).join(' ');
 return terms.every(term=>text.includes(term));
}
function customerMatches(row){
 return inquiryMatches([row.name,row.website,row.country,row.contact,row.email,row.volume,row.revenue,row.scale,row.customs,row.matchedModels,row.background,row.stage,row.nextStep,row.followUp,
  ...(row.history||[]).flatMap(entry=>[entry.date,entry.subject,entry.summary,entry.questions,entry.body,...(entry.attachments||[]).map(a=>a.name)])]);
}
function recentContact(history){
 return history.reduce((latest,entry)=>entry.date>latest?entry.date:latest,'');
}
function firstContact(history){
 return history.reduce((earliest,entry)=>entry.date&&(!earliest||entry.date<earliest)?entry.date:earliest,'');
}
function linkifyMailLine(line){
 return esc(line)
  .replace(/(https?:\/\/[^\s<>"'()]+)/g,'<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>')
  .replace(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g,'<a href="mailto:$1">$1</a>');
}
function renderMailParagraphs(text,allowSig=true){
 const paras=text.trim().split(/\n{2,}/).map(p=>p.trim()).filter(Boolean);
 if(!paras.length)return '<p class="muted">（无正文内容）</p>';
 const sigRe=/^(--\s*$|Best regards|Kind regards|Warm regards|Regards|Thanks|Thank you|Sincerely|Cheers|BR,|B\.?R\.?[,:]?|此致|祝好|顺颂商祺|谢谢|感谢)/i;
 let sigStart=-1;
 if(allowSig&&paras.length>1){
  for(let i=Math.max(1,paras.length-3);i<paras.length;i++){
   if(sigRe.test(paras[i])){sigStart=i;break}
  }
 }
 return paras.map((p,i)=>{
  const html=p.split('\n').map(l=>linkifyMailLine(l)).join('<br>');
  if(sigStart>=0&&i>=sigStart)return `<p class="work-mail-p work-mail-sig">${html}</p>`;
  return `<p class="work-mail-p">${html}</p>`;
 }).join('');
}
function parseMailParts(raw){
 const clean=String(raw||'').replace(/\r\n?/g,'\n').trim();
 if(!clean)return {zh:'',orig:''};
 const zhIdx=clean.indexOf('【中文翻译】');
 const origIdx=clean.indexOf('【邮件原文】');
 if(zhIdx>=0&&origIdx>zhIdx){
  return {zh:clean.slice(zhIdx+6,origIdx).trim(),orig:clean.slice(origIdx+6).trim()};
 }
 if(origIdx>=0&&zhIdx>origIdx){
  return {orig:clean.slice(origIdx+6,zhIdx).trim(),zh:clean.slice(zhIdx+6).trim()};
 }
 return {zh:'',orig:clean};
}
function formatSingleMail(raw,isZh=false){
 const clean=String(raw||'').replace(/\r\n?/g,'\n').trim();
 if(!clean)return '<p class="muted">暂无内容</p>';
 const lines=clean.split('\n');
 const headerRe=/^(From|To|Cc|Bcc|Date|Sent|Subject|Reply-To|发件人|发送时间|收件人|抄送|日期|时间|主题|文件夹)\s*[:：]\s*(.+)$/i;
 const headers=[];
 let idx=0;
 while(idx<lines.length){
  const ln=lines[idx].trim();
  if(!ln){if(headers.length){idx++;break}idx++;continue}
  const m=ln.match(headerRe);
  if(m&&headers.length<10){headers.push([m[1],m[2].trim()]);idx++}
  else break;
 }
 const bodyLines=lines.slice(idx);
 const quoteRe=isZh
  ?/^(---|【前情|【历史|在 .+ 写道[:：]|原始邮件)/i
  :/^(On .+ wrote:|-{3,}\s*Original Message|-{3,}\s*Forwarded message|_{5,})/i;
 let splitAt=-1;
 for(let i=0;i<bodyLines.length;i++){
  const t=bodyLines[i].trim();
  if(i>1&&quoteRe.test(t)){splitAt=i;break}
  if(!isZh&&i>1&&/^>/.test(t)&&bodyLines.slice(i,i+3).filter(x=>/^>/.test(x.trim())).length>=2){splitAt=i;break}
 }
 const mainText=(splitAt>=0?bodyLines.slice(0,splitAt):bodyLines).join('\n').trim();
 const quoteText=splitAt>=0?bodyLines.slice(splitAt).join('\n').replace(/^---+\s*/,'').trim():'';
 const headerHtml=headers.length?`<div class="work-mail-meta">${headers.map(([k,v])=>`<span><b>${esc(k)}：</b>${linkifyMailLine(v)}</span>`).join('')}</div>`:'';
 const autoOpenQuote=Boolean(quoteText)&&(isZh||mainText.length<220||/转发|Forwarded|\bFw:/i.test(clean.slice(0,400)));
 const quoteHtml=quoteText?`<details class="work-mail-quote" ${autoOpenQuote?'open':''}><summary>${isZh?'历史引用 / 转发内容（中文）':'历史引用 / 转发内容（原文）'}</summary><div class="work-mail-quote-body">${renderMailParagraphs(quoteText,false)}</div></details>`:'';
 const mainHtml=mainText?renderMailParagraphs(mainText,true):(quoteText?'':renderMailParagraphs(clean,true));
 return `${headerHtml}<div class="work-mail-prose">${mainHtml}${quoteHtml}</div>`;
}
function parseNextStepParts(raw){
 const clean=String(raw||'').replace(/\r\n?/g,'\n').trim();
 if(!clean)return {strategy:'',enReply:'',zhReply:'',hasDraft:false,raw:''};
 const hasEn=clean.includes('【英文推荐回复】');
 const hasZhOnly=clean.includes('【中文推荐回复】');
 if(!hasEn&&!hasZhOnly)return {strategy:clean,enReply:'',zhReply:'',hasDraft:false,raw:clean};
 const extract=(label)=>{
  const re=new RegExp(`【${label}】\\s*([\\s\\S]*?)(?=\\n【(?:回复策略|英文推荐回复|中文对照|中文推荐回复)】|$)`);
  const m=clean.match(re);
  return m?m[1].trim():'';
 };
 return {
  strategy:extract('回复策略'),
  enReply:extract('英文推荐回复'),
  zhReply:extract('中文对照')||extract('中文推荐回复'),
  hasDraft:true,
  raw:clean,
 };
}
function stripReplyCopyNoise(raw){
 const lines=String(raw||'').replace(/\r\n?/g,'\n').trim().split('\n');
 while(lines.length&&/^(?:Subject|主题)\s*[:：]/i.test(lines[0].trim()))lines.shift();
 while(lines.length&&!lines[0].trim())lines.shift();
 const sigRe=/^(?:Best\s+regards|Kind\s+regards|Warm\s+regards|Regards|Sincerely|Cheers|Thanks\s*(?:&|and)\s*regards|Thank\s+you|此致|祝好|顺颂商祺|谨上)\s*[,，!！.:：]?\s*$/i;
 for(let i=Math.max(1,lines.length-14);i<lines.length;i++){
  if(sigRe.test(lines[i].trim())){lines.splice(i);break}
 }
 return lines.join('\n').trim();
}
function renderRecommendedReplyCard(raw,custId='',mailId=''){
 const {strategy,enReply,zhReply,hasDraft}=parseNextStepParts(raw);
 if(!hasDraft)return '';
 const enClean=stripReplyCopyNoise(enReply);
 const zhClean=stripReplyCopyNoise(zhReply);
 const stratHtml=strategy?`<div class="work-comm-lead" style="margin:0 0 10px"><b>回复策略：</b>${linkifyMailLine(strategy).replace(/\n/g,'<br>')}</div>`:'';
 const refineBar=(owner()&&custId)?`<form class="work-reply-refine" onsubmit="event.preventDefault();workRefineReply('${esc(custId)}','${esc(mailId)}',this)"><input name="feedback" maxlength="600" required placeholder="对这版回复提修改意见（如：语气再简短些 / 加上只支持 PtP / 顺便问目标价）…"><button type="submit" class="work-refine-btn">✨ 优化回复</button></form>`:'';
 if(enClean&&zhClean){
  return `<div class="work-reply-wrap" style="margin-top:12px">${stratHtml}<div class="work-mail-box" data-mail-mode="both">
   <div class="work-mail-bar">
    <span class="work-mail-bar-title">推荐回复草稿（左：中文对照 · 右：英文回复）</span>
    <div style="display:flex;gap:6px;flex-wrap:wrap">
     <button type="button" class="work-ghost-btn" data-copy="${esc(zhClean)}" onclick="workCopyText(this)">复制中文</button>
     <button type="button" class="work-ghost-btn" style="background:var(--ink,#111827);color:#fff;border-color:transparent" data-copy="${esc(enClean)}" onclick="workCopyText(this)">复制英文回复</button>
    </div>
   </div>
   <div class="work-mail-panes">
    <div class="work-mail-pane-body is-zh">${renderMailParagraphs(zhClean,false)}</div>
    <div class="work-mail-pane-body is-orig">${renderMailParagraphs(enClean,false)}</div>
   </div>
  </div>${refineBar}</div>`;
 }
 const single=enClean||zhClean;
 return `<div class="work-reply-wrap" style="margin-top:12px">${stratHtml}<div class="work-mail-box">
  <div class="work-mail-bar">
   <span class="work-mail-bar-title">${enClean?'英文推荐回复':'中文推荐回复'}</span>
   <button type="button" class="work-ghost-btn" style="background:var(--ink,#111827);color:#fff;border-color:transparent" data-copy="${esc(single)}" onclick="workCopyText(this)">复制回复</button>
  </div>
  <div class="work-mail-pane-body">${renderMailParagraphs(single,false)}</div>
 </div>${refineBar}</div>`;
}
window.workRefineReply=async function(custId,mailId,formOrBtn){
 if(!owner())return;
 const cust=customerRows().find(x=>x.id===custId);
 if(!cust)return;
 const isForm=formOrBtn&&formOrBtn.tagName==='FORM';
 const input=isForm?formOrBtn.querySelector('input[name="feedback"]'):null;
 const btn=isForm?formOrBtn.querySelector('button[type="submit"]'):formOrBtn;
 const feedback=isForm?String(input?.value||'').trim():'';
 if(isForm&&!feedback){toast('请先输入修改意见');return}
 const entry=(cust.history||[]).find(e=>e.id===mailId)||(cust.history||[]).slice().reverse().find(e=>e.kind!=='我方回复')||{};
 const oldLabel=btn?btn.textContent:'';
 if(btn){btn.disabled=true;btn.textContent=feedback?'优化中…':'生成中…'}
 if(input)input.disabled=true;
 try{
  const r=await fetch('/api/work/reply-refine',{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({
    customer:{name:cust.name,country:cust.country,contact:cust.contact,volume:cust.volume,matchedModels:cust.matchedModels,background:cust.background},
    mail:{date:entry.date,subject:entry.subject,questions:entry.questions,summary:entry.summary,body:entry.body},
    currentDraft:cust.nextStep||'',
    feedback,
   }),
  });
  const d=await r.json().catch(()=>({}));
  if(!r.ok||!d.nextStep)throw Error(d.error||'优化回复失败');
  const saved=await commit(w=>{w.customers=(w.customers||[]).map(x=>x.id===custId?{...x,nextStep:d.nextStep}:x)});
  if(!saved)throw Error(saveFailMsg());
  toast(feedback?'已按你的意见优化并保存推荐回复':'已生成中英对照推荐回复');
  openedReplyKey=`${custId}:${mailId||''}`;
  render();
 }catch(err){
  toast(err?.message||'优化回复失败，请重试');
  if(btn){btn.disabled=false;btn.textContent=oldLabel}
  if(input)input.disabled=false;
 }
};
function formatRichMail(raw,uidKey='m'){
 const {zh,orig}=parseMailParts(raw);
 if(!zh)return `<div class="work-mail-box"><div class="work-mail-bar"><span class="work-mail-bar-title">邮件原文</span><button type="button" class="work-ghost-btn" data-copy="${esc(orig)}" onclick="workCopyText(this)">复制</button></div><div class="work-mail-pane-body">${formatSingleMail(orig,false)}</div></div>`;
 return `<div class="work-mail-box" data-mail-mode="both">
  <div class="work-mail-bar">
   <span class="work-mail-bar-title">双语对照（左：中文翻译 · 右：邮件原文）</span>
   <button type="button" class="work-ghost-btn" data-copy="${esc(orig)}" onclick="workCopyText(this)">复制原文</button>
  </div>
  <div class="work-mail-panes">
   <div class="work-mail-pane-body is-zh">${formatSingleMail(zh,true)}</div>
   <div class="work-mail-pane-body is-orig">${formatSingleMail(orig,false)}</div>
  </div>
 </div>`;
}
window.workSwitchMailTab=function(btn,mode){
 const box=btn?.closest('.work-mail-box');
 if(!box)return;
 box.dataset.mailMode=mode;
 box.querySelectorAll('.work-seg-btn').forEach(b=>b.classList.remove('is-active'));
 btn.classList.add('is-active');
};
function renderQuestionsBlock(text){
 const lines=String(text||'').replace(/\r\n?/g,'\n').split('\n').map(s=>s.replace(/^\s*(?:\d+[.)、]\s*|[-*•]\s*)/,'').trim()).filter(Boolean);
 if(!lines.length)return '';
 return `<div class="work-comm-questions"><span class="work-sec-label">本轮问题 · ${lines.length} 项</span><ol>${lines.map(l=>`<li>${linkifyMailLine(l)}</li>`).join('')}</ol></div>`;
}
function renderMatchedModels(text){
 const lines=String(text||'').replace(/\r\n?/g,'\n').split('\n').map(s=>s.replace(/^\s*(?:\d+[.)、]\s*|[-*•]\s*)/,'').trim()).filter(Boolean);
 if(!lines.length)return '<span class="muted">待匹配样机</span>';
 return `<ul class="work-model-list">${lines.map(line=>{
  const m=line.match(/^([^—–：:]+?)\s*(?:—|–| - |：|:)\s*(.+)$/);
  if(m)return `<li><span class="work-model-chip">${esc(m[1].trim())}</span><span class="work-model-note">${esc(m[2].trim())}</span></li>`;
  return `<li><span class="work-model-chip">${esc(line)}</span></li>`;
 }).join('')}</ul>`;
}
function shortVolumeBadge(text){
 const s=String(text||'').trim();
 if(!s||/^(未报量|未提及|未说明|待确认|未知|—|-)$/.test(s))return '<span class="muted" style="font-size:12px">未报量</span>';
 let maxQty=0;
 for(const m of s.matchAll(/(\d+(?:[.,]\d+)?)\s*(万|k|K|千)?/g)){
  let n=parseFloat(m[1].replace(/,/g,''));
  if(!Number.isFinite(n))continue;
  if(m[2]==='万')n*=10000;
  else if(m[2]==='k'||m[2]==='K'||m[2]==='千')n*=1000;
  if(n>=2020&&n<=2030&&/(?:年|Q[1-4])/.test(s.slice(m.index,m.index+10)))continue;
  if(n>maxQty)maxQty=n;
 }
 const cls=maxQty>=3000?'is-vol-high':maxQty>0?'is-vol-low':'is-vol-muted';
 return `<span class="work-vol-tag ${cls}">${esc(s.slice(0,22))}</span>`;
}
function shortRevenue(text){
 const s=String(text||'').trim();
 if(!s)return '—';
 if(/^(未公开|无法核查|待核查|未知)/.test(s))return s.match(/^(未公开|无法核查|待核查|未知)/)[1];
 const cleaned=s.replace(/^20\d{2}\s*年?(?:合并)?营收\s*(?:约\s*)?/,'').replace(/^(?:估算|约)\s*/,'');
 const m=cleaned.match(/(?:NT\$|US\$|USD|AED|EUR|GBP|RMB|\$|€|£|¥)?\s*\d[\d.,]*(?:\s*[-–~]\s*\d[\d.,]*)?\+?\s*(?:亿美元|万美元|亿卢布|万卢布|亿日元|亿元人民币|亿元|亿|万|百万|千万|B|M|K|欧元|美元|人民币|RMB)?(?:\s*(?:卢布|美元|欧元|英镑|人民币|日元|USD|EUR|GBP|RMB|AED))?/i);
 if(m&&m[0].trim().length>=2){const raw=m[0].trim().replace(/亿元人民币/,'亿元');if(!/^20\d{2}$/.test(raw))return raw}
 return cleaned.replace(/[（(][^）)]*[）)]/g,'').split(/[；;。，,]/)[0].trim().slice(0,14)||'—';
}
function shortScale(text){
 const s=String(text||'').trim();
 if(!s)return '—';
 if(/^(无法核查|待核查|未公开)/.test(s))return s.match(/^(无法核查|待核查|未公开)/)[1];
 if(/未查到确切.*人数|无公开确切人数/.test(s))return '未公开';
 const hm=s.match(/(?:约\s*|估算\s*)?\d[\d,.\-–~+]*\s*(?:名正式全职雇员|名全职|名员工|名股东|人以内|人以上|余人|人)/);
 if(hm)return hm[0].replace(/名正式全职雇员|名全职|名员工/,'人').replace(/^估算\s*/,'约 ').replace(/\s+/g,' ').trim();
 const head=s.replace(/[（(][^）)]*[）)]/g,'').split(/[；;。，,]/)[0].trim();
 return head.slice(0,14)||'—';
}
function shortCustoms(text){
 const s=String(text||'').trim();
 if(!s)return {label:'待核查',tone:'is-muted'};
 const cnt=s.match(/(\d[\d,]*)\s*(票|笔)/);
 if(cnt)return {label:`有记录 · ${cnt[1]}${cnt[2]}`,tone:'is-ok'};
 if(/(未查到|无公开|暂无公开|记录较少|未见直接)/.test(s))return {label:'无公开',tone:'is-muted'};
 if(/(出口记录|进口记录|提单|出货记录)/.test(s))return {label:'有记录',tone:'is-ok'};
 return {label:'待核查',tone:'is-muted'};
}
function shortModelChips(text){
 const lines=String(text||'').replace(/\r\n?/g,'\n').split('\n').map(s=>s.replace(/^\s*(?:\d+[.)、]\s*|[-*•]\s*)/,'').trim()).filter(Boolean);
 if(!lines.length)return '<span class="muted">—</span>';
 return `<div class="work-chip-row">${lines.slice(0,2).map(l=>{
  const code=l.split(/\s*(?:—|–| - |：|:)\s*/)[0].replace(/[（(][^）)]*[）)]/g,'').trim();
  const muted=/^(待确认|无需匹配)/.test(code);
  return `<span class="work-model-chip ${muted?'is-muted':''}" title="${esc(code)}">${esc(code)}</span>`;
 }).join('')}</div>`;
}
function formatBackgroundBlocks(text){
 const clean=String(text||'').replace(/\r\n?/g,'\n').trim();
 if(!clean)return '<p class="muted">待补充</p>';
 const parts=clean.split(/(?=【[^】]{2,16}】)/).map(s=>s.trim()).filter(Boolean);
 if(parts.length===1&&!/^【/.test(parts[0]))return `<p class="work-prose">${linkifyMailLine(parts[0]).replace(/\n/g,'<br>')}</p>`;
 return parts.map(part=>{
  const m=part.match(/^【([^】]{2,16})】\s*([\s\S]*)$/);
  if(!m)return `<p class="work-prose">${linkifyMailLine(part).replace(/\n/g,'<br>')}</p>`;
  const isFact=/核实|事实/.test(m[1]);
  return `<div class="work-bg-item ${isFact?'is-fact':'is-claim'}"><span class="work-bg-tag">${esc(m[1])}</span><p class="work-prose">${linkifyMailLine(m[2].trim()).replace(/\n/g,'<br>')}</p></div>`;
 }).join('');
}
window.workCopyText=async function(btn){
 const txt=btn?.dataset?.copy||'';
 if(!txt)return;
 try{await navigator.clipboard.writeText(txt);const old=btn.textContent;btn.textContent='已复制';setTimeout(()=>{btn.textContent=old},1400)}
 catch{toast('复制失败，请手动选中复制')}
};
function stageTone(stage){
 return {'新询盘':'st-new','已回复':'st-replied','跟进中':'st-follow','样品阶段':'st-sample','样品验证':'st-sample','报价跟进':'st-quote','商务洽谈':'st-quote','已成交':'st-won','已合作':'st-won','暂停':'st-paused','暂缓':'st-paused'}[stage]||'st-new';
}
function customerView(){
 const viewedMail=inboxViewId?inquiryInboxRows().find(x=>x.id===inboxViewId):null;
 if(viewedMail){
  return `<section class="card work-mail-page">
   <div class="work-mail-page-head">
    <div><span class="work-eyebrow">待归档询盘</span><h2>${esc(viewedMail.subject||'无主题邮件')}</h2><div class="work-meta-pills">${[viewedMail.sender,viewedMail.date,viewedMail.folder].filter(Boolean).map(v=>`<span>${esc(v)}</span>`).join('')}</div></div>
    <div class="actions"><button type="button" class="primary" onclick="workTriggerAntigravityInquiries()">让 Antigravity 整理新邮件</button><button type="button" onclick="workDismissInboxInquiry('${esc(viewedMail.id)}')">忽略此邮件</button></div>
   </div>
   <div class="work-mail-columns">
    <div class="work-mail-pane"><div class="work-pane-head"><h3>中文翻译</h3></div>${viewedMail.translationZh?`<div class="work-mail-card"><div class="work-mail-body">${renderMailParagraphs(viewedMail.translationZh,false)}</div></div>`:'<div class="work-mail-card"><p class="muted">暂未生成中文翻译。点击右上角“让 Antigravity 整理新邮件”后会自动补齐中文翻译并整理客户档案。</p></div>'}</div>
    <div class="work-mail-pane"><div class="work-pane-head"><h3>邮件原文</h3><button type="button" class="work-ghost-btn" data-copy="${esc(viewedMail.mail)}" onclick="workCopyText(this)">复制原文</button></div>${formatRichMail(viewedMail.mail)}</div>
   </div>
  </section>`;
 }
 const selected=customerRows().find(row=>row.id===customerId);
 if(selected){
  const history=selected.history.slice().reverse().sort((a,b)=>b.date.localeCompare(a.date));
  const facts=[['需求量',selected.volume||'未报量'],['年营收',selected.revenue||'待核查'],['体量 · 人数',selected.scale||'待核查'],['海关数据',selected.customs||'待核查']];
  const metaItems=[
   selected.country?esc(selected.country):'',
   selected.contact?esc(selected.contact):'',
   selected.email?`<a href="mailto:${esc(selected.email)}">${esc(selected.email)}</a>`:'',
   selected.website&&sourceLinkOK(selected.website)?`<a href="${esc(selected.website)}" target="_blank" rel="noopener noreferrer">${esc(selected.website.replace(/^https?:\/\//,'').replace(/\/$/,''))} ↗</a>`:''
  ].filter(Boolean).join('<span class="work-dot-sep">·</span>');
  const nextParts=parseNextStepParts(selected.nextStep);
  const latestIncomingIdx=history.findIndex(entry=>entry.kind!=='我方回复');
  const replyAttachedToMail=nextParts.hasDraft&&latestIncomingIdx>=0;
  return `<section class="card work-profile-clean">
   <div class="work-customer-head">
    <div>
     <h2>${esc(selected.name)}</h2>
     ${metaItems?`<div class="work-meta-line">${metaItems}</div>`:''}
    </div>
    <span class="work-stage-badge ${stageTone(selected.stage)}">${esc(selected.stage)}</span>
   </div>
   <table class="work-kv-table"><tbody>
    ${facts.map(([k,v])=>`<tr><th>${k}</th><td>${esc(v)}</td></tr>`).join('')}
    <tr><th>匹配样机</th><td>${renderMatchedModels(selected.matchedModels)}</td></tr>
    <tr><th>下一步跟进</th><td><p class="work-prose">${esc(nextParts.strategy||(nextParts.hasDraft?'已生成推荐回复，见下方最新来信内':'待安排'))}</p>${selected.followUp?`<div class="work-followup-line">计划跟进：<time datetime="${selected.followUp}">${selected.followUp}</time></div>`:''}</td></tr>
    <tr><th>客户背景</th><td>${formatBackgroundBlocks(selected.background)}</td></tr>
   </tbody></table>
  </section>
  <section class="work-customer-history"><div class="work-customer-head"><h2>沟通记录 <small>${history.length} 条</small></h2></div>
   ${history.map((entry,idx)=>{
    const replyRaw=entry.recommendedReply||(replyAttachedToMail&&idx===latestIncomingIdx?selected.nextStep:'');
    const hasReply=Boolean(replyRaw&&parseNextStepParts(replyRaw).hasDraft);
    const autoOpen=hasReply&&idx===latestIncomingIdx&&selected.stage==='新询盘';
    return `<details id="work-search-inquiry-${esc(entry.id)}" class="card work-comm-clean" ${autoOpen?'open':''}><summary><div class="work-comm-summary"><span class="work-kind-pill ${entry.kind==='我方回复'?'is-out':'is-in'}">${esc(entry.kind)}</span><b>${esc(entry.subject)}</b></div><div class="work-ev-meta">${hasReply?'<span style="color:#15803d;font-weight:600">✦ 含推荐回复</span>':''}${entry.attachments?.length?`<span>📎 ${entry.attachments.length}</span>`:''}<time class="work-comm-date">${entry.date}</time></div></summary>
    <div class="work-comm-content">
     ${entry.questions?renderQuestionsBlock(entry.questions):''}
     ${entry.summary?`<div class="work-comm-lead">${linkifyMailLine(entry.summary).replace(/\n/g,'<br>')}</div>`:''}
     ${entry.attachments?.length?`<div class="work-ev-atts"><span class="work-sec-label">邮件附件 · ${entry.attachments.length} 份（点击预览）</span>${renderAttachmentChips(entry.attachments)}</div>`:''}
     ${entry.body?`<details class="work-mail-fold"><summary>查看邮件正文（双语对照）</summary>${formatRichMail(entry.body,entry.id)}</details>`:''}
     ${hasReply?`<details class="work-mail-fold is-reply"${openedReplyKey===`${selected.id}:${entry.id}`?' open':''}><summary>推荐回复（中英对照）</summary>${renderRecommendedReplyCard(replyRaw,selected.id,entry.id)}</details>`:''}
     <div class="actions work-comm-actions">${!hasReply&&entry.kind!=='我方回复'&&idx===latestIncomingIdx&&owner()?`<button type="button" class="work-ghost-btn" onclick="workRefineReply('${esc(selected.id)}','${esc(entry.id)}',this)">✨ 生成推荐回复</button>`:''}${externalWorkLink(entry.source,'打开原邮件 ↗')}<button class="work-ghost-btn" onclick="workContactForm('${entry.id}')">编辑 / 传附件</button></div>
    </div>
   </details>`;
   }).join('')||'<p class="muted">暂无沟通记录。</p>'}
   ${nextParts.hasDraft&&!replyAttachedToMail?`<section class="card" style="padding:14px 18px;margin-top:12px"><details class="work-mail-fold is-reply"${openedReplyKey===`${selected.id}:`?' open':''} style="border-top:0;padding-top:0"><summary>推荐回复（中英对照）</summary>${renderRecommendedReplyCard(selected.nextStep,selected.id,'')}</details></section>`:''}
  </section>`;
 }
 const pending=inquiryInboxRows().filter(m=>inquiryMatches([m.sender,m.subject,m.date,m.mail,m.translationZh]));
 if(!triggerChecked&&owner()){triggerChecked=true;void window.workCheckInquiryTrigger?.(true)}
 const needsBridgeRefresh=/重启|刷新/.test(triggerStatusText);
 const activeBridgeMsg=/正在|等待本机|将在 1 分钟内/.test(triggerStatusText);
 const triggerBanner=(needsBridgeRefresh||activeBridgeMsg)?`<div class="work-status-strip" role="status"><div class="work-trigger-dot ${needsBridgeRefresh?'is-warn':''}"></div><span>${esc(triggerStatusText)}</span><button type="button" class="work-link-btn" onclick="workCheckInquiryTrigger()">刷新</button>${needsBridgeRefresh?'<button type="button" class="work-link-btn" onclick="workCopyBridgeHint()">复制刷新指令</button>':''}</div>`:'';
 const inboxHtml=pending.length?`<section class="card work-inquiry-inbox" aria-label="待归档询盘">
  <div class="work-customer-head"><div><h2>待归档询盘 <small>${pending.length} 封</small></h2><span>来自苹果邮箱 ${esc(pending[0].folder||'Cudy / 客户 / 开发信')} · 点击查看排版原文与中文翻译</span></div></div>
  <div class="work-inbox-list">${pending.map(item=>`<div class="row work-inbox-row"><button type="button" class="work-inbox-open" onclick="workOpenInboxMail('${esc(item.id)}')"><b>${esc(item.subject||'无主题邮件')}</b><small>${esc([item.sender,item.date,item.translationZh?'含中文翻译':''].filter(Boolean).join(' · '))}</small></button><div class="actions"><button type="button" onclick="workDismissInboxInquiry('${esc(item.id)}')">忽略</button></div></div>`).join('')}</div>
 </section>`:'';
 const allCust=customerRows();
 const matches=query.trim()?allCust.filter(customerMatches):allCust;
 const byCountry=matches.filter(row=>custCountry==='all'||row.country===custCountry);
 const byStage=matches.filter(row=>custStage==='all'||row.stage===custStage);
 const custWithDate=byCountry.map(row=>({row,first:firstContact(row.history),recent:recentContact(row.history)}));
 const countries=[...new Set(allCust.map(r=>r.country).filter(Boolean))];
 const rows=custWithDate.filter(({row})=>custStage==='all'||row.stage===custStage)
  .sort((a,b)=>{
   if(custSort==='recent_desc')return b.recent.localeCompare(a.recent)||a.row.name.localeCompare(b.row.name);
   if(custSort==='recent_asc')return (a.recent||'9999-99-99').localeCompare(b.recent||'9999-99-99')||a.row.name.localeCompare(b.row.name);
   if(custSort==='country_asc')return (a.row.country||'zzz').localeCompare(b.row.country||'zzz','zh-Hans-CN')||b.first.localeCompare(a.first);
   if(custSort==='name_asc')return a.row.name.localeCompare(b.row.name);
   if(custSort==='followup_asc')return (a.row.followUp||'9999-99-99').localeCompare(b.row.followUp||'9999-99-99')||b.first.localeCompare(a.first);
   return b.first.localeCompare(a.first)||a.row.name.localeCompare(b.row.name);
  });
 const countrySel=`<select class="work-filter-select" aria-label="按国家筛选" onchange="workCustomerFilter('country',this.value)"><option value="all" ${custCountry==='all'?'selected':''}>全部地区 (${byStage.length})</option>${countries.map(c=>`<option value="${esc(c)}" ${custCountry===c?'selected':''}>${esc(c)} (${byStage.filter(r=>r.country===c).length})</option>`).join('')}</select>`;
 const sortSel=`<select class="work-filter-select" aria-label="排序方式" onchange="workCustomerFilter('sort',this.value)"><option value="first_desc" ${custSort==='first_desc'?'selected':''}>默认（首封邮件时间）</option><option value="recent_desc" ${custSort==='recent_desc'?'selected':''}>最新回复时间 · 降序</option><option value="recent_asc" ${custSort==='recent_asc'?'selected':''}>最新回复时间 · 升序</option><option value="country_asc" ${custSort==='country_asc'?'selected':''}>按地区排序</option><option value="name_asc" ${custSort==='name_asc'?'selected':''}>按公司名 A–Z</option><option value="followup_asc" ${custSort==='followup_asc'?'selected':''}>有计划跟进优先</option></select>`;
 const stageSeg=`<div class="work-seg-group"><button type="button" class="work-seg-btn ${custStage==='all'?'is-active':''}" onclick="workCustomerFilter('stage','all')">全部 ${byCountry.length}</button>${customerStages.map(st=>{const n=byCountry.filter(r=>r.stage===st).length;return n||custStage===st?`<button type="button" class="work-seg-btn ${custStage===st?'is-active':''}" onclick="workCustomerFilter('stage','${st}')"><span class="work-seg-dot ${stageTone(st)}"></span>${st} ${n}</button>`:''}).join('')}</div>`;
 const hasFilter=custCountry!=='all'||custStage!=='all'||custSort!=='first_desc'||Boolean(query);
 const resetBtn=hasFilter?`<button type="button" class="work-link-btn" onclick="workCustomerFilter('reset')">重置</button>`:'';
 const filterBar=allCust.length?`<div class="card work-filter-bar">${countrySel}${sortSel}${stageSeg}${resetBtn}</div>`:'';
 const cCell=(row,f,raw,disp,ml=false,cls='')=>`<td class="work-editable-cell ${cls}" title="${esc(raw?raw+'\n（点击直接编辑）':'点击直接编辑')}" onclick="event.stopPropagation();workCustomerInlineEdit('${row.id}','${f}',this,${ml})">${disp}</td>`;
 const custCols='<colgroup><col style="width:21%"><col style="width:7%"><col style="width:18%"><col style="width:10%"><col style="width:10%"><col style="width:10%"><col style="width:10%"><col style="width:10%"><col style="width:4%"></colgroup>';
 const useRecentDate=custSort==='recent_desc'||custSort==='recent_asc';
 const tableHtml=rows.length?`<div class="card responsive-table work-customer-table-wrap"><table class="work-customer-table work-inquiry-table">${custCols}<thead><tr><th>客户公司</th><th>地区</th><th>匹配样机</th><th>需求量</th><th>年营收</th><th>人数 / 体量</th><th>海关</th><th>阶段 / 日期</th><th aria-label="操作"></th></tr></thead><tbody>${rows.map(({row,first,recent})=>{const cm=shortCustoms(row.customs);const shownDate=useRecentDate?recent:first;return `<tr>
  <td class="work-col-company" style="cursor:pointer" title="点击查看完整档案、联系人与邮件" onclick="workOpenCustomer('${row.id}')" tabindex="0" onkeydown="if(event.key==='Enter')workOpenCustomer('${row.id}')"><b>${esc(row.name)}</b>${row.website?`<small>${esc(row.website.replace(/^https?:\/\//,'').replace(/\/$/,'').slice(0,40))}</small>`:''}</td>
  ${cCell(row,'country',row.country,`<span class="work-col-nowrap">${esc(row.country||'—')}</span>`,false,'work-col-nowrap')}
  ${cCell(row,'matchedModels',row.matchedModels,shortModelChips(row.matchedModels),true)}
  ${cCell(row,'volume',row.volume,shortVolumeBadge(row.volume),false,'work-col-nowrap')}
  ${cCell(row,'revenue',row.revenue,`<span class="work-compact-val">${esc(shortRevenue(row.revenue))}</span>`,true)}
  ${cCell(row,'scale',row.scale,`<span class="work-compact-val">${esc(shortScale(row.scale))}</span>`,true)}
  ${cCell(row,'customs',row.customs,`<span class="work-customs-tag ${cm.tone}">${esc(cm.label)}</span>`,true,'work-col-nowrap')}
  <td class="work-col-stage work-editable-cell" title="${esc('点击切换阶段'+(first&&recent&&first!==recent?`\n首封 ${first} · 最新 ${recent}`:''))}" onclick="event.stopPropagation();workCustomerInlineStage('${row.id}',this)"><span class="work-stage-badge ${stageTone(row.stage)}">${esc(row.stage)}</span>${shownDate?`<small class="work-date-line">${shownDate}</small>`:''}${row.followUp?`<small class="work-date-line">跟进 ${row.followUp}</small>`:''}</td>
  <td class="work-col-act"><button type="button" class="work-ghost-btn work-row-more-btn" title="弹窗编辑或删除" onclick="event.stopPropagation();workCustomerForm('${row.id}')">⋯</button></td>
 </tr>`}).join('')}</tbody></table></div>`:pending.length&&query.trim()?'':`<section class="card empty">${hasFilter?'当前筛选条件下没有匹配的客户。':'添加第一个 Cudy 询盘客户，集中查看背景与跟进。'}</section>`;
 const count=query.trim()?`<p role="status" class="work-match-count">找到 <b>${rows.length}</b> 家客户${pending.length?' · '+pending.length+' 封待归档询盘':''}</p>`:'';
 return `${triggerBanner}${count}${inboxHtml}${filterBar}${tableHtml}`;
}
window.workCustomerFilter=function(kind,value){
 if(!owner())return;
 if(kind==='country')custCountry=value||'all';
 if(kind==='stage')custStage=(value==='all'||custStage===value)?'all':value;
 if(kind==='sort')custSort=value||'first_desc';
 if(kind==='reset'){custCountry='all';custStage='all';custSort='first_desc';query='';}
 render();
};
window.workCustomerInlineEdit=function(id,field,td,multiline=false){
 if(!owner()||!td||td.querySelector('input,textarea,select'))return;
 const list=customerRows(),row=list.find(x=>x.id===id);
 if(!row)return;
 const orig=String(row[field]??'');
 const el=document.createElement(multiline?'textarea':'input');
 el.className=multiline?'work-inline-textarea':'work-inline-input';
 el.value=orig;
 td.innerHTML='';td.appendChild(el);el.focus();if(!multiline)el.select();
 let done=false;
 const finish=async(save)=>{
  if(done)return;done=true;
  const nextVal=el.value.trim();
  if(!save||nextVal===orig){render();return}
  const preview=customerRows().map(x=>x.id===id?{...x,[field]:nextVal}:x);
  if(!customersOK(preview)){toast('内容过长或格式无效');render();return}
  commitOptimistic(w=>{w.customers=(w.customers||[]).map(x=>x.id===id?{...x,[field]:nextVal}:x)},'已保存');
 };
 el.addEventListener('blur',()=>finish(true));
 el.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();finish(false)}
  else if(e.key==='Enter'&&(!multiline||e.metaKey||e.ctrlKey)){e.preventDefault();el.blur()}
 });
};
window.workCustomerInlineStage=function(id,td){
 if(!owner()||!td||td.querySelector('select'))return;
 const list=customerRows(),row=list.find(x=>x.id===id);
 if(!row)return;
 const orig=row.stage||'新询盘';
 const sel=document.createElement('select');
 sel.className='work-inline-select';
 sel.innerHTML=customerStages.map(s=>`<option value="${s}" ${s===orig?'selected':''}>${s}</option>`).join('');
 td.innerHTML='';td.appendChild(sel);sel.focus();
 let done=false;
 const finish=async(save)=>{
  if(done)return;done=true;
  const nextVal=sel.value;
  if(!save||nextVal===orig){render();return}
  commitOptimistic(w=>{w.customers=(w.customers||[]).map(x=>x.id===id?{...x,stage:nextVal}:x)},'已更新阶段');
 };
 sel.addEventListener('change',()=>finish(true));
 sel.addEventListener('blur',()=>finish(false));
 sel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();finish(false)}});
};
window.workOpenCustomer=function(id=''){
 if(!owner()||id&&!customerRows().some(row=>row.id===id))return;
 openedReplyKey='';customerId=id;render();
};
const workOptions=(values,selected)=>values.map(value=>`<option ${value===selected?'selected':''}>${esc(value)}</option>`).join('');
function workField(form,key){return String(form.get(key)??'').trim()}
function bindCustomerForm(read,validate,change,after){
 const form=document.querySelector('#workCustomerEditor');
 form.onsubmit=async event=>{
  event.preventDefault();
  const button=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]');
  if(button.disabled||!owner())return;
  const value=read(new FormData(form));
  if(!validate(value)){status.textContent='请检查必填内容、日期和 HTTPS 链接。';return}
  button.disabled=true;
  try{
   const saved=await commit(work=>{
    work.customers??=[];
    change(work.customers,value);
    if(!customersOK(work.customers))throw Error('客户档案超过容量，请缩短保存的邮件原文。');
   });
   if(!saved){status.textContent=saveFailMsg();return}
   after?.();closeModal();render();
  }catch(error){status.textContent=error.message||saveFailMsg()}
  finally{button.disabled=false}
 };
}
window.workCustomerForm=function(id=''){
 if(!owner())return;
 const old=customerRows().find(row=>row.id===id);
 if(id&&!old)return;
 const row=old||{id:uid(),name:'',country:'',contact:'',email:'',volume:'',revenue:'',scale:'',customs:'',website:'',matchedModels:'',background:'',stage:customerStages[0],nextStep:'',followUp:'',history:[]};
 show(`<h2>${old?'编辑客户':'新增客户'}</h2><form id="workCustomerEditor">
  <div class="formgrid">
   <label>公司或客户名称<input name="name" maxlength="120" required value="${esc(row.name)}"></label>
   <label>国家／地区<input name="country" maxlength="80" value="${esc(row.country)}"></label>
   <label>联系人<input name="contact" maxlength="100" value="${esc(row.contact)}"></label>
   <label>邮箱<input name="email" type="email" maxlength="200" value="${esc(row.email)}"></label>
   <label>需求量<input name="volume" maxlength="120" value="${esc(row.volume||'')}" placeholder="例如：3,000 台 / 4,000 台/年 / 未报量"></label>
   <label>年营收<input name="revenue" maxlength="160" value="${esc(row.revenue||'')}" placeholder="例如：约 $50M（附出处）"></label>
   <label>公司体量／人数<input name="scale" maxlength="160" value="${esc(row.scale||'')}" placeholder="例如：200-500 人 / 区域分销商"></label>
   <label>当前阶段<select name="stage">${workOptions(customerStages,row.stage)}</select></label>
   <label>下次跟进<input name="followUp" type="date" value="${row.followUp}"></label>
  </div>
  <label>我司匹配样机（每行一条，格式：型号 — 匹配点）<textarea name="matchedModels" maxlength="1000" rows="3" placeholder="例如：M3000 2.5G — AX3000 Mesh（客户实测款）&#10;WR3000S — MT7981 备选单机">${esc(row.matchedModels||'')}</textarea></label>
  <label>海关／贸易数据<textarea name="customs" maxlength="400" rows="2" placeholder="进出口记录、采购品类或体量线索">${esc(row.customs||'')}</textarea></label>
  <label>官网或背景来源<input name="website" type="url" maxlength="1000" value="${esc(row.website)}"></label>
  <label>客户背景<textarea name="background" maxlength="4000" rows="4" placeholder="业务、渠道、公开资料及核实情况">${esc(row.background)}</textarea></label>
  <label>下一步／推荐回复<textarea name="nextStep" rows="6" maxlength="6000">${esc(row.nextStep)}</textarea></label>
  <p role="status"></p><button type="submit" class="primary">保存客户</button>
 </form>`);
 const fields=['name','country','contact','email','volume','revenue','scale','customs','website','matchedModels','background','stage','nextStep','followUp'];
 bindCustomerForm(form=>({...row,...Object.fromEntries(fields.map(key=>[key,workField(form,key)]))}),customerOK,(rows,value)=>{
  const index=rows.findIndex(entry=>entry.id===row.id);
  if(index<0)rows.push(value);
  else rows[index]={...value,history:rows[index].history};
 },()=>{customerId=row.id});
};
window.workContactForm=function(id=''){
 if(!owner())return;
 const selected=customerRows().find(row=>row.id===customerId);
 if(!selected)return;
 const old=selected.history.find(entry=>entry.id===id);
 if(id&&!old)return;
 const entry=old||{id:uid(),date:today(),kind:contactKinds[0],subject:'',summary:'',questions:'',source:'',body:'',attachments:[]};
 let curAtts=Array.isArray(entry.attachments)?entry.attachments.map(a=>({...a})):[];
 const renderFormAtts=()=>{
  const box=document.querySelector('#workContactAttList');
  if(!box)return;
  box.innerHTML=curAtts.length
   ?curAtts.map((a,i)=>`<span class="work-att-chip work-att-edit"><span>📎</span><b>${esc(a.name)}</b><button type="button" class="work-att-rm" data-idx="${i}" title="移除此附件">×</button></span>`).join('')
   :'<small class="muted">暂无已关联附件</small>';
  box.querySelectorAll('.work-att-rm').forEach(b=>b.onclick=()=>{curAtts.splice(Number(b.dataset.idx),1);renderFormAtts()});
 };
 show(`<h2>${old?'编辑沟通':'记录沟通'}</h2><form id="workCustomerEditor">
  <div class="formgrid"><label>日期<input type="date" name="date" required value="${entry.date}"></label>
  <label>沟通类型<select name="kind">${workOptions(contactKinds,entry.kind)}</select></label></div>
  <label>邮件主题或沟通标题<input name="subject" maxlength="160" required value="${esc(entry.subject)}"></label>
  <label>要点<textarea name="summary" rows="3" maxlength="4000" placeholder="客户需求、已回复事项或约定">${esc(entry.summary)}</textarea></label>
  <label>客户核心问题（每行一条，选填）<textarea name="questions" rows="4" maxlength="2000" placeholder="1. 推荐型号与规格书&#10;2. MOQ 与阶梯报价">${esc(entry.questions||'')}</textarea></label>
  <label>原邮件链接（选填）<input type="url" name="source" maxlength="1000" value="${esc(entry.source)}"></label>
  <div class="work-att-field">
   <span class="work-sec-label">相关附件（规格书 / 报价单 / 测试报告等，选填）</span>
   <div id="workContactAttList" class="work-att-list"></div>
   <input type="file" name="attFiles" multiple>
  </div>
  <details ${entry.body?'open':''}><summary>粘贴邮件正文（选填）</summary><label>邮件正文<textarea name="body" rows="6" maxlength="12000">${esc(entry.body)}</textarea></label></details>
  <p role="status"></p><button type="submit" class="primary">保存沟通</button>
 </form>`);
 renderFormAtts();
 const form=document.querySelector('#workCustomerEditor');
 const fields=['date','kind','subject','summary','questions','source','body'];
 form.onsubmit=async event=>{
  event.preventDefault();
  const button=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]');
  if(button.disabled)return;
  const f=new FormData(form);
  const picked=[...(form.elements?.attFiles?.files||[])].filter(x=>x&&x.size>0);
  const newMaterials=[];
  button.disabled=true;
  try{
   const uploadedAtts=[];
   for(const file of picked){
    status.textContent=`正在上传附件：${file.name}…`;
    const fid='att-'+uid().slice(0,12);
    await fileOp('put',fid,file);
    const mime=file.type||'application/octet-stream';
    uploadedAtts.push({fileId:fid,name:file.name.slice(0,200),mime:mime.slice(0,120),size:file.size});
    newMaterials.push({id:'mat-'+fid,trackId:project,companyId:'cudy',title:file.name.slice(0,160),note:`客户邮件附件 · ${selected.name}`,subject:'重要文件',tags:'客户附件',fileId:fid,fileName:file.name.slice(0,160),mime,size:file.size,current:0,total:0,unit:'份',status:'已完成',created:today()});
   }
   const allAtts=[...curAtts,...uploadedAtts];
   const value={...entry,...Object.fromEntries(fields.map(key=>[key,workField(f,key)])),...(allAtts.length?{attachments:allAtts}:{})};
   if(!allAtts.length)delete value.attachments;
   if(!contactOK(value)){status.textContent='请检查必填内容、日期和 HTTPS 链接。';return}
   status.textContent='正在保存…';
   const saved=await commit((work,materials)=>{
    work.customers??=[];
    const row=work.customers.find(r=>r.id===selected.id);
    if(!row)throw Error('客户档案已变化，请重新打开。');
    const idx=row.history.findIndex(e=>e.id===value.id);
    if(idx<0)row.history.push(value);else row.history[idx]=value;
    if(!customersOK(work.customers))throw Error('客户记录超出上限。');
    for(const mat of newMaterials)if(!materials.some(m=>m.fileId===mat.fileId))materials.push(mat);
   });
   if(!saved){status.textContent=saveFailMsg();return}
   closeModal();render();
  }catch(error){status.textContent=error.message||saveFailMsg()}
  finally{button.disabled=false}
 };
};

const inquiryFingerprintOK=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);

window.workInquiryForm=function(){
 if(!owner())return;
 const target=customerRows().some(row=>row.id===customerId)?customerId:'';
 show(`<h2>AI 整理询盘</h2><form id="workInquiryEditor">
  <label>邮件内容<textarea name="mail" rows="10" maxlength="12000" required placeholder="粘贴邮件，建议带上发件人和主题"></textarea></label>
  ${aiDestinationField()}
  <p role="status"></p><button type="submit" class="primary">生成客户档案</button><button type="button" data-ai-export hidden></button>
 </form>`);
 const form=document.querySelector('#workInquiryEditor');
 const destination=bindAiDestination(form,{nativeLabel:'用 DeepSeek 生成客户档案',filename:'询盘整理任务.txt',buildPrompt(){
  return '站在 Cudy ODM 销售一方，提取客户公司、联系人、市场、型号、数量、交期和待确认问题。区分客户自述和已知事实。给出英文回复草稿和对应中文。\n\n'+form.elements.mail.value.trim();
 }});
 form.onsubmit=async event=>{
  event.preventDefault();
  if(destination.value!=='deepseek')return;
  const data=new FormData(form),mail=workField(data,'mail');
  const button=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]');
  if(!owner()||button.disabled||!mail)return;
  button.disabled=destination.disabled=true;
  status.textContent='正在提取客户和询盘要点…';
  try{
   const response=await fetch('/api/work/inquiry-assist',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mail,allowDeepSeek:true})
   });
   const result=await response.json();
   if(!response.ok)throw Error(result.error||'整理暂未完成');
   if(!inquiryFingerprintOK(result.fingerprint)||!result.draft)throw Error('整理结果不完整，请重试');
   if(form.isConnected&&form.closest('dialog')?.open&&owner())showInquiryDraft(result,target);
  }catch(error){status.textContent=error.message||'整理暂未完成，请重试。'}
  finally{button.disabled=destination.disabled=false}
 };
};

window.workOpenInboxMail=function(id=''){
 if(!owner()||id&&!inquiryInboxRows().some(x=>x.id===id))return;
 openedReplyKey='';inboxViewId=id;customerId='';render();
};
function stopInquiryPoll(clearWatch=true){if(triggerPollTimer){if(typeof clearTimeout==='function')clearTimeout(triggerPollTimer);triggerPollTimer=null}triggerPollCount=0;if(clearWatch)watchingInquiryTrigger=false}
function scheduleInquiryPoll(){
 if(typeof setTimeout!=='function'||!owner()||triggerPollCount>=60)return;
 if(triggerPollTimer)clearTimeout(triggerPollTimer);
 triggerPollCount++;
 triggerPollTimer=setTimeout(()=>{triggerPollTimer=null;if(owner()&&(watchingInquiryTrigger||tab==='customers'))void window.workCheckInquiryTrigger?.(true,true)},5000);
}
async function refreshWorkFromCloud(){
 if(!owner()||typeof fetch!=='function')return false;
 try{
  const r=await fetch('/api/bootstrap',{cache:'no-store'});
  if(r.status===401||r.status===403){lastCommitError='个人模式登录已过期，请刷新页面重新验证。';return false}
  if(!r.ok)return false;
  const fresh=await r.json();
  if(fresh?.role&&fresh.role!=='edit'){lastCommitError='个人模式登录已过期，请刷新页面重新验证。';return false}
  if(fresh?.data?.personal?.workSpace){
   db.personal.workSpace=fresh.data.personal.workSpace;
   if(Array.isArray(fresh.data.materials))db.materials=fresh.data.materials;
   if(typeof localDisk!=='undefined'&&localDisk&&Number.isInteger(fresh.revision))localDisk.revision=fresh.revision;
   if(typeof diskError!=='undefined')diskError='';
   if(typeof paintSaveStatus==='function')paintSaveStatus();
   if(inboxViewId&&!inquiryInboxRows().some(x=>x.id===inboxViewId))inboxViewId='';
   render();
   return true;
  }
 }catch{}
 return false;
}
window.workCheckInquiryTrigger=async function(silent=false,watching=false){
 if(!owner()||typeof fetch!=='function')return;
 try{
  const r=await fetch('/api/work/inquiry-trigger',{cache:'no-store'});
  if(!r.ok)return;
  const v=await r.json().catch(()=>({}));
  const completed=typeof v?.completedAt==='string'?v.completedAt:'';
  const busy=!!v?.pending||/正在/.test(v?.note||'');
  const isWatching=watching||watchingInquiryTrigger;
  const newlyCompleted=completed&&((lastTriggerCompletedAt&&completed>lastTriggerCompletedAt)||(isWatching&&!busy&&completed!==lastTriggerCompletedAt));
  if(completed)lastTriggerCompletedAt=completed;
  if(v?.followupReport)lastFollowupReport=v.followupReport;
  if(v?.note&&v.note!==triggerStatusText){triggerStatusText=v.note;if(tab==='customers'||tab==='catalog')render()}
  if(newlyCompleted){
   stopInquiryPoll(true);
   const refreshed=await refreshWorkFromCloud();
   if(v?.mode==='followup'&&v?.followupReport){
    workShowFollowupReport(v.followupReport);
   }else if(v?.mode==='catalog'){
    const hasNew=/发现\s*\d+\s*款新增/.test(v?.note||'');
    show(`<h2>Cudy 官网产品库更新结果</h2><p style="line-height:1.7;margin:12px 0 18px">${esc(v?.note||'官网产品库检查已完成。')}</p><div class="actions">${hasNew?'<button type="button" class="primary" onclick="location.reload()">立即刷新加载最新产品库</button>':''}<button type="button" class="${hasNew?'':'primary'}" onclick="closeModal()">知道了</button></div>`);
   }else if(refreshed){
    toast('Antigravity 已整理完成，客户档案已自动刷新。');
   }
   return;
  }
  if(busy){scheduleInquiryPoll();return}
  stopInquiryPoll(true);
  if(!silent){await refreshWorkFromCloud();toast('已刷新最新客户档案与桥接状态')}
 }catch{}
};
if(typeof document.addEventListener==='function'){
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&owner()&&(tab==='customers'||watchingInquiryTrigger))void window.workCheckInquiryTrigger?.(true,watchingInquiryTrigger)});
}
window.workCopyBridgeHint=async function(){
 const text='刷新 Cudy 桥接';
 try{await navigator.clipboard?.writeText(text);toast('已复制“刷新 Cudy 桥接”，在 Antigravity 任意对话发送即可恢复连接。')}
 catch{toast('如果刚重启过 Antigravity，请在任意对话里发一句“刷新 Cudy 桥接”即可恢复连接。')}
};
window.workShowFollowupReport=function(rep=lastFollowupReport){
 if(!owner())return;
 if(!rep){toast('暂未执行过邮箱跟进排查');return}
 const items=Array.isArray(rep.items)?rep.items:[];
 const listHtml=items.length
  ?`<div class="work-followup-list">${items.map(it=>`<div class="work-followup-row">
    <div class="work-followup-main">
     <button type="button" class="work-followup-name" onclick="closeModal();if(typeof go==='function')go('work');workOpenCompany('cudy');workTab('customers');workOpenCustomer('${esc(it.id)}')">${esc(it.name)}</button>
     <div class="work-followup-sub"><span class="work-kind-pill ${it.latestKind==='我方回复'?'is-out':'is-in'}">${esc(it.latestKind)}</span><span>${esc(it.latestDate)}</span><span>新增 ${it.newCount} 封</span>${it.newQuestionsCount?`<span class="work-model-chip">新问题 ${it.newQuestionsCount} 项</span>`:''}${it.matchReason?`<span class="muted">${esc(it.matchReason)}</span>`:''}</div>
     <div class="work-followup-subj">${esc(it.latestSubject||'')}</div>
    </div>
    <div class="work-followup-stage">${it.stageChanged?`<span class="work-stage-badge ${stageTone(it.stageBefore)}">${esc(it.stageBefore)}</span><span class="muted">→</span><span class="work-stage-badge ${stageTone(it.stageAfter)}">${esc(it.stageAfter)}</span>`:`<span class="work-stage-badge ${stageTone(it.stageAfter)}">${esc(it.stageAfter)}</span>`}</div>
   </div>`).join('')}</div>`
  :`<p class="muted" style="margin:14px 0">所选活跃客户在苹果邮箱中暂无新的往来跟进邮件。</p>`;
 show(`<h2>邮箱跟进排查结果</h2>
  <p class="muted" style="margin:0 0 14px">已扫描 <b>${rep.checkedCustomers||0}</b> 位活跃客户（跳过 ${rep.pausedSkipped||0} 位暂停） · 查验 ${rep.scannedMails||0} 封邮件 · 新增归档 <b>${rep.newFollowupCount||0}</b> 封跟进</p>
  ${listHtml}
  <div class="actions" style="margin-top:16px"><button type="button" class="primary" onclick="closeModal()">知道了</button></div>`);
};
window.workTriggerFollowupScan=async function(targetId=''){
 if(!owner())return;
 const single=typeof targetId==='string'&&targetId.trim();
 triggerStatusText=single?'正在向本机发送单客户邮箱跟进排查指令…':'正在向本机发送批量邮箱跟进排查指令（自动跳过暂停客户）…';
 render();
 try{
  const r=await fetch('/api/work/inquiry-trigger',{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({action:'followup_scan',mode:'followup',customerId:single||''})
  });
  const v=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(v.error||'发送排查指令失败');
  triggerStatusText=v.note||'已发出邮箱跟进排查指令，本机桥接将在 1 分钟内自动搜索并刷新结果。';
  toast(single?'已开始搜索该客户的邮箱跟进，完成后自动刷新':'已开始批量搜索活跃客户的邮箱跟进（已跳过暂停），1 分钟内自动刷新');
  watchingInquiryTrigger=true;
  triggerPollCount=0;
  scheduleInquiryPoll();
 }catch(e){triggerStatusText='跟进排查指令发送失败：'+(e.message||'请稍后重试')}
 render();
};
window.workTriggerAntigravityInquiries=async function(){
 if(!owner())return;
 triggerStatusText='正在向本机 Antigravity 发送整理指令…';
 render();
 try{
  const r=await fetch('/api/work/inquiry-trigger',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'request'})});
  const v=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(v.error||'发送指令失败');
  triggerStatusText=v.note||'已发出整理指令，本机 Antigravity 会在 1 分钟内自动处理并刷新页面。';
  toast('已通知 Antigravity 整理新邮件，完成后页面会自动刷新');
  watchingInquiryTrigger=true;
  triggerPollCount=0;
  scheduleInquiryPoll();
 }catch(e){triggerStatusText='指令发送失败：'+(e.message||'请稍后重试')}
 render();
};
window.workInquiryFromInbox=async function(inboxId){
 if(!owner())return;
 const item=inquiryInboxRows().find(x=>x.id===inboxId);
 if(!item)return;
 const target=customerRows().some(row=>row.id===customerId)?customerId:'';
 show(`<h2>AI 整理询盘</h2><p><b>${esc(item.subject)}</b></p><p class="muted">${esc([item.sender,item.date].filter(Boolean).join(' · '))}</p><p id="workInboxAssistStatus" role="status">正在交给 DeepSeek 提取客户和询盘要点…</p>`);
 const status=document.querySelector('#workInboxAssistStatus');
 try{
  const response=await fetch('/api/work/inquiry-assist',{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mail:item.mail,allowDeepSeek:true})
  });
  const result=await response.json();
  if(!response.ok)throw Error(result.error||'整理暂未完成');
  if(!inquiryFingerprintOK(result.fingerprint)||!result.draft)throw Error('整理结果不完整，请重试');
  if(status?.isConnected&&owner())showInquiryDraft(result,target,item);
 }catch(error){if(status?.isConnected)status.textContent=error.message||'整理暂未完成，请重试。'}
};
window.workDismissInboxInquiry=async function(inboxId){
 if(!owner())return;
 const item=inquiryInboxRows().find(x=>x.id===inboxId);
 if(!item||!confirm('忽略这封待归档询盘？不会删除苹果邮箱中的原邮件，之后也不会重复导入。'))return;
 try{
  const saved=await commit(work=>{
   work.inquiryInbox=(work.inquiryInbox||[]).filter(x=>x.id!==inboxId);
   const handled=new Set(work.inquiryHandledIds||[]);
   if(item.messageId)handled.add(item.messageId);
   work.inquiryHandledIds=[...handled].slice(-2000);
  });
  if(saved){if(inboxViewId===inboxId)inboxViewId='';render()}else toast('尚未保存，请重试。');
 }catch{toast('尚未保存，请重试。')}
};

function showInquiryDraft({draft,fingerprint},target,inboxItem=null){
 const duplicate=customerRows().find(row=>row.history.some(entry=>entry.inquiryFingerprint===fingerprint));
 const matches=draft.email?customerRows().filter(row=>row.email.toLowerCase()===draft.email.toLowerCase()):[];
 const preferred=duplicate?.id||target||(matches.length===1?matches[0].id:'');
 const options=customerRows().map(row=>`<option value="${row.id}" ${row.id===preferred?'selected':''}>${esc(row.name)}${row.country?' · '+esc(row.country):''}</option>`).join('');
 const name=draft.name||draft.contact||draft.email||'待确认客户';
 const date=draft.date||today();
 show(`<h2>确认归档</h2><form id="workInquiryEditor">
  <label>归到哪个客户<select name="target"><option value="">新建 · ${esc(name)}</option>${options}</select></label>
  <div class="work-customer-columns">
   <div><h3>客户信息</h3><p>${esc([name,draft.country,draft.contact,draft.email].filter(Boolean).join(' · '))}</p>${draft.background?`<p class="session-note">来信自述：${esc(draft.background)}</p>`:''}</div>
   <div><h3>沟通记录</h3><p>${esc(draft.subject)}</p><small>${esc(draft.kind)} · ${draft.date?'邮件日期':'记录日期'} ${esc(date)}</small><p class="session-note">${esc(draft.answer)}</p></div>
  </div>
  ${draft.nextStep?`<p class="session-note">建议下一步：${esc(draft.nextStep)}</p>`:''}
  <p role="status">${duplicate?'这份邮件已归档。':''}</p>
  <div class="actions"><button type="submit" class="primary" ${duplicate?'disabled':''}>确认归档</button><button type="button" onclick="workInquiryForm()">整理另一封</button></div>
 </form>`);
 const form=document.querySelector('#workInquiryEditor');
 form.onsubmit=async event=>{
  event.preventDefault();
  const button=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]');
  if(!owner()||button.disabled)return;
  button.disabled=true;
  try{
   const targetId=workField(new FormData(form),'target'),rowId=targetId||uid();
   const entry={
    id:uid(),date,kind:draft.kind,subject:draft.subject,
    summary:[draft.answer,draft.nextStep?'建议下一步：'+draft.nextStep:''].filter(Boolean).join('\n\n'),
    ...(draft.questions?{questions:draft.questions}:{}),
    body:'',source:'',inquiryFingerprint:fingerprint
   };
   const saved=await commit(work=>{
    const rows=work.customers??=[];
    if(rows.some(row=>row.history.some(item=>item.inquiryFingerprint===fingerprint)))throw Error('这份邮件已归档。');
    if(targetId){
     const row=rows.find(row=>row.id===targetId);
     if(!row)throw Error('客户档案已变化，请重新打开。');
     if(!row.country&&draft.country)row.country=draft.country;
     if(!row.contact&&draft.contact)row.contact=draft.contact;
     if(!row.email&&draft.email)row.email=draft.email;
     if(draft.matchedModels)row.matchedModels=draft.matchedModels;
     if(draft.background){
      const note='来信自述：'+draft.background;
      if(!row.background)row.background=note.slice(0,1600);
      else if(!row.background.includes(draft.background))row.background=(row.background+'\n'+note).slice(0,1600);
     }
     if(draft.nextStep)row.nextStep=draft.nextStep;
     row.history.push(entry);
    }else{
     rows.push({id:rowId,name,country:draft.country,contact:draft.contact,email:draft.email,
      website:'',matchedModels:draft.matchedModels||'',background:draft.background?'来信自述：'+draft.background:'',stage:'新询盘',
      nextStep:draft.nextStep,followUp:'',history:[entry]});
    }
    if(!customersOK(rows))throw Error('整理结果超出档案限制，未保存');
    if(inboxItem){
     work.inquiryInbox=(work.inquiryInbox||[]).filter(x=>x.id!==inboxItem.id);
     const handled=new Set(work.inquiryHandledIds||[]);
     if(inboxItem.messageId)handled.add(inboxItem.messageId);
     work.inquiryHandledIds=[...handled].slice(-2000);
    }
   });
   if(!saved){status.textContent='尚未保存，请重试。';return}
   customerId=rowId;
   closeModal();
   render();
  }catch(error){status.textContent=error.message||'尚未保存，请重试。'}
  finally{button.disabled=false}
 };
}

const catalogNotesOK=m=>m&&typeof m==='object'&&!Array.isArray(m)&&Object.keys(m).length<=2000&&Object.entries(m).every(([k,v])=>/^[\w-]{1,120}$/.test(k)&&typeof v==='string'&&v.length<=2000);
const catalogNote=id=>String((state().catalogNotes||{})[id]||'');
const valid=validData;validData=function(data){if(!valid(data))return false;const w=data.personal?.workSpace;if(w?.catalogNotes!==undefined&&!catalogNotesOK(w.catalogNotes))return false;if(w?.knowledgeCards!==undefined&&(!Array.isArray(w.knowledgeCards)||w.knowledgeCards.length>2000||!w.knowledgeCards.every(card=>knowledgeCardOK(card,data))||new Set(w.knowledgeCards.map(card=>card.id)).size!==w.knowledgeCards.length))return false;if(w?.customers!==undefined&&!customersOK(w.customers))return false;if(w?.odmCustomers!==undefined&&!odmRowsOK(w.odmCustomers))return false;if(w?.myClients!==undefined&&!myClientsOK(w.myClients))return false;if(w?.inquiryInbox!==undefined&&!inquiryInboxOK(w.inquiryInbox))return false;if(w?.inquiryHandledIds!==undefined&&!inquiryHandledOK(w.inquiryHandledIds))return false;if(w?.notebooks!==undefined&&(!Array.isArray(w.notebooks)||w.notebooks.length>200||!w.notebooks.every(b=>b&&typeof b.id==='string'&&/^[\w-]{1,100}$/.test(b.id)&&b.id!=='_unfiled'&&typeof b.title==='string'&&b.title.trim().length>0&&b.title.length<=80)||new Set(w.notebooks.map(b=>b.id)).size!==w.notebooks.length))return false;if(w?.companies!==undefined&&(!Array.isArray(w.companies)||w.companies.length>50||!w.companies.every(c=>c&&typeof c.id==='string'&&/^[\w-]{1,100}$/.test(c.id)&&!['all','_unassigned'].includes(c.id)&&(typeof c.name==='string'&&c.name.trim().length>0&&c.name.length<=100||c.name===undefined&&companyDefaults.some(([id])=>id===c.id))&&monthOK(c.startMonth)&&(c.endMonth===''||monthOK(c.endMonth)&&c.endMonth>=c.startMonth)&&typeof c.role==='string'&&c.role.length<=20&&(c.position===undefined||typeof c.position==='string'&&c.position.length<=80))||new Set(w.companies.map(c=>c.id)).size!==w.companies.length))return false;if((data.materials||[]).some(m=>m.trackId===project&&!companyOK(m.companyId,data)))return false;return w===undefined||w&&Array.isArray(w.notes)&&w.notes.length<=5000&&w.notes.every(n=>noteOK(n,data))&&new Set(w.notes.map(n=>n.id)).size===w.notes.length};

const isCudyCompany=id=>id==='cudy'||companyName(id).toLowerCase().includes('cudy');
let odmQuestionId='';
window.LouieWorkTeacherContext=function(){
 if(!owner()||navigationProject!=='work')return null;
 const row=tab==='customers'&&!inboxViewId?customerRows().find(item=>item.id===customerId):
  tab==='myClients'?myClientRows().find(item=>item.id===myClientId):
  tab==='odm'&&['track','teacher'].includes(page)?odmRows().find(item=>item.id===odmQuestionId):null;
 if(!row)return null;
 const kind=tab==='customers'?'inquiry':tab==='myClients'?'assigned':'odm';
 return {id:'work-'+kind+'-'+row.id,name:row.name};
};
window.workCustomerQuestion=function(odmId=''){
 if(!owner()||navigationProject!=='work')return;
 if(odmId&&(!odmRows().some(row=>row.id===odmId)||tab!=='odm'))return;
 odmQuestionId=odmId;
 if(window.openNaiwaMini&&page==='track')window.openNaiwaMini();else go('teacher');
};
window.backFromWorkQuestion=function(){
 if(navigationProject!=='work')return;
 odmQuestionId='';
 go('track');
};
const cudyOnlyTabs=new Set(['myClients','customers','odm','catalog']);
function activeWorkSections(){
 if(tab==='overview')return [['workOverview','overview','全部公司','◫']];
 return workSections.filter(([,s])=>(s!=='overview'||company==='all')&&(s!=='company'||company!=='all')&&(!cudyOnlyTabs.has(s)||company==='all'||isCudyCompany(company)));
}
const previous=trackView;trackView=function(){return personalTrackId===project?view():previous()};const nav=projectNavItems;projectNavItems=function(){return navigationProject===project?activeWorkSections().map(s=>s[0]):nav()};
const files=()=>db.materials.filter(m=>m.trackId===project&&matchesCompany(m)),notes=()=>state().notes.filter(n=>!n.archived&&matchesCompany(n)),sorted=rows=>rows.slice().sort((a,b)=>b.date.localeCompare(a.date)||b.updatedAt.localeCompare(a.updatedAt));
window.workOpenCompany=function(id=''){if(!owner())return;odmQuestionId='';openedReplyKey='';if(!id){company='all';tab='overview';query='';notebook='';customerId='';myClientId='';inboxViewId='';render();return}if(!companyOK(id))return;company=id;tab='company';query='';notebook='';customerId='';myClientId='';inboxViewId='';render()};
window.workTab=function(value){if(!owner()||!['overview','company','files','trash','myClients','customers','odm','catalog','knowledgeCards',...Object.keys(kinds)].includes(value))return;odmQuestionId='';openedReplyKey='';if(value==='overview')company='all';tab=value;query='';notebook='';customerId='';myClientId='';inboxViewId='';if(value==='catalog')void ensureCatalogLoaded();render()};
function workResultsHtml(){
 return tab==='files'?fileList():tab==='trash'?trashList():tab==='study'?studyView():tab==='knowledgeCards'?knowledgeView():tab==='myClients'?myClientsView():tab==='customers'?customerView():tab==='odm'?odmView():tab==='catalog'?catalogView():recordList();
}
let workFilterTimer;
window.workSearch=function(value,results=document.querySelector('#workResults')){
 clearTimeout(workFilterTimer);
 query=String(value).slice(0,200);
 if(tab==='catalog')catLimit=60;
 if(results)results.innerHTML=workResultsHtml();
};
function queueWorkSearch(input,immediate){
 if(!input||!owner())return;
 clearTimeout(workFilterTimer);
 // Preserve input if a pending catalog load or filter change rebuilds the view.
 query=input.value.slice(0,200);
 if(tab==='catalog')catLimit=60;
 const panel=tab;
 const update=()=>{
  if(!input.isConnected||!owner()||tab!==panel)return;
  const results=input.closest('.work-shell')?.querySelector('#workResults');
  if(results)window.workSearch(input.value,results);
 };
 if(immediate||!input.value)update();
 else workFilterTimer=setTimeout(update,140);
}
if(typeof document.addEventListener==='function'){
 for(const type of ['input','compositionend','change','search','keydown','click']){
  document.addEventListener(type,e=>{
   if(type==='click'){
    const group=e.target.closest?.('[data-work-submit]')?.closest('.work-shell');
    if(group)queueWorkSearch(group.querySelector('[data-work-search]'),true);
    return;
   }
   if(!e.target.matches?.('[data-work-search]'))return;
   if(type==='keydown'&&(e.key!=='Enter'||e.isComposing))return;
   queueWorkSearch(e.target,type!=='input');
  },true);
 }
}
const workSections=[['workOverview','overview','全部公司','◫'],['workCompanyHome','company','公司主页','⌂'],['workMyClients','myClients','我负责的客户','★'],['workCustomers','customers','Cudy 询盘客户','◎'],['workOdm','odm','ODM 客户表','▦'],['workCatalog','catalog','产品规格库','⊞'],['workStudy','study','学习笔记','▤'],['workKnowledge','knowledgeCards','知识卡片','◇'],['workFiles','files','重要文件','▣'],['workMeetings','meeting','会议记录','◷'],['workTrash','trash','回收站','♲']];
for(const [key,,label,glyph]of workSections){labels[key]=label;navGlyph[key]=glyph}
const previousWorkLabel=projectNavLabel;projectNavLabel=function(key){if(navigationProject===project&&key==='workCompanyHome'&&company&&company!=='all')return companyName(company)+' 主页';return navigationProject===project?(workSections.find(s=>s[0]===key)?.[2]||previousWorkLabel(key)):previousWorkLabel(key)};
const previousWorkActive=activeNavigationPage;activeNavigationPage=function(){return navigationProject===project&&page==='track'?(workSections.find(s=>s[1]===tab)?.[0]||'workOverview'):previousWorkActive()};
const previousWorkGo=go;go=function(target){const section=workSections.find(s=>s[0]===target);if(navigationProject===project&&section){if(!owner())return;page='track';window.workTab(section[1]);return}previousWorkGo(target)};
function companyCounts(id){
 const match=r=>id==='_unassigned'?!r.companyId:r.companyId===id;
 const n=state().notes.filter(x=>!x.archived&&match(x));
 const f=db.materials.filter(m=>m.trackId===project&&match(m));
 return {study:n.filter(x=>x.kind==='study').length,meeting:n.filter(x=>x.kind==='meeting').length,files:f.length};
}
function experienceView(){
 const rows=companies();
 const hasUnassigned=state().notes.some(n=>!n.companyId)||db.materials.some(m=>m.trackId===project&&!m.companyId);
 const card=([id,label],editable=true)=>{
  const cnt=companyCounts(id),cudy=isCudyCompany(id),pending=cudy?inquiryInboxRows().length:0;
  const todoLeft=editable&&typeof window.LouieWorkTodoCount==='function'?window.LouieWorkTodoCount(id):0;
  const meta=[editable?(companyPeriod(id)||'时间待补充'):'历史未归属记录',editable&&companyExperience(id)?.position?companyExperience(id).position:'',todoLeft?`${todoLeft} 项待办`:'',`${cnt.study} 笔记 · ${cnt.meeting} 会议 · ${cnt.files} 文件`,cudy?`${customerRows().length} 客户${pending?'（'+pending+' 待归档）':''}`:''].filter(Boolean).join(' · ');
  return `<div class="work-company-card card"><button type="button" class="work-company-enter" onclick="workOpenCompany('${id}')"><span><b>${esc(label)}</b><small>${esc(meta)}</small></span><span class="work-company-arrow" aria-hidden="true">进入 ↗</span></button>${editable?`<button type="button" class="work-company-edit-btn" onclick="workCompanyForm('${id}')">编辑经历</button>`:''}</div>`;
 };
 return `<section class="work-overview-experiences"><h2>选择公司进入工作空间</h2><div class="work-company-cards">${rows.map(r=>card(r,true)).join('')}${hasUnassigned?card(['_unassigned','未归属公司'],false):''}</div></section>`;
}
function companyHomeView(){
 const cudy=company==='all'||isCudyCompany(company),pending=inquiryInboxRows().length;
 const entrances=workSections.filter(([,s])=>s!=='overview'&&s!=='company'&&(!cudyOnlyTabs.has(s)||cudy)).map(([key,s,label,glyph])=>{
  const badge=s==='myClients'&&myClientRows().length?` · ${myClientRows().length} 家`:s==='customers'&&pending?` · ${pending} 待归档`:s==='odm'&&odmRows().length?` · ${odmRows().length} 家`:s==='catalog'&&catData?.total?` · ${catData.total} 款`:'';
  return `<button type="button" class="work-entrance" onclick="go('${key}')"><span aria-hidden="true">${glyph}</span><b>${label}${badge}</b><span aria-hidden="true">↗</span></button>`;
 }).join('');
 const workTodos=typeof window.LouieWorkTodoPanel==='function'&&company&&company!=='all'&&company!=='_unassigned'?window.LouieWorkTodoPanel(company,companyName(company)):'';
 return `<section class="work-entrances" aria-label="公司功能入口">${entrances}</section>${workTodos}`;
}
function myClientRoleTone(role){
 return {'主责负责':'mc-lead','跟随学习':'mc-shadow','协助支持':'mc-assist'}[role]||'mc-lead';
}
function myClientStageTone(st){
 return {'量产维护':'st-won','项目开发中':'st-new','样品/认证':'st-sample','商务/报价':'st-quote','跟进学习':'st-replied','暂停':'st-paused'}[st]||'st-new';
}
function myClientEvTone(st){
 return {'进行中':'st-new','待客户确认':'st-sample','已完成':'st-won','已暂停':'st-paused'}[st]||'st-new';
}
function fmtFileSize(bytes){
 const n=Number(bytes)||0;
 if(n<1024)return n+' B';
 if(n<1024*1024)return (n/1024).toFixed(n<10240?1:0)+' KB';
 return (n/(1024*1024)).toFixed(1)+' MB';
}
function renderAttachmentChips(atts){
 if(!Array.isArray(atts)||!atts.length)return '';
 return `<div class="work-att-list">${atts.map(a=>`<span class="work-att-wrap"><button type="button" class="work-att-chip" onclick="event.stopPropagation();workPreviewFile(${esc(JSON.stringify(a.fileId))},${esc(JSON.stringify(a.name||''))},${esc(JSON.stringify(a.mime||''))},${Number(a.size)||0})" title="点击在线预览 ${esc(a.name)}"><span aria-hidden="true">📎</span><b>${esc(a.name)}</b>${a.size?`<small>${fmtFileSize(a.size)}</small>`:''}</button><a class="work-att-dl" href="/api/files/${encodeURIComponent(a.fileId)}" download="${esc(a.name||'attachment')}" onclick="event.stopPropagation()" title="直接下载">↓</a></span>`).join('')}</div>`;
}
let workPreviewBlobUrl=null;
function revokeWorkPreviewUrl(){if(workPreviewBlobUrl){URL.revokeObjectURL(workPreviewBlobUrl);workPreviewBlobUrl=null}}
async function parseZipClient(buf){
 const bytes=new Uint8Array(buf);
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let eocd=-1;
 for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65558);i--){if(dv.getUint32(i,true)===0x06054b50){eocd=i;break}}
 if(eocd<0)throw Error('文件不是标准压缩包格式');
 const cdSize=dv.getUint32(eocd+12,true),cdOff=dv.getUint32(eocd+16,true),dec=new TextDecoder(),entries=[];
 let p=cdOff;const end=Math.min(bytes.length,cdOff+cdSize);
 while(p+46<=end&&dv.getUint32(p,true)===0x02014b50){
  const method=dv.getUint16(p+10,true),compSize=dv.getUint32(p+20,true),uncompSize=dv.getUint32(p+24,true),nl=dv.getUint16(p+28,true),el=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),localOff=dv.getUint32(p+42,true);
  entries.push({name:dec.decode(bytes.subarray(p+46,p+46+nl)),method,compSize,uncompSize,localOff});
  p+=46+nl+el+cl;
 }
 async function readText(target){
  const ent=entries.find(x=>x.name===target||x.name.toLowerCase()===target.toLowerCase());
  if(!ent)return '';
  const lh=ent.localOff,nl=dv.getUint16(lh+26,true),el=dv.getUint16(lh+28,true),start=lh+30+nl+el,slice=bytes.subarray(start,start+ent.compSize);
  if(ent.method===0)return dec.decode(slice);
  if(ent.method===8&&typeof DecompressionStream==='function'){
   const ds=new DecompressionStream('deflate-raw'),w=ds.writable.getWriter();
   w.write(slice);w.close();
   return dec.decode(new Uint8Array(await new Response(ds.readable).arrayBuffer()));
  }
  throw Error('浏览器暂不支持此压缩算法');
 }
 return {entries,readText};
}
function xlsxColIndex(ref){
 const m=/^([A-Z]+)/i.exec(ref||'');if(!m)return -1;
 let n=0;for(const ch of m[1].toUpperCase())n=n*26+(ch.charCodeAt(0)-64);return n-1;
}
function xlsxColLabel(idx){let s='',n=idx+1;while(n>0){const r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=Math.floor((n-1)/26)}return s}
async function renderXlsxPreview(buf,host){
 const zip=await parseZipClient(buf),dp=new DOMParser();
 const ssXml=await zip.readText('xl/sharedStrings.xml');
 const shared=[];
 if(ssXml){
  const doc=dp.parseFromString(ssXml,'application/xml');
  for(const si of doc.getElementsByTagName('si')){
   let txt='';for(const t of si.getElementsByTagName('t'))txt+=t.textContent||'';
   shared.push(txt);
  }
 }
 const wbXml=await zip.readText('xl/workbook.xml'),relsXml=await zip.readText('xl/_rels/workbook.xml.rels');
 const relMap=new Map();
 if(relsXml){
  const rdoc=dp.parseFromString(relsXml,'application/xml');
  for(const rel of rdoc.getElementsByTagName('Relationship')){
   const id=rel.getAttribute('Id'),tgt=rel.getAttribute('Target')||'';
   if(id&&tgt)relMap.set(id,tgt.startsWith('/')?tgt.slice(1):(tgt.startsWith('xl/')?tgt:'xl/'+tgt));
  }
 }
 const sheets=[];
 if(wbXml){
  const wdoc=dp.parseFromString(wbXml,'application/xml');
  for(const sh of wdoc.getElementsByTagName('sheet')){
   const name=sh.getAttribute('name')||'Sheet',rid=sh.getAttribute('r:id')||sh.getAttribute('id')||'';
   const path=relMap.get(rid)||`xl/worksheets/sheet${sheets.length+1}.xml`;
   sheets.push({name,path});
  }
 }
 if(!sheets.length){
  for(const e of zip.entries)if(/^xl\/worksheets\/sheet\d+\.xml$/i.test(e.name))sheets.push({name:e.name.split('/').pop(),path:e.name});
 }
 if(!sheets.length)throw Error('未在 Excel 文件中找到工作表');
 async function showSheet(idx){
  host.querySelectorAll('.work-xlsx-tab').forEach((b,i)=>b.classList.toggle('is-active',i===idx));
  const pane=host.querySelector('.work-xlsx-pane');
  pane.innerHTML='<p class="muted" style="padding:16px">正在解析工作表…</p>';
  const xml=await zip.readText(sheets[idx].path);
  if(!xml){pane.innerHTML='<p class="muted" style="padding:16px">工作表内容为空</p>';return}
  const sdoc=dp.parseFromString(xml,'application/xml');
  const rowNodes=[...sdoc.getElementsByTagName('row')];
  const maxRows=300;let maxCol=0;
  const grid=[];
  for(const rn of rowNodes.slice(0,maxRows)){
   const cells=[];let lastC=-1;
   for(const cn of rn.getElementsByTagName('c')){
    let ci=xlsxColIndex(cn.getAttribute('r'));if(ci<0)ci=lastC+1;lastC=ci;
    const t=cn.getAttribute('t')||'';
    let val='';
    if(t==='s'){const v=cn.getElementsByTagName('v')[0]?.textContent;val=shared[Number(v)]??''}
    else if(t==='inlineStr'){for(const tn of cn.getElementsByTagName('t'))val+=tn.textContent||''}
    else{val=cn.getElementsByTagName('v')[0]?.textContent??''}
    if(val!=='')maxCol=Math.max(maxCol,ci);
    cells[ci]=val;
   }
   grid.push(cells);
  }
  const cols=Math.min(Math.max(maxCol+1,1),40);
  const head=`<thead><tr><th>#</th>${Array.from({length:cols},(_,i)=>`<th>${xlsxColLabel(i)}</th>`).join('')}</tr></thead>`;
  const body=`<tbody>${grid.map((r,ri)=>`<tr><td class="work-xlsx-rn">${ri+1}</td>${Array.from({length:cols},(_,ci)=>`<td>${esc(r[ci]??'')}</td>`).join('')}</tr>`).join('')}</tbody>`;
  pane.innerHTML=`<table class="work-xlsx-table">${head}${body}</table>${rowNodes.length>maxRows?`<p class="muted" style="padding:10px 14px;font-size:12px">仅预览前 ${maxRows} 行（共 ${rowNodes.length} 行），完整表格请点击右上角「下载原文件」。</p>`:''}`;
 }
 host.innerHTML=`<div class="work-xlsx-tabs">${sheets.map((s,i)=>`<button type="button" class="work-xlsx-tab ${i===0?'is-active':''}" data-si="${i}">${esc(s.name)}</button>`).join('')}</div><div class="work-xlsx-pane"></div>`;
 host.querySelectorAll('.work-xlsx-tab').forEach(b=>b.onclick=()=>void showSheet(Number(b.dataset.si)));
 await showSheet(0);
}
async function renderDocxPreview(buf,host){
 const zip=await parseZipClient(buf),xml=await zip.readText('word/document.xml');
 if(!xml)throw Error('未找到 Word 正文内容');
 const doc=new DOMParser().parseFromString(xml,'application/xml');
 const body=doc.getElementsByTagName('w:body')[0]||doc.documentElement;
 const blocks=[];
 for(const child of [...body.childNodes]){
  const tag=child.localName||child.nodeName;
  if(tag==='p'){
   let txt='';for(const t of child.getElementsByTagName('w:t'))txt+=t.textContent||'';
   if(txt.trim())blocks.push(`<p>${esc(txt)}</p>`);
  }else if(tag==='tbl'){
   const rows=[];
   for(const tr of child.getElementsByTagName('w:tr')){
    const cells=[];
    for(const tc of tr.getElementsByTagName('w:tc')){
     let txt='';for(const t of tc.getElementsByTagName('w:t'))txt+=t.textContent||'';
     cells.push(`<td>${esc(txt.trim())}</td>`);
    }
    if(cells.length)rows.push(`<tr>${cells.join('')}</tr>`);
   }
   if(rows.length)blocks.push(`<div class="work-docx-tbl-wrap"><table class="work-xlsx-table"><tbody>${rows.join('')}</tbody></table></div>`);
  }
 }
 host.innerHTML=`<div class="work-docx-body">${blocks.join('')||'<p class="muted">文档正文为空</p>'}</div>`;
}
window.workPreviewFile=async function(fileId,name='',mime='',size=0){
 if(!owner()||!fileId)return;
 revokeWorkPreviewUrl();
 const ext=(name.split('.').pop()||'').toLowerCase();
 const dlUrl='/api/files/'+encodeURIComponent(fileId);
 const modalEl=document.querySelector('#modal');
 show(`<div class="work-preview-head">
   <div style="min-width:0"><h2>${esc(name||fileId)}</h2><small class="muted">${[ext?ext.toUpperCase():'',size?fmtFileSize(size):'',mime].filter(Boolean).join(' · ')}</small></div>
   <div class="actions"><button type="button" id="workPreviewNewTab" hidden>新标签页打开 ↗</button><a class="button primary" href="${dlUrl}" download="${esc(name||fileId)}">下载原文件</a></div>
  </div>
  <div id="workPreviewBody" class="work-preview-body"><p class="muted" style="padding:32px;text-align:center">正在从私人云盘加载预览…</p></div>`);
 modalEl?.classList.add('work-preview-modal');
 const onClose=()=>{revokeWorkPreviewUrl();modalEl?.classList.remove('work-preview-modal')};
 modalEl?.addEventListener('close',onClose,{once:true});
 const bodyEl=document.querySelector('#workPreviewBody');
 const newTabBtn=document.querySelector('#workPreviewNewTab');
 try{
  const res=await fetch(dlUrl,{credentials:'same-origin',cache:'no-store'});
  if(!res.ok)throw Error('文件读取失败（HTTP '+res.status+'）');
  const buf=await res.arrayBuffer();
  if(!bodyEl?.isConnected)return;
  const isPdf=ext==='pdf'||mime==='application/pdf';
  const isImg=/^(png|jpe?g|webp|gif|bmp|svg)$/.test(ext)||/^image\//.test(mime);
  const isXlsx=ext==='xlsx'||mime.includes('spreadsheetml');
  const isDocx=ext==='docx'||mime.includes('wordprocessingml');
  const isZip=ext==='zip'||mime==='application/zip'||mime==='application/x-zip-compressed';
  const isText=/^(txt|md|csv|json|xml|log|eml|yaml|yml|ini|conf|sh|js|ts|py|c|h|html|css)$/.test(ext)||/^text\//.test(mime);
  if(isPdf){
   workPreviewBlobUrl=URL.createObjectURL(new Blob([buf],{type:'application/pdf'}));
   if(newTabBtn){newTabBtn.hidden=false;newTabBtn.onclick=()=>window.open(workPreviewBlobUrl,'_blank','noopener')}
   bodyEl.innerHTML=`<iframe class="work-pdf-frame" src="${workPreviewBlobUrl}" title="${esc(name)}"></iframe>`;
  }else if(isImg){
   workPreviewBlobUrl=URL.createObjectURL(new Blob([buf],{type:mime||'image/'+ext}));
   if(newTabBtn){newTabBtn.hidden=false;newTabBtn.onclick=()=>window.open(workPreviewBlobUrl,'_blank','noopener')}
   bodyEl.innerHTML=`<div class="work-img-wrap"><img src="${workPreviewBlobUrl}" alt="${esc(name)}"></div>`;
  }else if(isXlsx){
   await renderXlsxPreview(buf,bodyEl);
  }else if(isDocx){
   await renderDocxPreview(buf,bodyEl);
  }else if(isZip){
   const zip=await parseZipClient(buf);
   bodyEl.innerHTML=`<div class="work-zip-list"><p class="muted" style="margin:0 0 10px">压缩包内共 <b>${zip.entries.length}</b> 个条目：</p><table class="work-xlsx-table"><thead><tr><th>文件路径</th><th>原始大小</th></tr></thead><tbody>${zip.entries.map(e=>`<tr><td>${esc(e.name)}</td><td>${fmtFileSize(e.uncompSize)}</td></tr>`).join('')}</tbody></table></div>`;
  }else if(isText){
   const txt=new TextDecoder('utf-8',{fatal:false}).decode(new Uint8Array(buf));
   bodyEl.innerHTML=`<pre class="work-text-preview">${esc(txt.slice(0,200000))}${txt.length>200000?'\n\n…（文件较长，已截断预览，请点击右上角下载完整文件）':''}</pre>`;
  }else{
   bodyEl.innerHTML=`<div class="work-preview-fallback"><p><b>暂不支持在浏览器内直接渲染 .${esc(ext||'未知')} 格式</b></p><p class="muted">旧版二进制 Office（如 .doc / .xls）或专有工程文件无法在浏览器本地解析；为保护隐私本网站不会将你的私有文件发给第三方在线预览服务。请点击右上角「下载原文件」用本机软件打开。</p></div>`;
  }
 }catch(e){
  if(bodyEl?.isConnected)bodyEl.innerHTML=`<div class="work-preview-fallback"><p><b>预览未能加载</b></p><p class="muted">${esc(e?.message||'请点击右上角下载原文件查看')}</p></div>`;
 }
};
window.workPreviewMaterial=function(id){
 if(!owner())return;
 const m=files().find(x=>x.id===id);
 if(!m)return;
 if(m.url&&!m.fileId){window.open(m.url,'_blank','noopener,noreferrer');return}
 if(m.fileId)void window.workPreviewFile(m.fileId,m.fileName||m.title,m.mime||'',m.size||0);
};
window.workOpenMyClient=function(id=''){
 if(!owner()||id&&!myClientRows().some(r=>r.id===id))return;
 myClientId=id;myClientProj='all';render();
};
window.workMyClientFilter=function(role){
 if(!owner())return;
 myClientRole=(role==='all'||myClientRole===role)?'all':role;
 render();
};
window.workMyClientProjFilter=function(proj){
 if(!owner())return;
 myClientProj=(proj==='all'||myClientProj===proj)?'all':proj;
 render();
};
function myClientsView(){
 const all=myClientRows();
 const selected=myClientId?all.find(r=>r.id===myClientId):null;
 if(selected){
  const events=(selected.events||[]).slice().sort((a,b)=>b.date.localeCompare(a.date));
  const projNames=[...new Set(events.map(e=>e.project).filter(Boolean))];
  const visibleEvents=myClientProj==='all'?events:events.filter(e=>e.project===myClientProj);
  const totalEmails=events.reduce((s,e)=>s+(e.emails?.length||0),0);
  const totalAtts=new Set(events.flatMap(e=>[...(e.attachments||[]),...(e.emails||[]).flatMap(em=>em.attachments||[])]).map(a=>a.fileId)).size;
  const logs=(selected.logs||[]).slice().sort((a,b)=>b.date.localeCompare(a.date));
  const meta=[selected.country?esc(selected.country):'',selected.contact?linkifyMailLine(selected.contact):''].filter(Boolean).join('<span class="work-dot-sep">·</span>');
  const projFilterHtml=projNames.length?`<div class="work-seg-group work-ev-filter"><button type="button" class="work-seg-btn ${myClientProj==='all'?'is-active':''}" onclick="workMyClientProjFilter('all')">全部项目 ${events.length}</button>${projNames.map(p=>`<button type="button" class="work-seg-btn ${myClientProj===p?'is-active':''}" onclick="workMyClientProjFilter('${esc(p)}')">${esc(p)} ${events.filter(e=>e.project===p).length}</button>`).join('')}</div>`:'';
  const eventsHtml=events.length?`<section class="work-customer-history">
   <div class="work-customer-head"><h2>项目 / 事件档案 <small>${events.length} 项 · ${totalEmails} 封邮件${totalAtts?` · ${totalAtts} 个附件`:''}</small></h2>${projFilterHtml}</div>
   ${visibleEvents.map(ev=>{
    const ems=(ev.emails||[]).slice().sort((a,b)=>b.date.localeCompare(a.date));
    const evAttMap=new Map();
    for(const a of [...(ev.attachments||[]),...ems.flatMap(em=>em.attachments||[])])if(a?.fileId&&!evAttMap.has(a.fileId))evAttMap.set(a.fileId,a);
    const allEvAtts=[...evAttMap.values()];
    return `<details id="work-search-event-${esc(ev.id)}" class="card work-comm-clean work-ev-card"><summary><div class="work-comm-summary"><span class="work-model-chip">${esc(ev.project)}</span><b>${esc(ev.title)}</b><span class="work-stage-badge ${myClientEvTone(ev.status)}">${esc(ev.status)}</span></div><div class="work-ev-meta"><span>${ems.length} 封邮件</span>${allEvAtts.length?`<span>📎 ${allEvAtts.length} 附件</span>`:''}<time class="work-comm-date">${ev.date}</time></div></summary>
     <div class="work-comm-content">
      ${ev.summary?`<div class="work-ev-summary"><span class="work-sec-label">事件进展与核心结论</span><p class="work-prose">${linkifyMailLine(ev.summary).replace(/\n/g,'<br>')}</p></div>`:''}
      ${allEvAtts.length?`<div class="work-ev-atts"><span class="work-sec-label">相关附件 · ${allEvAtts.length} 份（已存入私有云盘，点击查看/下载）</span>${renderAttachmentChips(allEvAtts)}</div>`:''}
      ${ems.length?`<div class="work-ev-emails"><span class="work-sec-label">往来邮件记录 · ${ems.length} 封（按时间倒序，点击展开原文）</span>${ems.map(em=>`<details id="work-search-mail-${esc(ev.id)}-${esc(em.id)}" class="work-sub-mail"><summary><div class="work-comm-summary"><span class="work-kind-pill ${em.kind==='我方回复'?'is-out':em.kind==='内部协调'?'is-mid':'is-in'}">${esc(em.kind)}</span><b>${esc(em.subject)}</b></div><div class="work-ev-meta">${em.attachments?.length?`<span>📎 ${em.attachments.length}</span>`:''}<time class="work-comm-date">${em.date}</time></div></summary>
       <div class="work-sub-mail-body">
        ${em.sender?`<div class="work-sub-mail-from">发件人：${linkifyMailLine(em.sender)}</div>`:''}
        ${em.summary?`<div class="work-comm-lead">${linkifyMailLine(em.summary).replace(/\n/g,'<br>')}</div>`:''}
        ${em.attachments?.length?renderAttachmentChips(em.attachments):''}
        ${em.body?`<details class="work-mail-fold"><summary>查看邮件原文</summary>${formatRichMail(em.body,em.id)}</details>`:''}
       </div>
      </details>`).join('')}</div>`:''}
      <div class="actions work-comm-actions"><button type="button" class="work-ghost-btn" onclick="workMyClientEventForm('${ev.id}')">编辑事件</button><button type="button" class="work-ghost-btn" onclick="workMyClientEventDelete('${ev.id}')">删除事件</button></div>
     </div>
    </details>`;
   }).join('')}
  </section>`:'';
  return `<section class="card work-profile-clean">
   <div class="work-customer-head">
    <div>
     <h2>${esc(selected.name)}</h2>
     ${meta?`<div class="work-meta-line">${meta}</div>`:''}
    </div>
    <div class="work-mc-badges">
     <span class="work-mc-role ${myClientRoleTone(selected.role)}">${esc(selected.role)}</span>
     <span class="work-stage-badge ${myClientStageTone(selected.stage)}">${esc(selected.stage)}</span>
    </div>
   </div>
   <table class="work-kv-table"><tbody>
    ${selected.ownerNote?`<tr><th>分工说明</th><td><p class="work-prose">${esc(selected.ownerNote)}</p></td></tr>`:''}
    <tr><th>合作产品/型号</th><td><p class="work-prose">${esc(selected.products||'待补充')}</p></td></tr>
    <tr><th>潜在机会</th><td><p class="work-prose">${esc(selected.opportunities||'待补充')}</p></td></tr>
    <tr><th>当前进展</th><td><p class="work-prose">${esc(selected.currentProgress||'待更新')}</p></td></tr>
    <tr><th>客户背景</th><td><p class="work-prose">${linkifyMailLine(selected.background||'待补充').replace(/\n/g,'<br>')}</p></td></tr>
   </tbody></table>
  </section>
  ${eventsHtml}
  <section class="work-customer-history">
   <div class="work-customer-head"><h2>随手进展与跟学笔记 <small>${logs.length} 条</small></h2></div>
   ${logs.map(l=>`<details id="work-search-log-${esc(l.id)}" class="card work-comm-clean" open><summary><div class="work-comm-summary"><span class="work-kind-pill ${l.kind==='跟学心得'?'is-out':'is-in'}">${esc(l.kind)}</span><b>${esc(l.title)}</b></div><time class="work-comm-date">${l.date}</time></summary>
    <div class="work-comm-content">
     ${l.content?`<div class="work-comm-lead">${linkifyMailLine(l.content).replace(/\n/g,'<br>')}</div>`:''}
     <div class="actions work-comm-actions"><button type="button" class="work-ghost-btn" onclick="workMyClientLogForm('${l.id}')">编辑记录</button><button type="button" class="work-ghost-btn" onclick="workMyClientLogDelete('${l.id}')">删除</button></div>
    </div>
   </details>`).join('')||'<section class="card empty">还没有随手笔记。可点右上角「＋ 记录进展 / 心得」记下会议纪要、待办或跟学复盘。</section>'}
  </section>`;
 }
 const term=query.trim().toLowerCase();
 const filtered=all.filter(r=>(myClientRole==='all'||r.role===myClientRole)&&(!term||[r.name,r.country,r.role,r.stage,r.ownerNote,r.products,r.opportunities,r.contact,r.currentProgress,r.background,...(r.logs||[]).flatMap(l=>[l.title,l.content]),...(r.events||[]).flatMap(e=>[e.project,e.title,e.summary])].join('\n').toLowerCase().includes(term)));
 const seg=`<div class="work-seg-group"><button type="button" class="work-seg-btn ${myClientRole==='all'?'is-active':''}" onclick="workMyClientFilter('all')">全部 ${all.length}</button>${myClientRoles.map(rl=>`<button type="button" class="work-seg-btn ${myClientRole===rl?'is-active':''}" onclick="workMyClientFilter('${rl}')"><span class="work-seg-dot ${myClientRoleTone(rl)}"></span>${rl} ${all.filter(r=>r.role===rl).length}</button>`).join('')}</div>`;
 const bar=`<div class="card work-filter-bar">${seg}<span class="muted" style="margin-left:auto;font-size:12px">点击卡片查看项目事件、往来邮件与附件 · ${filtered.length}/${all.length}</span></div>`;
 if(!filtered.length)return `${bar}<section class="card empty">${all.length?'没有找到匹配的客户。':'点击右上角「＋ 新增客户」添加你负责或跟学的客户。'}</section>`;
 return `${bar}<div class="work-mc-grid">${filtered.map(r=>{
  const evs=(r.events||[]).slice().sort((a,b)=>b.date.localeCompare(a.date));
  const latestEv=evs[0];
  const latestLog=(r.logs||[]).slice().sort((a,b)=>b.date.localeCompare(a.date))[0];
  const attCount=new Set(evs.flatMap(e=>[...(e.attachments||[]),...(e.emails||[]).flatMap(em=>em.attachments||[])]).map(a=>a.fileId)).size;
  const footText=latestEv
   ?`${evs.length} 个项目事件${attCount?` · 📎 ${attCount} 附件`:''} · 最新 ${latestEv.date}`
   :(latestLog?`最近记录：${latestLog.date} · ${esc(latestLog.title)}`:'暂无项目事件记录');
  return `<article class="card work-mc-card" onclick="workOpenMyClient('${r.id}')">
   <div class="work-mc-head">
    <div>
     <h3>${esc(r.name)}</h3>
     <small class="muted">${esc([r.country,r.contact].filter(Boolean).join(' · ')||'—')}</small>
    </div>
    <div class="work-mc-badges">
     <span class="work-mc-role ${myClientRoleTone(r.role)}">${esc(r.role)}</span>
     <span class="work-stage-badge ${myClientStageTone(r.stage)}">${esc(r.stage)}</span>
    </div>
   </div>
   ${r.ownerNote?`<div class="work-mc-note">${esc(r.ownerNote)}</div>`:''}
   <dl class="work-mc-kv">
    <div><dt>合作产品</dt><dd>${esc(r.products||'—')}</dd></div>
    <div><dt>当前进展</dt><dd>${esc(r.currentProgress||'—')}</dd></div>
    ${r.opportunities?`<div><dt>潜在机会</dt><dd>${esc(r.opportunities)}</dd></div>`:''}
   </dl>
   <div class="work-mc-foot">
    <span>${footText}</span>
    <span class="work-mc-arrow">查看详情 ↗</span>
   </div>
  </article>`;
 }).join('')}</div>`;
}
window.workMyClientEventForm=function(evId=''){
 if(!owner())return;
 const client=myClientRows().find(x=>x.id===myClientId);
 if(!client)return;
 const old=(client.events||[]).find(x=>x.id===evId);
 if(evId&&!old)return;
 const ev=old||{id:'ev-'+uid().slice(0,12),project:'',title:'',status:'进行中',date:today(),summary:'',attachments:[],emails:[]};
 show(`<h2>${old?'编辑项目事件':'新建项目事件'} · ${esc(client.name)}</h2><form id="workMyClientEventForm">
  <div class="formgrid">
   <label>所属项目/机型<input name="project" required maxlength="80" value="${esc(ev.project)}" placeholder="例如：UD-LTA 2.0 换料 / UD-LT3"></label>
   <label>状态<select name="status">${workOptions(myClientEvStatuses,ev.status)}</select></label>
  </div>
  <div class="formgrid">
   <label>事件标题<input name="title" required maxlength="160" value="${esc(ev.title)}" placeholder="例如：JC-STAR 认证资料提交"></label>
   <label>最新日期<input name="date" type="date" required value="${esc(ev.date)}"></label>
  </div>
  <label>事件进展与核心结论<textarea name="summary" rows="6" maxlength="4000">${esc(ev.summary||'')}</textarea></label>
  <p role="status"></p>
  <div class="actions"><button type="submit" class="primary">保存事件</button></div>
 </form>`);
 const form=document.querySelector('#workMyClientEventForm');
 form.onsubmit=async e=>{
  e.preventDefault();
  const f=new FormData(form),button=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]');
  if(button.disabled)return;
  const value={...ev,project:workField(f,'project'),title:workField(f,'title'),status:workField(f,'status'),date:workField(f,'date'),summary:workField(f,'summary'),emails:ev.emails||[]};
  if(!myClientEventOK(value)){status.textContent='请填写项目、标题与有效日期。';return}
  button.disabled=true;
  try{
   const saved=await commit(w=>{
    const row=(w.myClients||[]).find(x=>x.id===client.id);
    if(!row)throw Error('客户档案不存在');
    row.events=Array.isArray(row.events)?row.events:[];
    const i=row.events.findIndex(x=>x.id===ev.id);
    if(i<0)row.events.push(value);else row.events[i]=value;
    if(!myClientOK(row))throw Error('项目事件超出上限');
   });
   if(!saved){status.textContent=saveFailMsg();return}
   closeModal();render();
  }catch(err){status.textContent=err.message||saveFailMsg()}finally{button.disabled=false}
 };
};
window.workMyClientEventDelete=async function(evId){
 if(!owner()||!myClientId||!confirm('删除这个项目事件？关联邮件附件文件仍保留在重要文件库中。'))return;
 try{
  if(await commit(w=>{const row=(w.myClients||[]).find(x=>x.id===myClientId);if(row)row.events=(row.events||[]).filter(x=>x.id!==evId)})){render();toast('已删除')}
  else toast(saveFailMsg());
 }catch(e){toast(e?.message||saveFailMsg())}
};
window.workMyClientForm=function(id=''){
 if(!owner())return;
 const old=myClientRows().find(x=>x.id===id);
 if(id&&!old)return;
 const r=old||{id:'mc-'+uid().slice(0,12),name:'',role:'主责负责',stage:'项目开发中',country:'',ownerNote:'',products:'',opportunities:'',contact:'',currentProgress:'',background:'',logs:[]};
 show(`<h2>${old?'编辑客户':'新增我负责的客户'}</h2><form id="workMyClientForm">
  <div class="formgrid">
   <label>客户名称<input name="name" required maxlength="120" value="${esc(r.name)}" placeholder="例如：IO Data (Noah) / Acer 宏碁"></label>
   <label>国家 / 地区<input name="country" maxlength="80" value="${esc(r.country||'')}" placeholder="例如：日本 / 台湾"></label>
  </div>
  <div class="formgrid">
   <label>负责角色<select name="role">${workOptions(myClientRoles,r.role)}</select></label>
   <label>当前阶段<select name="stage">${workOptions(myClientStages,r.stage)}</select></label>
  </div>
  <label>分工说明（选填）<input name="ownerNote" maxlength="400" value="${esc(r.ownerNote||'')}" placeholder="例如：跟随 Leader 学习项目推进与大客户沟通"></label>
  <label>对接人 & 邮箱<input name="contact" maxlength="300" value="${esc(r.contact||'')}" placeholder="例如：Steven · steven@noah-intl.com"></label>
  <label>合作产品与型号<textarea name="products" rows="2" maxlength="800">${esc(r.products||'')}</textarea></label>
  <label>新项目 / 潜在机会<textarea name="opportunities" rows="2" maxlength="600">${esc(r.opportunities||'')}</textarea></label>
  <label>当前进展与重点事项<textarea name="currentProgress" rows="3" maxlength="1200">${esc(r.currentProgress||'')}</textarea></label>
  <label>客户背景<textarea name="background" rows="3" maxlength="3000">${esc(r.background||'')}</textarea></label>
  <p role="status"></p>
  <div class="actions"><button type="submit" class="primary">保存客户</button>${old?`<button type="button" onclick="workMyClientDelete('${r.id}')">删除客户</button>`:''}</div>
 </form>`);
 const form=document.querySelector('#workMyClientForm');
 form.onsubmit=async e=>{
  e.preventDefault();
  const f=new FormData(form),button=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]');
  if(button.disabled)return;
  const value={...r,name:workField(f,'name'),country:workField(f,'country'),role:workField(f,'role'),stage:workField(f,'stage'),ownerNote:workField(f,'ownerNote'),contact:workField(f,'contact'),products:workField(f,'products'),opportunities:workField(f,'opportunities'),currentProgress:workField(f,'currentProgress'),background:workField(f,'background'),logs:r.logs||[]};
  if(!myClientOK(value)){status.textContent='请填写客户名称并检查字段长度。';return}
  button.disabled=true;
  try{
   const saved=await commit(w=>{w.myClients??=[];const i=w.myClients.findIndex(x=>x.id===r.id);if(i<0)w.myClients.push(value);else w.myClients[i]=value;if(!myClientsOK(w.myClients))throw Error('客户列表超出上限')});
   if(!saved){status.textContent=saveFailMsg();return}
   closeModal();render();
  }catch(err){status.textContent=err.message||saveFailMsg()}finally{button.disabled=false}
 };
};
window.workMyClientDelete=async function(id){
 if(!owner()||!confirm('删除这位客户记录？'))return;
 try{
  if(await commit(w=>{w.myClients=(w.myClients||[]).filter(x=>x.id!==id)})){if(myClientId===id)myClientId='';closeModal();render();toast('已删除')}
  else toast(saveFailMsg());
 }catch(e){toast(e?.message||saveFailMsg())}
};
window.workMyClientLogForm=function(logId=''){
 if(!owner())return;
 const client=myClientRows().find(x=>x.id===myClientId);
 if(!client)return;
 const old=(client.logs||[]).find(x=>x.id===logId);
 if(logId&&!old)return;
 const l=old||{id:'mcl-'+uid().slice(0,12),date:today(),kind:client.role==='跟随学习'?'跟学心得':'项目进展',title:'',content:''};
 show(`<h2>${old?'编辑记录':'记录进展 / 心得'} · ${esc(client.name)}</h2><form id="workMyClientLogForm">
  <div class="formgrid">
   <label>日期<input name="date" type="date" required value="${esc(l.date)}"></label>
   <label>类型<select name="kind">${workOptions(myClientLogKinds,l.kind)}</select></label>
  </div>
  <label>标题<input name="title" required maxlength="160" value="${esc(l.title)}" placeholder="例如：ID 评审纪要 / 样品确认 / 跟学复盘"></label>
  <label>详细内容<textarea name="content" rows="6" maxlength="6000" placeholder="记录推进节点、客户反馈、待办事项或跟着 Leader 学到的要点…">${esc(l.content||'')}</textarea></label>
  <p role="status"></p>
  <div class="actions"><button type="submit" class="primary">保存记录</button></div>
 </form>`);
 const form=document.querySelector('#workMyClientLogForm');
 form.onsubmit=async e=>{
  e.preventDefault();
  const f=new FormData(form),button=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]');
  if(button.disabled)return;
  const value={id:l.id,date:workField(f,'date'),kind:workField(f,'kind'),title:workField(f,'title'),content:workField(f,'content')};
  if(!myClientLogOK(value)){status.textContent='请填写有效的日期和标题。';return}
  button.disabled=true;
  try{
   const saved=await commit(w=>{
    const row=(w.myClients||[]).find(x=>x.id===client.id);
    if(!row)throw Error('客户档案不存在');
    row.logs=Array.isArray(row.logs)?row.logs:[];
    const i=row.logs.findIndex(x=>x.id===l.id);
    if(i<0)row.logs.push(value);else row.logs[i]=value;
    if(!myClientOK(row))throw Error('记录超出上限');
   });
   if(!saved){status.textContent=saveFailMsg();return}
   closeModal();render();
  }catch(err){status.textContent=err.message||saveFailMsg()}finally{button.disabled=false}
 };
};
window.workMyClientLogDelete=async function(logId){
 if(!owner()||!myClientId||!confirm('删除这条记录？'))return;
 try{
  if(await commit(w=>{const row=(w.myClients||[]).find(x=>x.id===myClientId);if(row)row.logs=(row.logs||[]).filter(x=>x.id!==logId)})){render();toast('已删除')}
  else toast(saveFailMsg());
 }catch(e){toast(e?.message||saveFailMsg())}
};
window.workOdmFilter=function(kind,value){
 if(!owner())return;
 if(kind==='region')odmRegion=value||'all';
 if(kind==='owner')odmOwner=value||'all';
 if(kind==='status')odmStatus=(value==='all'||odmStatus===value)?'all':value;
 render();
};
window.workOdmInlineEdit=function(id,field,td,multiline=false){
 if(!owner()||!td||td.querySelector('input,textarea,select'))return;
 const list=odmRows(),row=list.find(x=>x.id===id);
 if(!row)return;
 const orig=String(row[field]??'');
 const el=document.createElement(multiline?'textarea':'input');
 el.className=multiline?'work-inline-textarea':'work-inline-input';
 el.value=orig;
 td.innerHTML='';td.appendChild(el);el.focus();if(!multiline)el.select();
 let done=false;
 const finish=async(save)=>{
  if(done)return;done=true;
  const nextVal=el.value.trim();
  if(!save||nextVal===orig){render();return}
  const preview=odmRows().map(x=>x.id===id?{...x,[field]:nextVal}:x);
  if(!odmRowsOK(preview)){toast('内容过长或格式无效');render();return}
  commitOptimistic(w=>{w.odmCustomers=(w.odmCustomers||[]).map(x=>x.id===id?{...x,[field]:nextVal}:x)},'已保存');
 };
 el.addEventListener('blur',()=>finish(true));
 el.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();finish(false)}
  else if(e.key==='Enter'&&(!multiline||e.metaKey||e.ctrlKey)){e.preventDefault();el.blur()}
 });
};
window.workOdmInlineOwners=function(id,td){
 if(!owner()||!td||td.querySelector('.work-owner-pop'))return;
 const row=odmRows().find(x=>x.id===id);
 if(!row)return;
 const origArr=parseOdmOwners(row.owner);
 const cur=new Set(origArr);
 const origStr=origArr.join(', ');
 const pop=document.createElement('div');
 pop.className='work-owner-pop';
 pop.onclick=e=>e.stopPropagation();
 pop.innerHTML=`<div class="work-owner-pop-list">${odmOwners.map(o=>`<label><input type="checkbox" value="${o}" ${cur.has(o)?'checked':''}><span>${o}</span></label>`).join('')}</div><div class="work-owner-pop-foot"><button type="button" class="primary" data-save>确定</button></div>`;
 td.innerHTML='';td.appendChild(pop);
 let done=false;
 const finish=save=>{
  if(done)return;done=true;
  document.removeEventListener('mousedown',onOutside,true);
  const picked=[...pop.querySelectorAll('input:checked')].map(i=>i.value);
  const nextVal=picked.join(', ');
  if(!save||nextVal===origStr){render();return}
  commitOptimistic(w=>{w.odmCustomers=(w.odmCustomers||[]).map(x=>x.id===id?{...x,owner:nextVal}:x)},'已更新负责人');
 };
 const onOutside=e=>{if(!pop.contains(e.target))finish(true)};
 pop.querySelector('[data-save]').onclick=()=>finish(true);
 setTimeout(()=>document.addEventListener('mousedown',onOutside,true),0);
};
window.workOdmInlineSelect=function(id,td,field='status'){
 if(!owner()||!td||td.querySelector('select'))return;
 const list=odmRows(),row=list.find(x=>x.id===id);
 if(!row)return;
 const isOwn=field==='owner';
 const opts=isOwn?['',...odmOwners]:odmStatuses;
 const orig=isOwn?String(row.owner||''):(row.status||'待开发');
 const sel=document.createElement('select');
 sel.className='work-inline-select';
 sel.innerHTML=opts.map(s=>`<option value="${esc(s)}" ${s===orig?'selected':''}>${esc(s||'未分配')}</option>`).join('');
 td.innerHTML='';td.appendChild(sel);sel.focus();
 let done=false;
 const finish=async(save)=>{
  if(done)return;done=true;
  const nextVal=sel.value;
  if(!save||nextVal===orig){render();return}
  commitOptimistic(w=>{w.odmCustomers=(w.odmCustomers||[]).map(x=>x.id===id?{...x,[field]:nextVal}:x)},isOwn?'已更新负责人':'已更新状态');
 };
 sel.addEventListener('change',()=>finish(true));
 sel.addEventListener('blur',()=>finish(false));
 sel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();finish(false)}});
};
function odmView(){
 const all=odmRows(),term=query.trim().toLowerCase();
 const regions=[...new Set(all.map(r=>r.region).filter(Boolean))];
 const matches=term?all.filter(r=>inquiryMatches([r.region,r.country,r.type,r.name,r.owner,r.status,r.progress,r.product,r.models,r.opportunity,r.volume,r.shipment26,r.potential,r.contact,r.contactInfo,r.note])):all;
 const inRegion=r=>odmRegion==='all'||r.region===odmRegion;
 const inStage=r=>odmStatus==='all'||r.status===odmStatus;
 const owned=r=>odmOwner==='all'||(odmOwner==='_none'?!parseOdmOwners(r.owner).length:parseOdmOwners(r.owner).includes(odmOwner));
 const stageRows=matches.filter(r=>inRegion(r)&&owned(r));
 const regionRows=matches.filter(r=>inStage(r)&&owned(r));
 const ownerRows=matches.filter(r=>inRegion(r)&&inStage(r));
 const filtered=stageRows.filter(inStage);
 const seg=`<div class="work-seg-group"><button type="button" class="work-seg-btn ${odmStatus==='all'?'is-active':''}" onclick="workOdmFilter('status','all')">全部 ${stageRows.length}</button>${odmStatuses.map(st=>`<button type="button" class="work-seg-btn ${odmStatus===st?'is-active':''}" onclick="workOdmFilter('status','${st}')"><span class="work-seg-dot d-${st}"></span>${st} ${stageRows.filter(r=>r.status===st).length}</button>`).join('')}</div>`;
 const regSel=`<select class="work-filter-select" aria-label="按大区筛选" onchange="workOdmFilter('region',this.value)"><option value="all" ${odmRegion==='all'?'selected':''}>全部大区 (${regionRows.length})</option>${regions.map(rg=>`<option value="${esc(rg)}" ${odmRegion===rg?'selected':''}>${esc(rg)} (${regionRows.filter(r=>r.region===rg).length})</option>`).join('')}</select>`;
 const ownSel=`<select class="work-filter-select" aria-label="按负责人筛选" onchange="workOdmFilter('owner',this.value)"><option value="all" ${odmOwner==='all'?'selected':''}>全部负责人 (${ownerRows.length})</option>${odmOwners.map(o=>`<option value="${esc(o)}" ${odmOwner===o?'selected':''}>${esc(o)} (${ownerRows.filter(r=>parseOdmOwners(r.owner).includes(o)).length})</option>`).join('')}<option value="_none" ${odmOwner==='_none'?'selected':''}>未分配 (${ownerRows.filter(r=>!parseOdmOwners(r.owner).length).length})</option></select>`;
 const bar=`<div class="card work-filter-bar">${regSel}${ownSel}${seg}<span class="muted" style="margin-left:auto;font-size:12px">点格子直接编辑 · 显示 ${filtered.length}/${all.length}</span></div>`;
 if(!filtered.length)return `${bar}<section class="card empty">${all.length?'没有找到匹配的 ODM 客户。':'点击右上角“＋ 新增 ODM 客户”添加第一条记录。'}</section>`;
 const byRegion=new Map();
 for(const r of filtered){const rg=r.region||'其他';if(!byRegion.has(rg))byRegion.set(rg,[]);byRegion.get(rg).push(r)}
 const cols='<colgroup><col style="width:5%"><col style="width:4%"><col style="width:8%"><col style="width:6.5%"><col style="width:5.5%"><col style="width:6%"><col style="width:8%"><col style="width:8%"><col style="width:7%"><col style="width:4.5%"><col style="width:5.5%"><col style="width:4%"><col style="width:4.5%"><col style="width:5%"><col style="width:13%"><col style="width:5.5%"></colgroup>';
 const cell=(r,f,v,ml=false,cls='',bold=false,full=false)=>`<td class="work-editable-cell ${cls}" title="点击直接编辑" onclick="event.stopPropagation();workOdmInlineEdit('${r.id}','${f}',this,${ml})">${full?`<div class="work-note-full">${esc(v||'—')}</div>`:ml?`<div class="work-clamp-3">${esc(v||'—')}</div>`:(bold?`<b>${esc(v||'—')}</b>`:esc(v||'—'))}</td>`;
 const ownPill=v=>{const arr=parseOdmOwners(v);return arr.length?`<div class="work-owner-pills">${arr.map(o=>`<span class="work-owner-pill own-${esc(o.toLowerCase())}">${esc(o)}</span>`).join('')}</div>`:'<span class="muted">—</span>'};
 const sections=[...byRegion.entries()].map(([rg,rows])=>`<section class="work-odm-group">
  <h2 class="work-odm-region">${esc(rg)} <small>${rows.length} 家</small></h2>
  <div class="card responsive-table work-customer-table-wrap"><table class="work-customer-table work-odm-table">${cols}<thead><tr><th>国家/地区</th><th>类型</th><th>客户</th><th>负责人</th><th>合作状态</th><th>项目进展</th><th>产品/方向</th><th>合作型号</th><th>后续机会</th><th>订单总量</th><th>26年出货</th><th>潜力</th><th>联系人</th><th>联系方式</th><th>备注</th><th></th></tr></thead><tbody>${rows.map(r=>`<tr>
   ${cell(r,'country',r.country,false,'',true)}
   ${cell(r,'type',r.type,false)}
   ${cell(r,'name',r.name,false,'',true)}
   <td class="work-editable-cell" title="点击多选负责人" onclick="event.stopPropagation();workOdmInlineOwners('${r.id}',this)">${ownPill(r.owner)}</td>
   <td class="work-editable-cell" title="点击切换状态" onclick="event.stopPropagation();workOdmInlineSelect('${r.id}',this,'status')"><span class="work-odm-badge st-${r.status}">${esc(r.status)}</span></td>
   ${cell(r,'progress',r.progress,true)}
   ${cell(r,'product',r.product,true)}
   ${cell(r,'models',r.models,true)}
   ${cell(r,'opportunity',r.opportunity,true)}
   ${cell(r,'volume',r.volume,false)}
   ${cell(r,'shipment26',r.shipment26,false)}
   ${cell(r,'potential',r.potential,false)}
   ${cell(r,'contact',r.contact,false)}
   ${cell(r,'contactInfo',r.contactInfo,false,'work-odm-contact')}
   ${cell(r,'note',r.note,true,'',false,true)}
   <td class="work-odm-act"><button type="button" class="work-ghost-btn" title="弹窗编辑或删除" onclick="event.stopPropagation();workOdmForm('${r.id}')">⋯</button></td>
  </tr>`).join('')}</tbody></table></div>
 </section>`).join('');
 return `${bar}${sections}`;
}
window.workOdmForm=function(id=''){
 if(!owner())return;
 const old=odmRows().find(r=>r.id===id);
 if(id&&!old)return;
 const r=old||{id:uid(),region:odmRegion!=='all'?odmRegion:'东亚',country:'',type:'',name:'',owner:(odmOwner!=='all'&&odmOwner!=='_none')?odmOwner:'',status:'待开发',progress:'',product:'',models:'',opportunity:'',volume:'',shipment26:'',potential:'',contact:'',contactInfo:'',note:''};
 show(`<h2>${old?'编辑 ODM 客户':'新增 ODM 客户'}</h2>${old?`<button type="button" onclick="closeModal();workCustomerQuestion('${old.id}')">奶蛙问答</button>`:''}<form id="workOdmEditor">
  <div class="formgrid">
   <label>大区<input name="region" maxlength="40" required value="${esc(r.region)}" placeholder="东亚 / 欧洲 / 北美…"></label>
   <label>国家/地区<input name="country" maxlength="60" required value="${esc(r.country)}"></label>
   <label>客户名称<input name="name" maxlength="120" required value="${esc(r.name)}"></label>
   <div class="work-owner-field"><span>负责人（可多选）</span><div class="work-owner-checks">${odmOwners.map(o=>`<label><input type="checkbox" name="ownerCheck" value="${o}" ${parseOdmOwners(r.owner).includes(o)?'checked':''}><span>${o}</span></label>`).join('')}</div></div>
   <label>客户类型<input name="type" maxlength="60" value="${esc(r.type||'')}" placeholder="零售 / SI / 运营商 / SMB"></label>
   <label>合作状态<select name="status">${workOptions(odmStatuses,r.status)}</select></label>
   <label>项目进展<input name="progress" maxlength="160" value="${esc(r.progress||'')}"></label>
   <label>订单总量<input name="volume" maxlength="80" value="${esc(r.volume||'')}"></label>
   <label>26年出货金额<input name="shipment26" maxlength="80" value="${esc(r.shipment26||'')}"></label>
   <label>业务潜力<input name="potential" maxlength="80" value="${esc(r.potential||'')}"></label>
   <label>联系人<input name="contact" maxlength="100" value="${esc(r.contact||'')}"></label>
  </div>
  <label>联系方式<input name="contactInfo" maxlength="200" value="${esc(r.contactInfo||'')}"></label>
  <label>产品/方向<input name="product" maxlength="300" value="${esc(r.product||'')}"></label>
  <label>合作型号<textarea name="models" maxlength="600" rows="2">${esc(r.models||'')}</textarea></label>
  <label>后续合作机会<textarea name="opportunity" maxlength="400" rows="2">${esc(r.opportunity||'')}</textarea></label>
  <label>备注<textarea name="note" maxlength="1000" rows="3">${esc(r.note||'')}</textarea></label>
  <p role="status"></p>
  <div class="actions"><button type="submit" class="primary">保存</button>${old?`<button type="button" onclick="workOdmDelete('${r.id}')">删除</button>`:''}</div>
 </form>`);
 const form=document.querySelector('#workOdmEditor'),fields=['region','country','type','name','status','progress','product','models','opportunity','volume','shipment26','potential','contact','contactInfo','note'];
 form.onsubmit=async e=>{
  e.preventDefault();
  const button=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]');
  if(button.disabled||!owner())return;
  const f=new FormData(form),pickedOwners=f.getAll('ownerCheck').map(s=>String(s).trim()).filter(Boolean).join(', ');
  const value={...r,...Object.fromEntries(fields.map(k=>[k,workField(f,k)])),owner:pickedOwners};
  if(!odmRowOK(value)){status.textContent='请检查大区、国家、客户名称与字段长度。';return}
  button.disabled=true;
  try{
   const saved=await commit(w=>{w.odmCustomers??=[];const i=w.odmCustomers.findIndex(x=>x.id===r.id);if(i<0)w.odmCustomers.push(value);else w.odmCustomers[i]=value;if(!odmRowsOK(w.odmCustomers))throw Error('ODM 客户表超出限制')});
   if(!saved){status.textContent=saveFailMsg();return}
   closeModal();render();
  }catch(err){status.textContent=err.message||saveFailMsg()}finally{button.disabled=false}
 };
};
window.workOdmDelete=async function(id){
 if(!owner()||!confirm('删除这条 ODM 客户记录？'))return;
 try{
  if(await commit(w=>{w.odmCustomers=(w.odmCustomers||[]).filter(x=>x.id!==id)})){closeModal();render();toast('已删除')}
  else toast(saveFailMsg());
 }catch(e){toast(e?.message||saveFailMsg())}
};

let catalogLoad;
function ensureCatalogLoaded(){
 if(catData)return Promise.resolve(catData);
 if(catalogLoad)return catalogLoad;
 catalogLoad=loadCatalog();
 return catalogLoad;
}
async function loadCatalog(){
 catLoading=true;catError='';
 try{
  const tag=window.LouieAssetCommit||'';
  const url='/cudy-catalog.json'+(tag?'?v='+encodeURIComponent(tag):'');
  const r=await fetch(url,{credentials:'same-origin'});
  if(!r.ok)throw Error('产品规格库加载失败（HTTP '+r.status+'）');
  const d=await r.json();
  if(!Array.isArray(d?.products))throw Error('产品规格库格式无效');
  for(const p of d.products){
   p._primary=[p.model,p.id,p.title,p.type,p.cat].join(' ').toLowerCase();
   p._search=[p.model,p.id,p.title,p.type,p.cat,p.cpu,p.ram,p.flash,p.wifiGen,p.wifiSpeeds,p.cellular,p.cellBands,p.ports,p.antennas,p.poeBudget,p.range,p.ipRating,p.opTemp,p.install,p.certs,...(p.catSpecs||[]),...(p.tags||[]),...(p.features||[]),...(p.specs||[]).filter(s=>!/compatib|recommend/i.test(s.s||'')).flatMap(s=>s.rows.filter(([k])=>!/compatible\s*product|recommended\s*(?:router|model|product)/i.test(k||'')).map(([k,v])=>k+' '+v))].join(' ').toLowerCase();
  }
  catData=d;
 }catch(e){catError=e?.message||'产品规格库暂未加载'}
 finally{catLoading=false;catalogLoad=null;if(tab==='catalog')render()}
 return catData;
}
window.workTriggerCatalogSync=async function(){
 if(!owner())return;
 triggerStatusText='正在向本机发送 Cudy 官网更新检查指令…';
 render();
 try{
  const r=await fetch('/api/work/inquiry-trigger',{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({action:'catalog_sync',mode:'catalog'})
  });
  const v=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(v.error||'发送官网更新指令失败');
  triggerStatusText=v.note||'已发出查官网更新指令，本机桥接将在 1 分钟内自动检查 cudy.com 新增机型。';
  toast('已开始检查 Cudy 官网更新，完成后将自动弹窗提示');
  watchingInquiryTrigger=true;
  triggerPollCount=0;
  scheduleInquiryPoll();
 }catch(e){triggerStatusText='官网更新指令发送失败：'+(e.message||'请稍后重试')}
 render();
};
window.workCatalogFilter=function(key,val){
 if(!owner())return;
 catLimit=60;
 if(key==='cat'){catCategory=val;catSubFeats=new Set()}
 else if(key==='wifi')catWifi=val;
 else if(key==='cell')catCell=val;
 else if(key==='port')catPort=val;
 else if(key==='ram')catRam=val;
 else if(key==='flash')catFlash=val;
 else if(key==='cert')catCert=val;
 else if(key==='chip')catChip=val;
 else if(key==='noted')catOnlyNoted=!catOnlyNoted;
 else if(key==='sub'){if(catSubFeats.has(val))catSubFeats.delete(val);else catSubFeats.add(val)}
 else if(key==='feat'){if(catFeats.has(val))catFeats.delete(val);else catFeats.add(val)}
 else if(key==='reset'){catCategory='all';catWifi='all';catCell='all';catPort='all';catRam='all';catFlash='all';catCert='all';catChip='all';catOnlyNoted=false;catFeats=new Set();catSubFeats=new Set();query=''}
 const results=document.querySelector('#workResults');
 if(results&&tab==='catalog'&&key!=='reset')results.innerHTML=catalogView();
 else render();
};
window.workCatalogMore=function(){catLimit+=80;const results=document.querySelector('#workResults');if(results&&tab==='catalog')results.innerHTML=catalogView()};
window.workCatalogToggleCompare=function(id){
 if(!owner()||!id)return;
 const idx=catCompare.indexOf(id);
 if(idx>=0)catCompare.splice(idx,1);
 else{
  if(catCompare.length>=4){toast('最多同时对比 4 款产品');return}
  catCompare.push(id);
 }
 const results=document.querySelector('#workResults');
 if(results&&tab==='catalog')results.innerHTML=catalogView();
};
window.workCatalogClearCompare=function(){catCompare=[];const results=document.querySelector('#workResults');if(results&&tab==='catalog')results.innerHTML=catalogView()};
function formatProductCopyText(p,lang='en'){
 const lines=lang==='en'
  ?[
    `Model: ${p.model} (${p.title})`,
    p.cpu?`- CPU: ${p.cpu}`:'',
    (p.ram||p.flash)?`- Memory / Storage: ${[p.ram?p.ram+' RAM':'',p.flash?p.flash+' Flash':''].filter(Boolean).join(' / ')}`:'',
    (p.wifiGen||p.wifiSpeeds)?`- Wireless: ${[p.wifiGen,p.wifiSpeeds].filter(Boolean).join(' · ')}`:'',
    p.cellular?`- Cellular: ${p.cellular}${p.cellBands?' ('+p.cellBands.slice(0,180)+')':''}`:'',
    p.ports?`- Interfaces: ${p.ports}`:'',
    p.antennas?`- Antennas: ${p.antennas}`:'',
    p.poeBudget?`- PoE Budget: ${p.poeBudget}`:'',
    p.range?`- Range / Distance: ${p.range}`:'',
    p.ipRating?`- Protection: ${p.ipRating}`:'',
    p.catSpecs?.length?`- Key Specs: ${p.catSpecs.join(' | ')}`:'',
    p.certs?`- Certifications: ${p.certs}`:'',
    p.features?.length?`- Highlights: ${p.features.join(', ')}`:'',
    `Product Page: ${p.url}`
   ]
  :[
    `型号：${p.model}（${p.title}）`,
    p.cpu?`- 处理器：${p.cpu}`:'',
    (p.ram||p.flash)?`- 内存 / 闪存：${[p.ram?p.ram+' RAM':'',p.flash?p.flash+' Flash':''].filter(Boolean).join(' / ')}`:'',
    (p.wifiGen||p.wifiSpeeds)?`- 无线规格：${[p.wifiGen,p.wifiSpeeds].filter(Boolean).join(' · ')}`:'',
    p.cellular?`- 蜂窝制式：${p.cellular}${p.cellBands?'（'+p.cellBands.slice(0,180)+'）':''}`:'',
    p.ports?`- 网口/接口：${p.ports}`:'',
    p.antennas?`- 天线：${p.antennas}`:'',
    p.poeBudget?`- PoE 功率：${p.poeBudget}`:'',
    p.range?`- 传输/覆盖距离：${p.range}`:'',
    p.ipRating?`- 防护等级：${p.ipRating}`:'',
    p.catSpecs?.length?`- 品类特性：${p.catSpecs.join(' · ')}`:'',
    p.certs?`- 认证：${p.certs}`:'',
    p.carton?`- 装箱规格：${p.carton}`:'',
    p.features?.length?`- 特性：${p.features.join(' / ')}`:'',
    `官网链接：${p.url}`
   ];
 return lines.filter(Boolean).join('\n');
}
window.workCatalogCopy=async function(id,lang='zh'){
 const p=(catData?.products||[]).find(x=>x.id===id);
 if(!p)return;
 try{await navigator.clipboard.writeText(formatProductCopyText(p,lang));toast(lang==='en'?'已复制英文规格摘要，可直接贴进回复邮件':'已复制中文规格摘要')}
 catch{toast('复制失败，请进入详情手动复制')}
};
function catalogFullImgUrl(src){return src?String(src).replace(/_360x(?=\.[a-z0-9]+(\?|$))/i,''):''}
function catalogDownloadCenterUrl(p){return `https://www.cudy.com/pages/download-center/${encodeURIComponent(p.id)}`}
function catalogDatasheets(p){return Array.isArray(p?.ds)?p.ds.filter(x=>x?.u):[]}
window.workCatalogDownloadPdf=async function(url,fallbackName='Cudy_Datasheet.pdf'){
 if(!url)return;
 const rawName=decodeURIComponent(String(url).split('/').pop()?.split('?')[0]||'')||fallbackName;
 const fname=rawName.toLowerCase().endsWith('.pdf')?rawName:`${rawName}.pdf`;
 toast(`正在下载 ${fname}…`);
 try{
  const res=await fetch(url);
  if(!res.ok)throw Error('http');
  const blob=await res.blob();
  const obj=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=obj;a.download=fname;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(obj),5000);
  toast(`已开始下载 ${fname}`);
 }catch{
  window.open(url,'_blank','noopener,noreferrer');
  toast('已在新标签打开规格书 PDF');
 }
};
window.workCatalogDownloadDs=function(id){
 const p=(catData?.products||[]).find(x=>x.id===id);
 if(!p)return;
 const list=catalogDatasheets(p);
 if(list.length===1){void workCatalogDownloadPdf(list[0].u,`${String(p.model||p.id).replace(/[^a-zA-Z0-9._-]+/g,'_')}_Datasheet.pdf`);return}
 if(list.length>1){
  show(`<h2>${esc(p.model)} · 选择规格书版本下载</h2>
   <p class="muted" style="margin:-6px 0 12px;font-size:12.5px">该型号在 Cudy 官网有 ${list.length} 个地区/版本 Datasheet，点击即可直接下载 PDF：</p>
   <div style="display:grid;gap:8px">${list.map(d=>`<button type="button" class="primary" style="justify-content:space-between;display:flex;align-items:center;padding:10px 14px" onclick="workCatalogDownloadPdf(${esc(JSON.stringify(d.u))},${esc(JSON.stringify(String(p.model||p.id)+'_Datasheet.pdf'))})"><span>📄 ${esc(d.l)}</span><span>↓ 直接下载 PDF</span></button>`).join('')}</div>
   <div class="actions" style="justify-content:space-between;margin-top:14px"><a class="work-ghost-btn" href="${esc(catalogDownloadCenterUrl(p))}" target="_blank" rel="noopener noreferrer">去官网下载中心（含固件/指南）↗</a><button type="button" onclick="closeModal()">关闭</button></div>`);
  return;
 }
 window.open(catalogDownloadCenterUrl(p),'_blank','noopener,noreferrer');
 toast('该型号官网未单列 Datasheet PDF，已为你打开官网下载中心');
};
function catalogThumbHtml(src,cls='work-cat-thumb',productId='',fromSpec=false){
 if(!src)return `<span class="${cls} work-cat-thumb-empty" aria-hidden="true"></span>`;
 if(productId)return `<button type="button" class="${cls} work-cat-thumb-box is-zoomable" onclick="event.stopPropagation();workCatalogImage(${esc(JSON.stringify(productId))},${fromSpec?'true':'false'})" title="点击放大查看 / 下载高清原图"><img src="${esc(src)}" loading="lazy" alt="" onerror="this.parentNode?.classList.add('work-cat-thumb-empty');this.parentNode?.classList.remove('is-zoomable');this.remove()"></button>`;
 return `<span class="${cls} work-cat-thumb-box"><img src="${esc(src)}" loading="lazy" alt="" onerror="this.parentNode?.classList.add('work-cat-thumb-empty');this.remove()"></span>`;
}
let catImgZoom=1;
window.workCatalogImgZoom=function(mode){
 const img=document.getElementById('workCatZoomImg'),lbl=document.getElementById('workCatZoomLbl');
 if(!img)return;
 if(mode==='toggle')catImgZoom=catImgZoom===1?1.8:1;
 else if(mode==='in')catImgZoom=Math.min(3,+(catImgZoom+0.4).toFixed(2));
 else if(mode==='out')catImgZoom=Math.max(1,+(catImgZoom-0.4).toFixed(2));
 else catImgZoom=1;
 img.style.width=catImgZoom===1?'auto':`${Math.round(catImgZoom*100)}%`;
 img.style.maxHeight=catImgZoom===1?'68vh':'none';
 img.style.maxWidth=catImgZoom===1?'100%':'none';
 img.classList.toggle('is-zoomed',catImgZoom>1);
 if(lbl)lbl.textContent=catImgZoom===1?'适合窗口':`${Math.round(catImgZoom*100)}%`;
};
window.workCatalogDownloadImg=async function(id){
 const p=(catData?.products||[]).find(x=>x.id===id);
 if(!p?.img){toast('该型号暂无官网产品图');return}
 const full=catalogFullImgUrl(p.img);
 const ext=(full.match(/\.([a-z0-9]+)(?:\?|$)/i)?.[1]||'png').toLowerCase();
 const fname=`${String(p.model||p.id).replace(/[^a-zA-Z0-9._-]+/g,'_')}.${ext}`;
 try{
  const res=await fetch(full);
  if(!res.ok)throw Error('http');
  const blob=await res.blob();
  const obj=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=obj;a.download=fname;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(obj),4000);
  toast(`已开始下载 ${p.model} 产品图`);
 }catch{
  window.open(full,'_blank','noopener,noreferrer');
  toast('已在新标签打开高清原图，可直接右键保存');
 }
};
window.workCatalogImage=function(id,fromSpec=false){
 if(!owner())return;
 const p=(catData?.products||[]).find(x=>x.id===id);
 if(!p?.img){toast('该型号暂无官网产品图');return}
 catImgZoom=1;
 const full=catalogFullImgUrl(p.img);
 const modalEl=document.querySelector('#modal');
 show(`<div class="work-preview-head">
   <div style="min-width:0"><h2>${esc(p.model)} · 产品高清图</h2><small class="muted">${esc(p.title)}（点击图片可放大 / 还原）</small></div>
   <div class="actions">
    ${fromSpec?`<button type="button" onclick="workOpenCatalogProduct(${esc(JSON.stringify(p.id))})">← 返回规格</button>`:''}
    <button type="button" onclick="workCatalogImgZoom('out')" title="缩小">－</button>
    <button type="button" id="workCatZoomLbl" onclick="workCatalogImgZoom('reset')" title="重置缩放">适合窗口</button>
    <button type="button" onclick="workCatalogImgZoom('in')" title="放大">＋</button>
    <button type="button" class="primary" onclick="workCatalogDownloadImg(${esc(JSON.stringify(p.id))})">↓ 下载原图</button>
   </div>
  </div>
  <div class="work-cat-img-stage">
   <img id="workCatZoomImg" src="${esc(full)}" alt="${esc(p.model)}" onclick="workCatalogImgZoom('toggle')" title="点击放大 / 还原">
  </div>`);
 modalEl?.classList.add('work-preview-modal');
 modalEl?.addEventListener('close',()=>modalEl?.classList.remove('work-preview-modal'),{once:true});
};
function matchCatalogChip(p,val,noteText){
 if(val==='all')return true;
 const full=`${p.cpu||''} ${p.title||''} ${noteText||''} ${catalogChipText(p.id,true)}`.toLowerCase();
 if(val==='mtk')return /\b(mtk|mediatek|filogic|mt\d{4}[a-z]?)\b|联发科/.test(full);
 if(val==='qualcomm')return /\b(qualcomm|qca\d{4}|ipq\d{4}|sdx\d{2}|snapdragon)\b|高通/.test(full);
 if(val==='broadcom')return /\b(broadcom|bcm\d{4}[a-z]?)\b|博通/.test(full);
 if(val==='realtek')return /\b(realtek|rtl\d{4}[a-z]?)\b|瑞昱/.test(full);
 if(val==='airoha')return /\b(airoha|econet|an75\d{2}|en75\d{2})\b|达发/.test(full);
 if(val==='intel')return /\b(intel|ax200|ax210|be200)\b/.test(full);
 if(val==='quad')return /quad[-\s]?core|四核/.test(full);
 if(val==='dual')return /dual[-\s]?core|双核/.test(full);
 if(val==='single')return /single[-\s]?core|单核/.test(full);
 if(val==='a55')return /cortex-a55/.test(full);
 if(val==='a53')return /cortex-a53/.test(full);
 if(val==='a7a9')return /cortex-a(7|9)\b/.test(full);
 if(val==='mips')return /\bmips/.test(full);
 return true;
}
window.workCatalogAppendChip=function(elId,tag){
 const ta=document.getElementById(elId);
 if(!ta)return;
 const cur=ta.value.trim();
 ta.value=cur?`${cur} | ${tag}`:tag;
 ta.focus();
 ta.setSelectionRange(ta.value.length,ta.value.length);
};
window.workCatalogSaveNote=function(id,text,closeAfter=false){
 if(!owner()||!/^[\w-]{1,120}$/.test(id))return;
 const v=String(text??'').trim().slice(0,2000);
 commitOptimistic(w=>{
  w.catalogNotes=(w.catalogNotes&&typeof w.catalogNotes==='object'&&!Array.isArray(w.catalogNotes))?{...w.catalogNotes}:{};
  if(v)w.catalogNotes[id]=v;
  else delete w.catalogNotes[id];
 },v?'已保存型号备注':'已清空型号备注');
 if(closeAfter)closeModal();
 const st=document.getElementById('workCatNoteStatus');
 if(st){st.textContent=v?'已保存至云端 ✓':'已清空';setTimeout(()=>{if(st)st.textContent=''},2200)}
 const clearBtn=document.getElementById('workCatNoteClear');
 if(clearBtn)clearBtn.hidden=!v;
};
window.workCatalogNoteModal=function(id){
 if(!owner())return;
 const p=(catData?.products||[]).find(x=>x.id===id);
 if(!p)return;
 const cur=catalogNote(p.id);
 show(`<h2>${esc(p.model)} · 内部备注</h2>
  <p class="muted" style="margin:-6px 0 12px;font-size:12.5px">${esc(p.title)}（仅私有云端可见，不会同步到公开页；支持在产品规格库直接搜索备注内容）</p>
  <form id="workCatNoteForm">
   <label>型号备注 / 定制背景<textarea id="workCatModalNote" name="note" rows="5" maxlength="2000" placeholder="例如：芯片 MT7981B，专为 XX 客户开发、支持定制外壳/固件、已通过 XX 认证、参考底价等…">${esc(cur)}</textarea></label>
   <div class="work-cat-chip-quick"><span>快捷标芯片：</span>${['芯片：MTK ','芯片：高通 Qualcomm ','芯片：博通 Broadcom ','芯片：瑞昱 Realtek ','芯片：达发 Airoha ','芯片：Intel '].map(t=>`<button type="button" class="work-ghost-btn" onclick="workCatalogAppendChip('workCatModalNote',${esc(JSON.stringify(t))})">＋ ${esc(t.replace('芯片：','').trim())}</button>`).join('')}</div>
   <div class="actions" style="justify-content:space-between;margin-top:12px">
    <div>${cur?`<button type="button" onclick="workCatalogSaveNote(${esc(JSON.stringify(p.id))},'',true)">清空备注</button>`:''}</div>
    <div class="actions"><button type="button" onclick="closeModal()">取消</button><button type="submit" class="primary">保存备注</button></div>
   </div>
  </form>`);
 const form=document.getElementById('workCatNoteForm');
 const ta=form?.querySelector('textarea');
 ta?.focus();
 ta?.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();form.requestSubmit()}});
 if(form)form.onsubmit=e=>{e.preventDefault();workCatalogSaveNote(p.id,ta?.value||'',true)};
};
window.workOpenCatalogProduct=function(id){
 if(!owner())return;
 const p=(catData?.products||[]).find(x=>x.id===id);
 if(!p)return;
 const dsList=catalogDatasheets(p);
 const dlCenter=catalogDownloadCenterUrl(p);
 const curNote=catalogNote(p.id);
 const quick=[
  ['产品大类',p.cat],
  ['处理器 CPU',p.cpu||'官网未单列'],
  ...(verifiedCatalogChips[p.id]||[]),
  ['内存 RAM',p.ram||'官网未单列'],
  ['闪存 Flash',p.flash||'官网未单列'],
  ['无线规格',[p.wifiGen,p.wifiSpeeds].filter(Boolean).join(' · ')||'—'],
  ['蜂窝制式',p.cellular||'—'],
  ['蜂窝频段',p.cellBands||'—'],
  ['网口与接口',p.ports||'—'],
  ['天线',p.antennas||'—'],
  ['PoE 预算',p.poeBudget||'—'],
  ['传输 / 覆盖距离',p.range||'—'],
  ['防护 / 工作温度',[p.ipRating,p.opTemp].filter(Boolean).join(' · ')||'—'],
  ['安装方式',p.install||'—'],
  ['品类核心指标',(p.catSpecs||[]).join(' · ')||'—'],
  ['认证',p.certs||'—'],
  ['装箱数',p.carton||'—']
 ].filter(([,v])=>v&&v!=='—');
 const secHtml=(p.specs||[]).length
  ?(p.specs||[]).map(sec=>`<div class="work-cat-sec"><h4>${esc(sec.s)}</h4><table class="work-kv-table"><tbody>${sec.rows.map(([k,v])=>`<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table></div>`).join('')
  :'<p class="muted">该产品官网页面暂无详细参数表，可点击右上角打开官网原页查看。</p>';
 const modalEl=document.querySelector('#modal');
 show(`<div class="work-preview-head work-cat-hero-head">
   <div class="work-cat-hero-top">
    ${catalogThumbHtml(p.img,'work-cat-thumb-lg',p.id,true)}
    <div class="work-cat-hero-meta">
     <div class="work-cat-hero-title-row">
      <h2>${esc(p.model)}</h2>
      ${p.cat?`<span class="work-cat-cat-badge">${esc(p.cat)}</span>`:''}
      ${(p.features||[]).slice(0,5).map(f=>`<span class="work-cat-feat-badge">${esc(f)}</span>`).join('')}
     </div>
     <p class="work-cat-hero-sub">${esc(p.title)}</p>
    </div>
   </div>
   <div class="work-cat-hero-bar">
    <div class="work-cat-bar-group">${p.img?`<button type="button" class="work-cat-act" onclick="workCatalogImage(${esc(JSON.stringify(p.id))},true)">放大 / 下载图</button>`:''}<button type="button" class="work-cat-act" onclick="workCatalogCopy(${esc(JSON.stringify(p.id))},'en')">复制英文</button><button type="button" class="work-cat-act" onclick="workCatalogCopy(${esc(JSON.stringify(p.id))},'zh')">复制中文</button></div>
    <div class="work-cat-bar-group">${dsList.length?`<button type="button" class="work-cat-act primary" onclick="workCatalogDownloadDs(${esc(JSON.stringify(p.id))})" title="直接下载官网 Datasheet PDF">↓ 规格书 PDF${dsList.length>1?` (${dsList.length})`:''}</button>`:`<a class="button primary work-cat-act" href="${esc(dlCenter)}" target="_blank" rel="noopener noreferrer">下载中心 ↗</a>`}<a class="button work-cat-act" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">官网原页 ↗</a></div>
   </div>
  </div>
  <div class="work-cat-detail-body">
   ${(p.features||[]).length>5?`<div class="work-cat-tags" style="margin:0 0 12px">${p.features.slice(5).map(f=>`<span class="work-cat-feat-badge">${esc(f)}</span>`).join('')}</div>`:''}
   <section class="work-cat-kpi-grid" aria-label="核心规格摘要">${quick.map(([k,v,source])=>{const muted=v==='官网未单列';return `<div class="work-cat-kpi${muted?' is-muted':''}"><span>${esc(k)}</span><strong>${esc(v)}${source?' · '+externalWorkLink(source,'来源'):''}</strong></div>`}).join('')}</section>
   <section class="work-cat-note-box">
    <div class="work-cat-note-head">
     <b>内部备注 / 定制背景</b>
     <div class="actions"><span id="workCatNoteStatus" class="work-cat-note-status" role="status"></span><button type="button" id="workCatNoteClear" class="work-ghost-btn" ${curNote?'':'hidden'} onclick="const el=document.getElementById('workCatDetailNote');if(el)el.value='';workCatalogSaveNote(${esc(JSON.stringify(p.id))},'',false)">清空</button><button type="button" class="primary work-cat-note-save" onclick="workCatalogSaveNote(${esc(JSON.stringify(p.id))},document.getElementById('workCatDetailNote')?.value||'',false)">保存备注</button></div>
    </div>
    <textarea id="workCatDetailNote" rows="2" maxlength="2000" placeholder="记录专属信息：芯片型号、客户定制差异、底价区间…（Ctrl/⌘+Enter 保存）" onkeydown="if((event.metaKey||event.ctrlKey)&&event.key==='Enter'){event.preventDefault();workCatalogSaveNote(${esc(JSON.stringify(p.id))},this.value,false)}">${esc(curNote)}</textarea>
    <div class="work-cat-chip-quick"><span>快捷标芯片</span>${['芯片：MTK ','芯片：高通 Qualcomm ','芯片：博通 Broadcom ','芯片：瑞昱 Realtek ','芯片：达发 Airoha ','芯片：Intel '].map(t=>`<button type="button" class="work-ghost-btn" onclick="workCatalogAppendChip('workCatDetailNote',${esc(JSON.stringify(t))})">+ ${esc(t.replace('芯片：','').trim())}</button>`).join('')}</div>
   </section>
   <div class="work-cat-specs-wrap">
    <div class="work-cat-specs-head"><h3>官网完整硬件与软件规格表</h3></div>
    ${secHtml}
   </div>
   <div class="work-cat-doc-foot">
    <div><b>${esc(p.model)} 官方规格书（Datasheet）</b><small>${dsList.length?'直连 Cudy 官网下载原版 PDF 规格书':'该型号官网未单列 Datasheet PDF，可前往官网下载中心查看'}</small></div>
    <div class="actions">${p.img?`<button type="button" onclick="workCatalogDownloadImg(${esc(JSON.stringify(p.id))})">↓ 下载高清产品图</button>`:''}${dsList.length?dsList.map(d=>`<button type="button" class="primary" onclick="workCatalogDownloadPdf(${esc(JSON.stringify(d.u))},${esc(JSON.stringify(String(p.model||p.id)+'_Datasheet.pdf'))})">↓ 下载 ${esc(d.l)} PDF</button>`).join('')+`<a class="button" href="${esc(dlCenter)}" target="_blank" rel="noopener noreferrer">下载中心 ↗</a>`:`<a class="button primary" href="${esc(dlCenter)}" target="_blank" rel="noopener noreferrer">打开官网下载中心 ↗</a>`}</div>
   </div>
  </div>`);
 modalEl?.classList.add('work-preview-modal');
 modalEl?.addEventListener('close',()=>modalEl?.classList.remove('work-preview-modal'),{once:true});
};
window.workCompareCatalog=function(){
 if(!owner()||catCompare.length<2){toast('请先勾选至少 2 款产品再对比');return}
 const items=catCompare.map(id=>(catData?.products||[]).find(x=>x.id===id)).filter(Boolean);
 if(items.length<2)return;
 const rows=[
  ['产品大类',p=>p.cat||'—'],
  ['处理器 CPU',p=>p.cpu||'—'],
  ['内存 RAM',p=>p.ram||'—'],
  ['闪存 Flash',p=>p.flash||'—'],
  ['Wi-Fi 代际',p=>p.wifiGen||'—'],
  ['无线速率',p=>p.wifiSpeeds||'—'],
  ['蜂窝制式',p=>p.cellular||'—'],
  ['蜂窝频段',p=>p.cellBands||'—'],
  ['网口/接口',p=>p.ports||'—'],
  ['天线',p=>p.antennas||'—'],
  ['PoE 预算',p=>p.poeBudget||'—'],
  ['传输 / 覆盖距离',p=>p.range||'—'],
  ['防护 / 工作温度',p=>[p.ipRating,p.opTemp].filter(Boolean).join(' · ')||'—'],
  ['品类核心指标',p=>(p.catSpecs||[]).join(' · ')||'—'],
  ['认证',p=>p.certs||'—'],
  ['装箱规格',p=>p.carton||'—'],
  ['特性标签',p=>(p.features||[]).join(' · ')||'—'],
 ];
 const modalEl=document.querySelector('#modal');
 show(`<div class="work-preview-head"><div><h2>Cudy 型号规格并排对比（${items.length} 款）</h2><small class="muted">快速核对硬件差异，选出最匹配客户的方案</small></div><div class="actions"><button type="button" onclick="closeModal();workCatalogClearCompare()">清空已选</button></div></div>
  <div class="work-preview-body"><table class="work-xlsx-table work-cat-cmp"><thead><tr><th>规格项</th>${items.map(p=>`<th><div class="work-cat-cmp-h">${catalogThumbHtml(p.img,'work-cat-thumb')}<b>${esc(p.model)}</b><small>${esc(p.title)}</small></div></th>`).join('')}</tr></thead><tbody>${rows.map(([label,fn])=>{const vals=items.map(fn);const diff=new Set(vals).size>1;return `<tr class="${diff?'is-diff':''}"><th>${label}</th>${vals.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`}).join('')}</tbody></table></div>`);
 modalEl?.classList.add('work-preview-modal');
 modalEl?.addEventListener('close',()=>modalEl?.classList.remove('work-preview-modal'),{once:true});
};
const CAT_SUB_FILTERS={
 '无线网桥 / CPE':[
  ['≥ 10 km',p=>(p.rangeM||0)>=10000],
  ['≥ 5 km',p=>(p.rangeM||0)>=5000],
  ['500 m',p=>(p.rangeM||0)>0&&p.rangeM<=1000],
  ['IP65 防护',p=>/ip6[5-8]/i.test(p.ipRating||'')],
  ['支持 PoE Out',p=>/poe\s*out/i.test((p.catSpecs||[]).join(' ')+' '+p._search)],
  ['5 GHz 高速',p=>/5\s*ghz|5g:/i.test((p.wifiSpeeds||'')+' '+(p.title||''))],
 ],
 '交换机':[
  ['网管 / 云管',p=>/网管|managed|smart/i.test((p.catSpecs||[]).join(' ')+' '+p.title)&&!/unmanaged/i.test(p.title)],
  ['非网管',p=>/unmanaged|非网管/i.test((p.catSpecs||[]).join(' ')+' '+p.title)],
  ['PoE 交换机',p=>(p.features||[]).includes('PoE')||/poe/i.test(p.title||'')],
  ['250m Extend',p=>/250\s*m|extend/i.test((p.catSpecs||[]).join(' ')+' '+(p.range||''))],
  ['机架式',p=>/rackmount/i.test((p.install||'')+' '+(p.title||''))],
  ['导轨工业级',p=>/din-?rail/i.test((p.install||'')+' '+(p.title||''))||(p.features||[]).includes('工业级')],
  ['背板 ≥ 20G',p=>{const m=((p.catSpecs||[]).join(' ')).match(/背板:\s*(\d+(?:\.\d+)?)\s*Gbps/i);return !!(m&&parseFloat(m[1])>=20)}],
 ],
 '光模块 / 收发器':[
  ['单模 Single-Mode',p=>/单模|single[-\s]?mode/i.test((p.range||'')+' '+(p.title||''))],
  ['多模 Multi-Mode',p=>/多模|multi[-\s]?mode/i.test((p.range||'')+' '+(p.title||''))],
  ['BiDi 单纤双向',p=>/bidi|单纤/i.test((p.catSpecs||[]).join(' ')+' '+(p.title||''))],
  ['≥ 10 km',p=>(p.rangeM||0)>=10000],
  ['≥ 40 km',p=>(p.rangeM||0)>=40000],
  ['SFP28 (25G)',p=>/sfp28/i.test((p.catSpecs||[]).join(' ')+' '+(p.title||''))],
  ['SFP+ (10G)',p=>/sfp\+/i.test((p.catSpecs||[]).join(' ')+' '+(p.title||''))],
  ['SFP (1G)',p=>/\bsfp\b/i.test((p.catSpecs||[]).join(' ')+' '+(p.title||''))&&!/sfp\+|sfp28/i.test((p.catSpecs||[]).join(' ')+' '+(p.title||''))],
 ],
 'PON / 光猫':[
  ['XGS-PON (10G)',p=>/xgs-?pon/i.test((p.catSpecs||[]).join(' ')+' '+(p.title||''))],
  ['GPON',p=>/\bgpon\b/i.test((p.catSpecs||[]).join(' ')+' '+p._search)],
  ['EPON',p=>/\bepon\b/i.test((p.catSpecs||[]).join(' ')+' '+p._search)],
  ['20 km',p=>(p.rangeM||0)>=20000],
  ['支持 VoIP 语音',p=>/voip|fxs/i.test((p.catSpecs||[]).join(' ')+' '+(p.title||''))],
 ],
 'PoE 供电器':[
  ['802.3bt (60W/90W)',p=>/802\.3bt|60w|90w/i.test((p.catSpecs||[]).join(' ')+' '+(p.title||''))],
  ['802.3at (30W)',p=>/802\.3at|30w/i.test((p.catSpecs||[]).join(' ')+' '+(p.title||''))],
  ['802.3af (15W)',p=>/802\.3af|15\.4w|15w/i.test((p.catSpecs||[]).join(' ')+' '+(p.title||''))],
  ['Passive PoE',p=>/passive/i.test((p.catSpecs||[]).join(' ')+' '+(p.title||''))],
  ['导轨工业级',p=>/din-?rail/i.test((p.install||'')+' '+(p.title||''))||(p.features||[]).includes('工业级')],
 ],
 '无线 AP':[
  ['吸顶 Ceiling',p=>/ceiling/i.test((p.install||'')+' '+(p.title||''))],
  ['面板 Wall-Plate',p=>/wall-?plate|\bwall\b/i.test(p.title||'')],
  ['室外 IP65',p=>/ip6[5-8]/i.test(p.ipRating||'')||/outdoor/i.test(p.title||'')],
  ['覆盖 ≥ 200 m',p=>(p.rangeM||0)>=200],
 ],
 '4G/5G 蜂窝':[
  ['室外 ODU (IP65)',p=>/ip6[5-8]/i.test(p.ipRating||'')||/outdoor|odu/i.test(p.title||'')],
  ['双 SIM 卡',p=>/2×|dual\s*sim/i.test((p.catSpecs||[]).join(' ')+' '+p._search)],
  ['宽温工业级',p=>(p.features||[]).includes('工业级')||/-\d+/.test(p.opTemp||'')],
  ['便携 MiFi',p=>/mobile wi-?fi|mifi/i.test(p.title||'')],
 ],
 '路由器':[
  ['覆盖 ≥ 200 m',p=>(p.rangeM||0)>=200],
  ['便携旅行款',p=>/travel|pocket/i.test(p.title||'')||/^TR/i.test(p.model||'')],
  ['工业路由器',p=>(p.features||[]).includes('工业级')||/^IR/i.test(p.model||'')],
 ],
 'Mesh 套装':[
  ['覆盖 ≥ 200 m',p=>(p.rangeM||0)>=200],
  ['2.5G 网口',p=>(p.portSpeeds||[]).includes('2.5G')],
  ['Wi-Fi 7',p=>p.wifiGen==='Wi-Fi 7'],
 ],
};
function catalogView(){
 if(!catData&&!catLoading&&!catError)void ensureCatalogLoaded();
 if(catLoading)return '<section class="card empty">正在加载 Cudy 官网全系产品规格库…</section>';
 if(catError)return `<section class="card empty"><p>${esc(catError)}</p><button type="button" class="primary" onclick="catError='';void ensureCatalogLoaded()">重试加载</button></section>`;
 const all=catData?.products||[];
 const cats=[...Object.entries(catData?.categories||{})].sort((a,b)=>b[1]-a[1]);
 const terms=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
 const filtered=all.filter(p=>{
  if(catCategory!=='all'&&p.cat!==catCategory)return false;
  if(catWifi!=='all'){
   if(catWifi==='none'&&p.wifiGen)return false;
   if(catWifi!=='none'&&p.wifiGen!==catWifi)return false;
  }
  if(catCell!=='all'){
   const cl=(p.cellular||'').toLowerCase();
   if(catCell==='any'&&!cl)return false;
   if(catCell==='5g'&&!cl.includes('5g'))return false;
   if(catCell==='cat12'&&!/cat\.?\s*(12|16|18|19)/i.test(cl))return false;
   if(catCell==='cat6'&&!/cat\.?\s*6\b/i.test(cl))return false;
   if(catCell==='cat4'&&!/cat\.?\s*4\b/i.test(cl))return false;
  }
  if(catPort!=='all'&&!(p.portSpeeds||[]).includes(catPort))return false;
  if(catRam!=='all'){
   if(catRam==='512'&&p.ramMb<512)return false;
   if(catRam==='256'&&p.ramMb<256)return false;
   if(catRam==='128'&&p.ramMb<128)return false;
   if(catRam==='64'&&(!p.ramMb||p.ramMb>64))return false;
  }
  if(catFlash!=='all'){
   if(catFlash==='128'&&p.flashMb<128)return false;
   if(catFlash==='32'&&p.flashMb<32)return false;
   if(catFlash==='16'&&p.flashMb<16)return false;
   if(catFlash==='NAND'&&p.flashType!=='NAND')return false;
   if(catFlash==='NOR'&&p.flashType!=='NOR')return false;
  }
  if(catCert!=='all'){
   const cs=(p.certs||'').toLowerCase();
   if(catCert==='FCC+CE'&&!(/\bfcc\b/.test(cs)&&/\bce\b/.test(cs)))return false;
   else if(catCert!=='FCC+CE'&&!cs.includes(catCert.toLowerCase())&&!(p.features||[]).includes(catCert))return false;
  }
  if(catChip!=='all'&&!matchCatalogChip(p,catChip,catalogNote(p.id)))return false;
  if(catOnlyNoted&&!catalogNote(p.id))return false;
  for(const f of catFeats)if(!(p.features||[]).includes(f))return false;
  const subDefs=CAT_SUB_FILTERS[catCategory]||[];
  for(const sf of catSubFeats){const def=subDefs.find(([lbl])=>lbl===sf);if(def&&!def[1](p))return false}
  if(terms.length){
   const hay=p._search+' '+[catalogNote(p.id),catalogChipText(p.id)].join(' ').toLowerCase();
   if(!terms.every(t=>hay.includes(t)))return false;
  }
  return true;
 });
 if(terms.length){
  const score=p=>{
   let s=0;const m=(p.model||'').toLowerCase(),id=(p.id||'').toLowerCase(),tl=(p.title||'').toLowerCase(),nt=catalogNote(p.id).toLowerCase();
   for(const t of terms){
    if(m===t||id===t||m.startsWith(t+' ')||id.startsWith(t+'-'))s+=120;
    else if(m.includes(t)||id.includes(t))s+=80;
    else if(nt&&nt.includes(t))s+=60;
    else if(tl.includes(t))s+=40;
    else s+=10;
   }
   return s;
  };
  filtered.sort((a,b)=>score(b)-score(a));
 }
 const featOpts=['TR-069','PoE','室外防水','Mesh','VPN','OpenWrt','工业级'];
 const notedCount=Object.values(state().catalogNotes||{}).filter(Boolean).length;
 const subDefs=CAT_SUB_FILTERS[catCategory]||[];
 const hasFilter=catCategory!=='all'||catWifi!=='all'||catCell!=='all'||catPort!=='all'||catRam!=='all'||catFlash!=='all'||catCert!=='all'||catChip!=='all'||catOnlyNoted||catFeats.size>0||catSubFeats.size>0||!!query.trim();
 const catBusy=/官网/.test(triggerStatusText)&&/正在|将在 1 分钟内/.test(triggerStatusText);
 const catBanner=catBusy?`<div class="work-status-strip" role="status"><div class="work-trigger-dot"></div><span>${esc(triggerStatusText)}</span><button type="button" class="work-link-btn" onclick="workCheckInquiryTrigger()">刷新状态</button></div>`:'';
 const sel=(label,key,val,optsHtml)=>`<label class="work-cat-field"><span>${label}</span><select class="work-cat-sel ${val!=='all'?'is-selected':''}" aria-label="${label}" onchange="workCatalogFilter('${key}',this.value)">${optsHtml}</select></label>`;
 const filterBar=`${catBanner}<section class="card work-cat-filters">
  <div class="work-cat-grid">
   ${sel('产品分类','cat',catCategory,`<option value="all">全部 (${all.length})</option>${cats.map(([k,n])=>`<option value="${esc(k)}" ${catCategory===k?'selected':''}>${esc(k)} (${n})</option>`).join('')}`)}
   ${sel('Wi-Fi 代际','wifi',catWifi,`<option value="all" ${catWifi==='all'?'selected':''}>不限</option><option value="Wi-Fi 7" ${catWifi==='Wi-Fi 7'?'selected':''}>Wi-Fi 7</option><option value="Wi-Fi 6" ${catWifi==='Wi-Fi 6'?'selected':''}>Wi-Fi 6</option><option value="Wi-Fi 5" ${catWifi==='Wi-Fi 5'?'selected':''}>Wi-Fi 5</option><option value="Wi-Fi 4" ${catWifi==='Wi-Fi 4'?'selected':''}>Wi-Fi 4</option><option value="none" ${catWifi==='none'?'selected':''}>无 Wi-Fi</option>`)}
   ${sel('蜂窝制式','cell',catCell,`<option value="all" ${catCell==='all'?'selected':''}>不限</option><option value="any" ${catCell==='any'?'selected':''}>全部 4G / 5G</option><option value="5g" ${catCell==='5g'?'selected':''}>5G</option><option value="cat12" ${catCell==='cat12'?'selected':''}>4G Cat.12+</option><option value="cat6" ${catCell==='cat6'?'selected':''}>4G Cat.6</option><option value="cat4" ${catCell==='cat4'?'selected':''}>4G Cat.4</option>`)}
   ${sel('网口速率','port',catPort,`<option value="all" ${catPort==='all'?'selected':''}>不限</option><option value="10G" ${catPort==='10G'?'selected':''}>含 10G</option><option value="2.5G" ${catPort==='2.5G'?'selected':''}>含 2.5G</option><option value="1G" ${catPort==='1G'?'selected':''}>含千兆 1G</option><option value="100M" ${catPort==='100M'?'selected':''}>百兆 100M</option><option value="SFP" ${catPort==='SFP'?'selected':''}>含 SFP 光口</option>`)}
   ${sel('内存 RAM','ram',catRam,`<option value="all" ${catRam==='all'?'selected':''}>不限</option><option value="512" ${catRam==='512'?'selected':''}>≥ 512 MB</option><option value="256" ${catRam==='256'?'selected':''}>≥ 256 MB</option><option value="128" ${catRam==='128'?'selected':''}>≥ 128 MB</option><option value="64" ${catRam==='64'?'selected':''}>≤ 64 MB</option>`)}
   ${sel('闪存 Flash','flash',catFlash,`<option value="all" ${catFlash==='all'?'selected':''}>不限</option><option value="128" ${catFlash==='128'?'selected':''}>≥ 128 MB</option><option value="32" ${catFlash==='32'?'selected':''}>≥ 32 MB</option><option value="16" ${catFlash==='16'?'selected':''}>≥ 16 MB</option><option value="NAND" ${catFlash==='NAND'?'selected':''}>NAND Flash</option><option value="NOR" ${catFlash==='NOR'?'selected':''}>NOR Flash</option>`)}
   ${sel('合规认证','cert',catCert,`<option value="all" ${catCert==='all'?'selected':''}>不限</option><option value="FCC+CE" ${catCert==='FCC+CE'?'selected':''}>FCC + CE 双认证</option><option value="CE" ${catCert==='CE'?'selected':''}>CE 认证</option><option value="FCC" ${catCert==='FCC'?'selected':''}>FCC 认证</option><option value="RoHS" ${catCert==='RoHS'?'selected':''}>RoHS</option><option value="REACH" ${catCert==='REACH'?'selected':''}>REACH</option><option value="CCC" ${catCert==='CCC'?'selected':''}>CCC</option><option value="VCCI" ${catCert==='VCCI'?'selected':''}>VCCI</option>`)}
   ${sel('芯片 / CPU','chip',catChip,`<option value="all" ${catChip==='all'?'selected':''}>不限</option><optgroup label="芯片厂商（官网 + 备注）"><option value="mtk" ${catChip==='mtk'?'selected':''}>MTK / 联发科</option><option value="qualcomm" ${catChip==='qualcomm'?'selected':''}>Qualcomm / 高通</option><option value="broadcom" ${catChip==='broadcom'?'selected':''}>Broadcom / 博通</option><option value="realtek" ${catChip==='realtek'?'selected':''}>Realtek / 瑞昱</option><option value="airoha" ${catChip==='airoha'?'selected':''}>Airoha / 达发</option><option value="intel" ${catChip==='intel'?'selected':''}>Intel</option></optgroup><optgroup label="官网 CPU 架构与核数"><option value="quad" ${catChip==='quad'?'selected':''}>四核 (Quad-Core)</option><option value="dual" ${catChip==='dual'?'selected':''}>双核 (Dual-Core)</option><option value="single" ${catChip==='single'?'selected':''}>单核 (Single-Core)</option><option value="a55" ${catChip==='a55'?'selected':''}>ARM Cortex-A55</option><option value="a53" ${catChip==='a53'?'selected':''}>ARM Cortex-A53</option><option value="a7a9" ${catChip==='a7a9'?'selected':''}>ARM Cortex-A7 / A9</option><option value="mips" ${catChip==='mips'?'selected':''}>MIPS (1004Kc / 24KEC)</option></optgroup>`)}
  </div>
  <div class="work-cat-feats">
   <span class="work-cat-feats-label">特性筛选</span>
   ${featOpts.map(f=>{const on=catFeats.has(f);return `<button type="button" class="work-cat-pill ${on?'is-active':''}" onclick="workCatalogFilter('feat','${f}')">${on?'✓ ':''}${f}</button>`}).join('')}
   <button type="button" class="work-cat-pill ${catOnlyNoted?'is-active':''}" onclick="workCatalogFilter('noted','')">${catOnlyNoted?'✓ ':''}📝 有备注${notedCount?` (${notedCount})`:''}</button>
   ${hasFilter?`<button type="button" class="work-cat-reset" onclick="workCatalogFilter('reset','')">✕ 重置全部</button>`:''}
  </div>
  ${subDefs.length?`<div class="work-cat-feats work-cat-subfeats"><span class="work-cat-feats-label">${esc(catCategory)} 专项</span>${subDefs.map(([lbl])=>{const on=catSubFeats.has(lbl);return `<button type="button" class="work-cat-pill is-sub ${on?'is-active':''}" onclick="workCatalogFilter('sub',${esc(JSON.stringify(lbl))})">${on?'✓ ':''}${esc(lbl)}</button>`}).join('')}</div>`:''}
  <div class="work-cat-meta-bar">
   <span class="muted">匹配 <b>${filtered.length}</b> / ${all.length} 款 · 数据来源 cudy.com（更新于 ${esc((catData?.syncedAt||'').slice(0,10))}）· 搜框支持多词组合（如 <code>2.5G TR-069 B20</code>）</span>
   ${catCompare.length?`<div class="actions"><button type="button" class="primary" onclick="workCompareCatalog()">并排对比 (${catCompare.length})</button><button type="button" class="work-ghost-btn" onclick="workCatalogClearCompare()">清空</button></div>`:''}
  </div>
 </section>`;
 if(!filtered.length)return `${filterBar}<section class="card empty">没有符合当前硬件规格条件的产品，可以放宽筛选条件或点「重置筛选」。</section>`;
 const shown=filtered.slice(0,catLimit);
 const table=`<div class="card responsive-table work-customer-table-wrap"><table class="work-customer-table work-cat-table"><colgroup><col style="width:4%"><col style="width:20%"><col style="width:13%"><col style="width:12%"><col style="width:18%"><col style="width:15%"><col style="width:18%"></colgroup><thead><tr><th>对比</th><th>型号 / 分类</th><th>CPU</th><th>RAM / Flash</th><th>无线 / 品类核心指标</th><th>网口与特性</th><th>操作</th></tr></thead><tbody>${shown.map(p=>{
  const checked=catCompare.includes(p.id);
  const note=catalogNote(p.id);
  const mem=[p.ram?`RAM: ${p.ram.replace(/\s*\([^)]*\)/,'')}`:'',p.flash?`Flash: ${p.flash.replace(/\s*\([^)]*\)/,'')}`:''].filter(Boolean).join('\n')||'—';
  const radio=[p.cellular,p.wifiGen,p.wifiSpeeds].filter(Boolean).join('\n');
  const specChips=(p.catSpecs||[]).slice(0,4).map(s=>`<span class="work-cat-spec-chip">${esc(s)}</span>`).join('');
  return `<tr class="work-cat-row" onclick="workOpenCatalogProduct(${esc(JSON.stringify(p.id))})">
   <td onclick="event.stopPropagation()" style="text-align:center"><input type="checkbox" aria-label="对比 ${esc(p.model)}" ${checked?'checked':''} onchange="workCatalogToggleCompare(${esc(JSON.stringify(p.id))})"></td>
   <td><div class="work-cat-prod">${catalogThumbHtml(p.img,'work-cat-thumb',p.id,false)}<div style="min-width:0"><b>${esc(p.model)}</b><small>${esc(p.cat)}</small><div class="work-cat-sub" title="${esc(p.title)}">${esc(p.title)}</div>${note?`<button type="button" class="work-cat-note-chip" onclick="event.stopPropagation();workCatalogNoteModal(${esc(JSON.stringify(p.id))})" title="${esc(note)}">📝 ${esc(note)}</button>`:''}</div></div></td>
   <td><div class="work-clamp-3">${esc(p.cpu||'—')}</div></td>
   <td><div class="work-cat-mem">${esc(mem)}</div></td>
   <td>${radio?`<div class="work-cat-mem">${esc(radio)}</div>`:''}${specChips?`<div class="work-cat-spec-chips">${specChips}</div>`:(!radio?'<div class="work-cat-mem">—</div>':'')}</td>
   <td><div class="work-cat-mem">${esc(p.ports||'—')}</div>${p.features?.length?`<div class="work-cat-tags">${p.features.slice(0,5).map(f=>`<span class="work-model-chip">${esc(f)}</span>`).join('')}</div>`:''}</td>
   <td onclick="event.stopPropagation()"><div class="actions" style="flex-wrap:wrap;gap:5px"><button type="button" class="work-ghost-btn" onclick="workOpenCatalogProduct(${esc(JSON.stringify(p.id))})">规格</button><button type="button" class="work-ghost-btn ${note?'has-note':''}" onclick="workCatalogNoteModal(${esc(JSON.stringify(p.id))})" title="${note?'查看或修改内部备注':'给该型号添加内部备注'}">${note?'✎ 备注':'备注'}</button>${catalogDatasheets(p).length?`<button type="button" class="work-ghost-btn" onclick="workCatalogDownloadDs(${esc(JSON.stringify(p.id))})" title="直接下载 ${esc(p.model)} 官方规格书 PDF">规格书↓</button>`:`<a class="work-ghost-btn" href="${esc(catalogDownloadCenterUrl(p))}" target="_blank" rel="noopener noreferrer" title="打开 ${esc(p.model)} 官网下载中心">下载页↗</a>`}<button type="button" class="work-ghost-btn" onclick="workCatalogCopy(${esc(JSON.stringify(p.id))},'en')" title="复制英文参数贴给客户">复制EN</button><a class="work-ghost-btn" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">官网↗</a></div></td>
  </tr>`;
 }).join('')}</tbody></table></div>`;
 const moreBtn=filtered.length>catLimit?`<div style="text-align:center;margin-top:14px"><button type="button" onclick="workCatalogMore()">加载更多（已显示 ${shown.length} / ${filtered.length} 款）</button></div>`:'';
 return `${filterBar}${table}${moreBtn}`;
}
function view(){
 if(!owner())return '<section class="card empty">仅个人模式可查看。</section>';
 const inCompany=company!=='all';
 const companyLabel=inCompany?companyName(company):'';
 const section=tab==='company'?companyLabel:tab==='overview'?'全部公司':(inCompany?companyLabel+' · ':'')+(workSections.find(s=>s[1]===tab)?.[2]||'总览');
 const backBtn=tab==='company'?`<button onclick="workOpenCompany('')">← 全部公司</button>${company!=='_unassigned'?`<button onclick="workCompanyForm('${company}')">编辑经历</button>`:''}`:inCompany&&tab!=='overview'?`<button onclick="workOpenCompany('${company}')">← ${esc(companyLabel)}</button>`:'';
 const agyButton='<button type="button" onclick="workTriggerAntigravityInquiries()">让 Antigravity 整理新邮件</button>';
 const customerExtras=tab==='customers'&&!customerId&&!inboxViewId
  ?`<button type="button" onclick="this.closest('details').open=false;workTriggerAntigravityInquiries()">让 Antigravity 整理新邮件</button><button type="button" onclick="this.closest('details').open=false;workTriggerFollowupScan()">查邮箱跟进（批量）</button><button type="button" onclick="this.closest('details').open=false;workShowFollowupReport()">查看上次跟进排查</button><button type="button" onclick="this.closest('details').open=false;workInquiryForm()">粘贴单封整理</button><button type="button" onclick="this.closest('details').open=false;workOpenDueDiligence()">客户背调 SOP</button><button type="button" onclick="this.closest('details').open=false;workCheckInquiryTrigger()">检查桥接状态</button><button type="button" onclick="this.closest('details').open=false;workCopyBridgeHint()">复制桥接刷新指令</button>`:'';
 const moreMenu=`<details class="work-more-menu"><summary>更多 ▾</summary>
  <div class="work-more-pop">
   <button type="button" onclick="this.closest('details').open=false;workAiTools()">AI 工具</button>
   <button type="button" onclick="this.closest('details').open=false;workTranslate()">翻译</button>
   ${customerExtras}
  </div></details>`;
 const customerActions=inboxViewId
  ?`<button onclick="workOpenInboxMail('')">← 返回列表</button>${agyButton}`
  :customerId
   ?`<button onclick="workOpenCustomer()">← 返回列表</button><button type="button" onclick="workCustomerQuestion()">奶蛙问答</button><button type="button" onclick="workCustomerForm('${customerId}')">编辑客户</button><button type="button" class="primary" onclick="workContactForm()">＋ 记录沟通</button>`
   :`<button type="button" onclick="workCustomerForm()">＋ 新增客户</button>`;
 const myClientActions=myClientId
  ?`<button type="button" onclick="workOpenMyClient()">← 返回列表</button><button type="button" onclick="workCustomerQuestion()">奶蛙问答</button><button type="button" onclick="workMyClientForm('${myClientId}')">编辑客户</button><button type="button" onclick="workMyClientEventForm()">＋ 新建项目事件</button><button type="button" class="primary" onclick="workMyClientLogForm()">＋ 记录进展 / 心得</button>`
  :`<button type="button" class="primary" onclick="workMyClientForm()">＋ 新增客户</button>`;
 const action=tab==='overview'||tab==='company'?backBtn+'<button type="button" onclick="workCustomerQuestion()">工作问答</button>':tab==='myClients'?(myClientId?myClientActions:backBtn+myClientActions):tab==='customers'?(customerId||inboxViewId?customerActions:backBtn+customerActions):tab==='odm'?backBtn+'<button type="button" class="primary" onclick="workOdmForm()">＋ 新增 ODM 客户</button>':tab==='catalog'?backBtn+(catCompare.length>=2?`<button type="button" class="primary" onclick="workCompareCatalog()">并排对比 (${catCompare.length})</button>`:'')+'<button type="button" class="primary" onclick="workTriggerCatalogSync()">↻ 查官网更新</button><a class="button" href="https://www.cudy.com" target="_blank" rel="noopener noreferrer">Cudy 官网 ↗</a>':tab==='trash'?backBtn:tab==='knowledgeCards'?backBtn+'<button class="primary" onclick="workKnowledgeForm()">＋ 知识卡片</button>':tab==='study'?backBtn+'<button type="button" onclick="workTab(\'knowledgeCards\')">知识卡片</button>'+(notebook?'<button onclick="workOpenNotebook(\'\')">← 全部笔记本</button><button class="primary" onclick="workNoteForm(undefined,\'study\')">＋ 写笔记</button>':'<button class="primary" onclick="workNotebookForm()">＋ 新建笔记本</button>'):tab==='overview'?'<button class="primary" onclick="workCompanyForm()">＋ 新增公司经历</button>':tab==='files'?backBtn+'<button class="primary" onclick="workFileForm()">＋ 上传文件</button>':backBtn+`<button class="primary" onclick="workNoteForm(undefined,'${Object.hasOwn(kinds,tab)?tab:'study'}')">＋ ${kinds[tab]||'记录'}</button>`;
 const searchBox=(label,hint)=>`<div class="work-customer-search work-inquiry-search">
  <input type="search" aria-label="${label}" data-work-search maxlength="200" placeholder="${hint}" value="${esc(query)}">
  <button type="button" data-work-submit>搜索</button></div>`;
 const filter=tab==='overview'||tab==='company'?''
  :tab==='myClients'?(myClientId?'':searchBox('搜索我负责的客户','搜索客户名、型号、进展、对接人或学习记录'))
  :tab==='customers'?(customerId||inboxViewId?'':searchBox('搜索客户','搜索公司、联系人、邮箱、型号或邮件正文'))
  :tab==='odm'?searchBox('搜索 ODM 客户','搜索国家、客户、负责人、型号、联系人或备注')
  :tab==='catalog'?searchBox('搜索 Cudy 产品规格','搜型号、芯片、内存、频段等，支持空格多词组合')
  :`<section class="card work-filter-row"><div class="work-company-picker"><label>公司<select aria-label="按公司筛选工作内容" onchange="workCompany(this.value)">${companyOptions(company,true,true)}</select></label></div>${searchBox('搜索工作记录',tab==='files'?'搜索文件名称或备注':tab==='knowledgeCards'?'搜索术语、解释或例子':'搜索标题、正文或待办')}</section>`;
 const headingHtml=tab==='customers'
  ?'<div><h1>Cudy 询盘客户</h1></div>'
  :tab==='myClients'
   ?'<div><h1>我负责的客户</h1></div>'
   :tab==='catalog'
    ?'<div><h1>Cudy 产品规格库</h1></div>'
    :`<div><span class="eyebrow">WORKSPACE</span><h1>工作 <span>/ ${esc(section)}</span></h1></div>`;
 return `<section class="work-shell"><div class="work-heading">${headingHtml}<div class="actions">${tab==='meeting'?'<button type="button" onclick="workWeeklyMeeting()">周二 14:00 · AI 纪要</button><button type="button" onclick="workManageMeetings()">管理分享</button>':''}${action}${moreMenu}</div></div>${filter}${tab==='overview'?overview():tab==='company'?companyHomeView():`<div id="workResults">${workResultsHtml()}</div>`}</section>`;
}
function overview(){
 return experienceView();
}

const openWrtFilogicDts='https://github.com/openwrt/openwrt/blob/main/target/linux/mediatek/dts/';
const openWrtFilogicBoot='https://github.com/openwrt/openwrt/blob/main/package/boot/uboot-mediatek/Makefile';
const openWrtMT7621='https://github.com/openwrt/openwrt/blob/main/target/linux/ramips/image/mt7621.mk';
const mtkChip=(part,source)=>[['主控','联发科 MediaTek (MTK) '+part,source]];
const verifiedCatalogChips={
 'wr1500-1-0':[['主控','瑞昱 Realtek RTL8197','https://download.axilogi.com/Cudy/Datasheet/WR1500.pdf#page=4']],
 'm3000-1-0':[
  ...mtkChip('MT7981BA / Filogic 820','https://media.ksp.co.il/itnv8gd3fp58fbecxd7wk.pdf#page=2'),
  ['Wi-Fi 芯片','联发科 MediaTek MT7976CN','https://openwrt.org/toh/views/toh_gluon_supported?s%5B%5D=release'],
  ['2.5G 网口 PHY','瑞昱 Realtek RTL8221B','https://www.imcopex.shop/files/products/cudy-mesh-solution-m3000-3-pack-m3000-3-pack-oem-m3000-3-pack-ean-6971690793258_de.pdf#page=1']
 ],
 'm3000-2-0':mtkChip('MT7981 / Filogic',openWrtFilogicBoot),
 'wr3000-1-0':mtkChip('MT7981 / Filogic 820','https://www.cudy.com/en-us/blogs/news/introducing-next-gen-ax3000-wi-fi-6-with-new-chipset-and-incredibly-low-latency'),
 'wr3000e-1-0':mtkChip('MT7981 / Filogic',openWrtFilogicBoot),
 'wr3000h-1-0':mtkChip('MT7981 / Filogic','https://openwrt.org/toh/views/toh_gluon_supported?s%5B%5D=release'),
 'wr3000p-1-0':mtkChip('MT7981 / Filogic','https://openwrt.org/toh/views/toh_vpn_performance?s%5B%5D=vpn'),
 'wr3000s-1-0':mtkChip('MT7981 / Filogic',openWrtFilogicDts+'mt7981b-cudy-wr3000s-v1.dts'),
 'tr3000-1-0':mtkChip('MT7981 / Filogic',openWrtFilogicDts+'mt7981b-cudy-tr3000-v1.dts'),
 'wbr3000uax-1-0':mtkChip('MT7981 / Filogic',openWrtFilogicBoot),
 'lt300-3-0':mtkChip('MT7628','https://www.cudy.com/cdn/shop/files/LT300_V3.0_Datasheet.pdf?v=5810371924942027800#page=3'),
 'wr1300-1-0':mtkChip('MT7621',openWrtMT7621),
 'wr1300-2-0':mtkChip('MT7621',openWrtMT7621),
 'wr1300-3-0':mtkChip('MT7621',openWrtMT7621),
 'wr1300-4-0':mtkChip('MT7621',openWrtMT7621)
};
function catalogChipText(id,platformOnly=false){
 const chips=verifiedCatalogChips[id]||[];
 return chips.filter(([usage])=>!platformOnly||usage==='主控'||usage==='Wi-Fi 芯片').map(([usage,part])=>usage+' '+part).join(' ');
}
window.workSearchCatalog=async function(){
 if(!owner()||window.LouiePrivatePage)return [];
 const data=await ensureCatalogLoaded();
 if(!owner()||window.LouiePrivatePage)return [];
 if(!data)throw Error('产品规格暂未读取');
 return data.products.map(p=>({id:p.id,title:p.model,category:p.cat,spec:p.title,fields:[p._search,catalogNote(p.id)],chips:verifiedCatalogChips[p.id]||[]}));
};
function revealWorkSearch(id,withOriginal=false){
 const record=document.getElementById(id);
 if(!record)return;
 for(let item=record;item;item=item.parentElement)if(item.tagName==='DETAILS')item.open=true;
 if(withOriginal){const original=record.querySelector('.work-mail-fold:not(.is-reply),.work-mail-detail');if(original)original.open=true}
 record.scrollIntoView({block:'center'});
}
window.workOpenSearchRecord=function(kind,id,detailId='',mailId=''){
 if(!owner()||window.LouiePrivatePage)return;
 const note=kind==='note'?state().notes.find(item=>item.id===id&&!item.archived):null;
 if(kind==='note'&&!note)return;
 openTrack(project);
 if(navigationProject!==project||page!=='track')return;
 window.workOpenCompany('');
 if(kind==='customer'){window.workOpenCompany('cudy');window.workTab('customers');window.workOpenCustomer(id);if(detailId)revealWorkSearch('work-search-inquiry-'+detailId,true);return}
 if(kind==='myClient'||kind==='myClientLog'){window.workOpenCompany('cudy');window.workTab('myClients');window.workOpenMyClient(id);if(detailId)revealWorkSearch(kind==='myClientLog'?'work-search-log-'+detailId:mailId?'work-search-mail-'+detailId+'-'+mailId:'work-search-event-'+detailId,!!mailId);return}
 if(kind==='catalog'){window.workOpenCompany('cudy');window.workTab('catalog');return window.workOpenCatalogProduct(id)}
 if(kind==='file'){window.workTab('files');return window.workPreviewMaterial(id)}
 if(kind==='odm'){window.workTab('odm');window.workOdmForm(id);return}
 if(kind==='knowledge'){
  window.workTab('knowledgeCards');
  const record=document.getElementById('work-knowledge-'+id);
  if(record){record.open=true;record.scrollIntoView({block:'center'})}
  return;
 }
 if(kind==='notebook'){window.workTab('study');window.workOpenNotebook(id);return}
 window.workTab(note.kind);
 if(note.kind==='study')window.workOpenNotebook(note.notebookId||'_unfiled');
 const record=document.getElementById('work-note-'+id);
 if(record){record.open=true;record.scrollIntoView({block:'center'})}
};
window.workOpenNotebook=function(id){if(!owner()||id&&!['_unfiled',...notebooks().map(b=>b.id)].includes(id))return;notebook=id;query='';render()};
function studyView(){
 const study=notes().filter(n=>n.kind==='study'),visible=study.filter(matchesQuery);
 if(notebook){const book=notebooks().find(b=>b.id===notebook),rows=sorted(visible.filter(n=>notebook==='_unfiled'?!n.notebookId:n.notebookId===notebook));return `<div class="work-book-title"><div><span class="eyebrow">NOTEBOOK</span><h2>${esc(book?.title||'未归入笔记本')}</h2><small>${rows.length} 篇笔记</small></div>${book?`<button onclick="workNotebookForm('${book.id}')">重命名</button>`:''}</div>${rows.map(recordCard).join('')||'<section class="card empty">'+(query?'没有找到匹配笔记。':'写下这个主题的第一篇知识笔记。')+'</section>'}`}
 const books=notebooks().filter(b=>!query||b.title.toLowerCase().includes(query.toLowerCase())||visible.some(n=>n.notebookId===b.id));
 return `<div class="work-notebooks">${books.map(b=>{const rows=study.filter(n=>n.notebookId===b.id),last=sorted(rows)[0];return `<button class="work-notebook" onclick="workOpenNotebook('${b.id}')"><span class="work-book-spine"></span><span class="work-book-icon">▤</span><b>${esc(b.title)}</b><small>${rows.length} 篇笔记${last?' · '+esc(last.date):''}</small><span class="work-book-arrow">↗</span></button>`}).join('')}${study.some(n=>!n.notebookId)&&(!query||visible.some(n=>!n.notebookId))?`<button class="work-notebook work-unfiled" onclick="workOpenNotebook('_unfiled')"><span class="work-book-spine"></span><span class="work-book-icon">▤</span><b>未归入笔记本</b><small>${study.filter(n=>!n.notebookId).length} 篇笔记</small><span class="work-book-arrow">↗</span></button>`:''}</div>${books.length||study.some(n=>!n.notebookId)&&(!query||visible.some(n=>!n.notebookId))?'':'<section class="card empty">'+(query?'没有找到匹配笔记本。':'新建一个笔记本，按 MTK、网络知识等主题整理。')+'</section>'}`;
}
window.workNotebookForm=function(id){if(!owner())return;const old=notebooks().find(b=>b.id===id);if(id&&!old)return;const book=old||{id:uid(),title:''};show(`<h2>${old?'重命名':'新建'}笔记本</h2><form id="workNotebookForm"><label>笔记本名称<input name="title" maxlength="80" required value="${esc(book.title)}" placeholder="例如：MTK、网络基础、产品知识"></label><p id="workNotebookStatus" role="status"></p><button class="primary">保存笔记本</button></form>`);let busy=false;document.querySelector('#workNotebookForm').onsubmit=async e=>{e.preventDefault();if(busy)return;const title=String(new FormData(e.target).get('title')||'').trim(),status=document.querySelector('#workNotebookStatus'),button=e.target.querySelector('button');if(!title||title.length>80){status.textContent='请输入80字以内的名称。';return}if(!old&&notebooks().length>=200){status.textContent='最多保存200个笔记本。';return}busy=true;button.disabled=true;try{if(await commit(w=>{w.notebooks??=[];const i=w.notebooks.findIndex(b=>b.id===book.id);if(i<0)w.notebooks.push({...book,title});else w.notebooks[i]={...book,title}})){notebook=book.id;closeModal();render()}else status.textContent='尚未保存，请重试。'}catch{status.textContent='尚未保存，请重试。'}finally{busy=false;button.disabled=false}}};
const knowledgeCards=(data=db)=>data.personal?.workSpace?.knowledgeCards||[];
function knowledgeCardOK(card,data=db){
 return card&&workIdOK(card.id)&&workTextOK(card.term,100)&&card.term.trim()
  &&workTextOK(card.definition,1500)&&card.definition.trim()
  &&workTextOK(card.usage,2000)&&workTextOK(card.example,2000)
  &&companyOK(card.companyId,data)&&(!card.noteId||workIdOK(card.noteId));
}
function knowledgeView(){
 const term=query.normalize('NFKC').toLowerCase().trim();
 const cards=knowledgeCards().filter(card=>matchesCompany(card)&&[card.term,card.definition,card.usage,card.example]
  .some(value=>value.normalize('NFKC').toLowerCase().includes(term)));
 return cards.length?cards.slice().reverse().map(card=>{
  const note=state().notes.find(n=>n.id===card.noteId&&!n.archived);
  return `<details class="card work-note" id="work-knowledge-${esc(card.id)}"><summary><span><b>${esc(card.term)}</b><small>${esc(companyName(card.companyId))}</small></span></summary>
   <p class="session-note">${esc(card.definition)}</p>
   ${card.usage?`<h4>工作中怎么用</h4><p class="session-note">${esc(card.usage)}</p>`:''}
   ${card.example?`<h4>遇到的例子</h4><p class="session-note">${esc(card.example)}</p>`:''}
   <div class="actions">${note?`<button type="button" onclick="workOpenSearchRecord('note','${note.id}')">原笔记 · ${esc(note.title)}</button>`:''}
    <button type="button" onclick="workKnowledgeForm('${card.id}')">编辑</button></div></details>`;
 }).join(''):`<section class="card empty">${term?'没有找到相关知识卡片。':'还没有知识卡片。可以先记下一个术语或工作经验。'}</section>`;
}
window.workKnowledgeForm=function(id='',noteId=''){
 if(!owner()||window.LouiePrivatePage)return;
 const existing=knowledgeCards().find(card=>card.id===id);
 if(id&&!existing)return;
 const linked=state().notes.find(note=>note.id===noteId&&note.kind==='study'&&!note.archived);
 const card=existing||{id:uid(),term:'',definition:'',usage:'',example:'',companyId:linked?.companyId||defaultCompany(),noteId:linked?.id||''};
 const noteChoices=state().notes.filter(note=>note.kind==='study'&&(!note.archived||note.id===card.noteId));
 if(card.noteId&&!noteChoices.some(note=>note.id===card.noteId))noteChoices.push({id:card.noteId,title:'原笔记已移除'});
 show(`<h2>${existing?'编辑知识卡片':'新建知识卡片'}</h2><form id="workKnowledgeForm">
  <label>术语或主题<input name="term" required maxlength="100" value="${esc(card.term)}" placeholder="例如 ECN"></label>
  <label>是什么<textarea name="definition" required maxlength="1500" rows="3">${esc(card.definition)}</textarea></label>
  <label>工作中怎么用<textarea name="usage" maxlength="2000" rows="2">${esc(card.usage)}</textarea></label>
  <label>遇到的例子<textarea name="example" maxlength="2000" rows="2">${esc(card.example)}</textarea></label>
  <div class="formgrid"><label>公司<select name="companyId">${companyOptions(card.companyId||'')}</select></label>
  <label>关联笔记<select name="noteId"><option value="">无</option>${noteChoices.map(note=>`<option value="${esc(note.id)}" ${note.id===card.noteId?'selected':''}>${esc(note.title)}</option>`).join('')}</select></label></div>
  <p role="status"></p><div class="actions"><button class="primary" type="submit">保存卡片</button>${existing?'<button type="button" data-delete-knowledge>删除卡片</button>':''}</div>
 </form>`);
 const form=document.querySelector('#workKnowledgeForm');
 const write=async change=>{
  const buttons=[...form.querySelectorAll('button')];
  if(buttons.some(button=>button.disabled)||!owner())return;
  buttons.forEach(button=>button.disabled=true);
  const status=form.querySelector('[role=status]');
  try{
   if(await commit(change)){closeModal();render()}
   else status.textContent='尚未保存，请重试。';
  }catch(error){status.textContent=error.message||'尚未保存，请重试。'}
  finally{buttons.forEach(button=>button.disabled=false)}
 };
 form.onsubmit=event=>{
  event.preventDefault();
  const fields=new FormData(form);
  const value={id:card.id,...Object.fromEntries(['term','definition','usage','example','companyId','noteId'].map(key=>[key,workField(fields,key)]))};
  if(!knowledgeCardOK(value)){form.querySelector('[role=status]').textContent='请填写有效的术语和解释。';return}
  return write(work=>{
   work.knowledgeCards??=[];
   const index=work.knowledgeCards.findIndex(item=>item.id===card.id);
   if(index>=0)work.knowledgeCards[index]=value;
   else if(!existing&&work.knowledgeCards.length<2000)work.knowledgeCards.push(value);
   else throw Error(existing?'这张卡片已被删除。':'卡片已达 2000 张。');
  });
 };
 const remove=form.querySelector('[data-delete-knowledge]');
 if(remove)remove.onclick=()=>{
  if(confirm('删除这张知识卡片？关联笔记会保留。'))void write(work=>{work.knowledgeCards=(work.knowledgeCards||[]).filter(item=>item.id!==id)});
 };
};

window.workShareMeeting=async function(id){
 if(!owner())return;
 const n=state().notes.find(x=>x.id===id&&!x.archived&&x.kind==='meeting');
 if(!n||!n.content.trim()){toast('请先保存会议正文');return}
 if(!confirm('将「'+n.title+'」的日期、标题、正文和后续行动发布到 ODM，所有团队成员可见。再次发布会更新同一条。个人站的后续编辑或删除不会改变已发布的副本，请在「管理分享」中撤回。'))return;
 await changeMeetingShare({op:'publish',id:n.id,date:n.date,title:n.title,content:n.content,actions:n.actions});
};
async function changeMeetingShare(value){
 try{
  const r=await fetch('/api/work/shared-meetings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...value,confirmed:true})});
  const data=await r.json();
  if(!r.ok||!data.ok)throw Error(data.error||'未完成，请重试');
  toast(value.op==='remove'?'已从 ODM 撤回':'会议纪要已发布至 ODM');return true;
 }catch(e){toast(e.message||'操作失败，请重试');return false}
}
window.workManageMeetings=async function(){
 if(!owner())return;
 show('<h2>已分享至 ODM</h2><div id="sharedMeetingList">正在读取…</div>');
 const list=document.querySelector('#sharedMeetingList');
 try{
  const r=await fetch('/api/work/shared-meetings',{cache:'no-store'}),data=await r.json();
  if(!r.ok||!Array.isArray(data.meetings))throw Error();
  list.innerHTML=data.meetings.map(n=>`<details class="card"><summary>${esc(n.date)} · ${esc(n.title)}</summary><p class="session-note">${esc(n.content)}</p><p class="session-note">${esc(n.actions)}</p><button data-withdraw="${esc(n.id)}">从 ODM 撤回</button></details>`).join('')||'还没有分享的会议记录。';
  list.onclick=async e=>{
   const id=e.target.dataset.withdraw;
   if(!id||!confirm('撤回这份团队纪要？个人站原件将保留。'))return;
   if(await changeMeetingShare({op:'remove',id})&&list.isConnected)window.workManageMeetings();
  };
 }catch{list.textContent='读取失败，请稍后重试。'}
};
function recordCard(n){return `<details class="card work-note" id="work-note-${esc(n.id)}"><summary><span><b>${esc(n.title)}</b><small>${esc(n.date)} · ${kinds[n.kind]} · ${esc(companyName(n.companyId))}</small></span></summary>${n.content?`<p class="session-note">${esc(n.content)}</p>`:''}${n.actions?`<div class="work-actions"><b>后续行动</b><p class="session-note">${esc(n.actions)}</p></div>`:''}<div class="actions">${n.kind==='study'?`<button type="button" onclick="workKnowledgeForm('', '${n.id}')">＋ 提炼卡片</button>`:''}${n.kind==='meeting'&&!n.archived?`<button type="button" onclick="workShareMeeting('${n.id}')">分享至 ODM</button>`:''}<button onclick="workNoteForm('${n.id}')">编辑</button><button onclick="archiveWorkNote('${n.id}',true)">移至回收站</button></div></details>`}
const matchesQuery=n=>!query||[n.title,n.content,n.actions,n.fileName,n.note].filter(Boolean).join('\n').toLowerCase().includes(query.toLowerCase());
function recordList(){const rows=sorted(notes().filter(n=>n.kind===tab&&matchesQuery(n)));return rows.map(recordCard).join('')+(rows.length?'':'<section class="card empty">'+(query?'没有找到匹配记录。':'还没有'+kinds[tab]+'。')+'</section>')}
function trashList(){const rows=sorted(state().notes.filter(n=>n.archived&&matchesCompany(n)&&matchesQuery(n)));return `<section class="card work-trash">${rows.map(n=>`<div class="row"><div><b>${esc(n.title)}</b><small>${esc(n.date)} · ${kinds[n.kind]} · ${esc(companyName(n.companyId))}</small></div><button onclick="archiveWorkNote('${n.id}',false)">恢复</button></div>`).join('')||'<p class="empty">'+(query?'没有找到匹配记录。':'回收站为空。')+'</p>'}</section>`}
function fileList(){return `<section class="card work-file-list">${files().filter(matchesQuery).slice().reverse().map(m=>{const sub=m.fileName&&m.fileName!==m.title?m.fileName:(m.subject&&m.subject!==m.title?m.subject:'');const meta=[sub,m.size?fmtFileSize(m.size):'',m.created||'',companyName(m.companyId)].filter(Boolean).join(' · ');return `<div class="row work-file-row"><div class="work-file-info"><b class="work-file-title" title="${esc(m.title)}">${esc(m.title)}</b><small class="work-file-meta">${esc(meta)}</small>${m.note?`<p class="session-note work-file-note">${esc(m.note)}</p>`:''}</div><div class="actions work-file-actions"><button class="primary" onclick="workPreviewMaterial(${esc(JSON.stringify(m.id))})">预览</button><button onclick="workDownloadFile(${esc(JSON.stringify(m.id))})">下载</button><button onclick="workFileForm(${esc(JSON.stringify(m.id))})">编辑资料</button></div></div>`}).join('')||'<p class="empty">上传重要文件，保留原格式并同步到私人云盘。</p>'}</section>`}
window.workDownloadFile=async function(id){if(!owner())return;try{const m=files().find(m=>m.id===id);if(!m)return;if(m.fileId&&m.size>128*1024*1024){const a=document.createElement('a');a.href='/api/files/'+encodeURIComponent(m.fileId);a.download=m.fileName||m.title;a.click();return}if(!m.fileId){openMaterial(id);return}const blob=await fileOp('get',m.fileId);if(!blob)throw Error('文件未找到');const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=m.fileName||m.title;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)}catch(e){toast(e.message||'下载未完成，请重试。')}};
async function flushOptimisticNow(){
 if(optTimer){clearTimeout(optTimer);optTimer=null}
 if(optFlushing)return optFlushing;
 if(!optPending.length)return true;
 const runFlush=async()=>{
  while(optPending.length){
   const batch=optPending.splice(0);
   const lastLabel=batch[batch.length-1]?.label||'已保存';
   const snapshotAfterBatch=structuredClone(state());
   setWorkSavePill('saving','正在同步云端…');
   let savedOK=false;
   for(let attempt=0;attempt<3;attempt++){
    if(typeof diskQueue!=='undefined')await diskQueue.catch(()=>{});
    lastCommitError='';if(typeof diskError!=='undefined')diskError='';
    try{
     const ok=await save();
     if(ok){savedOK=true;break}
     lastCommitError=(typeof diskError==='string'&&diskError)||lastCommitError;
    }catch(e){lastCommitError=e?.message||(typeof diskError==='string'&&diskError)||''}
    const err=String(lastCommitError||(typeof diskError==='string'?diskError:''));
    if(/409|其他设备已更新|快照整理中/.test(err)){
     if(/快照整理中/.test(err))await new Promise(r=>setTimeout(r,800));
     if(await refreshWorkFromCloud()){
      const replayed=structuredClone(state());
      for(const item of [...batch,...optPending])item.change(replayed);
      db.personal.workSpace=replayed;
      continue;
     }
     break;
    }
    if(/私人记录未保存|502|503|服务暂时未就绪/.test(err)&&attempt<2){
     await new Promise(r=>setTimeout(r,700*(attempt+1)));
     continue;
    }
    break;
   }
   if(savedOK){
    if(optPending.length){
     optBase=snapshotAfterBatch;
     continue;
    }
    optBase=null;
    setWorkSavePill('saved','✓ '+lastLabel);
    return true;
   }
   if(optBase===null||optBase===undefined)delete db.personal.workSpace;
   else db.personal.workSpace=optBase;
   optPending=[];optBase=null;
   setWorkSavePill('');
   toast(saveFailMsg());
   render();
   return false;
  }
  return true;
 };
 optFlushing=queue.then(runFlush,runFlush).finally(()=>{optFlushing=null});
 queue=optFlushing.catch(()=>{});
 return optFlushing;
}
function commitOptimistic(change,label='已保存'){
 if(!owner())return false;
 const prev=db.personal.workSpace;
 const next=structuredClone(state());
 change(next);
 db.personal.workSpace=next;
 if(typeof validData==='function'&&!validData(db)){
  if(prev===undefined)delete db.personal.workSpace;else db.personal.workSpace=prev;
  toast('内容过长或格式无效');render();return false;
 }
 if(!optFlushing&&!optPending.length)optBase=prev===undefined?undefined:structuredClone(prev);
 optPending.push({change,label});
 render();
 setWorkSavePill('saving','正在同步云端…');
 if(!optFlushing){
  // Start the first sync promptly even if the user keeps editing.
  if(!optTimer)optTimer=setTimeout(()=>{optTimer=null;void flushOptimisticNow()},100);
 }
 return true;
}
async function commit(change){if(!owner())return false;if(optTimer||optFlushing||optPending.length)await flushOptimisticNow();const applyOnce=async()=>{if(typeof diskQueue!=='undefined')await diskQueue.catch(()=>{});lastCommitError='';if(typeof diskError!=='undefined')diskError='';const previous=db.personal.workSpace,previousMaterials=db.materials,next=structuredClone(state()),materials=db.materials.slice();change(next,materials);db.personal.workSpace=next;db.materials=materials;if(typeof validData==='function'&&!validData(db)){db.materials=previousMaterials;if(previous===undefined)delete db.personal.workSpace;else db.personal.workSpace=previous;lastCommitError='数据校验未通过，未覆盖云端';return false}try{const ok=await save();if(!ok){db.materials=previousMaterials;if(previous===undefined)delete db.personal.workSpace;else db.personal.workSpace=previous;lastCommitError=(typeof diskError==='string'&&diskError)||lastCommitError}return ok}catch(e){db.materials=previousMaterials;if(previous===undefined)delete db.personal.workSpace;else db.personal.workSpace=previous;lastCommitError=e?.message||(typeof diskError==='string'&&diskError)||'';throw e}};const run=async()=>{for(let attempt=0;attempt<3;attempt++){const ok=await applyOnce();if(ok)return true;const err=String(lastCommitError||(typeof diskError==='string'?diskError:''));if(/409|其他设备已更新|快照整理中/.test(err)){if(/快照整理中/.test(err))await new Promise(r=>setTimeout(r,800));if(await refreshWorkFromCloud())continue;return false}if(/私人记录未保存|502|503|服务暂时未就绪/.test(err)&&attempt<2){await new Promise(r=>setTimeout(r,700*(attempt+1)));continue}return false}return false};const job=queue.then(run,run);queue=job.catch(()=>{});return job}
const aiDestinations=[
 ['deepseek','站内 DeepSeek'],['chatgpt','ChatGPT / Codex'],['antigravity','Antigravity'],['copy','其他 AI']
];
const destinationKey='louie-ai-destination';
function aiDestinationOptions(){return aiDestinations.map(([id,label])=>`<option value="${id}">${label}</option>`).join('');}
function saveAiText(text,name){
 const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function bindAiDestination(form,{nativeLabel,buildPrompt,filename,allowNative=true}){
 const destination=form.querySelector('[data-ai-destination]');
 const submit=form.querySelector('[type=submit]');
 const exportButton=form.querySelector('[data-ai-export]');
 const chat=document.createElement('a');
 chat.href='https://chatgpt.com/';chat.target='_blank';chat.rel='noopener noreferrer';chat.textContent='打开 ChatGPT';
 exportButton.after(chat);
 const label=form.querySelector('[data-ai-note]');
 const status=form.querySelector('[role=status]');
 try{
  const saved=localStorage.getItem(destinationKey);
  if(aiDestinations.some(([id])=>id===saved))destination.value=saved;
 }catch{}
 if(!allowNative){
  destination.querySelector('[value=deepseek]').disabled=true;
  if(destination.value==='deepseek')destination.value='chatgpt';
 }
 function update(){
  const mode=destination.value;
  submit.hidden=mode!=='deepseek';
  submit.textContent=nativeLabel||'生成';
  exportButton.hidden=mode==='deepseek';
  chat.hidden=mode!=='chatgpt';
  exportButton.textContent=mode==='antigravity'?'下载任务给 Antigravity':'复制任务';
  label.textContent=({
   deepseek:'点击生成后，本站用你配置的 DeepSeek API 处理下方文字。',
   chatgpt:'复制任务后，可在 ChatGPT 或 Codex 的对话中粘贴。',
   antigravity:'下载 TXT 后，在 Antigravity 中打开或上传。',
   copy:'复制任务后，粘贴到你选择的 AI。'
  })[mode];
 }
 destination.onchange=()=>{
  status.textContent='';
  try{localStorage.setItem(destinationKey,destination.value);}catch{}
  update();
 };
 exportButton.onclick=async()=>{
  if(!form.reportValidity())return;
  const prompt=buildPrompt();
  if(!prompt)return;
  if(destination.value==='antigravity'){saveAiText(prompt,filename);status.textContent='已生成任务文件。';return;}
  try{await navigator.clipboard.writeText(prompt);status.textContent='任务已复制，可以粘贴到对应对话。';}
  catch{saveAiText(prompt,filename);status.textContent='已生成任务文件，可打开并复制。';}
 };
 update();
 return destination;
}
function aiDestinationField(){
 return `<label>处理方式<select data-ai-destination>${aiDestinationOptions()}</select></label><small class="muted" data-ai-note></small>`;
}
const translationLanguages=['简体中文','繁體中文','English','日本語','한국어','Русский','Français','Deutsch','Español','Português','Italiano','العربية','हिन्दी','Bahasa Indonesia','ภาษาไทย','Tiếng Việt','Türkçe','Polski','Nederlands'];
window.workTranslate=function(){
 if(!owner())return;
 show(`<h2>AI 翻译</h2>
 <form id="workTranslation">
  <div class="formgrid"><label>目标语言<input name="target" list="translationLanguages" required maxlength="48" value="English"></label>
  <datalist id="translationLanguages">${translationLanguages.map(name=>`<option value="${esc(name)}"></option>`).join('')}</datalist>
  <label>语气<select name="tone"><option value="business">商务自然</option><option value="plain">忠实原文</option><option value="formal">正式技术</option><option value="casual">自然口语</option></select></label></div>
  <label>原文<textarea name="original" rows="7" required maxlength="10000" placeholder="粘贴要翻译的文字。目标语言可直接填写。"></textarea></label>
  ${aiDestinationField()}
  <div class="actions"><button class="primary" type="submit">翻译</button><button type="button" data-ai-export hidden></button></div>
  <p role="status"></p>
  <div data-translation-result hidden><label>译文<textarea name="result" rows="7" readonly></textarea></label><button type="button" data-copy-result>复制译文</button></div>
 </form>`);
 const form=document.querySelector('#workTranslation'),fields=form.elements,status=form.querySelector('[role=status]');
 const button=form.querySelector('[type=submit]'),result=form.querySelector('[data-translation-result]');
 const destination=bindAiDestination(form,{nativeLabel:'用 DeepSeek 翻译',filename:'翻译任务.txt',buildPrompt(){
  return `翻译成 ${fields.target.value.trim()}，采用「${fields.tone.selectedOptions[0].textContent}」语气。自动识别原文语言，保留原文格式、型号、金额、数字和日期。只输出译文。\n\n${fields.original.value.trim()}`;
 }});
 form.oninput=()=>{result.hidden=true;};
 form.querySelector('[data-copy-result]').onclick=async()=>{
  try{await navigator.clipboard.writeText(fields.result.value);status.textContent='译文已复制。';}
  catch{fields.result.select();status.textContent='译文已选中，可以手动复制。';}
 };
 form.onsubmit=async event=>{
  event.preventDefault();
  if(!owner()||destination.value!=='deepseek'||button.disabled)return;
  button.disabled=destination.disabled=fields.target.disabled=fields.tone.disabled=fields.original.readOnly=true;
  status.textContent='正在翻译…';
  try{
   const r=await fetch('/api/work/translate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:fields.original.value,target:fields.target.value,tone:fields.tone.value})});
   const data=await r.json().catch(()=>({}));
   if(!r.ok||typeof data.translation!=='string')throw Error(data.error||'翻译未完成，请重试。');
   fields.result.value=data.translation;
   result.hidden=false;status.textContent='';
  }catch(error){status.textContent=error.message;}
  finally{button.disabled=destination.disabled=fields.target.disabled=fields.tone.disabled=fields.original.readOnly=false;}
 };
};
window.workAiTools=function(){
 if(!owner())return;
 show(`<h2>AI 工具</h2>
 <div class="actions"><button type="button" onclick="workWeeklyMeeting()">会议纪要</button><button type="button" onclick="workTranslate()">多语言翻译</button></div>
 <form id="aiHandoff">
   <label>要交给 AI 的任务<textarea name="task" rows="7" required maxlength="10000" placeholder="写下任务和要处理的内容"></textarea></label>
   ${aiDestinationField()}<button type="submit" hidden></button><button type="button" data-ai-export></button><p role="status"></p>
 </form>`);
 const form=document.querySelector('#aiHandoff');
 const destination=bindAiDestination(form,{nativeLabel:'用 DeepSeek 处理',filename:'AI任务.txt',buildPrompt:()=>form.elements.task.value.trim()});
 const status=form.querySelector('[role=status]'),button=form.querySelector('[type=submit]'),result=form.querySelector('[data-answer]');
 form.onsubmit=async event=>{
  event.preventDefault();
  if(!owner()||destination.value!=='deepseek'||button.disabled)return;
  button.disabled=destination.disabled=form.elements.task.readOnly=true;
  result.hidden=true;status.textContent='正在处理…';
  try{
   const r=await fetch('/api/work/translate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation:'task',text:form.elements.task.value})});
   const data=await r.json().catch(()=>({}));
   if(!r.ok||typeof data.translation!=='string')throw Error(data.error||'处理未完成，请重试。');
   result.querySelector('textarea').value=data.translation;result.hidden=false;status.textContent='';
  }catch(error){status.textContent=error.message;}
  finally{button.disabled=destination.disabled=form.elements.task.readOnly=false;}
 };
};


function meetingTuesday(now=Date.now()){
 const day=new Date(now+8*3600000);
 day.setUTCDate(day.getUTCDate()-(day.getUTCDay()+5)%7);
 return day.toISOString().slice(0,10);
}
window.workWeeklyMeeting=function(preferredDate){
 if(!owner())return;
 const urlDate=typeof preferredDate==='string'?preferredDate:new URLSearchParams(location.search).get('date');
 const date=dateOK(urlDate)?urlDate:meetingTuesday();
 show(`<div class="eyebrow">周二 · 14:00 · 北京时间</div><h2>部门例会纪要</h2>
 <form id="weeklyMinutes">
 <label>会议日期<input type="date" name="day" required value="${date}"></label>
 <p class="muted">iPhone「语音备忘录」→ 选中录音 →「…」→「拷贝听写文本」。请先取得录音和处理许可，删去敏感信息。</p>
 <label>会议转写<textarea rows="9" maxlength="60000" required name="transcript" placeholder="粘贴听写文本或会议笔记，也可导入 TXT"></textarea></label>
 <div class="actions"><button type="button" id="minutesImport">导入 TXT</button><input type="file" hidden accept=".txt,text/plain" id="minutesText"><small id="minutesCount"></small></div>
 ${aiDestinationField()}
 <p role="status" id="minutesStatus"></p>
 <div class="actions"><button class="primary" type="submit">用 DeepSeek 生成纪要</button><button type="button" data-ai-export hidden></button><button type="button" data-paste-minutes>粘贴外部纪要</button></div>
 </form>`);
 const form=document.querySelector('#weeklyMinutes'),text=form.elements.transcript,day=form.elements.day,button=form.querySelector('[type=submit]'),file=form.querySelector('#minutesText'),status=form.querySelector('#minutesStatus'),pick=form.querySelector('#minutesImport');
 const destination=bindAiDestination(form,{nativeLabel:'用 DeepSeek 生成纪要',filename:'会议纪要任务.txt',buildPrompt(){
  return `会议日期 ${day.value}。按网通 ODM 部门周会整理这段转写。输出「本周结论」「客户与项目进展」「风险与待确认」「后续行动」。行动项写负责人、任务、截止时间，缺失写待确认。保留原文的型号、数字、币种和版本，区分建议与决议。\n\n${text.value.trim()}`;
 }});
 form.querySelector('[data-paste-minutes]').onclick=()=>window.workNoteForm(undefined,'meeting',{date:day.value||date,title:'部门例会 · '+(day.value||date)+' 14:00',content:'',actions:''});
 const count=()=>{form.querySelector('#minutesCount').textContent=text.value.length.toLocaleString()+' / 60,000 字'};
 text.oninput=count;count();
 pick.onclick=()=>file.click();
 file.onchange=async()=>{
  const f=file.files[0];file.value='';if(!f)return;
  if(f.size>500000||!/[.]txt$/i.test(f.name)){status.textContent='请导入 500 KB 以内的 TXT 文本';return}
  try{const value=await f.text();if(text.value&&!confirm('替换当前转写？'))return;text.value=value;count()}catch{status.textContent='读取失败，请直接粘贴文本'}
 };
 form.onsubmit=async e=>{
  e.preventDefault();if(button.disabled||!owner()||destination.value!=='deepseek')return;
  const transcript=text.value.trim(),date=day.value;
  if(!transcript||transcript.length>60000||!dateOK(date)){status.textContent='请核对日期，转写需为 1 至 60,000 字，可分段整理。';return}
  if(state().notes.some(n=>n.kind==='meeting'&&!n.archived&&n.date===date&&matchesCompany(n))&&!confirm('当天已有会议记录，继续创建另一份？'))return;
  button.disabled=day.disabled=text.readOnly=pick.disabled=destination.disabled=true;status.textContent='正在整理项目进展和行动项，请保持页面打开…';
  try{
   const r=await fetch('/api/work/meeting-minutes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({date,transcript,consent:true})});
   const data=await r.json().catch(()=>({}));
   if(!r.ok||!data.content)throw Error(data.error||'生成失败，请稍后重试');
   if(!form.isConnected||!form.closest('dialog')?.open||!owner())return;
   window.workNoteForm(undefined,'meeting',{date,title:'部门例会 · '+date+' 14:00',content:data.content,actions:data.actions});
  }catch(err){status.textContent=err.message+'（转写仍在，暂未保存）'}
  finally{button.disabled=day.disabled=text.readOnly=pick.disabled=destination.disabled=false}
 };
};
window.workNoteForm=function(id,kind='study',draft=null){if(!owner())return;const old=state().notes.find(n=>n.id===id);if(id&&!old)return;const n=old||{id:uid(),kind:Object.hasOwn(kinds,kind)?kind:'study',date:today(),title:'',content:'',actions:'',archived:false,updatedAt:'',companyId:defaultCompany(),notebookId:notebook==='_unfiled'?'':notebook,...(draft?{date:draft.date,title:draft.title,content:draft.content,actions:draft.actions,notebookId:''}:{})};show(`<div class="work-editor-heading"><span class="eyebrow">${n.kind==='study'?'NOTEBOOK':'WORK NOTES'}</span><h2>${old?'编辑':n.kind==='study'?'写':'新增'}${n.kind==='study'?'笔记':'会议记录'}</h2></div><form id="workNoteForm" class="work-editor"><details class="work-editor-settings"><summary><span>笔记设置</span><small>${esc(notebooks().find(b=>b.id===n.notebookId)?.title||companyName(n.companyId))} · ${esc(n.date)}</small></summary><div class="work-editor-meta"><label>所属公司<select name="companyId">${companyOptions(n.companyId||'',false,true)}</select></label><label>笔记本<select name="notebookId"><option value="">未归入笔记本</option>${notebooks().map(b=>`<option value="${b.id}" ${n.notebookId===b.id?'selected':''}>${esc(b.title)}</option>`).join('')}</select></label><label>分类<select name="kind">${Object.entries(kinds).filter(([key])=>key!=='reflection'||old?.kind==='reflection').map(([key,label])=>`<option value="${key}" ${n.kind===key?'selected':''}>${label}</option>`).join('')}</select></label><label>日期<input name="date" type="date" value="${esc(n.date)}" required></label></div></details><div class="work-editor-paper"><label class="work-editor-title"><span class="work-editor-sr">标题</span><input name="title" maxlength="160" value="${esc(n.title)}" required placeholder="给这篇笔记起个标题" aria-label="笔记标题"></label><label class="work-editor-content"><span class="work-editor-sr">正文</span><textarea name="content" maxlength="30000" placeholder="从这里开始记录知识、想法与心得…" aria-label="笔记正文">${esc(n.content)}</textarea></label><details class="work-editor-followup" ${n.actions?'open':''}><summary>后续行动 <small>选填</small></summary><label><span class="work-editor-sr">后续行动</span><textarea name="actions" rows="2" maxlength="5000" placeholder="需要继续了解或实践的事…">${esc(n.actions)}</textarea></label></details></div><div class="work-editor-footer"><p id="workNoteStatus" role="status"></p><button class="primary" type="submit">保存笔记</button></div></form>`);let busy=false;document.querySelector('#workNoteForm').onsubmit=async e=>{e.preventDefault();if(busy)return;const f=new FormData(e.target),value={...n,companyId:String(f.get('companyId')||''),notebookId:String(f.get('notebookId')||''),kind:String(f.get('kind')),date:String(f.get('date')),title:String(f.get('title')||'').trim(),content:String(f.get('content')||'').trim(),actions:String(f.get('actions')||'').trim(),updatedAt:new Date().toISOString()},status=document.querySelector('#workNoteStatus'),button=e.target.querySelector('button');if(!noteOK(value)){status.textContent='请检查分类、标题和日期。';return}if(!old&&state().notes.length>=5000){status.textContent='记录已达上限，请先备份整理。';return}busy=true;button.disabled=true;try{if(await commit(w=>{const i=w.notes.findIndex(x=>x.id===n.id);if(i<0)w.notes.push(value);else w.notes[i]=value})){closeModal();render()}else status.textContent='未保存，请重试。'}catch{status.textContent='未保存，请重试。'}finally{busy=false;button.disabled=false}}};
window.workFileForm=function(id){if(!owner())return;const old=db.materials.find(m=>m.id===id&&m.trackId===project);if(id&&!old)return;const m=old||{id:uid(),title:'',companyId:defaultCompany(),note:''};show(`<h2>${old?'编辑工作文件':'上传工作文件'}</h2><form id="workFileForm"><label>所属公司<select name="companyId">${companyOptions(m.companyId||'')}</select></label><label>名称<input name="title" maxlength="160" value="${esc(m.title)}" placeholder="留空则使用原文件名"></label>${old?'':'<label>文件<input name="file" type="file" required></label><small class="muted">单份最多20 GiB，保留原格式。</small>'}<label>备注<textarea name="note" maxlength="3000">${esc(m.note||'')}</textarea></label><p id="workFileStatus" role="status"></p><button class="primary">${old?'保存修改':'上传并保存'}</button></form>`);let busy=false,staged=null;const fileId=uid();document.querySelector('#workFileForm').onsubmit=async event=>{event.preventDefault();if(busy)return;const f=new FormData(event.target),file=staged?.file||f.get('file'),companyId=String(f.get('companyId')||''),title=String(f.get('title')||'').trim()||old?.title||file?.name?.slice(0,160),note=String(f.get('note')||'').trim(),status=document.querySelector('#workFileStatus'),button=event.target.querySelector('button');if(!companyOK(companyId)||!title||title.length>160||note.length>3000)return;if(!old&&(!file?.size||file.size>20*1024*1024*1024)){status.textContent='请选择非空文件，单份最多20 GiB。';return}busy=true;button.disabled=true;try{if(!old&&!staged){status.textContent='正在上传…';await fileOp('put',fileId,file);staged={file};event.target.elements.file.disabled=true}const value=old?{...old,title,note,companyId}:{id:m.id,trackId:project,title,note,companyId,subject:'重要文件',tags:'工作文件',fileId,fileName:file.name,mime:file.type||'application/octet-stream',size:file.size,current:0,total:0,unit:'份',status:'已完成',created:today()};if(await commit((w,materials)=>{const i=materials.findIndex(x=>x.id===m.id);if(i<0)materials.push(value);else materials[i]=value})){closeModal();render()}else status.textContent=staged?'文件已上传，归档信息尚未保存，请保留窗口重试。':'尚未保存，请重试。'}catch(e){status.textContent=e.message||'尚未保存，请重试。'}finally{busy=false;button.disabled=false}}};
window.workCompanyForm=function(id){
 if(!owner())return;
 const old=(state().companies||[]).find(c=>c.id===id);
 if(id&&!old&&!companyDefaults.some(([key])=>key===id))return;
 const e=old||{id:id||uid(),name:id?companyName(id):'',startMonth:'',endMonth:'',role:'任职',position:''};
 show(`<h2>${id?'编辑':'新增'}公司经历</h2><form id="workCompanyForm"><label>公司名称<input name="name" maxlength="100" required value="${esc(e.name||(id?companyName(id):''))}"></label><div class="formgrid"><label>经历类型<select name="role"><option value="任职" ${e.role!=='实习'?'selected':''}>任职</option><option value="实习" ${e.role==='实习'?'selected':''}>实习</option></select></label><label>岗位（选填）<input name="position" maxlength="80" value="${esc(e.position||'')}"></label></div><div class="formgrid"><label>开始月份<input name="startMonth" type="month" required value="${esc(e.startMonth)}"></label><label>结束月份（留空表示至今）<input name="endMonth" type="month" value="${esc(e.endMonth)}"></label></div><p id="workCompanyStatus" role="status"></p><button class="primary">保存经历</button></form>`);
 let busy=false;
 document.querySelector('#workCompanyForm').onsubmit=async event=>{
  event.preventDefault();if(busy)return;
  const f=new FormData(event.target),value={...e,name:String(f.get('name')||'').trim(),role:String(f.get('role')||''),position:String(f.get('position')||'').trim(),startMonth:String(f.get('startMonth')||''),endMonth:String(f.get('endMonth')||'')},status=document.querySelector('#workCompanyStatus'),button=event.target.querySelector('button');
  if(!value.name||value.name.length>100||value.position.length>80||!['任职','实习'].includes(value.role)||!monthOK(value.startMonth)||value.endMonth&&(!monthOK(value.endMonth)||value.endMonth<value.startMonth)){status.textContent='请检查公司名称和起止月份，结束月份不能早于开始月份。';return}
  if(!old&&(state().companies||[]).length>=50){status.textContent='最多保存50段公司经历。';return}
  busy=true;button.disabled=true;
  try{if(await commit(w=>{w.companies??=[];const i=w.companies.findIndex(c=>c.id===e.id);if(i<0)w.companies.push(value);else w.companies[i]=value})){company=e.id;closeModal();render()}else status.textContent='尚未保存，请重试。'}catch{status.textContent='尚未保存，请重试。'}finally{busy=false;button.disabled=false}
 };
};

const CUDY_DD_DIMENSIONS=[
 ['1. 海关与进出口数据（看真实采购与前任代工厂）',[
  '高透明提单级：美国（US CBP）、印度、拉美（巴西/墨西哥/秘鲁/智利/哥伦比亚/阿根廷）、独联体（俄/哈/乌）、越南、印尼、巴基斯坦、菲律宾——可查具体发货人/中国代工厂、HS 编码、重量与频次。',
  '半透明/隐去收货人：欧盟/英国（GDPR）、日韩、中东（阿联酋/沙特/阿曼）——实操上通过中国/印度/越南出口摘要或美国转运提单反推。',
  'Cudy 核心 HS Code：8517.62（路由器/AP/交换机/4G-5G CPE/ONT）、8517.69（通信设备）、8517.70/71/79（PCBA/天线/SKD 散件）、8504.40（PoE/电源）。',
  '反向穿透绝招：一旦在 ImportYeti / Volza / Panjiva 查到对方过往供应商（如 TP-Link、Tenda、Zyxel、Sercomm、Arcadyan、GL.iNet），即可判断其价格带、芯片偏好与真实年采量。'
 ]],
 ['2. 国内外工商登记与企业信用（天眼查 + 各国官方库）',[
  '中国大陆：天眼查、企查查、爱企查、国家企业信用信息公示系统（gsxt.gov.cn）、中国海关企业信用公示（credit.customs.gov.cn）。硬核看实缴资本、社保参保人数、关联工厂、涉诉与中标记录。',
  '欧美权威库：OpenCorporates（全球聚合）、英国 Companies House（免费公开完整财报与实控人）、爱尔兰 CRO、法国 Pappers（免费看营收人数）、德国 North Data、欧盟 VIES（VAT 税号）、美国 SEC EDGAR / SAM.gov。',
  '亚太/俄语/中东：韩国 DART（年报营收）+ BizNo/JobKorea；日本法人番号；台湾 findbiz/MOPS；香港 ICRIS；俄罗斯 Rusprofile/Checko（免费看准确营收人数）；哈萨克斯坦 Kompra/Uchet；土耳其 İTO/MERSIS；印度 ZaubaCorp/MCA；伊朗 RasmiO/IranTalent；巴西 CNPJ。'
 ]],
 ['3. 网通/电信行业硬核背调（Cudy ODM 最值钱）',[
  '无线电型号核准库反查：美国 FCC ID（fccid.io 可直接看内部拆机照、芯片方案与原 ODM 厂！）、韩国 KC/RRA、印尼 SDPPI/DJID、巴西 ANATEL、台湾 NCC、日本 TELEC、欧盟 DoC。',
  'ISP / 运营商真实规模：查 bgp.he.net、PeeringDB、APNIC/RIPE/AFRINIC/LACNIC WHOIS——看有没有独立 ASN、持有多少 IPv4（/24 小 WISP vs /16 区域大网）及上游带宽。',
  '电信监管牌照与研发实力：查各国通信管理局（ARPCE/NCC/BTK/CRA/TRA）牌照；查 Wi-Fi Alliance 认证机型、GitHub 与 OpenWrt 社区代码活跃度，验证“自研固件”真伪。'
 ]],
 ['4. 年营收、体量/人数与融资信号',[
  '上市公司直接查交易所财报（SEC / DART / 港交所）；私营企业交叉核对 LinkedIn（在职人数 + 岗位分布，看有无真硬件/嵌入式/采购岗）、PitchBook、Crunchbase、D&B。',
  '当地招聘站反查（极准）：JobKorea、IranTalent、Kariyer.net、hh.ru、Indeed、BOSS直聘——从在招职位与薪资规模判断真实团队实力。'
 ]],
 ['5. 渠道动销、域名年龄与实地地址核验',[
  '主流电商查自有品牌在售 SKU、价位与评论数：Amazon、MercadoLibre、Trendyol、Coupang、Ozon/Wildberries、Shopee/Lazada、MediaMarkt/DNS。',
  'WHOIS 查域名注册年份（警惕刚注册数周却自称老牌大厂）、Wayback Machine 看历史业务演变、Google Maps / Street View 核实厂房或写字楼地址真伪。'
 ]],
 ['6. 联系人身份与决策链核实',[
  '核对发件邮箱域名与官网是否一致；使用 Gmail/Yahoo/QQ 等免费邮箱时需额外核实官方身份。',
  '通过 LinkedIn、官网管理层页、行业展会（MWC/Computex/GITEX/CES）核实职位（Founder/CTO/工程总监/采购经理/贸易中介）及真实决策权。'
 ]],
 ['7. 风控、合规与异常红线（外贸必查）',[
  '制裁与出口管制：筛查 OFAC SDN、EU/UN 制裁清单与美国 BIS 实体清单；涉及伊朗、俄罗斯、白俄罗斯等高敏地区，提前标明合规、芯片限制与收汇风险。',
  '跨行业预警：工商/海关主营农产品、大宗化工或贸易代理却突然询盘数千台路由器时，标明“跨界待核实（自用/孵化/代采）”。',
  '供应商反向开发信识别：辨别对方是买家还是来推销代工/安防的供应商，反向推销标“暂停”。'
 ]],
 ['8. 档案口径与客户初评铁律',[
  '严禁杜撰：查不到公开数据时写清“未公开 / 公开渠道未查到明细（原因）”。',
  '背景分块：严格拆分【已核实事实】（附来源链接）与【客户来信自述】，并给 A/B/C/D 初评（A 成熟运营商/大牌，B 成长期软硬件项目，C 初创/小单/跨界待核实，D 信息极少或反向推销）。'
 ]]
];
function buildDueDiligenceLinks(rawName,rawDomain){
 const q=String(rawName||'').trim(),d=String(rawDomain||'').replace(/^https?:\/\//i,'').replace(/^www\./i,'').split('/')[0].trim();
 const enc=s=>encodeURIComponent(s);
 const term=q||d||'TP-Link';
 const g=s=>`https://www.google.com/search?q=${enc(s)}`;
 return [
  ['海关与提单',[
   ['ImportYeti（美线查代工厂）',`https://www.importyeti.com/search?q=${enc(term)}`],
   ['Google 查 HS 851762 提单',g(`"${term}" ("851762" OR "8517.62" OR "customs" OR "shipment" OR "bill of lading")`)],
   ['Volza 进出口摘要',g(`site:volza.com "${term}"`)],
   ['Panjiva / Trademo 摘要',g(`(site:panjiva.com OR site:trademo.com OR site:eximpedia.app) "${term}"`)],
   ['中国海关企业信用公示','http://credit.customs.gov.cn/']
  ]],
  ['国内外工商与信用',[
   ['天眼查（中国大陆）',`https://www.tianyancha.com/search?key=${enc(term)}`],
   ['企查查（中国大陆）',`https://www.qcc.com/web/search?key=${enc(term)}`],
   ['OpenCorporates（全球工商）',`https://opencorporates.com/companies?q=${enc(term)}`],
   ['英国 Companies House',`https://find-and-update.company-information.service.gov.uk/search?q=${enc(term)}`],
   ['法国 Pappers（营收人数）',`https://www.pappers.fr/recherche?q=${enc(term)}`],
   ['韩国 DART 电子公示','https://dart.fss.or.kr/'],
   ['俄语区 Rusprofile',g(`site:rusprofile.ru OR site:kompra.kz "${term}"`)]
  ]],
  ['网通 / 电信硬核背调',[
   ['FCC ID（拆机与前任代工厂）',g(`site:fccid.io "${term}"`)],
   ['bgp.he.net（查 ISP ASN/IP）',`https://bgp.he.net/search?search%5Bsearch%5D=${enc(term)}&commit=Search`],
   ['PeeringDB（运营商互联）',`https://www.peeringdb.com/search?q=${enc(term)}`],
   ['Wi-Fi Alliance 认证机型',g(`site:wi-fi.org "${term}"`)],
   ['GitHub / OpenWrt 研发查验',g(`(site:github.com OR site:openwrt.org) "${term}"`)],
   ['韩国 KC / 印尼 SDPPI 核准',g(`"${term}" ("KC certification" OR "rra.go.kr" OR "SDPPI" OR "ANATEL")`) ]
  ]],
  ['规模 / 渠道 / 地址 / 风控',[
   ['LinkedIn 公司与员工',g(`site:linkedin.com/company "${term}"`)],
   ['Crunchbase / PitchBook',g(`(site:crunchbase.com OR site:pitchbook.com) "${term}"`)],
   ['Wayback Machine（建站史）',`https://web.archive.org/web/*/${d||term}`],
   ['WHOIS 查域名年龄',`https://who.is/whois/${enc(d||term)}`],
   ['Google Maps 查地址真伪',`https://www.google.com/maps/search/${enc(term)}`],
   ['Amazon 搜品牌在售',`https://www.amazon.com/s?k=${enc(term)}`],
   ['OFAC 制裁名单筛查','https://sanctionssearch.ofac.treas.gov/']
  ]]
 ];
}
window.workOpenDueDiligence=function(id=''){
 if(!owner())return;
 const cust=id?customerRows().find(r=>r.id===id):null;
 const initName=cust?.name||'';
 const initDomain=cust?.website?cust.website.replace(/^https?:\/\//i,'').replace(/\/.*$/,''):'';
 show(`<div class="work-dd-modal">
  <div class="work-dd-head">
   <div><span class="eyebrow">CUDY DUE DILIGENCE SOP</span><h2>客户背景调查手册 &amp; 一键背调工具</h2></div>
  </div>
  <div class="work-dd-skill-banner">
   <b>已接入 Antigravity 自动背调 Skill：</b><code>cudy-customer-due-diligence</code>
   <span>今后每封新询盘在自动同步或点击“让 Antigravity 整理新邮件”时，都会严格按以下 8 大维度多源交叉核查并写入客户档案。</span>
  </div>
  <div class="work-dd-launcher">
   <div class="work-dd-inputs">
    <label>目标公司 / 品牌名<input id="workDdName" type="text" value="${esc(initName)}" placeholder="输入任意公司名，实时刷新下方直达链接…"></label>
    <label>官网域名（选填）<input id="workDdDomain" type="text" value="${esc(initDomain)}" placeholder="例如 seetrol.com"></label>
   </div>
   <div id="workDdLinks" class="work-dd-link-groups"></div>
  </div>
  <h3 class="work-sec-label" style="margin:18px 0 10px">8 大维度完整背调方法论（Skill 标准流程）</h3>
  <div class="work-dd-grid">${CUDY_DD_DIMENSIONS.map(([title,items])=>`<section class="work-dd-card"><h4>${esc(title)}</h4><ul>${items.map(it=>`<li>${esc(it)}</li>`).join('')}</ul></section>`).join('')}</div>
 </div>`);
 const renderLinks=()=>{
  const box=document.getElementById('workDdLinks');
  if(!box)return;
  const groups=buildDueDiligenceLinks(document.getElementById('workDdName')?.value,document.getElementById('workDdDomain')?.value);
  box.innerHTML=groups.map(([gTitle,links])=>`<div class="work-dd-link-group"><b>${esc(gTitle)}</b><div class="work-dd-chips">${links.map(([label,href])=>`<a class="work-dd-chip" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`).join('')}</div></div>`).join('');
 };
 renderLinks();
 document.getElementById('workDdName')?.addEventListener('input',renderLinks);
 document.getElementById('workDdDomain')?.addEventListener('input',renderLinks);
};
window.archiveWorkNote=async function(id,archived){if(!owner()||archived&&!confirm('移至回收站？之后可以恢复。'))return;try{if(await commit(w=>{const n=w.notes.find(n=>n.id===id);if(n){n.archived=archived;n.updatedAt=new Date().toISOString()}}))render();else toast('尚未保存，请重试。')}catch{toast('尚未保存，请重试。')}};
const css=document.createElement('style');css.textContent='.work-experiences{display:flex;flex-wrap:wrap;gap:12px;margin:0 0 22px}.work-experience{display:flex;flex-direction:column;gap:5px;padding:14px 18px;border:1px solid var(--line);border-radius:12px;background:var(--paper,#fff)}.work-experience b{font-size:13px}.work-experience small{font-size:12px;color:var(--muted)}@media(max-width:650px){.work-experience{width:100%}}.work-company-bar{margin:0 0 22px;display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap}.work-company-edit{align-self:flex-start;margin-top:4px;font-size:11px;padding:4px 8px}.work-company-bar label{display:flex;align-items:center;gap:12px;font-size:12px;color:var(--muted);margin:0}.work-company-bar select{margin:0;width:min(100%,360px)}@media(max-width:650px){.work-company-bar label{align-items:flex-start;flex-direction:column;gap:6px}.work-company-bar select{width:100%}}.work-note{margin-bottom:14px}.work-note summary>span{display:inline-flex;flex-direction:column;gap:6px;vertical-align:top}.work-note summary small{font-size:11px;color:var(--muted);font-weight:400}.work-note>.session-note{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.9}.work-actions{background:var(--accent-soft);padding:16px;border-radius:10px;margin:18px 0}.work-actions .session-note{white-space:pre-wrap;overflow-wrap:anywhere}.work-search{padding:12px;margin-bottom:18px}.work-search input{width:100%;margin:0}.work-entry-grid .direction-card{width:100%}.work-entry-grid small{font-size:12px;color:var(--muted)}@media(max-width:650px){.work-entry-grid{grid-template-columns:1fr}.work-note summary b{overflow-wrap:anywhere}.work-note .actions{flex-wrap:wrap}}';css.textContent+=`.work-notebooks{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:20px}.work-notebook{position:relative;display:flex;flex-direction:column;text-align:left;align-items:flex-start;min-height:210px;padding:26px 26px 24px 34px;border:1px solid var(--line);border-radius:8px 18px 18px 8px;background:var(--paper,#fff);box-shadow:inset 9px 0 0 var(--accent-soft),0 7px 20px #00000008;overflow:hidden}.work-notebook:hover{transform:translateY(-3px);box-shadow:inset 9px 0 0 var(--accent-soft),0 10px 24px #00000012}.work-book-spine{position:absolute;left:16px;top:0;bottom:0;border-left:1px solid var(--line)}.work-book-icon{font-size:24px;color:var(--accent);margin-bottom:24px}.work-notebook b{font-size:21px;overflow-wrap:anywhere;padding-right:18px}.work-notebook small{font-size:12px;color:var(--muted);margin-top:12px}.work-book-arrow{position:absolute;right:20px;bottom:22px;color:var(--muted)}.work-book-title{display:flex;justify-content:space-between;align-items:center;gap:14px;margin:26px 0}.work-book-title h2{font-size:27px;margin:6px 0}.work-book-title small{color:var(--muted)}@media(max-width:600px){.work-notebooks{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.work-notebook{min-height:185px;padding:20px 16px 22px 28px}.work-notebook b{font-size:18px}.work-book-icon{margin-bottom:20px}}.work-filter-row{display:grid;grid-template-columns:minmax(220px,320px) minmax(180px,360px);align-items:center;gap:20px;padding:16px 20px;margin-bottom:22px}.work-filter-row>input{width:100%;min-width:0;margin:0}.work-filter-row .work-company-picker{max-width:none}.work-trash .row small{display:block;color:var(--muted);font-size:12px;margin-top:6px}@media(max-width:600px){.work-filter-row{grid-template-columns:minmax(0,1fr);gap:12px;padding:14px}}.work-overview-experiences h2{font-size:17px;margin:0 0 6px}.work-overview-experiences .work-experience-row{padding:20px 0;border-bottom:1px solid var(--line)}.work-overview-experiences .work-experience-row:last-child{border-bottom:0;padding-bottom:0}.work-overview-experiences .work-experience-row b{font-size:15px}.work-overview-experiences .work-experience-row small{margin-top:7px}.work-overview-experiences .work-experience-row button{font-size:12px;padding:8px 12px}.work-shell .work-company-panel{grid-template-columns:1fr}.work-shell{max-width:1240px;margin:0 auto}.work-heading{display:flex;align-items:center;justify-content:space-between;gap:18px;margin:24px 0}.work-heading .eyebrow{font-size:10px;letter-spacing:2px}.work-heading h1{font-size:34px;line-height:1.25;margin:6px 0 0;letter-spacing:-1px}.work-heading h1 span{font-size:16px;font-weight:400;letter-spacing:0;color:var(--muted);vertical-align:middle}.work-company-panel{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:12px 24px;padding:20px 22px;margin:0 0 22px}.work-company-picker{min-width:0;max-width:640px}.work-company-picker label{display:flex;align-items:center;gap:16px;margin:0;font-size:12px;color:var(--muted)}.work-company-picker select{min-width:0;flex:1;margin:0;font-size:14px;padding:11px 13px;width:100%}.work-company-meta{display:flex;flex-wrap:wrap;gap:8px 16px;padding-left:40px;margin-top:9px;color:var(--muted);font-size:12px}.work-company-actions{justify-content:flex-end;gap:8px}.work-company-actions button{font-size:12px;padding:10px 13px;white-space:nowrap}.work-experience-list{grid-column:1/-1;border-top:1px solid var(--line);padding-top:12px;margin:0}.work-experience-list>summary{font-size:12px;color:var(--muted);font-weight:400;cursor:pointer}.work-experience-list>div{max-height:300px;overflow:auto}.work-experience-row{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:14px 0 0}.work-experience-row b{font-size:13px}.work-experience-row small{display:block;font-size:12px;color:var(--muted);margin-top:4px}.work-experience-row button{font-size:11px;padding:5px 10px}.work-stat-strip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid var(--line);border-radius:14px;background:var(--paper,#fff);margin-bottom:28px;padding:18px 0}.work-stat-strip>div{padding:0 22px;border-right:1px solid var(--line);display:flex;flex-direction:column;gap:7px}.work-stat-strip>div:last-child{border:0}.work-stat-strip small{color:var(--muted);font-size:12px}.work-stat-strip strong{font:600 26px/1.2 system-ui,-apple-system,sans-serif;font-variant-numeric:tabular-nums}.work-recent>h2{font-size:17px;margin:0 0 16px}.work-shell .work-search{padding:10px 12px}.work-shell .empty{padding:30px;font-size:13px}.work-shell .work-note{margin-bottom:12px}
@media(max-width:900px){.work-heading{margin:16px 0 20px}.work-company-panel{gap:14px;padding:16px}.work-company-picker label{align-items:flex-start;flex-direction:column;gap:6px}.work-company-meta{padding-left:0}.work-company-actions{align-self:end;padding-bottom:1px}.work-heading h1{font-size:29px}}
@media(max-width:600px){.work-company-panel{grid-template-columns:minmax(0,1fr)}.work-company-actions{justify-content:flex-start}.work-heading{align-items:flex-start}.work-heading h1 span{display:block;font-size:13px;margin-top:7px}.work-heading>.actions button{font-size:12px;padding:10px 13px}.work-stat-strip{grid-template-columns:repeat(2,minmax(0,1fr));padding:0;gap:0}.work-stat-strip>div{padding:14px 18px;border-bottom:1px solid var(--line)}.work-stat-strip>div:nth-child(even){border-right:0}.work-stat-strip>div:nth-child(n+3){border-bottom:0}.work-experience-row b{overflow-wrap:anywhere}}

dialog:has(#workNoteForm){width:min(940px,calc(100vw - 40px))!important;max-width:940px!important;max-height:calc(100dvh - 40px)!important;padding:26px 32px 0!important;overflow:hidden!important;border-radius:20px}
.work-editor-heading{padding:0 52px 18px 0}.work-editor-heading .eyebrow{font-size:10px;letter-spacing:2px;color:var(--muted)}.work-editor-heading h2{font-size:21px;margin:4px 0 0!important;padding:0!important}.work-editor{display:flex;flex-direction:column;height:min(660px,calc(100dvh - 150px));min-height:0}.work-editor-settings{flex:none;margin:0!important;border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:12px 0}.work-editor-settings>summary{font-size:12px;font-weight:500;cursor:pointer}.work-editor-settings>summary small{font-size:11px;font-weight:400;margin-left:14px;color:var(--muted);overflow-wrap:anywhere}.work-editor-meta{display:grid;grid-template-columns:1.2fr 1fr .8fr 1fr;gap:14px;padding-top:6px;max-height:180px;overflow:auto}.work-editor-meta label{font-size:11px!important;color:var(--muted);margin:8px 0!important}.work-editor-meta input,.work-editor-meta select{width:100%;font-size:12px!important;padding:8px!important;min-height:38px!important;margin:5px 0 0!important}.work-editor-paper{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;padding:16px 14px 12px;overscroll-behavior:contain}.work-editor .work-editor-title{display:block;margin:0 0 14px!important;flex:none}.work-editor .work-editor-title input{font-size:28px!important;font-weight:650!important;line-height:1.4!important;letter-spacing:-.5px;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;width:100%;padding:10px 0!important;margin:0!important;outline:none}.work-editor .work-editor-title input::placeholder{opacity:.55}.work-editor .work-editor-content{display:flex;flex-direction:column;flex:1;min-height:180px;margin:0!important}.work-editor .work-editor-content textarea{flex:1;min-height:180px!important;width:100%;border:0!important;outline:none;background:transparent!important;box-shadow:none!important;resize:none;font-size:15px!important;line-height:1.95;padding:0!important;margin:0!important}.work-editor-followup{flex:none;margin:18px 0 0!important;border-top:1px solid var(--line);padding-top:12px}.work-editor-followup summary{font-size:12px;font-weight:400;color:var(--muted)}.work-editor-followup summary small{font-size:10px;margin-left:6px}.work-editor-followup label{margin:8px 0 0!important}.work-editor-followup textarea{font-size:13px!important;min-height:70px!important;background:transparent!important}.work-editor-footer{flex:none;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px 0;border-top:1px solid var(--line)}.work-editor-footer p{margin:0!important;font-size:12px;color:var(--muted)}.work-editor-footer button{margin-left:auto;padding:10px 24px;font-size:13px}.work-editor-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}@media(max-width:650px){dialog:has(#workNoteForm){width:calc(100vw - 16px)!important;padding:18px 18px 0!important;max-height:calc(100dvh - 16px)!important;border-radius:16px}.work-editor{height:calc(100dvh - 120px)}.work-editor-heading{padding-bottom:14px}.work-editor-meta{grid-template-columns:1fr 1fr;gap:4px 12px;max-height:240px}.work-editor-meta input,.work-editor-meta select{font-size:16px!important;min-height:44px!important}.work-editor-paper{padding:12px 2px}.work-editor .work-editor-title input{font-size:24px!important}.work-editor .work-editor-content textarea{font-size:16px!important}.work-editor-settings>summary small{display:block;margin:6px 0 0 14px}.work-editor-footer{padding-bottom:max(14px,env(safe-area-inset-bottom))}}

.work-entrances,.work-customer-columns {
 display:grid;
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:12px;
}
.work-entrances {margin-top:16px}
.work-entrance,.work-customer-row {
 width:100%;
 min-width:0;
 display:grid;
 grid-template-columns:auto minmax(0,1fr) auto;
 align-items:center;
 gap:12px;
 text-align:left;
 padding:14px 16px;
 min-height:54px;
}
.work-entrance > span:first-child {color:var(--accent,var(--ink));font-size:18px}
.work-entrance > span:last-child,.work-customer-head span:not(.tag) {color:var(--muted)}
.work-customer-search {margin-bottom:14px}
.work-inquiry-search{display:flex;gap:8px;align-items:center}
.work-filter-row .work-inquiry-search{margin:0;min-width:0;flex:1}
.work-inquiry-search input{min-width:0;flex:1}
.work-inquiry-search button{flex:none}
.work-match-count{margin:0 0 12px;font-size:14px}
.work-customer-search input {width:100%;max-width:540px}
.work-customer-list {display:grid;gap:8px}
.work-customer-row {grid-template-columns:minmax(0,1fr) auto;margin:0;overflow-wrap:anywhere}
.work-customer-row > span:last-child {text-align:right}
.work-inquiry-inbox {margin-bottom:18px}
.work-inbox-list {display:grid;gap:6px;margin-top:12px}
.work-inbox-row {align-items:center;flex-wrap:wrap;gap:10px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;transition:background .15s,border-color .15s}
.work-inbox-row:hover {background:var(--bg,#f8f9fb);border-color:color-mix(in srgb,var(--ink,#222) 18%,transparent)}
.work-inbox-row > div:first-child {flex:1 1 220px;min-width:0}
.work-inbox-row b {display:block;font-size:14px;overflow-wrap:anywhere}
.work-inbox-row small {display:block;color:var(--muted);font-size:12px;margin-top:4px;overflow-wrap:anywhere}
.work-inbox-open {flex:1 1 220px;min-width:0;text-align:left;border:0!important;background:transparent!important;padding:2px 4px;box-shadow:none!important}
.work-inbox-open:hover b {color:var(--accent,var(--ink))}
.work-eyebrow {display:inline-block;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin-bottom:4px}
.work-meta-pills {display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.work-meta-pills span {display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;font-size:12px;color:var(--muted);background:var(--bg,#f5f6f8);border:1px solid var(--line)}
.work-meta-pills a {color:inherit;text-decoration:none}
.work-meta-pills a:hover {text-decoration:underline;color:var(--ink)}
.work-mail-page-head {display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:14px;padding-bottom:16px;border-bottom:1px solid var(--line)}
.work-mail-page-head h2 {margin:2px 0 0;font-size:20px;line-height:1.35}
.work-mail-columns {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;margin-top:16px}
.work-mail-pane {min-width:0;display:flex;flex-direction:column}
.work-pane-head {display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}
.work-pane-head h3 {margin:0;font-size:13px;font-weight:600;color:var(--muted);letter-spacing:.04em}
.work-ghost-btn {font-size:12px;padding:4px 10px;border-radius:7px;border:1px solid var(--line);background:transparent;color:var(--muted);cursor:pointer;transition:background .15s,color .15s}
.work-ghost-btn:hover {background:var(--bg,#f3f4f6);color:var(--ink)}
.work-mail-card {background:var(--bg,#f9fafb);border:1px solid var(--line);border-radius:12px;overflow:hidden;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.work-mail-headers {margin:0;padding:12px 16px;background:color-mix(in srgb,var(--card,#fff) 75%,var(--bg,#f5f6f8));border-bottom:1px solid var(--line);display:grid;gap:6px;font-size:12.5px}
.work-mail-headers > div {display:grid;grid-template-columns:72px minmax(0,1fr);gap:10px;align-items:baseline}
.work-mail-headers dt {color:var(--muted);font-weight:600;font-size:11.5px;text-transform:uppercase;letter-spacing:.03em}
.work-mail-headers dd {margin:0;color:var(--ink);overflow-wrap:anywhere;line-height:1.5}
.work-mail-body {padding:16px 18px;max-height:58dvh;overflow:auto;font:13.5px/1.8 system-ui,-apple-system,'PingFang SC',sans-serif;color:var(--ink)}
.work-mail-p {margin:0 0 12px;overflow-wrap:anywhere}
.work-mail-p:last-child {margin-bottom:0}
.work-mail-p a,.work-mail-headers dd a {color:var(--accent,#2563eb);text-decoration:none}
.work-mail-p a:hover,.work-mail-headers dd a:hover {text-decoration:underline}
.work-mail-sig {margin-top:16px;padding-top:12px;border-top:1px dashed var(--line);color:var(--muted);font-size:12.5px;line-height:1.7}
.work-mail-sig + .work-mail-sig {margin-top:8px;padding-top:0;border-top:0}
.work-mail-quote {margin-top:16px;border-top:1px solid var(--line);padding-top:10px}
.work-mail-quote > summary {cursor:pointer;display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--muted);padding:4px 10px;border-radius:999px;background:var(--card,#fff);border:1px solid var(--line);list-style:none}
.work-mail-quote > summary:hover {color:var(--ink)}
.work-mail-quote-body {margin-top:10px;padding:12px 14px;border-left:3px solid var(--line);background:color-mix(in srgb,var(--card,#fff) 60%,transparent);color:var(--muted);font-size:12.5px;line-height:1.7;border-radius:0 8px 8px 0}
.work-fact-grid {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:16px}
.work-fact-card {background:var(--bg,#f8f9fb);border:1px solid var(--line);border-radius:12px;padding:12px 14px;min-width:0}
.work-fact-label {display:block;font-size:11px;font-weight:600;letter-spacing:.06em;color:var(--muted);margin-bottom:6px}
.work-fact-val {font-size:13px;line-height:1.6;color:var(--ink);overflow-wrap:anywhere}
.work-detail-panel {background:var(--bg,#fafbfc);border:1px solid var(--line);border-radius:12px;padding:16px 18px!important;border-top:1px solid var(--line)!important}
.work-detail-panel h3 {font-size:13px;font-weight:600;color:var(--muted);letter-spacing:.04em;margin:0 0 12px!important}
.work-bg-stack {display:grid;gap:10px}
.work-bg-block {padding:10px 12px;border-radius:9px;background:var(--card,#fff);border:1px solid var(--line)}
.work-bg-block.is-fact {border-left:3px solid #2f855a}
.work-bg-block.is-claim {border-left:3px solid #3182ce}
.work-bg-label {display:inline-block;font-size:11px;font-weight:600;color:var(--muted);margin-bottom:5px}
.work-bg-block p {margin:0;font-size:13.5px;line-height:1.7;overflow-wrap:anywhere}
.work-next-step {margin:0;font-size:14px;line-height:1.75;color:var(--ink);white-space:pre-wrap}
.work-followup-pill {display:inline-flex;align-items:center;margin-top:12px;padding:4px 10px;border-radius:999px;font-size:12px;background:var(--card,#fff);border:1px solid var(--line);color:var(--muted)}
.work-comm-card {margin-top:12px;padding:0!important;overflow:hidden;border-radius:14px}
.work-comm-card > summary {display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;cursor:pointer;list-style:none;transition:background .15s}
.work-comm-card > summary:hover {background:var(--bg,#f8f9fb)}
.work-comm-summary {display:flex;align-items:center;gap:10px;min-width:0;flex:1}
.work-comm-summary b {font-size:14.5px;line-height:1.4;overflow-wrap:anywhere}
.work-comm-date {flex:none;font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums}
.work-kind-pill {flex:none;font-size:11px;font-weight:600;padding:3px 9px;border-radius:999px}
.work-kind-pill.is-in {background:#e0edff;color:#1d4ed8}
.work-kind-pill.is-out {background:#dcfce7;color:#15803d}
.work-comm-body {padding:0 18px 16px;border-top:1px solid var(--line);display:grid;gap:12px}
.work-comm-digest {margin-top:14px;padding:12px 14px;border-radius:10px;background:var(--bg,#f8f9fb);border:1px solid var(--line)}
.work-comm-digest p {margin:2px 0 0;font-size:13.5px;line-height:1.75;overflow-wrap:anywhere}
.work-raw-mail {border:1px solid var(--line);border-radius:12px;background:var(--card,#fff);overflow:hidden}
.work-raw-mail > summary {display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;cursor:pointer;font-size:13px;font-weight:600;color:var(--ink);background:var(--bg,#f8f9fb);list-style:none}
.work-raw-mail > summary:hover {background:color-mix(in srgb,var(--bg,#f8f9fb) 70%,var(--line))}
.work-raw-mail .work-mail-card {border:0;border-radius:0;box-shadow:none;border-top:1px solid var(--line)}
.work-comm-actions {padding-top:4px}
.work-stage-badge {display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap}
.work-stage-badge.st-new {background:#e0f2fe;color:#0369a1}
.work-stage-badge.st-replied {background:#ede9fe;color:#6d28d9}
.work-stage-badge.st-follow {background:#ccfbf1;color:#0f766e}
.work-stage-badge.st-sample {background:#fef3c7;color:#b45309}
.work-stage-badge.st-quote {background:#ffedd5;color:#c2410c}
.work-stage-badge.st-won {background:#dcfce7;color:#15803d}
.work-stage-badge.st-paused {background:#f1f5f9;color:#475569}
.work-seg-dot.st-new {background:#0284c7}
.work-seg-dot.st-replied {background:#7c3aed}
.work-seg-dot.st-follow {background:#0d9488}
.work-seg-dot.st-sample {background:#d97706}
.work-seg-dot.st-quote {background:#ea580c}
.work-seg-dot.st-won {background:#16a34a}
.work-seg-dot.st-paused {background:#64748b}
.work-trigger-banner {display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin:0 0 14px;padding:10px 14px;font-size:12.5px;border-radius:12px}
.work-trigger-dot {width:8px;height:8px;border-radius:50%;background:#16a34a;flex:none;box-shadow:0 0 0 3px rgba(22,163,74,.16)}
.work-trigger-dot.is-warn {background:#d97706;box-shadow:0 0 0 3px rgba(217,119,6,.18)}
.work-trigger-banner > span {flex:1 1 240px;min-width:0;color:var(--muted)}
.work-trigger-banner button {font-size:12px;padding:5px 10px;border-radius:8px}
.work-customer-table-wrap {padding:0;overflow:auto;border-radius:14px;box-shadow:0 1px 3px rgba(15,23,42,.04)}
.work-customer-table {width:100%;border-collapse:separate;border-spacing:0;font-size:13px;min-width:980px}
.work-customer-table th,.work-customer-table td {text-align:left;vertical-align:top;padding:13px 14px;border-bottom:1px solid var(--line)}
.work-customer-table thead th {position:sticky;top:0;z-index:2;font-size:11.5px;letter-spacing:.03em;color:var(--muted);font-weight:600;white-space:nowrap;background:var(--bg,#f8f9fb)}
.work-customer-table tbody tr {cursor:pointer;transition:background .12s}
.work-customer-table tbody tr:hover td {background:var(--accent-soft,#f4f7ff)}
.work-customer-table tbody tr:last-child td {border-bottom:0}
.work-customer-table td b {display:block;font-size:13.5px;line-height:1.4}
.work-customer-table td small {display:block;font-size:11.5px;color:var(--muted);margin-top:4px;white-space:nowrap}
.work-inquiry-table {table-layout:fixed;width:100%;min-width:860px}
.work-inquiry-table th,.work-inquiry-table td {padding:12px 10px;overflow-wrap:anywhere;vertical-align:middle;overflow:hidden}
.work-chip-row {display:flex;flex-wrap:wrap;gap:5px;min-width:0;max-width:100%;overflow:hidden}
.work-inquiry-table .work-model-chip {display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;vertical-align:middle}
.work-inquiry-table .work-col-nowrap {overflow:hidden;text-overflow:ellipsis;max-width:100%}
.work-model-chip.is-muted {background:var(--bg,#f3f4f6);color:var(--muted);font-weight:500}
.work-compact-val {font-size:13px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
.work-customs-tag {display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:500;white-space:nowrap}
.work-customs-tag.is-ok {background:#ecfdf5;color:#15803d}
.work-vol-tag {display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:600;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.work-vol-tag.is-vol-high {background:#ecfdf5;color:#15803d}
.work-vol-tag.is-vol-low {background:#fffbeb;color:#b45309}
.work-vol-tag.is-vol-muted {background:var(--bg,#f3f4f6);color:var(--muted)}
.work-customs-tag.is-muted {background:var(--bg,#f3f4f6);color:var(--muted)}
.work-followup-list {display:grid;gap:10px;max-height:52vh;overflow:auto;padding-right:2px}
.work-followup-row {display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--bg,#f8f9fb)}
.work-followup-main {min-width:0;flex:1;display:grid;gap:4px}
.work-followup-name {border:0!important;background:transparent!important;box-shadow:none!important;padding:0!important;text-align:left;font-size:14px;font-weight:700;color:var(--ink);cursor:pointer}
.work-followup-name:hover {color:var(--accent,#2563eb);text-decoration:underline}
.work-followup-sub {display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--muted)}
.work-followup-subj {font-size:12.5px;color:var(--ink);overflow-wrap:anywhere;line-height:1.5}
.work-followup-stage {display:flex;align-items:center;gap:5px;flex:none;padding-top:2px}
.work-inquiry-table .work-col-company,.work-inquiry-table .work-col-contact,.work-inquiry-table .work-cell-email {min-width:0;max-width:none}
.work-col-company {min-width:190px;max-width:240px}
.work-col-nowrap {white-space:nowrap}
.work-col-contact {min-width:110px;max-width:160px}
.work-col-stage {white-space:nowrap}
.work-date-line {font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.work-col-act {padding:11px 14px 11px 4px!important;text-align:center!important;vertical-align:middle!important}
.work-row-more-btn {padding:4px 8px!important;min-width:0;line-height:1.2}
.work-cell-email {word-break:break-all;min-width:155px;max-width:200px;color:var(--muted);font-size:12.5px}
.work-clamp-3 {white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.58;font-size:12.5px}
.work-row-clamp {display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;line-height:1.45;font-size:12.5px}
.work-profile-clean {padding:26px 30px!important;border-radius:16px}
.work-profile-clean h2 {margin:0;font-size:22px;letter-spacing:-.02em;line-height:1.3}
.work-meta-line {margin-top:6px;font-size:13.5px;color:var(--muted);line-height:1.6;overflow-wrap:anywhere}
.work-meta-line a {color:var(--ink);text-decoration:none;border-bottom:1px solid var(--line)}
.work-meta-line a:hover {color:var(--accent,#2563eb);border-color:var(--accent,#2563eb)}
.work-dot-sep {margin:0 8px;opacity:.45}
.work-kv-table {width:100%;border-collapse:separate;border-spacing:0;margin-top:18px;border:1px solid var(--line);border-radius:12px;overflow:hidden;table-layout:fixed}
.work-kv-table tr:not(:last-child) th,.work-kv-table tr:not(:last-child) td {border-bottom:1px solid var(--line)}
.work-kv-table th {width:112px;padding:12px 16px;text-align:left;vertical-align:top;font-size:12.5px;font-weight:600;color:var(--muted);background:var(--bg,#f8f9fb);border-right:1px solid var(--line);white-space:normal;word-break:break-word;overflow-wrap:anywhere;line-height:1.55}
.work-kv-table td {padding:12px 16px;vertical-align:top;font-size:13.5px;line-height:1.75;color:var(--ink);overflow-wrap:anywhere}
.work-model-list {list-style:none;margin:0;padding:0;display:grid;gap:8px}
.work-model-list li {display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px;align-items:baseline;font-size:13.5px;line-height:1.65}
.work-model-chip {display:inline-flex;align-items:center;padding:2px 9px;border-radius:6px;background:var(--accent-soft,#eff6ff);color:var(--accent,#1d4ed8);font-weight:600;font-size:12px;white-space:nowrap}
.work-model-note {color:var(--ink);font-size:13.5px;min-width:0}
.work-cell-models {color:var(--ink);font-weight:500}
.work-bg-fold {margin-top:18px;padding-top:14px;border-top:1px solid var(--line)}
.work-bg-fold > summary {display:flex;align-items:center;gap:12px;cursor:pointer;list-style:none;font-size:13px;color:var(--muted)}
.work-bg-fold > summary::-webkit-details-marker {display:none}
.work-bg-fold > summary::after {content:'展开 ▾';margin-left:auto;font-size:12px;color:var(--muted);flex:none}
.work-bg-fold[open] > summary::after {content:'收起 ▴'}
.work-bg-preview {flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:13px}
.work-bg-fold[open] .work-bg-preview {display:none}
.work-bg-fold-body {margin-top:14px}
.work-mail-fold {border-top:1px solid var(--line);padding-top:12px}
.work-mail-fold > summary {display:inline-flex;align-items:center;gap:6px;cursor:pointer;list-style:none;font-size:13px;font-weight:500;color:var(--accent,#2563eb);padding:4px 0}
.work-mail-fold > summary::-webkit-details-marker {display:none}
.work-mail-fold > summary::before {content:'▸';font-size:11px;transition:transform .15s}
.work-mail-fold[open] > summary::before {transform:rotate(90deg)}
.work-mail-fold .work-mail-box {border-top:0;padding-top:10px}
.work-more-menu {position:relative;display:inline-block;margin-inline-start:auto}
.work-more-menu > summary {list-style:none;cursor:pointer;padding:8px 13px;border-radius:10px;border:1px solid var(--line);background:var(--card,#fff);font-size:13.5px;font-weight:500;color:var(--ink)}
.work-more-menu > summary::-webkit-details-marker {display:none}
.work-more-pop {position:absolute;right:0;top:calc(100% + 6px);min-width:168px;width:max-content;max-width:calc(100vw - 36px);max-height:60dvh;overflow-y:auto;background:var(--card,#fff);border:1px solid var(--line);border-radius:12px;box-shadow:0 10px 28px rgba(15,23,42,.12);padding:6px;display:grid;gap:2px;z-index:20}
.work-more-pop button {width:100%;text-align:left;border:0!important;background:transparent!important;box-shadow:none!important;padding:8px 10px!important;border-radius:8px!important;font-size:13px;color:var(--ink)}
.work-more-pop button:hover {background:var(--bg,#f3f4f6)!important}
.work-sec-label {margin:0 0 10px!important;font-size:12px;font-weight:600;color:var(--muted);letter-spacing:.05em}
.work-prose {margin:0;font-size:14px;line-height:1.8;color:var(--ink);white-space:pre-wrap;overflow-wrap:anywhere}
.work-bg-item {margin-bottom:14px}
.work-bg-item:last-child {margin-bottom:0}
.work-bg-tag {display:inline-block;font-size:11.5px;font-weight:600;padding:2px 8px;border-radius:6px;margin-bottom:6px;background:var(--bg,#f3f4f6);color:var(--muted)}
.work-bg-item.is-fact .work-bg-tag {background:#ecfdf5;color:#15803d}
.work-bg-item.is-claim .work-bg-tag {background:#eff6ff;color:#1d4ed8}
.work-followup-line {margin-top:12px;font-size:13px;color:var(--muted)}
.work-comm-clean {margin-top:14px;padding:0!important;border-radius:16px;overflow:hidden}
.work-comm-clean > summary {display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 22px;cursor:pointer;list-style:none;transition:background .15s}
.work-comm-clean > summary:hover {background:var(--bg,#f9fafb)}
.work-comm-content {padding:16px 22px 18px;border-top:1px solid var(--line);display:grid;gap:14px}
.work-comm-lead {font-size:13.5px;line-height:1.75;color:var(--muted)}
.work-comm-questions {padding:2px 0 2px 14px;border-left:2.5px solid var(--accent,#2563eb)}
.work-comm-questions ol {margin:6px 0 0;padding-left:18px;display:grid;gap:6px;font-size:13.5px;line-height:1.7;color:var(--ink)}
.work-mail-box {border-top:1px solid var(--line);padding-top:14px}
.work-mail-bar {display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px}
.work-mail-bar-title {font-size:12px;font-weight:600;color:var(--muted)}
.work-mail-box[data-mail-mode="zh"] .work-mail-pane-body.is-orig {display:none}
.work-mail-box[data-mail-mode="orig"] .work-mail-pane-body.is-zh {display:none}
.work-mail-box[data-mail-mode="both"] .work-mail-panes {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}
.work-mail-box[data-mail-mode="both"] .work-mail-pane-body.is-orig {padding-left:20px;border-left:1px solid var(--line)}
.work-mail-pane-body {min-width:0}
.work-mail-meta {display:flex;flex-wrap:wrap;gap:6px 18px;font-size:12.5px;color:var(--muted);padding-bottom:12px;margin-bottom:14px;border-bottom:1px solid var(--line)}
.work-mail-meta b {color:var(--ink);font-weight:600}
.work-mail-prose {font:14px/1.85 system-ui,-apple-system,'PingFang SC',sans-serif;color:var(--ink)}
.work-reply-refine {display:flex;align-items:center;gap:8px;margin-top:12px;padding:5px 6px 5px 14px;border:1px solid var(--line);border-radius:11px;background:var(--bg,#f8fafc)}
.work-reply-refine:focus-within {border-color:var(--accent,#2563eb);background:var(--card,#fff);box-shadow:0 0 0 3px rgba(37,99,235,.08)}
.work-reply-refine input {flex:1;min-width:0;border:0!important;background:transparent!important;padding:6px 0!important;margin:0!important;font-size:13.5px;color:var(--ink);outline:none;box-shadow:none!important}
.work-refine-btn {flex:none;border:0!important;border-radius:8px!important;padding:7px 14px!important;background:var(--ink,#111827)!important;color:#fff!important;font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap}
.work-refine-btn:hover {opacity:.88}
.work-refine-btn:disabled {opacity:.55;cursor:wait}
.work-status-strip {display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:2px 2px 12px;font-size:12.5px;color:var(--muted)}
.work-status-strip > span {flex:1 1 200px;min-width:0}
.work-link-btn {border:0!important;background:transparent!important;padding:2px 4px!important;font-size:12.5px;color:var(--muted);box-shadow:none!important;cursor:pointer}
.work-link-btn:hover {color:var(--ink);text-decoration:underline}
@media(max-width:860px){.work-profile-clean{padding:20px 18px!important}.work-kv-table th{width:88px;padding:10px 10px}.work-kv-table td{padding:10px 12px}.work-mail-box[data-mail-mode="both"] .work-mail-panes{grid-template-columns:minmax(0,1fr)}.work-mail-box[data-mail-mode="both"] .work-mail-pane-body.is-orig{padding-left:0;border-left:0;padding-top:14px;border-top:1px solid var(--line)}}
.work-filter-bar {display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;margin:0 0 14px;border-radius:12px}
.work-filter-select {width:auto;min-width:138px;padding:6px 10px;font-size:13px;font-weight:500;border-radius:9px;border:1px solid var(--line);background:var(--bg,#f5f6f8);cursor:pointer}
.work-seg-group {display:inline-flex;align-items:center;gap:2px;padding:3px;background:var(--bg,#f5f6f8);border-radius:9px;border:1px solid var(--line)}
.work-seg-btn {display:inline-flex;align-items:center;gap:5px;border:0;background:transparent;padding:4px 10px;border-radius:7px;font-size:12.5px;font-weight:500;color:var(--muted);white-space:nowrap;cursor:pointer}
.work-seg-btn:hover {color:var(--ink)}
.work-seg-btn.is-active {background:var(--card,#fff);color:var(--ink);font-weight:600;box-shadow:0 1px 2px rgba(15,23,42,.08)}
.work-seg-dot {width:6px;height:6px;border-radius:50%;flex:none}
.work-seg-dot.d-已合作 {background:#16a34a}
.work-seg-dot.d-跟进中 {background:#2563eb}
.work-seg-dot.d-待开发 {background:#e11d48}
.work-editable-cell {cursor:text;border-radius:6px;transition:background .12s,box-shadow .12s}
.work-editable-cell:hover {background:rgba(37,99,235,.06);box-shadow:inset 0 0 0 1px rgba(37,99,235,.18)}
.work-inline-input,.work-inline-textarea,.work-inline-select {width:100%;padding:4px 7px;font-size:12.5px;line-height:1.45;border:1.5px solid var(--accent,#2563eb);border-radius:6px;background:var(--card,#fff);color:var(--ink);box-shadow:0 0 0 3px rgba(37,99,235,.12)}
.work-inline-textarea {min-height:64px;resize:vertical}
.work-odm-toolbar,.work-odm-regions {display:flex;flex-wrap:wrap;gap:7px;margin-bottom:12px}
.work-odm-pill,.work-odm-badge {display:inline-flex;align-items:center;padding:4px 11px;border-radius:999px;font-size:12px;font-weight:600;border:1px solid transparent;white-space:nowrap;cursor:pointer}
.work-odm-pill.st-all {background:var(--bg,#f3f4f6)!important;color:var(--ink,#222)!important;border-color:var(--line)!important}
.work-odm-pill.is-active {box-shadow:0 0 0 2px var(--ink,#222);outline:none}
.work-odm-pill:focus {outline:none}
.work-odm-pill:focus-visible {box-shadow:0 0 0 2px var(--accent,#2563eb)}
.st-已合作 {background:#dcfce7!important;color:#166534!important;border-color:#bbf7d0!important}
.st-跟进中 {background:#dbeafe!important;color:#1e40af!important;border-color:#bfdbfe!important}
.st-待开发 {background:#ffe4e6!important;color:#9f1239!important;border-color:#fecdd3!important}
.work-odm-region {font-size:15px;font-weight:700;margin:24px 0 10px;padding-left:10px;border-left:3px solid var(--accent,#2563eb);display:flex;align-items:center;gap:8px}
.work-odm-region small {font-size:11.5px;font-weight:600;padding:2px 8px;border-radius:999px;background:var(--bg,#f3f4f6);color:var(--muted)}
.work-odm-table {table-layout:fixed;width:100%;min-width:1060px;font-size:12.5px}
.work-odm-table th,.work-odm-table td {padding:9px 8px;overflow-wrap:anywhere}
.work-odm-table td b {font-size:12.5px}
.work-odm-table .work-clamp-3 {max-width:none;font-size:12px;line-height:1.5}
.work-note-full {white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6;font-size:12px;color:var(--ink)}
.work-odm-table .work-odm-badge {padding:2px 8px;font-size:11.5px}
.work-odm-table .work-odm-act {padding:9px 16px 9px 4px;text-align:center;vertical-align:middle}
.work-odm-table .work-odm-act .work-ghost-btn {padding:4px 9px;min-width:30px;line-height:1.2}
.work-odm-contact {word-break:break-all;font-size:11.5px;color:var(--muted)}
@media(max-width:860px){.work-fact-grid{grid-template-columns:minmax(0,1fr)}.work-mail-columns{grid-template-columns:minmax(0,1fr)}}
.work-company-cards {display:grid;gap:12px;margin-top:12px}
.work-company-card {display:flex;align-items:center;gap:12px;padding:10px 14px;margin:0}
.work-company-enter {flex:1;min-width:0;display:flex;align-items:center;justify-content:space-between;gap:12px;border:0!important;background:transparent!important;text-align:left;padding:8px 4px;box-shadow:none!important}
.work-company-enter b {display:block;font-size:16px}
.work-company-enter small {display:block;font-size:12px;color:var(--muted);margin-top:4px;overflow-wrap:anywhere}
.work-company-arrow {flex:none;font-size:13px;color:var(--accent,var(--muted))}
.work-company-edit-btn {flex:none;font-size:12px;padding:7px 11px}
@media(max-width:600px){.work-company-card{flex-wrap:wrap}.work-company-edit-btn{width:100%}}
.work-customer-row small {display:block;color:var(--muted);margin-top:5px}
.work-customer-row small:empty {display:none}
.work-customer-head {display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:10px}
.work-customer-profile h2,.work-customer-history h2 {margin:0}
.work-customer-profile,.work-customer-history {overflow-wrap:anywhere}
.work-customer-columns {margin-top:16px}
.work-customer-columns > div {min-width:0;border-top:1px solid var(--line);padding-top:12px}
.work-customer-columns h3 {margin:0}
.work-customer-history {margin-top:24px}
.work-customer-history > .work-note {margin-top:10px}
.work-sec-head {display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.work-sec-head .work-sec-label {margin:0}
dialog:has(.work-dd-modal) {width:min(980px,calc(100vw - 32px))!important;max-width:980px!important;max-height:calc(100dvh - 36px)!important}
.work-dd-modal {display:flex;flex-direction:column;gap:12px}
.work-dd-head h2 {margin:4px 0 0;font-size:21px}
.work-dd-skill-banner {display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:11px 14px;border-radius:10px;background:var(--accent-soft,rgba(37,99,235,.08));border:1px solid rgba(37,99,235,.2);font-size:12.5px;line-height:1.6}
.work-dd-skill-banner code {padding:1px 6px;border-radius:5px;background:var(--card,#fff);font-size:12px}
.work-dd-skill-banner span {color:var(--muted);flex:1 1 100%}
.work-dd-launcher {padding:14px 16px;border-radius:12px;border:1px solid var(--line);background:var(--bg,#f8f9fb);display:grid;gap:12px}
.work-dd-inputs {display:grid;grid-template-columns:1.4fr 1fr;gap:10px}
.work-dd-inputs label {font-size:12px;color:var(--muted);margin:0}
.work-dd-inputs input {margin-top:4px;width:100%}
.work-dd-link-groups {display:grid;gap:10px}
.work-dd-link-group b {display:block;font-size:12px;color:var(--muted);margin-bottom:6px}
.work-dd-chips {display:flex;flex-wrap:wrap;gap:6px}
.work-dd-chip {display:inline-flex;align-items:center;padding:5px 10px;border-radius:999px;font-size:12px;text-decoration:none;color:var(--ink);background:var(--card,#fff);border:1px solid var(--line);transition:border-color .12s,background .12s}
.work-dd-chip:hover {border-color:var(--accent,#2563eb);background:rgba(37,99,235,.06);color:var(--accent,#2563eb)}
.work-dd-grid {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.work-dd-card {padding:14px 16px;border-radius:12px;border:1px solid var(--line);background:var(--card,#fff)}
.work-dd-card h4 {margin:0 0 8px;font-size:13.5px;color:var(--ink)}
.work-dd-card ul {margin:0;padding-left:18px;display:grid;gap:6px;font-size:12.5px;line-height:1.65;color:var(--muted)}
@media(max-width:720px){.work-dd-inputs,.work-dd-grid{grid-template-columns:minmax(0,1fr)}}
.work-mc-grid {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.work-mc-card {cursor:pointer;display:flex;flex-direction:column;gap:12px;margin:0;padding:20px 22px!important;border-radius:16px;transition:transform .14s,border-color .14s,box-shadow .14s}
.work-mc-card:hover {transform:translateY(-2px);border-color:var(--green,#2563eb);box-shadow:0 8px 22px rgba(15,23,42,.06)}
.work-mc-head {display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.work-mc-head h3 {margin:0;font-size:18px;line-height:1.35}
.work-mc-head small {display:block;margin-top:4px;font-size:12.5px}
.work-mc-badges {display:flex;align-items:center;gap:6px;flex-wrap:wrap;flex:none}
.work-mc-role {display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap}
.work-mc-role.mc-lead {background:#dbeafe;color:#1d4ed8}
.work-mc-role.mc-shadow {background:#fef3c7;color:#b45309}
.work-mc-role.mc-assist {background:#ede9fe;color:#6d28d9}
.work-seg-dot.mc-lead {background:#2563eb}
.work-seg-dot.mc-shadow {background:#d97706}
.work-seg-dot.mc-assist {background:#7c3aed}
.work-mc-note {font-size:12.5px;line-height:1.6;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:8px 12px}
.work-mc-kv {margin:0;display:grid;gap:8px;font-size:13px}
.work-mc-kv > div {display:grid;grid-template-columns:64px minmax(0,1fr);gap:10px;align-items:baseline}
.work-mc-kv dt {color:var(--muted);font-size:12px;font-weight:600}
.work-mc-kv dd {margin:0;color:var(--ink);line-height:1.6;overflow-wrap:anywhere;white-space:pre-line}
.work-mc-foot {margin-top:auto;padding-top:12px;border-top:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px;color:var(--muted)}
.work-mc-arrow {flex:none;color:var(--green,#2563eb);font-weight:500}
.work-ev-filter {flex-wrap:wrap}
.work-ev-meta {display:flex;align-items:center;gap:10px;flex:none;font-size:12px;color:var(--muted)}
.work-ev-summary,.work-ev-atts,.work-ev-emails {display:grid;gap:8px}
.work-att-list {display:flex;flex-wrap:wrap;gap:8px}
.work-att-wrap {display:inline-flex;align-items:stretch;border-radius:9px;border:1px solid var(--line);background:var(--bg,#f8f9fb);overflow:hidden;transition:border-color .14s}
.work-att-wrap:hover {border-color:var(--green,#2563eb)}
.work-att-chip {display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border:0;background:transparent;color:var(--ink);text-decoration:none;font-size:12.5px;cursor:pointer;font-family:inherit}
.work-att-chip:hover {background:var(--accent-soft,#eef2ff);color:var(--green,#2563eb)}
.work-att-chip.work-att-edit {border:1px solid var(--line);border-radius:9px;background:var(--bg,#f8f9fb);cursor:default}
.work-att-rm {border:0;background:transparent;color:var(--muted);cursor:pointer;font-size:15px;padding:0 2px;line-height:1}
.work-att-rm:hover {color:#dc2626}
.work-att-dl {display:inline-flex;align-items:center;padding:0 8px;border-left:1px solid var(--line);color:var(--muted);text-decoration:none;font-size:12px}
.work-att-dl:hover {background:var(--accent-soft,#eef2ff);color:var(--green,#2563eb)}
.work-att-chip b {font-weight:500;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.work-att-chip small {color:var(--muted);font-size:11px;font-variant-numeric:tabular-nums}
.work-att-field {display:grid;gap:8px;padding:10px 12px;border:1px dashed var(--line);border-radius:10px;background:var(--bg,#f9fafb)}
#modal.work-preview-modal {position:relative;width:min(1040px,94vw);max-width:94vw;max-height:90vh;padding:22px 24px 20px;border-radius:18px;overflow:hidden;box-shadow:0 28px 80px -24px rgba(15,23,42,.34)}
#modal.work-preview-modal[open] {display:flex;flex-direction:column}
#modal.work-preview-modal > button[aria-label="关闭"] {float:none!important;position:absolute;top:18px;right:18px;z-index:5;width:34px;height:34px;padding:0;margin:0;display:grid;place-items:center;border-radius:10px;border:1px solid var(--line);background:var(--paper,#fff);color:var(--muted);font-size:18px;line-height:1;transition:background .14s,color .14s,border-color .14s}
#modal.work-preview-modal > button[aria-label="关闭"]:hover {background:var(--accent-soft,#f3f4f6);color:var(--ink);border-color:var(--green)}
.work-preview-head {flex:none;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 48px 14px 0;border-bottom:1px solid var(--line);margin-bottom:14px}
.work-preview-head h2 {margin:0;padding:0!important;font-size:18px;font-weight:700;letter-spacing:-.015em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.work-preview-head .actions {flex:none;display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:flex-end}
.work-preview-head a.button {display:inline-flex;align-items:center;justify-content:center;padding:7px 13px;border-radius:9px;text-decoration:none;font-size:12.5px;font-weight:500;border:1px solid var(--line);background:var(--paper,#fff);color:var(--ink);transition:border-color .14s,background .14s}
.work-preview-head a.button:hover {border-color:var(--green);background:var(--accent-soft)}
.work-preview-head a.button.primary,.work-cat-doc-foot a.button.primary {border-color:var(--green,#456e58);background:var(--green,#456e58);color:#fff}
.work-preview-head a.button.primary:hover,.work-cat-doc-foot a.button.primary:hover {background:var(--accent-hover,var(--green));border-color:var(--accent-hover,var(--green));color:#fff}
.work-preview-head.work-cat-hero-head {flex-direction:column;align-items:stretch;gap:14px;padding:0 0 14px;margin-bottom:16px}
.work-cat-hero-top {display:flex;align-items:center;gap:14px;min-width:0;padding-right:48px}
.work-cat-hero-meta {min-width:0;flex:1}
.work-cat-hero-title-row {display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.work-cat-hero-title-row h2 {font-size:20px;line-height:1.25}
.work-cat-cat-badge {display:inline-flex;align-items:center;padding:2px 9px;border-radius:999px;background:var(--accent-soft);color:var(--green);font-size:11.5px;font-weight:600}
.work-cat-feat-badge {display:inline-flex;align-items:center;padding:2px 8px;border-radius:6px;background:var(--bg,#f5f6f8);border:1px solid var(--line);color:var(--muted);font-size:11px;font-weight:500}
.work-cat-hero-sub {margin:4px 0 0;font-size:13px;color:var(--muted);line-height:1.45;overflow-wrap:anywhere}
.work-cat-hero-bar {display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-top:10px;border-top:1px dashed var(--line)}
.work-cat-bar-group {display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.work-cat-act {height:32px;padding:0 12px!important;border-radius:9px!important;font-size:12.5px!important;font-weight:500;display:inline-flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap}
.work-cat-kpi-grid {display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin-bottom:16px}
.work-cat-kpi {padding:11px 14px;border:1px solid var(--line);border-radius:12px;background:var(--bg,#f9fafb);display:flex;flex-direction:column;gap:4px;min-width:0}
.work-cat-kpi span {font-size:11px;font-weight:600;color:var(--muted);letter-spacing:.02em}
.work-cat-kpi strong {font-size:13.5px;font-weight:600;color:var(--ink);line-height:1.45;overflow-wrap:anywhere}
.work-cat-kpi.is-muted strong {color:var(--muted);font-weight:400;font-size:12.5px}
.work-cat-specs-wrap {margin-top:4px}
.work-cat-specs-head {display:flex;align-items:center;justify-content:space-between;margin:0 0 12px}
.work-cat-specs-head h3 {margin:0;font-size:14.5px;font-weight:700;color:var(--ink)}
.work-preview-body {flex:1 1 auto;min-height:200px;overflow:auto;border:1px solid var(--line);border-radius:12px;background:var(--paper,#fff)}
.work-pdf-frame {width:100%;height:72vh;border:0;display:block;background:#f3f4f6}
.work-img-wrap {display:flex;justify-content:center;align-items:center;padding:16px;background:#f3f4f6;min-height:300px}
.work-img-wrap img {max-width:100%;max-height:70vh;object-fit:contain;border-radius:6px}
.work-xlsx-tabs {display:flex;flex-wrap:wrap;gap:6px;padding:8px 10px;border-bottom:1px solid var(--line);background:var(--bg,#f8f9fb);position:sticky;top:0;z-index:2}
.work-xlsx-tab {padding:4px 10px;border-radius:7px;border:1px solid var(--line);background:var(--paper,#fff);color:var(--ink);font-size:12px;cursor:pointer}
.work-xlsx-tab.is-active {background:var(--green,#2563eb);color:#fff;border-color:var(--green,#2563eb)}
.work-xlsx-pane {overflow:auto;max-height:66vh}
.work-xlsx-table {width:max-content;min-width:100%;border-collapse:collapse;font-size:12.5px}
.work-xlsx-table th,.work-xlsx-table td {border:1px solid var(--line);padding:5px 9px;text-align:left;vertical-align:top;max-width:340px;overflow-wrap:anywhere;white-space:pre-wrap}
.work-xlsx-table th {background:var(--bg,#f3f4f6);font-weight:600;position:sticky;top:0;z-index:1}
.work-xlsx-rn {background:var(--bg,#f8f9fb);color:var(--muted);text-align:center!important;width:36px;font-variant-numeric:tabular-nums}
.work-docx-body {padding:20px 24px;line-height:1.75;font-size:14px}
.work-docx-body p {margin:0 0 10px}
.work-docx-tbl-wrap {overflow:auto;margin:12px 0}
.work-zip-list {padding:14px}
.work-text-preview {margin:0;padding:16px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere}
.work-preview-fallback {padding:36px 24px;text-align:center;line-height:1.7}
.work-cat-filters {display:grid;gap:12px;padding:16px 18px;margin-bottom:14px}
.work-cat-grid {display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.work-cat-field {display:grid;gap:4px;margin:0}
.work-cat-field > span {font-size:11px;font-weight:600;color:var(--muted);padding-left:2px;letter-spacing:.02em}
.work-cat-sel {width:100%;height:34px;padding:0 26px 0 10px;border-radius:9px;border:1px solid var(--line);background:var(--paper,#fff);color:var(--ink);font-size:12.5px;cursor:pointer;margin:0;transition:border-color .14s,background .14s}
.work-cat-sel:hover {border-color:var(--green,#456e58)}
.work-cat-sel.is-selected {border-color:var(--green,#456e58);background:var(--accent-soft,#eef4f0);font-weight:600}
.work-cat-feats {display:flex;flex-wrap:wrap;gap:7px;align-items:center;padding-top:2px}
.work-cat-feats-label {font-size:11.5px;font-weight:600;color:var(--muted);margin-right:2px}
.work-cat-pill {display:inline-flex;align-items:center;height:29px;padding:0 11px;border-radius:999px;border:1px solid var(--line);background:var(--paper,#fff);color:var(--ink);font-size:12px;font-weight:500;cursor:pointer;transition:all .14s}
.work-cat-pill:hover {border-color:var(--green,#456e58);color:var(--green,#456e58)}
.work-cat-pill.is-active {background:var(--green,#456e58);border-color:var(--green,#456e58);color:#fff}
.work-cat-reset {margin-left:auto;border:0;background:transparent;color:#b45309;font-size:12px;font-weight:500;cursor:pointer;padding:4px 8px;border-radius:6px}
.work-cat-reset:hover {background:rgba(180,83,9,.08)}
.work-cat-meta-bar {display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;font-size:12px;padding-top:6px;border-top:1px solid var(--line)}
.work-cat-table {table-layout:fixed;width:100%;min-width:960px;font-size:12.5px}
.work-cat-table th,.work-cat-table td {padding:10px 8px;vertical-align:top;overflow-wrap:anywhere}
.work-cat-row {cursor:pointer}
.work-cat-row:hover td {background:var(--accent-soft,#f8fafc)}
.work-cat-prod {display:flex;gap:10px;align-items:flex-start}
.work-cat-thumb {width:44px;height:44px;border-radius:8px;border:1px solid var(--line);background:#fff;flex:none;padding:2px;display:inline-flex;align-items:center;justify-content:center;overflow:hidden;box-sizing:border-box}
.work-cat-thumb-lg {width:62px;height:62px;border-radius:12px;border:1px solid var(--line);background:#fff;flex:none;padding:5px;display:inline-flex;align-items:center;justify-content:center;overflow:hidden;box-sizing:border-box;box-shadow:0 2px 8px rgba(15,23,42,.05)}
.work-cat-thumb-box img {width:100%;height:100%;object-fit:contain;display:block}
.work-cat-thumb-box.is-zoomable {cursor:zoom-in;transition:border-color .14s,transform .14s,box-shadow .14s}
.work-cat-thumb-box.is-zoomable:hover {border-color:var(--green,#456e58);box-shadow:0 2px 8px rgba(15,23,42,.12);transform:scale(1.04)}
.work-cat-thumb-empty {background:var(--bg,#f8fafc);border-style:dashed}
.work-cat-img-stage {flex:1 1 auto;display:flex;justify-content:center;align-items:center;min-height:260px;overflow:auto;padding:24px;border:1px solid var(--line);border-radius:12px;background:repeating-conic-gradient(#f8fafc 0% 25%,#ffffff 0% 50%) 50%/20px 20px}
.work-cat-img-stage img {max-width:100%;max-height:68vh;object-fit:contain;cursor:zoom-in;border-radius:6px;transition:width .15s ease}
.work-cat-img-stage img.is-zoomed {cursor:zoom-out;align-self:flex-start}
.work-cat-doc-foot {margin-top:18px;padding:14px 16px;border:1px solid var(--line);border-radius:12px;background:var(--bg,#f8fafc);display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
.work-cat-doc-foot b {display:block;font-size:13.5px;color:var(--ink)}
.work-cat-doc-foot small {display:block;font-size:12px;color:var(--muted);margin-top:3px}
.work-cat-doc-foot a.button {display:inline-flex;align-items:center;padding:8px 14px;border-radius:9px;text-decoration:none;font-size:12.5px;font-weight:500;border:1px solid var(--line);background:var(--paper,#fff);color:var(--ink)}
.work-cat-note-box {margin-bottom:18px;padding:14px 16px;border:1px solid var(--line);border-left:3px solid var(--green);border-radius:12px;background:var(--bg,#fafaf9)}
.work-cat-note-head {display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:9px;flex-wrap:wrap}
.work-cat-note-head b {font-size:13px;font-weight:700;color:var(--ink)}
.work-cat-note-save {height:30px;padding:0 12px!important;border-radius:8px!important;font-size:12px!important}
.work-cat-note-status {font-size:12px;color:#15803d;font-weight:500}
.work-cat-note-box textarea {width:100%;margin:0;padding:9px 11px;border:1px solid var(--line);border-radius:9px;background:var(--paper,#fff);font-size:13px;line-height:1.55;resize:vertical;box-sizing:border-box;min-height:66px}
.work-cat-note-box textarea:focus {border-color:var(--green)}
.work-cat-note-chip {display:inline-block;max-width:100%;margin-top:5px;padding:2px 8px;border:1px solid #e7d9b8;border-radius:6px;background:#fffbeb;color:#92400e;font-size:11.5px;line-height:1.45;text-align:left;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.work-cat-note-chip:hover {background:#fef3c7;border-color:#d97706}
.work-ghost-btn.has-note {border-color:#d97706;background:#fffbeb;color:#92400e;font-weight:600}
.work-cat-chip-quick {display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:9px;font-size:11.5px;color:var(--muted)}
.work-cat-chip-quick button {font-size:11.5px;padding:3px 9px;border-radius:999px;background:var(--paper,#fff)}
.work-cat-subfeats {padding-top:8px;border-top:1px dashed var(--line)}
.work-cat-pill.is-sub {border-color:#cbd5e1;background:#f8fafc}
.work-cat-pill.is-sub.is-active {background:#0f766e;border-color:#0f766e;color:#fff}
.work-cat-spec-chips {display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}
.work-cat-spec-chip {display:inline-block;padding:1px 6px;border-radius:5px;background:#f1f5f9;border:1px solid #e2e8f0;color:#334155;font-size:11px;line-height:1.45}
.work-owner-pill {display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:600;white-space:nowrap}
.work-owner-pill.own-louie {background:#eef2ff;color:#4338ca}
.work-owner-pill.own-michael {background:#ecfdf5;color:#047857}
.work-owner-pill.own-daniel {background:#fffbeb;color:#b45309}
.work-owner-pills {display:flex;flex-wrap:wrap;gap:3px}
.work-owner-pop {display:grid;gap:6px;padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:var(--paper,#fff);box-shadow:0 4px 12px rgba(15,23,42,.1);min-width:96px}
.work-owner-pop-list {display:grid;gap:4px}
.work-owner-pop-list label {display:flex;align-items:center;gap:5px;font-size:12px;margin:0;cursor:pointer;white-space:nowrap}
.work-owner-pop-list input {width:14px;height:14px;margin:0}
.work-owner-pop-foot button {width:100%;padding:3px 8px;font-size:11.5px}
.work-owner-field > span {display:block;font-size:12px;color:var(--muted);margin-bottom:6px}
.work-owner-checks {display:flex;flex-wrap:wrap;gap:8px;padding:7px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg,#f8f9fb)}
.work-owner-checks label {display:inline-flex;align-items:center;gap:5px;margin:0;font-size:13px;cursor:pointer}
.work-owner-checks input {width:15px;height:15px;margin:0}
.work-file-row {display:flex;align-items:center;justify-content:space-between;gap:20px}
.work-file-info {flex:1 1 auto;min-width:0}
.work-file-title {display:block;font-size:14.5px;line-height:1.45;word-break:break-word;overflow-wrap:anywhere}
.work-file-meta {display:block;margin-top:4px;font-size:12px;color:var(--muted);line-height:1.5;word-break:break-word;overflow-wrap:anywhere}
.work-file-note {margin:6px 0 0;font-size:12.5px;color:var(--muted);line-height:1.5}
.work-file-actions {flex:0 0 auto;display:flex;flex-wrap:nowrap;align-items:center;justify-content:flex-end;gap:8px;margin:0}
.work-file-actions button {white-space:nowrap;flex:none}
.work-trash .row > div {flex:1 1 auto;min-width:0}
.work-trash .row > button {flex:0 0 auto;white-space:nowrap}
@media(max-width:680px){.work-file-row{flex-direction:column;align-items:stretch;gap:10px}.work-file-actions{justify-content:flex-start;flex-wrap:wrap}}
.work-cat-prod small {display:inline-block;margin-left:6px;padding:1px 6px;border-radius:999px;background:var(--bg,#f3f4f6);color:var(--muted);font-size:11px}
.work-cat-sub {font-size:11.5px;color:var(--muted);margin-top:3px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.work-cat-mem {white-space:pre-line;line-height:1.45;font-size:12px}
.work-cat-tags {display:flex;flex-wrap:wrap;gap:4px;margin-top:5px}
.work-cat-tags .work-model-chip {font-size:10.5px;padding:1px 6px}
.work-cat-detail-body {flex:1 1 auto;min-height:0;overflow:auto;padding-right:6px}
.work-cat-detail-body .work-kv-table {margin-top:6px;width:100%;box-sizing:border-box;border-radius:10px;overflow:hidden}
.work-cat-detail-body .work-kv-table th {width:210px;padding:9px 14px;font-size:12.5px;font-weight:600;color:var(--muted);background:var(--bg,#f8f9fb);white-space:normal;word-break:break-word;overflow-wrap:anywhere;line-height:1.5}
.work-cat-detail-body .work-kv-table td {padding:9px 14px;font-size:13px;line-height:1.6;white-space:normal;word-break:break-word;overflow-wrap:anywhere}
@media(max-width:680px){#modal.work-preview-modal{width:calc(100vw - 20px);max-width:calc(100vw - 20px);padding:16px 16px 14px}#modal.work-preview-modal>button[aria-label="关闭"]{top:14px;right:14px}.work-cat-kpi-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.work-cat-detail-body .work-kv-table th{width:38%;padding:8px 10px}.work-cat-detail-body .work-kv-table td{padding:8px 10px}}
.work-cat-sec {margin-bottom:14px}
.work-cat-sec h4 {margin:0 0 8px;font-size:13px;font-weight:700;color:var(--green,#2563eb);padding-left:9px;border-left:3px solid var(--green,#2563eb)}
.work-cat-cmp-h {display:grid;gap:4px;justify-items:start}
.work-cat-cmp-h img {width:44px;height:44px;object-fit:contain;background:#fff;border-radius:6px;border:1px solid var(--line);padding:2px}
.work-cat-cmp-h small {font-weight:400;color:var(--muted);font-size:11px}
.work-cat-cmp tr.is-diff td {background:#fffbeb}
.work-sub-mail {border:1px solid var(--line);border-radius:11px;background:var(--bg,#f9fafb);overflow:hidden}
.work-sub-mail > summary {display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;cursor:pointer;list-style:none;font-size:13px}
.work-sub-mail > summary:hover {background:rgba(15,23,42,.03)}
.work-sub-mail-body {padding:12px 14px 14px;border-top:1px solid var(--line);background:var(--paper,#fff);display:grid;gap:10px}
.work-sub-mail-from {font-size:12px;color:var(--muted)}
.work-kind-pill.is-mid {background:#fef3c7;color:#b45309}
@media(max-width:860px){.work-mc-grid{grid-template-columns:minmax(0,1fr)}}
.work-save-pill {position:fixed;right:20px;bottom:20px;z-index:40;display:inline-flex;align-items:center;gap:7px;padding:7px 13px;border-radius:999px;font-size:12.5px;font-weight:500;background:var(--ink,#222);color:#fff;box-shadow:0 6px 20px rgba(15,23,42,.18);pointer-events:none;transition:opacity .2s}
.work-save-pill.is-saved {background:#15803d}
.work-save-dot {width:7px;height:7px;border-radius:50%;background:#fde047;display:inline-block;animation:workPulse 1s ease-in-out infinite}
@keyframes workPulse {0%,100%{opacity:.4;transform:scale(.85)}50%{opacity:1;transform:scale(1.1)}}
@media(max-width:560px){
 .work-customer-columns {grid-template-columns:minmax(0,1fr)}
 .work-entrance,.work-customer-row {padding:12px;gap:8px}
}
`;document.head.append(css);window.LouieWorkReady=true;
if(typeof location!=='undefined'){
 const query=new URLSearchParams(location.search);
 let aiMode=query.get('ai'),aiDate=query.get('date');
 if(!aiMode)try{
  const pending=JSON.parse(sessionStorage.getItem('louie-ai-after-login')||'null');
  if(pending){aiMode=pending.ai;aiDate=pending.date;}
 }catch{}
 const onOpen={meeting:window.workWeeklyMeeting,translate:window.workTranslate,tools:window.workAiTools};
 if(Object.hasOwn(onOpen,aiMode)){
  let tries=0;
  const timer=setInterval(()=>{
   if(owner()&&window.LouieAccessReady){
    clearInterval(timer);
    try{
     sessionStorage.removeItem('louie-ai-after-login');
     const url=new URL(location.href);
     url.searchParams.delete('ai');url.searchParams.delete('date');
     history.replaceState(history.state,'',url);
    }catch{}
    onOpen[aiMode](aiDate);
   }else if(++tries>=100)clearInterval(timer);
  },200);
 }
}
})();
