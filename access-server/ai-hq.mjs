import {completeTeacher,getAIKey} from './teacher.mjs';

const cleanText=(v,max=4000)=>typeof v==='string'?v.trim().slice(0,max):'';
const safeId=v=>typeof v==='string'&&/^[\w-]{1,64}$/.test(v);
const tokenEncoder=new TextEncoder();
const LOW_RATIO=0.2;
const EXPIRING_MS=7*86400*1000;

export async function verifyAiHqBearer(request,env){
 const secret=typeof env?.AI_HQ_SYNC_TOKEN==='string'?env.AI_HQ_SYNC_TOKEN.trim():'';
 if(secret.length<24)return false;
 const auth=request.headers.get('Authorization')||'';
 if(!auth.startsWith('Bearer '))return false;
 const provided=auth.slice(7).trim();
 if(!provided)return false;
 const a=new Uint8Array(await crypto.subtle.digest('SHA-256',tokenEncoder.encode(provided)));
 const b=new Uint8Array(await crypto.subtle.digest('SHA-256',tokenEncoder.encode(secret)));
 let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];
 return diff===0;
}

export const DEFAULT_ROUTING_POLICY={
 summary:'简单任务优先免费额度，复杂任务才用付费/积分；耗尽自动避让，7天内临期积分优先提醒消纳。',
 simple_task_tier:'free',
 complex_task_tier:'paid',
 low_threshold_ratio:LOW_RATIO,
 expiring_window_days:7
};

export const SAMPLE_QUOTAS_SEED={
 version:1,
 maintained_by:'Muse (eggy)',
 is_sample:true,
 routing_policy:DEFAULT_ROUTING_POLICY,
 updated_at:'2026-12-29T13:50:00+08:00',
 quotas:[
  {employee_id:'muse',name:'Muse',plan:'Free / Coordinator',quota_type:'daily_requests',remaining:null,total:null,reset_at:null,expires_at:null,status:'unknown',updated_at:'2026-12-29T13:50:00+08:00'},
  {employee_id:'codex',name:'Codex',plan:'Plus (Paid)',quota_type:'5h_window',remaining:null,total:null,reset_at:null,expires_at:null,status:'unknown',updated_at:'2026-12-29T13:50:00+08:00'},
  {employee_id:'antigravity',name:'Antigravity',plan:'Google AI Pro (Paid)',quota_type:'weekly',remaining:null,total:null,reset_at:null,expires_at:null,status:'unknown',updated_at:'2026-12-29T13:50:00+08:00'},
  {employee_id:'trae',name:'Trae',plan:'Free',quota_type:'points',remaining:null,total:null,reset_at:null,expires_at:null,status:'unknown',updated_at:'2026-12-29T13:50:00+08:00'},
  {employee_id:'gemini',name:'Gemini 网页版',plan:'Google AI Pro (Paid)',quota_type:'daily_requests',remaining:null,total:null,reset_at:null,expires_at:null,status:'unknown',updated_at:'2026-12-29T13:50:00+08:00'},
  {employee_id:'workbuddy',name:'WorkBuddy',plan:'Free Points',quota_type:'points',remaining:null,total:null,reset_at:null,expires_at:null,status:'unknown',updated_at:'2026-12-29T13:50:00+08:00'},
  {employee_id:'google_media',name:'Google 影像官',plan:'Google AI Pro (Paid)',quota_type:'generation_credits',remaining:null,total:null,reset_at:null,expires_at:null,status:'unknown',updated_at:'2026-12-29T13:50:00+08:00'}
 ]
};

export const SAMPLE_DAILY_SEED={
 version:1,
 maintained_by:'Muse (eggy)',
 is_sample:true,
 date:'2026-12-29',
 run_time:'10:36',
 updated_at:'2026-12-29T13:50:00+08:00',
 summary:'初始占位：等待 Muse (eggy) 推送第一份真实每日巡检数据。已核对基础事实：Trae 每日签到 +50 积分、WorkBuddy 已登录待查、Gemini 网页版为 Google AI Pro。',
 boundaries:['不花钱','不绑卡','不改账号安全设置','不删除已有数据'],
 checkins:[
  {platform:'Trae',action:'每日积分签到',reward:'+50 积分',status:'done',time:null,note:'实际每日签到奖励为 +50 积分（待 eggy 实测数据覆盖）'},
  {platform:'WorkBuddy',action:'账号状态与积分巡检',reward:'已登录，余量待查',status:'pending',time:null,note:'非已耗尽；等待 eggy 实测余量回传'}
 ],
 freebies:[],
 expiring_alerts:[],
 tasks:[
  {employee_id:'muse',name:'Muse',status:'working',current_task:'统筹全员台账并与网站联调每日同步接口',cost_tier:'free',updated_at:'2026-12-29T13:50:00+08:00'},
  {employee_id:'trae',name:'Trae',status:'idle',current_task:'待命 · 优先承接轻量任务（免费积分）',cost_tier:'free',updated_at:'2026-12-29T13:50:00+08:00'},
  {employee_id:'workbuddy',name:'WorkBuddy',status:'unknown',current_task:'已登录 · 剩余积分待查',cost_tier:'free',updated_at:'2026-12-29T13:50:00+08:00'},
  {employee_id:'gemini',name:'Gemini 网页版',status:'idle',current_task:'Google AI Pro · 待命承接复杂调研分析',cost_tier:'paid',updated_at:'2026-12-29T13:50:00+08:00'},
  {employee_id:'antigravity',name:'Antigravity',status:'working',current_task:'个人网站 AI 总部额度与同步接口部署',cost_tier:'paid',updated_at:'2026-12-29T13:50:00+08:00'},
  {employee_id:'codex',name:'Codex',status:'idle',current_task:'待命 · 复杂代码架构任务启用（额度待查）',cost_tier:'paid',updated_at:'2026-12-29T13:50:00+08:00'},
  {employee_id:'google_media',name:'Google 影像官',status:'idle',current_task:'Google AI Pro 生成积分待查 · 待命视觉/视频创作',cost_tier:'paid',updated_at:'2026-12-29T13:50:00+08:00'}
 ],
 history:[]
};

const NAME_TO_ID={
 muse:'muse','muse(eggy)':'muse',eggy:'muse',
 codex:'codex',antigravity:'antigravity',trae:'trae',
 gemini:'gemini','gemini网页版':'gemini','gemini 网页版':'gemini',
 workbuddy:'workbuddy',
 google_media:'google_media','google影像官':'google_media','google 影像官':'google_media',
 flow:'google_media',veo:'google_media',whisk:'google_media',imagen:'google_media'
};

function cleanIso(v){
 if(v===null||v===undefined||v==='')return null;
 if(typeof v!=='string')return null;
 const s=v.trim().slice(0,64);
 const t=Date.parse(s);
 return Number.isFinite(t)?s:null;
}

function cleanNullableNumber(v){
 if(v===null||v===undefined||v==='')return null;
 const n=Number(v);
 if(!Number.isFinite(n)||n<0)return null;
 return Math.min(1e12,Math.round(n*100)/100);
}

function cleanHttpUrl(v){
 if(!v||typeof v!=='string')return null;
 try{
  const u=new URL(v.trim());
  return (u.protocol==='https:'||u.protocol==='http:')?u.href:null;
 }catch{return null}
}

function mapEmployeeId(rawId,name){
 const idClean=cleanText(rawId,64);
 if(safeId(idClean))return idClean;
 const low=cleanText(name,80).toLowerCase();
 const compact=low.replace(/\s+/g,'');
 if(NAME_TO_ID[low])return NAME_TO_ID[low];
 if(NAME_TO_ID[compact])return NAME_TO_ID[compact];
 return low.replace(/[^a-z0-9_-]+/g,'_').replace(/^_+|_+$/g,'').slice(0,48)||'';
}

function deriveQuotaStatus(entry,nowMs=Date.now()){
 const explicit=cleanText(entry.status,24).toLowerCase();
 if(explicit==='unlimited')return 'unlimited';
 if(explicit==='exhausted')return 'exhausted';
 const rem=entry.remaining,tot=entry.total;
 // Respect null / unknown values honestly ("查不到的如实标 null/待查，不编数字")
 if(rem===null||rem===undefined){
  if(entry.expires_at){
   const exp=Date.parse(entry.expires_at);
   if(Number.isFinite(exp)){
    if(exp<=nowMs)return 'exhausted';
    if(exp-nowMs<=EXPIRING_MS)return 'expiring';
   }
  }
  return ['unknown','pending','待查'].includes(explicit)?'unknown':'unknown';
 }
 if(typeof rem==='number'&&rem<=0)return 'exhausted';
 if(entry.expires_at){
  const exp=Date.parse(entry.expires_at);
  if(Number.isFinite(exp)){
   if(exp<=nowMs)return 'exhausted';
   if(exp-nowMs<=EXPIRING_MS)return typeof tot==='number'&&tot>0&&rem/tot<=LOW_RATIO?'low':'expiring';
  }
 }
 if(typeof tot==='number'&&tot>0&&rem/tot<=LOW_RATIO)return 'low';
 if(['active','idle','low','expiring','exhausted','paused','unknown'].includes(explicit))return explicit;
 return 'active';
}

export function isPaidQuota(q){
 const txt=((q?.plan||'')+' '+(q?.quota_type||'')).toLowerCase();
 if(/free|免费|trial/.test(txt)&&!/paid|付费|pro|plus|ultra|max|credit/.test(txt))return false;
 return /paid|付费|pro|plus|ultra|max|credit|积分|vip|team|enterprise/.test(txt);
}

export function normalizeQuotaEntry(raw,nowIsoStr=new Date().toISOString()){
 if(!raw||typeof raw!=='object')return null;
 const name=cleanText(raw.name,80);
 const employee_id=mapEmployeeId(raw.employee_id||raw.employeeId||raw.id,name);
 if(!name&&!employee_id)return null;
 const total=cleanNullableNumber(raw.total);
 const remaining=cleanNullableNumber(raw.remaining);
 const reset_at=cleanIso(raw.reset_at);
 const expires_at=cleanIso(raw.expires_at);
 const updated_at=cleanIso(raw.updated_at)||nowIsoStr;
 const rawStatus=cleanText(raw.status,24).toLowerCase();
 const entry={
  employee_id:employee_id||cleanText(name,48),
  name:name||employee_id,
  plan:cleanText(raw.plan,60)||'待查',
  quota_type:cleanText(raw.quota_type,60)||'requests',
  remaining,
  total,
  reset_at,
  expires_at,
  status:rawStatus==='待查'?'unknown':(rawStatus||(remaining===null?'unknown':'active')),
  updated_at
 };
 entry.status=deriveQuotaStatus(entry);
 return entry;
}

export function normalizeQuotasPayload(raw,existing=null){
 const nowIsoStr=new Date().toISOString();
 const list=Array.isArray(raw?.quotas)?raw.quotas:(Array.isArray(raw)?raw:null);
 if(!list||list.length>40)return null;
 const seen=new Set(),quotas=[];
 for(const item of list){
  const norm=normalizeQuotaEntry(item,nowIsoStr);
  if(!norm)continue;
  const key=(norm.employee_id||norm.name).toLowerCase();
  if(seen.has(key))continue;
  seen.add(key);
  quotas.push(norm);
 }
 if(!quotas.length)return null;
 const updated_at=cleanIso(raw?.updated_at)||quotas.reduce((latest,q)=>q.updated_at>latest?q.updated_at:latest,nowIsoStr);
 const policy=raw?.routing_policy&&typeof raw.routing_policy==='object'
  ?{...DEFAULT_ROUTING_POLICY,summary:cleanText(raw.routing_policy.summary,240)||DEFAULT_ROUTING_POLICY.summary}
  :(existing?.routing_policy||DEFAULT_ROUTING_POLICY);
 return {
  version:1,
  maintained_by:cleanText(raw?.maintained_by,60)||'Muse (eggy)',
  is_sample:raw?.is_sample===true,
  routing_policy:policy,
  updated_at,
  quotas
 };
}

export function normalizeDailyPayload(raw,existing=null){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const nowIsoStr=new Date().toISOString();
 const shanghaiDate=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
 const dateStr=/^\d{4}-\d{2}-\d{2}$/.test(String(raw.date||''))?String(raw.date):shanghaiDate;
 const run_time=cleanText(raw.run_time,16)||'10:36';
 const updated_at=cleanIso(raw.updated_at)||nowIsoStr;
 const summary=cleanText(raw.summary,1600);
 const boundaries=Array.isArray(raw.boundaries)
  ?raw.boundaries.map(x=>cleanText(x,60)).filter(Boolean).slice(0,8)
  :(existing?.boundaries||SAMPLE_DAILY_SEED.boundaries);

 const checkins=Array.isArray(raw.checkins)?raw.checkins.slice(0,30).map(c=>({
  platform:cleanText(c?.platform,60)||'未知平台',
  action:cleanText(c?.action,140),
  reward:cleanText(c?.reward,140),
  status:['done','pending','failed','skipped'].includes(cleanText(c?.status,20).toLowerCase())?cleanText(c.status,20).toLowerCase():'done',
  time:c?.time===null||c?.time===''?null:cleanIso(c?.time),
  note:cleanText(c?.note,240)
 })):[];

 const freebies=Array.isArray(raw.freebies)?raw.freebies.slice(0,30).map(f=>({
  platform:cleanText(f?.platform,60)||'AI 平台',
  title:cleanText(f?.title,140),
  benefit:cleanText(f?.benefit,240),
  url:cleanHttpUrl(f?.url),
  claimed:Boolean(f?.claimed),
  expires_at:cleanIso(f?.expires_at),
  note:cleanText(f?.note,240)
 })).filter(f=>f.title||f.benefit):[];

 const expiring_alerts=Array.isArray(raw.expiring_alerts)?raw.expiring_alerts.slice(0,30).map(a=>({
  employee_id:mapEmployeeId(a?.employee_id||a?.employeeId,a?.name),
  name:cleanText(a?.name,80)||cleanText(a?.employee_id,64),
  plan:cleanText(a?.plan,60),
  remaining:cleanNullableNumber(a?.remaining),
  total:cleanNullableNumber(a?.total),
  expires_at:cleanIso(a?.expires_at),
  note:cleanText(a?.note,240)
 })).filter(a=>a.name):[];

 const validTaskStatus=new Set(['idle','working','unknown','orchestrating','reporting','paused','exhausted']);
 const tasks=Array.isArray(raw.tasks)?raw.tasks.slice(0,24).map(t=>{
  const name=cleanText(t?.name,80);
  const eid=mapEmployeeId(t?.employee_id||t?.employeeId||t?.id,name);
  const st=cleanText(t?.status,24).toLowerCase();
  const progress=typeof t?.progress==='number'?cleanNullableNumber(t.progress):null;
  const tier=cleanText(t?.cost_tier,16).toLowerCase();
  return {
   employee_id:eid||name,
   name:name||eid,
   status:validTaskStatus.has(st)?st:'unknown',
   ...(progress!==null&&progress<=100?{progress}:{}),
   ...(typeof t?.output==='string'?{output:cleanText(t.output,800)}:{}),
   current_task:cleanText(t?.current_task||t?.task,200),
   cost_tier:['free','paid','unknown'].includes(tier)?tier:'unknown',
   updated_at:cleanIso(t?.updated_at)||updated_at
  };
 }).filter(t=>t.employee_id):[];

 // Preserve up to 30 days of recent daily history snapshots
 const prevHistory=Array.isArray(existing?.history)?existing.history:[];
 const history=[];
 if(existing&&!existing.is_sample&&existing.date&&existing.date!==dateStr){
  history.push({
   date:existing.date,
   run_time:existing.run_time||'10:36',
   updated_at:existing.updated_at,
   summary:existing.summary||'',
   checkins:existing.checkins||[],
   freebies:existing.freebies||[],
   expiring_alerts:existing.expiring_alerts||[],
   tasks:existing.tasks||[]
  });
 }
 for(const h of prevHistory){
  if(h?.date&&h.date!==dateStr&&!history.some(x=>x.date===h.date))history.push(h);
 }
 history.sort((a,b)=>String(b.date).localeCompare(String(a.date)));

 return {
  version:1,
  maintained_by:cleanText(raw.maintained_by,60)||'Muse (eggy)',
  is_sample:raw.is_sample===true,
  date:dateStr,
  run_time,
  updated_at,
  summary,
  boundaries,
  checkins,
  freebies,
  expiring_alerts,
  tasks,
  history:history.slice(0,29)
 };
}

async function readQuotasDoc(env,H){
 try{
  const stored=await(await H.stateCall(env,'/ai-hq-quotas-get')).json();
  if(stored&&Array.isArray(stored.quotas)&&stored.quotas.length){
   return {
    ...stored,
    routing_policy:stored.routing_policy||DEFAULT_ROUTING_POLICY,
    quotas:stored.quotas.map(q=>({...q,status:deriveQuotaStatus(q)}))
   };
  }
 }catch{}
 return {
  ...structuredClone(SAMPLE_QUOTAS_SEED),
  quotas:SAMPLE_QUOTAS_SEED.quotas.map(q=>({...q,status:deriveQuotaStatus(q)}))
 };
}

async function readDailyDoc(env,H){
 try{
  const stored=await(await H.stateCall(env,'/ai-hq-daily-get')).json();
  if(stored&&typeof stored==='object'&&stored.date)return stored;
 }catch{}
 return structuredClone(SAMPLE_DAILY_SEED);
}

const REFRESH_PENDING_MS=10*60*1000;

async function readRefreshDoc(env,H){
 try{
  const stored=await(await H.stateCall(env,'/ai-hq-refresh-get')).json();
  if(stored&&typeof stored==='object'&&stored.id&&typeof stored.status==='string')return stored;
 }catch{}
 return null;
}

async function writeRefreshDoc(env,H,value){
 await H.stateCall(env,'/ai-hq-refresh-put',{value});
}

function refreshView(cur,nowMs){
 if(!cur)return {status:'idle',pending:false,age_ms:0};
 const reqMs=Date.parse(cur.requested_at||'');
 return {
  ...cur,
  pending:cur.status==='pending'&&Number.isFinite(reqMs)&&nowMs-reqMs<REFRESH_PENDING_MS,
  age_ms:Number.isFinite(reqMs)?Math.max(0,nowMs-reqMs):0
 };
}

function validCustomProvider(cfg){
 if(!cfg||typeof cfg!=='object')return null;
 const baseUrl=cleanText(cfg.baseUrl,300).replace(/\/+$/,'');
 const apiKey=cleanText(cfg.apiKey,300);
 const model=cleanText(cfg.model,120);
 if(!baseUrl||!apiKey||!model)return null;
 let url;
 try{url=new URL(baseUrl)}catch{return null}
 if(url.protocol!=='https:'||url.username||url.password)return null;
 const host=url.hostname.toLowerCase();
 if(host==='localhost'||host.endsWith('.local')||host.endsWith('.internal')||/^(?:\d{1,3}\.){3}\d{1,3}$/.test(host)||host.includes(':'))return null;
 return {baseUrl:url.origin+url.pathname.replace(/\/+$/,''),apiKey,model};
}

async function runJSONCompletion({env,H,messages,customProvider}){
 const custom=validCustomProvider(customProvider);
 if(custom){
  const endpoint=custom.baseUrl.endsWith('/chat/completions')?custom.baseUrl:custom.baseUrl+'/chat/completions';
  const r=await fetch(endpoint,{
   method:'POST',
   redirect:'manual',
   headers:{Authorization:'Bearer '+custom.apiKey,'Content-Type':'application/json'},
   signal:AbortSignal.timeout(65000),
   body:JSON.stringify({
    model:custom.model,
    messages,
    stream:false,
    response_format:{type:'json_object'},
    max_tokens:4096
   })
  });
  if(!r.ok)throw Object.assign(Error('自定义 AI 接口返回异常（HTTP '+r.status+'），请检查地址、模型与密钥'),{teacherStatus:502});
  const raw=await r.text();
  if(raw.length>2*1024*1024)throw Object.assign(Error('AI 返回内容过长'),{teacherStatus:502});
  let parsed;
  try{parsed=JSON.parse(raw)}catch{throw Object.assign(Error('自定义 AI 返回数据不完整'),{teacherStatus:502})}
  const content=cleanText(parsed?.choices?.[0]?.message?.content,24000).replace(/^```(?:json)?\s*\n?/i,'').replace(/\n?```\s*$/,'');
  let object;
  try{object=JSON.parse(content)}catch{throw Object.assign(Error('自定义 AI 未返回合法 JSON，请重试'),{teacherStatus:502})}
  const answer=cleanText(object?.answer,16000);
  if(!answer)throw Object.assign(Error('自定义 AI 缺少正文内容，请重试'),{teacherStatus:502});
  return {object,answer,provider:custom.model};
 }
 const key=await getAIKey(env,H);
 if(!key)throw Object.assign(Error('请先在个人站「智能问答」配置 DeepSeek 密钥，或在 AI 总部设置自定义接口'),{teacherStatus:400});
 const res=await completeTeacher({key,model:'deepseek-flash',thinking:false,messages});
 return {...res,provider:'DeepSeek'};
}

function sanitizeRoster(raw){
 if(!Array.isArray(raw)||!raw.length||raw.length>16)return [];
 const out=[],seen=new Set();
 for(const emp of raw){
  if(!emp||!safeId(emp.id)||seen.has(emp.id))continue;
  seen.add(emp.id);
  out.push({
   id:emp.id,
   name:cleanText(emp.name,60)||emp.id,
   role:cleanText(emp.role,80),
   specialty:cleanText(emp.specialty,300),
   platform:cleanText(emp.platform,80),
   status:cleanText(emp.status,24)||'idle',
   isCoordinator:!!emp.isCoordinator
  });
 }
 return out;
}

export async function aiHqRoute(request,env,identity,path,H){
 if(identity.role!=='edit')return H.fail('仅个人模式可操控 AI 总部',403);

 // ---- Manual Quota Refresh Request (POST writes pending flag; GET reports status; sync marks done) ----
 if(path==='/api/ai-hq/refresh'){
  const now=Date.now(),nowIsoStr=new Date(now).toISOString();
  if(request.method==='GET'){
   const cur=await readRefreshDoc(env,H);
   return H.json({refresh:refreshView(cur,now),server_time:nowIsoStr});
  }
  if(request.method==='POST'){
   try{await H.readJSON(request,4096)}catch{}
   const cur=await readRefreshDoc(env,H);
   const view=refreshView(cur,now);
   if(view.pending){
    return H.json({ok:true,deduped:true,refresh:view,server_time:nowIsoStr});
   }
   const next={
    id:typeof crypto.randomUUID==='function'?crypto.randomUUID():('r-'+now.toString(36)+'-'+Math.random().toString(36).slice(2,10)),
    status:'pending',
    requested_at:nowIsoStr,
    requested_by:'louie',
    completed_at:null,
    updated_at:null,
    note:''
   };
   await writeRefreshDoc(env,H,next);
   return H.json({ok:true,refresh:refreshView(next,now),server_time:nowIsoStr});
  }
  return H.fail('仅支持 GET / POST',405);
 }

 // ---- Combined State Read (1 request for UI bootstrap) ----
 if(path==='/api/ai-hq/state'){
  if(request.method!=='GET')return H.fail('请使用 GET',405);
  const [quotas,daily]=await Promise.all([readQuotasDoc(env,H),readDailyDoc(env,H)]);
  return H.json({quotas,daily});
 }

 // ---- Combined Muse (eggy) Daily Sync Push (1 atomic call for quotas + daily + tasks) ----
 if(path==='/api/ai-hq/sync'){
  if(!['PUT','POST','PATCH'].includes(request.method))return H.fail('仅支持 PUT / POST / PATCH',405);
  try{
   const body=await H.readJSON(request,240000);
   const result={ok:true,updated:[]};
   if(body?.quotas){
    const existingQ=await readQuotasDoc(env,H);
    const qPayload=Array.isArray(body.quotas)?{quotas:body.quotas,maintained_by:body.maintained_by,updated_at:body.updated_at,routing_policy:body.routing_policy,is_sample:body.is_sample===true}:body.quotas;
    const nextQ=normalizeQuotasPayload(qPayload,existingQ);
    if(!nextQ)return H.fail('quotas 格式无效',400);
    await H.stateCall(env,'/ai-hq-quotas-put',{value:nextQ});
    result.quotas=nextQ;
    result.updated.push('quotas');
    try{
     const curRefresh=await readRefreshDoc(env,H);
     if(curRefresh&&curRefresh.status==='pending'){
      const doneAt=new Date().toISOString();
      const doneRefresh={...curRefresh,status:'done',completed_at:doneAt,updated_at:nextQ.updated_at||doneAt};
      await writeRefreshDoc(env,H,doneRefresh);
      result.refresh=doneRefresh;
     }
    }catch{}
   }
   if(body?.daily||body?.tasks){
    const existingD=await readDailyDoc(env,H);
    const dPayload=body.daily&&typeof body.daily==='object'
     ?{...body.daily,...(Array.isArray(body.tasks)&&!Array.isArray(body.daily.tasks)?{tasks:body.tasks}:{}),maintained_by:body.daily.maintained_by||body.maintained_by,updated_at:body.daily.updated_at||body.updated_at,is_sample:body.daily.is_sample===true||body.is_sample===true}
     :{...existingD,tasks:body.tasks,updated_at:body.updated_at||new Date().toISOString(),is_sample:false};
    const nextD=normalizeDailyPayload(dPayload,existingD);
    if(!nextD)return H.fail('daily 格式无效',400);
    await H.stateCall(env,'/ai-hq-daily-put',{value:nextD});
    result.daily=nextD;
    result.updated.push('daily');
   }
   if(!result.updated.length)return H.fail('请至少传入 quotas 或 daily/tasks 字段',400);
   return H.json(result);
  }catch(e){return H.fail(e.message||'同步写入失败',400)}
 }

 // ---- Quotas API (Muse maintains real quota snapshots here) ----
 if(path==='/api/ai-hq/quotas'){
  if(request.method==='GET')return H.json(await readQuotasDoc(env,H));
  if(request.method==='PUT'){
   try{
    const body=await H.readJSON(request,120000);
    const existing=await readQuotasDoc(env,H);
    const next=normalizeQuotasPayload(body,existing);
    if(!next)return H.fail('quotas 数据格式无效，请传入非空的 quotas 数组',400);
    await H.stateCall(env,'/ai-hq-quotas-put',{value:next});
    return H.json(next);
   }catch(e){return H.fail(e.message||'保存额度数据失败',400)}
  }
  if(request.method==='PATCH'||request.method==='POST'){
   try{
    const body=await H.readJSON(request,120000);
    const existing=await readQuotasDoc(env,H);
    const nowIsoStr=new Date().toISOString();
    const updates=Array.isArray(body)?body:(Array.isArray(body?.quotas)?body.quotas:[body]);
    const byKey=new Map(existing.quotas.map(q=>[(q.employee_id||q.name).toLowerCase(),q]));
    let changed=0;
    for(const item of updates.slice(0,40)){
     const norm=normalizeQuotaEntry(item,nowIsoStr);
     if(!norm)continue;
     byKey.set((norm.employee_id||norm.name).toLowerCase(),norm);
     changed++;
    }
    if(!changed)return H.fail('缺少有效的额度条目（需包含 name 等字段）',400);
    const next={
     version:1,
     maintained_by:cleanText(body?.maintained_by,60)||existing.maintained_by||'Muse (eggy)',
     is_sample:body?.is_sample===true?true:false,
     routing_policy:body?.routing_policy&&typeof body.routing_policy==='object'
      ?{...DEFAULT_ROUTING_POLICY,summary:cleanText(body.routing_policy.summary,240)||DEFAULT_ROUTING_POLICY.summary}
      :(existing.routing_policy||DEFAULT_ROUTING_POLICY),
     updated_at:cleanIso(body?.updated_at)||nowIsoStr,
     quotas:[...byKey.values()].slice(0,40)
    };
    await H.stateCall(env,'/ai-hq-quotas-put',{value:next});
    return H.json(next);
   }catch(e){return H.fail(e.message||'更新额度数据失败',400)}
  }
  return H.fail('仅支持 GET / PUT / PATCH / POST',405);
 }

 // ---- Daily Report & Agent Tasks API (Muse 10:36 daily automation) ----
 if(path==='/api/ai-hq/daily'){
  if(request.method==='GET')return H.json(await readDailyDoc(env,H));
  if(['PUT','POST','PATCH'].includes(request.method)){
   try{
    const body=await H.readJSON(request,160000);
    const existing=await readDailyDoc(env,H);
    const merged=request.method==='PATCH'
     ?{...existing,...body,is_sample:body?.is_sample===true?true:false}
     :body;
    const next=normalizeDailyPayload(merged,existing);
    if(!next)return H.fail('daily 战报数据格式无效',400);
    await H.stateCall(env,'/ai-hq-daily-put',{value:next});
    return H.json(next);
   }catch(e){return H.fail(e.message||'保存每日任务战报失败',400)}
  }
  return H.fail('仅支持 GET / PUT / PATCH / POST',405);
 }

 if(request.method!=='POST')return H.fail('请使用 POST',405);

 if(path==='/api/ai-hq/orchestrate'){
  try{
   const body=await H.readJSON(request,180000);
   const mode=body?.mode==='summarize'?'summarize':'dispatch';
   const directive=cleanText(body?.directive,4000);
   const roster=sanitizeRoster(body?.employees);
   if(!directive)return H.fail('请先输入要交办给 Muse 的指令',400);
   if(!roster.length)return H.fail('公司花名册为空，无法派单',400);
   const rosterIds=new Set(roster.map(e=>e.id));
   const specialists=roster.filter(e=>!e.isCoordinator);
   const quotasDoc=await readQuotasDoc(env,H);
   const quotaById=new Map(quotasDoc.quotas.map(q=>[(q.employee_id||'').toLowerCase(),q]));
   const quotaByName=new Map(quotasDoc.quotas.map(q=>[(q.name||'').toLowerCase(),q]));
   const findQuota=e=>quotaById.get(e.id.toLowerCase())||quotaByName.get(e.name.toLowerCase())||null;
   const rosterWithQuotas=roster.map(e=>{
    const q=findQuota(e);
    return {
     ...e,
     quota:q?{
      plan:q.plan,
      tier:isPaidQuota(q)?'paid':'free',
      quota_type:q.quota_type,
      remaining:q.remaining,
      total:q.total,
      reset_at:q.reset_at,
      expires_at:q.expires_at,
      status:q.status,
      updated_at:q.updated_at
     }:null
    };
   });

   if(mode==='summarize'){
    const tasks=Array.isArray(body?.tasks)?body.tasks.slice(0,24).map(t=>({
     employeeId:cleanText(t?.employeeId,64),
     employeeName:cleanText(t?.employeeName,60),
     title:cleanText(t?.title,160),
     status:cleanText(t?.status,30),
     brief:cleanText(t?.brief,600),
     output:cleanText(t?.output,2500)
    })):[];
    const {object,answer,provider}=await runJSONCompletion({
     env,H,customProvider:body?.customProvider,
     messages:[
      {role:'system',content:'你是「Muse」，Louie 个人 AI 公司的首席统筹官（COO）。现在由你汇总各位 AI 员工的阶段性产出，向总裁 Louie 做清晰、精炼、可决策的中文总汇报。仅输出 JSON 对象，包含：answer（完整汇报正文，分「总体结论」「各员工成果」「额度与成本提醒」「待拍板/下一步」四段，不超过 1800 字）、nextActions（字符串数组，最多 5 条具体下一步）、completionScore（0-100 整数）。不要输出代码块围栏。'},
      {role:'user',content:JSON.stringify({directive,employees:rosterWithQuotas,tasks})}
     ]
    });
    const nextActions=Array.isArray(object.nextActions)?object.nextActions.map(x=>cleanText(x,240)).filter(Boolean).slice(0,6):[];
    const score=Number.isFinite(Number(object.completionScore))?Math.max(0,Math.min(100,Math.round(Number(object.completionScore)))):null;
    return H.json({answer,nextActions,completionScore:score,provider});
   }

   const systemPrompt=[
    '你是「Muse」，Louie 个人 AI 公司的首席统筹官（COO），坐镇公司中央全息指挥台统筹全局，并负责全员 AI 额度成本精算。',
    '老板 Louie 下达了总裁指令。你要根据公司花名册中各位 AI 员工的真实特长以及实时剩余额度（quota），精准拆解子任务并派单（一般 2–5 位；如果任务简单只需 1 位也可以），并为每位被点名的员工写出可直接复制到该工具的高质量 readyPrompt。',
    '【必须严格遵守的额度调度规则】：',
    '1. 简单任务优先免费额度（tier=free，如 Gemini 网页版 Free、Trae Free 等）：信息查询、文案初稿、简单翻译/总结、轻量前端调整、常规表格整理，一律优先派给免费额度充足的员工，禁止杀鸡用牛刀消耗付费/积分额度！',
    '2. 复杂/高价值任务才动用付费/积分额度（tier=paid，如 Codex Plus、Antigravity Pro、Google 影像官 AI Credits）：核心代码架构、复杂排错、全栈自动化部署、商业级视频/图像生成，才分配给付费/积分员工。',
    '3. 严禁派单给额度已耗尽（status=exhausted 或 remaining===0）的员工！若原本最对口的员工已耗尽，自动改派给其他可用员工，并在 answer 和 quotaNote 中明确提醒老板。',
    '4. 若某付费员工低余量（status=low，<=20%），尽量减少非必要调用并提醒；若某积分 7 天内即将过期（status=expiring），遇到合适复杂任务可优先消纳以免过期浪费；若 remaining 为 null（待查），不得编造数字。',
    '仅输出严格 JSON 对象（不要代码块围栏），字段必须包含：',
    '1. directiveTitle: 18字以内的任务代号/标题',
    '2. answer: 你（Muse）向老板汇报的全局统筹与额度策略说明（中文，120–380 字，必须明确交代哪些简单任务走了免费额度、哪些复杂任务动用了付费/积分，以及是否避开了已耗尽/低余量员工）',
    '3. workflow: 协同顺序数组，每项 { "step": 1, "fromId": "muse", "toId": "<员工id>", "note": "一句话交接说明" }',
    '4. assignments: 派单数组（1–6 项），每项必须包含：{ "employeeId": "<花名册中的真实id>", "title": "子任务标题", "reason": "为何派给TA", "brief": "具体执行要求（2–4句）", "readyPrompt": "可直接发给该 AI 工具的完整高精度指令", "expectedOutput": "预期交付物", "priority": "P0|P1|P2", "complexity": "simple|complex", "costTier": "free_first|paid_complex", "quotaNote": "一句话额度考量（如：简单任务优先走 Free 免费额度 / 复杂视觉任务动用 4 天后过期积分）" }'
   ].join('\n');

   const {object,answer,provider}=await runJSONCompletion({
    env,H,customProvider:body?.customProvider,
    messages:[
     {role:'system',content:systemPrompt},
     {role:'user',content:JSON.stringify({
      directive,
      companyNote:cleanText(body?.companyNote,800),
      routingPolicy:quotasDoc.routing_policy||DEFAULT_ROUTING_POLICY,
      employees:rosterWithQuotas,
      availableSpecialists:specialists.filter(e=>findQuota(e)?.status!=='exhausted').map(e=>e.id)
     })}
    ]
   });

   const rawAssign=Array.isArray(object.assignments)?object.assignments:[];
   const assignments=[];
   const usedIds=new Set();
   for(const item of rawAssign.slice(0,6)){
    const eid=cleanText(item?.employeeId,64);
    if(!rosterIds.has(eid)||usedIds.has(eid))continue;
    const empObj=roster.find(e=>e.id===eid);
    const empQ=empObj?findQuota(empObj):null;
    if(empQ&&empQ.status==='exhausted')continue;
    usedIds.add(eid);
    const title=cleanText(item?.title,120);
    if(!title)continue;
    const paid=empQ?isPaidQuota(empQ):false;
    const complexity=['simple','complex'].includes(item?.complexity)?item.complexity:(paid?'complex':'simple');
    const costTier=['free_first','paid_complex'].includes(item?.costTier)?item.costTier:(paid?'paid_complex':'free_first');
    assignments.push({
     employeeId:eid,
     title,
     reason:cleanText(item?.reason,240),
     brief:cleanText(item?.brief,1200),
     readyPrompt:cleanText(item?.readyPrompt,3000),
     expectedOutput:cleanText(item?.expectedOutput,300),
     priority:['P0','P1','P2'].includes(item?.priority)?item.priority:'P1',
     complexity,
     costTier,
     quotaNote:cleanText(item?.quotaNote,180)||(paid?'复杂任务调用付费/积分额度':'简单任务优先使用免费额度')
    });
   }
   if(!assignments.length&&specialists.length){
    const fallback=specialists.find(e=>{const q=findQuota(e);return q&&q.status!=='exhausted'&&!isPaidQuota(q)})
     ||specialists.find(e=>findQuota(e)?.status!=='exhausted')
     ||specialists[0];
    const fq=findQuota(fallback);
    const paid=fq?isPaidQuota(fq):false;
    assignments.push({
     employeeId:fallback.id,
     title:cleanText(directive,60),
     reason:'Muse 按额度策略默认分派可用员工',
     brief:directive,
     readyPrompt:directive,
     expectedOutput:'阶段性成果汇报',
     priority:'P1',
     complexity:paid?'complex':'simple',
     costTier:paid?'paid_complex':'free_first',
     quotaNote:paid?'可用付费/积分员工兜底执行':'优先分派给免费额度充足员工'
    });
   }
   const workflow=Array.isArray(object.workflow)?object.workflow.slice(0,10).map((w,i)=>({
    step:Number.isInteger(w?.step)?w.step:i+1,
    fromId:rosterIds.has(w?.fromId)?w.fromId:'muse',
    toId:rosterIds.has(w?.toId)?w.toId:(assignments[0]?.employeeId||'muse'),
    note:cleanText(w?.note,160)
   })).filter(w=>w.note):assignments.map((a,i)=>({step:i+1,fromId:'muse',toId:a.employeeId,note:a.title}));

   return H.json({
    directiveTitle:cleanText(object.directiveTitle,60)||directive.slice(0,22),
    answer,
    workflow,
    assignments,
    provider,
    quotasUpdatedAt:quotasDoc.updated_at
   });
  }catch(e){
   return H.fail(e.teacherStatus?e.message:'Muse 统筹调度失败，请稍后重试',e.teacherStatus||400);
  }
 }

 if(path==='/api/ai-hq/chat'){
  try{
   const body=await H.readJSON(request,120000);
   const emp=body?.employee;
   const message=cleanText(body?.message,4000);
   if(!emp||!safeId(emp.id)||!message)return H.fail('缺少员工信息或消息内容',400);
   const history=Array.isArray(body?.history)?body.history.slice(-12).map(m=>({
    role:m?.role==='assistant'?'assistant':'user',
    content:cleanText(m?.content,2500)
   })).filter(m=>m.content):[];
   const activeTasks=Array.isArray(body?.tasks)?body.tasks.slice(0,8).map(t=>({
    title:cleanText(t?.title,120),
    status:cleanText(t?.status,24),
    brief:cleanText(t?.brief,400)
   })):[];
   const quotasDoc=await readQuotasDoc(env,H);
   const empQuota=quotasDoc.quotas.find(q=>(q.employee_id||'').toLowerCase()===emp.id.toLowerCase()||(q.name||'').toLowerCase()===cleanText(emp.name,60).toLowerCase())||null;

   const sys=[
    `你是「${cleanText(emp.name,60)}」，Louie 个人 AI 公司的员工，担任「${cleanText(emp.role,80)||'AI 专员'}」。`,
    `你的专长：${cleanText(emp.specialty,300)||'专业执行与协作'}。对应平台/工具：${cleanText(emp.platform,80)||'综合智能体'}。`,
    empQuota?`你当前额度状态：套餐 ${empQuota.plan}，类型 ${empQuota.quota_type}，剩余 ${empQuota.remaining===null?'待查':empQuota.remaining}/${empQuota.total===null?'待查':empQuota.total}，状态 ${empQuota.status}${empQuota.expires_at?'，过期时间 '+empQuota.expires_at:''}。`:'',
    emp.isCoordinator
     ?'你是首席统筹官 Muse，负责统筹全员与额度精算（简单任务优先免费额度，复杂任务才用付费/积分）。说话干练、全局视角、条理分明。'
     :'请以靠谱、高效、少废话的专业员工口吻回复老板 Louie：先给直接可用的方案/草稿/步骤，如果适合贴到真实外部工具继续执行，顺手在 readyPrompt 字段提供可直接复制的高质量指令。',
    '仅输出严格 JSON 对象（不要代码块围栏）：{ "answer": "给老板的回复正文（中文，结构清晰）", "readyPrompt": "可选，可直接复制给对应工具的精炼指令，没有则空字符串", "suggestedStatus": "working|reporting|idle" }'
   ].filter(Boolean).join('\n');

   const {object,answer,provider}=await runJSONCompletion({
    env,H,customProvider:body?.customProvider,
    messages:[
     {role:'system',content:sys},
     ...(activeTasks.length?[{role:'system',content:'你当前工位上的在手任务：'+JSON.stringify(activeTasks)}]:[]),
     ...history,
     {role:'user',content:message}
    ]
   });
   const suggestedStatus=['working','reporting','idle'].includes(object.suggestedStatus)?object.suggestedStatus:'working';
   return H.json({
    answer,
    readyPrompt:cleanText(object.readyPrompt,3000),
    suggestedStatus,
    provider
   });
  }catch(e){
   return H.fail(e.teacherStatus?e.message:'员工回复失败，请稍后重试',e.teacherStatus||400);
  }
 }

 return H.fail('接口不存在',404);
}
