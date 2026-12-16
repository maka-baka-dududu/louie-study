/* Private personal log; no records are embedded in the deployed source. */
(function(){
const projectId='selfdiscipline',editable=()=>window.LouieAccessRole==='edit'&&window.LouiePrivatePage===true,entries=()=>db.personal.disciplineEntries||[];
let queue=Promise.resolve();
const validDate=date=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date+'T12:00:00Z'))&&new Date(date+'T12:00:00Z').toISOString().slice(0,10)===date;
function validEntry(e){return e&&typeof e.id==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(e.id)&&validDate(e.date)&&Number.isInteger(e.count)&&e.count>=1&&e.count<=99&&typeof e.note==='string'&&e.note.length<=1000&&['discomfort','lifeImpact'].every(k=>e[k]===undefined||['unknown','yes','no'].includes(e[k]))}
const previousValid=validData;validData=function(d){const items=d.personal?.disciplineEntries;return previousValid(d)&&(items===undefined||Array.isArray(items)&&items.length<=5000&&new Set(items.map(e=>e?.id)).size===items.length&&items.every(validEntry))};
const previousNav=projectNavItems;projectNavItems=function(){return navigationProject===projectId?['track']:previousNav()};
const previousLabel=projectNavLabel;projectNavLabel=function(key){return navigationProject===projectId&&key==='track'?'自慰记录':previousLabel(key)};
const previousView=trackView;trackView=function(){return personalTrackId===projectId?view():previousView()};
const dayNumber=date=>Date.parse(date+'T00:00:00Z')/86400000;
function intervalData(){const dates=[...new Set(entries().filter(e=>validEntry(e)&&e.date<=today()).map(e=>e.date))].sort(),gaps=dates.slice(1).map((date,i)=>({date,previous:dates[i],days:dayNumber(date)-dayNumber(dates[i])}));return {dates,gaps,current:dates.length?Math.max(0,dayNumber(today())-dayNumber(dates.at(-1))):null,average:gaps.length?gaps.reduce((sum,g)=>sum+g.days,0)/gaps.length:null,longest:gaps.length?Math.max(...gaps.map(g=>g.days)):null}}
function intervalChart(){
 const {dates,gaps,current,average,longest}=intervalData();
 const format=n=>n===null?'—':Number.isInteger(n)?n:n.toFixed(1);
 const todayDate=today();
 const end=dayNumber(todayDate);
 let graph='<div class="empty">记录一次后，就能看到距今天的天数。</div>';
 if(dates.length){
  const start=Math.max(dayNumber(dates[0]),end-29);
  const points=gaps.filter(g=>dayNumber(g.date)>=start);
  const width=Math.max(360,100+(end-start+1)*43),height=230;
  const left=36,right=34,top=34,baseline=186;
  const step=Math.max(1,Math.ceil(Math.max(current,...points.map(g=>g.days))/4));
  const maximum=step*4;
  const x=day=>left+(day-start+.5)/(end-start+1)*(width-left-right);
  const y=days=>baseline-(baseline-top)*days/maximum;
  const path=points.map(g=>`${x(dayNumber(g.date))},${y(g.days)}`).join(' ');
  const now=x(end),lastDay=dayNumber(dates.at(-1));
  const grid=Array.from({length:5},(_,i)=>{
   const value=i*step,yy=y(value);
   return `<line x1="${left}" x2="${width-right}" y1="${yy}" y2="${yy}" class="discipline-gridline"/><text x="${left-7}" y="${yy+4}" text-anchor="end">${value}</text>`;
  }).join('');
  const ticks=Array.from({length:end-start+1},(_,i)=>{
   const day=start+i,xx=x(day),date=new Date(day*86400000).toISOString().slice(0,10);
   return `<line x1="${xx}" x2="${xx}" y1="${baseline}" y2="${baseline+5}" class="discipline-date-tick"/><text x="${xx}" y="${baseline+19}" text-anchor="middle"${day===end?' class="discipline-today-label"':''}><title>${date}</title>${date.slice(5).replace('-','/')}</text>`;
  }).join('');
  const history=points.map(g=>`<circle cx="${x(dayNumber(g.date))}" cy="${y(g.days)}" r="4" fill="#b6c2ee" stroke="#14161d" stroke-width="2" tabindex="0" role="img" aria-label="${g.previous} 至 ${g.date}，间隔 ${g.days} 天"><title>${g.previous} → ${g.date}：${g.days} 天</title></circle>`).join('');
  const lastPoint=points.at(-1);
  const lastX=lastPoint?x(dayNumber(lastPoint.date)):now;
  const running=current>0&&lastPoint?`<line x1="${lastX}" y1="${y(lastPoint.days)}" x2="${now}" y2="${y(current)}" class="discipline-running-line"/>`:'';
  const curveCoords=[...points.map(g=>[x(dayNumber(g.date)),y(g.days)]),...(current>0&&lastPoint?[[now,y(current)]]:[])];
  const area=curveCoords.length>1?`<polygon points="${curveCoords[0][0]},${baseline} ${curveCoords.map(([px,py])=>`${px},${py}`).join(' ')} ${curveCoords.at(-1)[0]},${baseline}" fill="url(#disciplineAreaGrad)"/>`:'';
  const defs=`<defs><linearGradient id="disciplineCurrentGrad" gradientUnits="userSpaceOnUse" x1="${lastX}" y1="0" x2="${now}" y2="0"><stop offset="0%" stop-color="#b6c2ee"/><stop offset="100%" stop-color="#97cbb9"/></linearGradient><linearGradient id="disciplineAreaGrad" gradientUnits="userSpaceOnUse" x1="0" y1="${top}" x2="0" y2="${baseline}"><stop offset="0%" stop-color="#b6c2ee" stop-opacity=".14"/><stop offset="100%" stop-color="#97cbb9" stop-opacity="0"/></linearGradient></defs>`;
  graph=`<div class="discipline-chart-scroll" dir="rtl" tabindex="0" aria-label="每日日期，可横向滚动查看"><svg dir="ltr" style="width:${width}px" viewBox="0 0 ${width} ${height}" role="img" aria-label="记录间隔趋势，今天 ${todayDate}，距上次记录 ${current} 天">
   ${defs}${grid}<text x="${left}" y="18">天</text>
   ${area}${points.length>1?`<polyline points="${path}" fill="none" stroke="#b6c2ee" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`:''}
   ${running}<line x1="${now}" x2="${now}" y1="${y(current)}" y2="${baseline}" class="discipline-today-guide"/>${history}
   <circle cx="${now}" cy="${y(current)}" r="8" fill="#97cbb9" fill-opacity=".16"/>
   <circle cx="${now}" cy="${y(current)}" r="4.5" class="discipline-today-dot"/>
   <text x="${now}" y="${y(current)-13}" text-anchor="middle" class="discipline-today-label">${current} 天</text>
   ${ticks}<text x="${now}" y="${baseline+35}" text-anchor="middle" class="discipline-today-label">今天</text>
  </svg></div>`;
 }
 return `<section class="card discipline-trend"><div class="discipline-trend-heading"><h2>间隔趋势</h2><small>最近 30 天</small></div><div class="discipline-gap-stats"><div><small>距上次记录</small><strong>${format(current)}<em>天</em></strong></div><div><small>历史平均间隔</small><strong>${format(average)}<em>天</em></strong></div><div><small>历史最长间隔</small><strong>${format(longest)}<em>天</em></strong></div></div><div class="discipline-chart">${graph}</div><p class="discipline-chart-note">蓝白节点为已完成间隔，末尾绿点为截至今天已持续天数；同日多次按一天记录。</p></section>`;
}
const chartStyle=document.createElement('style');chartStyle.textContent=`.discipline-trend-heading{display:flex;justify-content:space-between;align-items:center;gap:12px}.discipline-trend-heading h2{margin:0}.discipline-trend-heading>small{font-size:11px}.discipline-gap-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin:26px 0 18px}.discipline-gap-stats>div{border-right:1px solid #292c37}.discipline-gap-stats>div:last-child{border:0}.discipline-gap-stats small{font-size:12px}.discipline-gap-stats strong{display:block;font:600 30px/1.4 system-ui,sans-serif;font-variant-numeric:tabular-nums;margin-top:8px}.discipline-gap-stats em{font-size:12px;font-style:normal;font-weight:400;margin-left:7px;color:#8a8f9e}.discipline-trend{min-width:0}.discipline-chart-scroll{overflow-x:auto;max-width:100%;scrollbar-width:thin}.discipline-chart svg{direction:ltr;display:block;max-width:none;height:230px;margin-inline:auto}.discipline-date-tick{stroke:#525b76}.discipline-today-guide{stroke:rgba(151,203,185,.32);stroke-width:1}.discipline-running-line{stroke:url(#disciplineCurrentGrad);stroke-width:2;stroke-linecap:round}.discipline-today-dot{fill:#97cbb9;stroke:#14161d;stroke-width:2}.discipline-chart .discipline-today-label{fill:#b8e2d3;font-weight:650}.discipline-chart text{fill:#8a8f9e;font:11px system-ui,sans-serif}.discipline-gridline{stroke:#292c37;stroke-dasharray:4 5}.discipline-chart circle:focus{outline:2px solid #eeeff4;outline-offset:3px}.discipline-chart-note{font-size:11px!important;color:#8a8f9e!important;margin:12px 0 0!important}@media(max-width:600px){.discipline-gap-stats{gap:10px;margin:20px 0}.discipline-gap-stats small{font-size:10px}.discipline-gap-stats strong{font-size:24px}.discipline-gap-stats em{margin-left:4px}.discipline-trend-heading>small{font-size:10px}}`;document.head.append(chartStyle);
let reviewBusy=false,reviewError='',reviewSequence=0;
function healthSummary(){const {dates,gaps,current,average,longest}=intervalData(),cut=days=>new Date((dayNumber(today())+1-days)*86400000).toISOString().slice(0,10),recent=entries().filter(e=>e.date<=today()&&e.date>=cut(30)),latest=entries().filter(e=>e.date<=today()).slice().sort((a,b)=>b.date.localeCompare(a.date)),latestDay=latest[0]?.date,reported=key=>{const rows=latest.filter(e=>e.date===latestDay);return rows.some(e=>e[key]==='yes')?'yes':rows.length&&rows.every(e=>e[key]==='no')?'no':'unknown'};return {count7:recent.filter(e=>e.date>=cut(7)).reduce((n,e)=>n+e.count,0),count30:recent.reduce((n,e)=>n+e.count,0),recordedDays30:new Set(recent.map(e=>e.date)).size,intervalSamples:gaps.length,averageGap:average===null?null:Math.round(average*10)/10,longestGap:longest,sinceLast:current,discomfort:reported('discomfort'),lifeImpact:reported('lifeImpact')}}
function reviewCard(){const stored=db.personal.privateSpace?.disciplineReview,result=entries().length&&stored?.fingerprint===JSON.stringify(healthSummary())?stored:null;return `<section class="card discipline-review"><div class="discipline-trend-heading"><h2>记录简评</h2><small>DeepSeek · 更新后自动生成</small></div><p>${reviewBusy?'正在生成简评…':reviewError?esc(reviewError):result?.text?esc(result.text):'更新记录后生成简评；仅凭次数和间隔不能判断健康与否。'}</p>${!reviewBusy?'<button onclick="refreshDisciplineReview(true)">'+(result?'重新评价':'生成简评')+'</button>':''}<small style="display:block;margin-top:12px">仅发送次数、间隔和所填状态，不发送备注。${result?.createdAt?' · '+esc(result.createdAt.slice(0,10)):''}</small></section>`}
async function savePrivateReview(result){const run=async()=>{if(!editable())return false;if(typeof diskQueue!=='undefined')await diskQueue.catch(()=>{});if(result.fingerprint!==JSON.stringify(healthSummary()))return true;const before=db.personal.privateSpace;db.personal.privateSpace={...(before||{diary:[],attachments:[],goals:[]}),disciplineReview:result};try{const ok=await save();if(!ok)db.personal.privateSpace=before;return ok}catch(e){db.personal.privateSpace=before;throw e}};const job=queue.then(run,run);queue=job.catch(()=>{});return job}
window.refreshDisciplineReview=async function(force=false){if(!editable())return;const summary=healthSummary(),fingerprint=JSON.stringify(summary);if(!entries().length){reviewError='先添加一条记录，再生成简评。';render();return}if(!force&&db.personal.privateSpace?.disciplineReview?.fingerprint===fingerprint)return;const seq=++reviewSequence;reviewBusy=true;reviewError='';render();try{const r=await fetch('/api/private/discipline-review',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({summary}),signal:AbortSignal.timeout(115000)}),body=await r.json();if(!r.ok)throw Error(body.error||'简评暂时不可用，记录已保存。');if(seq!==reviewSequence||!editable()||fingerprint!==JSON.stringify(healthSummary()))return;if(typeof body.text!=='string'||!body.text.trim())throw Error('简评没有返回内容。');if(!await savePrivateReview({text:body.text.slice(0,240),model:'DeepSeek',createdAt:body.createdAt,fingerprint}))throw Error('简评尚未保存，原记录已保留。')}catch(e){if(seq===reviewSequence)reviewError=e.message||'简评暂时不可用，记录已保存。'}finally{if(seq===reviewSequence){reviewBusy=false;if(editable())render()}}};
function view(){if(!editable())return '<section class="card empty">仅个人模式可查看。</section>';const rows=entries().slice().sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id)),sum=days=>entries().filter(e=>e.date>=plusDay(1-days)&&e.date<=today()).reduce((n,e)=>n+e.count,0);return `<div class="pagehead"><h1>自慰记录</h1><button class="primary" onclick="disciplineForm()">＋ 记一次</button></div><div class="grid"><section class="card"><small>最近7天</small><div class="stat">${sum(7)}<small> 次</small></div></section><section class="card"><small>最近30天</small><div class="stat">${sum(30)}<small> 次</small></div></section><section class="card"><small>上次记录</small><div style="font-size:clamp(20px,3vw,32px);font-weight:600;margin-top:14px">${rows[0]?.date||'暂无'}</div></section></div>${intervalChart()}${reviewCard()}<section class="card"><h2>记录</h2>${rows.length?rows.map(e=>`<article class="row"><div><b>${esc(e.date)} · ${e.count}次</b>${e.note?`<p class="session-note">${esc(e.note)}</p>`:''}</div><div class="actions"><button onclick="disciplineForm('${e.id}')">编辑</button><button onclick="removeDisciplineEntry('${e.id}')">删除</button></div></article>`).join(''):'<p class="empty">还没有记录。</p>'}</section>`}
function commit(change){
 if(!editable())return Promise.resolve(false);
 const run=async()=>{
  if(typeof diskQueue!=='undefined')await diskQueue.catch(()=>{});
  if(!editable())return false;
  const write=async()=>{
   const before=db.personal.disciplineEntries,next=structuredClone(before||[]);
   change(next);
   if(!next.every(validEntry)||next.length>5000)throw Error('记录格式异常或已达上限。');
   db.personal.disciplineEntries=next;
   let saved=false;
   try{
    if(typeof persistCandidate==='function'){await persistCandidate(db);saved=true}
    else saved=await save();
    return saved;
   }finally{
    if(!saved){if(before===undefined)delete db.personal.disciplineEntries;else db.personal.disciplineEntries=before}
   }
  };
  try{return await write()}
  catch(error){
   if(error?.status!==409||!window.LouieVault?.refreshUploadBase)throw error;
   await window.LouieVault.refreshUploadBase();
   return await write();
  }
 };
 const job=queue.then(run,run);queue=job.catch(()=>{});return job
}
window.disciplineForm=function(id){if(!editable())return;const old=entries().find(e=>e.id===id);if(id&&!old)return;const e=old||{id:uid(),date:today(),count:1,note:''};show(`<h2>${old?'编辑记录':'记一次'}</h2><form id="disciplineForm"><div class="formgrid"><label>日期<input name="date" type="date" max="${today()}" required value="${esc(e.date)}"></label><label>次数<input name="count" type="number" min="1" max="99" step="1" required value="${e.count}"></label></div><div class="formgrid">${[['discomfort','疼痛或不适'],['lifeImpact','影响生活或感觉难以控制']].map(([key,label])=>`<label>${label}<select name="${key}"><option value="unknown">未填写</option><option value="no" ${e[key]==='no'?'selected':''}>没有</option><option value="yes" ${e[key]==='yes'?'selected':''}>有</option></select></label>`).join('')}</div><label>备注（选填）<textarea name="note" maxlength="1000" placeholder="当时的状态，或者想记下的感受">${esc(e.note)}</textarea></label><p id="disciplineError" role="status"></p><button class="primary">保存记录</button></form>`);let writing=false;document.querySelector('#disciplineForm').onsubmit=async event=>{event.preventDefault();if(writing)return;const fields=new FormData(event.target),next={id:e.id,date:String(fields.get('date')),count:Number(fields.get('count')),note:String(fields.get('note')||'').trim(),discomfort:String(fields.get('discomfort')||'unknown'),lifeImpact:String(fields.get('lifeImpact')||'unknown')};if(!validEntry(next)||next.date>today()){document.querySelector('#disciplineError').textContent='请检查日期和次数。';return}if(!old&&entries().length>=5000){document.querySelector('#disciplineError').textContent='记录已达上限，请先备份整理。';return}writing=true;const button=event.target.querySelector('button');button.disabled=true;try{if(await commit(rows=>{const i=rows.findIndex(x=>x.id===next.id),current=rows[i];if(JSON.stringify(current)===JSON.stringify(next))return;if(old&&JSON.stringify(current)!==JSON.stringify(old))throw Error('这条记录已在其他窗口更新，请保留备注后重新打开记录。');if(i<0)rows.push(next);else rows[i]=next})){closeModal();render();void window.refreshDisciplineReview()}else document.querySelector('#disciplineError').textContent='尚未保存，请重试。'}catch(error){const status=document.querySelector('#disciplineError');if(status)status.textContent=error?.message||'尚未保存，请重试。'}finally{writing=false;button.disabled=false}}};
window.removeDisciplineEntry=async function(id){if(!editable()||!entries().some(e=>e.id===id)||!confirm('删除这条记录？'))return;try{if(await commit(rows=>{const i=rows.findIndex(e=>e.id===id);if(i>=0)rows.splice(i,1)})){render();void window.refreshDisciplineReview()}else toast('删除未保存，请重试。')}catch{toast('删除未保存，请重试。')}};
window.LouieDisciplineView=view;window.LouieDisciplineReady=true;
})();
