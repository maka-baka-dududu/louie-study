import assert from 'node:assert/strict';
import {aiHqRoute,verifyAiHqBearer} from './ai-hq.mjs';
import {visitorDocument,lockedOwnerDocument} from './visitor-data.mjs';

const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json'}});
const fail=(error,status=400)=>json({error},status);
const readJSON=async req=>req.json();
const store=new Map();
const stateCall=async(_env,path,body={})=>{
 if(path==='/teacher-key-get')return json(null);
 if(path==='/ai-hq-quotas-get')return json(store.get('ai-hq-quotas')||null);
 if(path==='/ai-hq-quotas-put'){store.set('ai-hq-quotas',body.value);return json({ok:true})}
 if(path==='/ai-hq-daily-get')return json(store.get('ai-hq-daily')||null);
 if(path==='/ai-hq-daily-put'){store.set('ai-hq-daily',body.value);return json({ok:true})}
 if(path==='/ai-hq-refresh-get')return json(store.get('ai-hq-refresh')||null);
 if(path==='/ai-hq-refresh-put'){store.set('ai-hq-refresh',body.value);return json({ok:true})}
 return json({ok:true});
};
const H={json,fail,readJSON,stateCall};

const roster=[
 {id:'muse',name:'Muse',role:'首席统筹官',specialty:'统筹全局',platform:'Meta Muse',isCoordinator:true,status:'orchestrating'},
 {id:'codex',name:'Codex',role:'首席研发',specialty:'写代码',platform:'OpenAI Codex',isCoordinator:false,status:'idle'},
 {id:'gemini',name:'Gemini 网页版',role:'首席研究官',specialty:'深度调研',platform:'Gemini Web',isCoordinator:false,status:'idle'},
 {id:'workbuddy',name:'WorkBuddy',role:'办公协同',specialty:'表格邮件',platform:'WorkBuddy',isCoordinator:false,status:'idle'},
 {id:'google_media',name:'Google 影像官',role:'视频与图片创意总监',specialty:'Flow/Veo/Imagen',platform:'Google Labs',isCoordinator:false,status:'idle'}
];

// 1. Visitor privacy stripping
const sampleDoc={
 data:{
  version:1,settings:{},mastery:{},tasks:[],errors:[],sessions:[],mocks:[],attempts:[],materials:[],progress:[],
  personal:{tracks:[],aiCompany:{companyName:'Louie AI Corp',employees:roster,directives:[{id:'d1',title:'secret'}]}}
 },
 files:{}
};
assert.equal(visitorDocument(sampleDoc).data.personal.aiCompany,undefined,'visitorDocument must strip aiCompany');
assert.equal(lockedOwnerDocument(sampleDoc).data.personal.aiCompany.companyName,'Louie AI Corp','owner mode must preserve aiCompany');

// 2. Authorization check: read role rejected on all endpoints + AI_HQ_SYNC_TOKEN isolation
for(const ep of ['/api/ai-hq/orchestrate','/api/ai-hq/quotas','/api/ai-hq/daily','/api/ai-hq/sync','/api/ai-hq/state','/api/ai-hq/refresh']){
 const r=await aiHqRoute(new Request('https://me.louiehub.win'+ep,{method:['/api/ai-hq/state','/api/ai-hq/refresh'].includes(ep)?'GET':'POST',body:['/api/ai-hq/state','/api/ai-hq/refresh'].includes(ep)?undefined:'{}'}),{},{role:'read'},ep,H);
 assert.equal(r.status,403,`${ep} must reject visitor read role`);
}
const syntheticToken='unit-test-aihq-token-0123456789abcdef';
assert.equal(await verifyAiHqBearer(new Request('https://me.louiehub.win/api/ai-hq/sync',{headers:{Authorization:'Bearer '+syntheticToken}}),{AI_HQ_SYNC_TOKEN:syntheticToken}),true);
assert.equal(await verifyAiHqBearer(new Request('https://me.louiehub.win/api/ai-hq/sync',{headers:{Authorization:'Bearer wrong-token-0123456789abcdef'}}),{AI_HQ_SYNC_TOKEN:syntheticToken}),false);
assert.equal(await verifyAiHqBearer(new Request('https://me.louiehub.win/api/ai-hq/sync',{headers:{Authorization:'Bearer '+syntheticToken}}),{INQUIRY_SYNC_TOKEN:syntheticToken}),false,'INQUIRY_SYNC_TOKEN must not satisfy AI_HQ_SYNC_TOKEN');

// 3. Quotas GET returns honest null/unknown sample placeholder initially, then PUT/PATCH updates live DO store
const seedRes=await aiHqRoute(new Request('https://me.louiehub.win/api/ai-hq/quotas',{method:'GET'}),{},{role:'edit'},'/api/ai-hq/quotas',H);
assert.equal(seedRes.status,200);
const seedQ=await seedRes.json();
assert.equal(seedQ.is_sample,true);
assert.ok(seedQ.quotas.every(q=>q.remaining===null&&q.status==='unknown'),'seed must not fabricate unverified quota numbers');
assert.ok(seedQ.quotas.find(q=>q.employee_id==='gemini').plan.includes('Pro'),'Gemini must be Google AI Pro');

// Test all confirmed enums from Muse (eggy):
// quotas.status = unknown/low/exhausted/idle; tasks.status = working/idle/unknown;
// cost_tier = free/paid; quota_type = points/weekly/5h_window/daily_requests/generation_credits; checkins.time = null
const patchRes=await aiHqRoute(
 new Request('https://me.louiehub.win/api/ai-hq/quotas',{
  method:'PATCH',
  body:JSON.stringify([
   {name:'Trae',plan:'Free',quota_type:'points',remaining:null,total:null,reset_at:null,expires_at:null,status:'unknown'},
   {name:'Muse',plan:'Free / Coordinator',quota_type:'daily_requests',remaining:80,total:100,reset_at:null,expires_at:null,status:'idle'}
  ])
 }),
 {},{role:'edit'},'/api/ai-hq/quotas',H
);
assert.equal(patchRes.status,200);
const patched=await patchRes.json();
assert.equal(patched.is_sample,false);
const traeQ=patched.quotas.find(q=>q.employee_id==='trae');
assert.equal(traeQ.remaining,null,'null remaining must not be turned into 0');
assert.equal(traeQ.total,null,'null total must not be turned into 0');
assert.equal(traeQ.status,'unknown','null quota must be unknown, not exhausted');
assert.equal(patched.quotas.find(q=>q.employee_id==='muse').status,'idle','idle status must be preserved');

// 4. Combined /api/ai-hq/sync (eggy 10:36 daily sync) with all 5 quota_types & checkins.time=null
const soonIso=new Date(Date.now()+3*86400*1000).toISOString();
const syncRes=await aiHqRoute(
 new Request('https://me.louiehub.win/api/ai-hq/sync',{
  method:'PUT',
  body:JSON.stringify({
   maintained_by:'Muse (eggy)',
   quotas:[
    {name:'Gemini 网页版',plan:'Google AI Pro (Paid)',quota_type:'daily_requests',remaining:40,total:50,reset_at:'2026-12-30T00:00:00+08:00',expires_at:null,status:'idle'},
    {name:'Codex',plan:'Plus (Paid)',quota_type:'5h_window',remaining:10,total:100,reset_at:'2027-01-04T00:00:00+08:00',expires_at:null,status:'low'},
    {name:'Antigravity',plan:'Google AI Pro (Paid)',quota_type:'weekly',remaining:500,total:1000,reset_at:null,expires_at:null,status:'active'},
    {name:'WorkBuddy',plan:'Free Points',quota_type:'points',remaining:0,total:50,reset_at:'2026-12-30T00:00:00+08:00',expires_at:null,status:'exhausted'},
    {name:'Google 影像官',plan:'Google AI Pro (Paid)',quota_type:'generation_credits',remaining:400,total:1000,reset_at:null,expires_at:soonIso,status:'active'}
   ],
   daily:{
    date:'2026-12-29',run_time:'10:36',summary:'完成每日积分领取与台账刷新',
    checkins:[{platform:'Trae',action:'每日签到',reward:'+50 积分',status:'done',time:null}],
    freebies:[{platform:'Trae',title:'每日签到',benefit:'+50 积分',url:'https://www.trae.cn/',claimed:true}],
    expiring_alerts:[{name:'Google 影像官',plan:'Google AI Pro (Paid)',remaining:400,total:1000,expires_at:soonIso,note:'3天后过期'}],
    tasks:[
     {name:'Muse',status:'working',current_task:'统筹巡检',progress:0,output:'巡检报告',cost_tier:'free'},
     {name:'Gemini 网页版',status:'idle',current_task:'待命',progress:101,cost_tier:'paid'},
     {name:'WorkBuddy',status:'unknown',current_task:'已登录待查',cost_tier:'free'}
    ]
   }
  })
 }),
 {},{role:'edit'},'/api/ai-hq/sync',H
);
assert.equal(syncRes.status,200);
const synced=await syncRes.json();
assert.deepEqual(synced.updated,['quotas','daily']);
assert.equal(synced.quotas.quotas.find(q=>q.employee_id==='gemini').status,'idle');
assert.equal(synced.quotas.quotas.find(q=>q.employee_id==='codex').status,'low','<=20% auto-derives low');
assert.equal(synced.quotas.quotas.find(q=>q.employee_id==='workbuddy').status,'exhausted','0 remaining auto-derives exhausted');
assert.equal(synced.quotas.quotas.find(q=>q.employee_id==='google_media').status,'expiring','<=7d auto-derives expiring');
assert.equal(synced.daily.checkins[0].time,null,'checkins.time=null must be preserved as null');
assert.equal(synced.daily.tasks.find(t=>t.employee_id==='workbuddy').status,'unknown','tasks.status=unknown must be preserved');

const stateRes=await aiHqRoute(new Request('https://me.louiehub.win/api/ai-hq/state',{method:'GET'}),{},{role:'edit'},'/api/ai-hq/state',H);
assert.equal(stateRes.status,200);
const combined=await stateRes.json();
assert.equal(combined.daily.tasks[0].progress,0);
assert.equal(combined.daily.tasks[0].output,'巡检报告');
assert.equal(combined.daily.tasks[1].progress,undefined);
assert.equal(combined.daily.date,'2026-12-29');
assert.equal(combined.daily.checkins.length,1);

// 4b. Manual quota refresh request: GET idle -> POST pending (dedupe) -> sync marks done -> GET done
const refreshIdle=await(await aiHqRoute(new Request('https://me.louiehub.win/api/ai-hq/refresh',{method:'GET'}),{},{role:'edit'},'/api/ai-hq/refresh',H)).json();
assert.equal(refreshIdle.refresh.status,'idle');
assert.equal(refreshIdle.refresh.pending,false);
const refreshPostRes=await aiHqRoute(new Request('https://me.louiehub.win/api/ai-hq/refresh',{method:'POST',body:'{}'}),{},{role:'edit'},'/api/ai-hq/refresh',H);
assert.equal(refreshPostRes.status,200);
const refreshPost=await refreshPostRes.json();
assert.equal(refreshPost.ok,true);
assert.equal(refreshPost.refresh.status,'pending');
assert.ok(refreshPost.refresh.id,'refresh request must have an id');
const refreshDup=await(await aiHqRoute(new Request('https://me.louiehub.win/api/ai-hq/refresh',{method:'POST',body:'{}'}),{},{role:'edit'},'/api/ai-hq/refresh',H)).json();
assert.equal(refreshDup.deduped,true,'second POST while pending must dedupe');
assert.equal(refreshDup.refresh.id,refreshPost.refresh.id,'deduped request must keep the same id');
const refreshGetPending=await(await aiHqRoute(new Request('https://me.louiehub.win/api/ai-hq/refresh',{method:'GET'}),{},{role:'edit'},'/api/ai-hq/refresh',H)).json();
assert.equal(refreshGetPending.refresh.status,'pending');
assert.equal(refreshGetPending.refresh.pending,true);
const refreshSyncRes=await aiHqRoute(
 new Request('https://me.louiehub.win/api/ai-hq/sync',{method:'PUT',body:JSON.stringify({quotas:[
  {name:'Trae',plan:'Free',quota_type:'points',remaining:50,total:50,status:'active'},
  {name:'Gemini 网页版',plan:'Google AI Pro (Paid)',quota_type:'daily_requests',remaining:40,total:50,status:'idle'},
  {name:'WorkBuddy',plan:'Free Points',quota_type:'points',remaining:0,total:50,status:'exhausted'},
  {name:'Google 影像官',plan:'Google AI Pro (Paid)',quota_type:'generation_credits',remaining:400,total:1000,status:'active'}
 ]})}),
 {},{role:'edit'},'/api/ai-hq/sync',H
);
assert.equal(refreshSyncRes.status,200);
const refreshSync=await refreshSyncRes.json();
assert.equal(refreshSync.refresh?.status,'done','sync with quotas must complete pending refresh');
const refreshDone=await(await aiHqRoute(new Request('https://me.louiehub.win/api/ai-hq/refresh',{method:'GET'}),{},{role:'edit'},'/api/ai-hq/refresh',H)).json();
assert.equal(refreshDone.refresh.status,'done');
assert.equal(refreshDone.refresh.pending,false);
assert.ok(refreshDone.refresh.completed_at,'completed refresh must carry completed_at');
const refreshBadMethod=await aiHqRoute(new Request('https://me.louiehub.win/api/ai-hq/refresh',{method:'DELETE'}),{},{role:'edit'},'/api/ai-hq/refresh',H);
assert.equal(refreshBadMethod.status,405);

// 5. Muse dispatch orchestration + exhausted employee hard guardrail + costTier
const realFetch=globalThis.fetch;
let capturedBody=null;
globalThis.fetch=async(_url,opt)=>{
 capturedBody=JSON.parse(opt.body);
 return new Response(JSON.stringify({
  choices:[{
   finish_reason:'stop',
   message:{content:JSON.stringify({
    directiveTitle:'新品宣传短片全流程',
    answer:'已由 Muse 按额度策略统筹：简单调研走 Gemini 免费额度，复杂视觉走临期 Google 影像官积分，并已跳过耗尽的 WorkBuddy。',
    workflow:[
     {step:1,fromId:'muse',toId:'gemini',note:'竞品调研与卖点提炼'},
     {step:2,fromId:'gemini',toId:'google_media',note:'基于卖点生成视频分镜'}
    ],
    assignments:[
     {employeeId:'gemini',title:'竞品卖点调研',reason:'免费额度充足',brief:'对比三款主流 Wi-Fi 7 路由器卖点',readyPrompt:'请对比分析...',expectedOutput:'卖点对比表',priority:'P0',complexity:'simple',costTier:'free_first',quotaNote:'简单调研优先免费额度'},
     {employeeId:'google_media',title:'Veo 短片分镜与提示词',reason:'复杂视频任务且积分临期',brief:'输出 15 秒科技感镜头',readyPrompt:'Cinematic macro shot...',expectedOutput:'分镜脚本',priority:'P1',complexity:'complex',costTier:'paid_complex',quotaNote:'动用3天后过期积分'},
     {employeeId:'workbuddy',title:'误派给已耗尽员工',reason:'应被硬规则拦截',brief:'不能分配',readyPrompt:'',expectedOutput:'',priority:'P2'},
     {employeeId:'ghost_id',title:'幽灵员工',reason:'无效',brief:'应被过滤',readyPrompt:'',expectedOutput:'',priority:'P2'}
    ]
   })}
  }]
 }),{status:200,headers:{'Content-Type':'application/json'}});
};

try{
 const dispRes=await aiHqRoute(
  new Request('https://me.louiehub.win/api/ai-hq/orchestrate',{method:'POST',body:JSON.stringify({mode:'dispatch',directive:'帮我策划新品宣传短片',employees:roster})}),
  {DEEPSEEK_API_KEY:'test-only'},{role:'edit'},'/api/ai-hq/orchestrate',H
 );
 assert.equal(dispRes.status,200);
 const disp=await dispRes.json();
 assert.equal(disp.assignments.length,2,'exhausted workbuddy & ghost_id must both be filtered out');
 assert.equal(disp.assignments[0].costTier,'free_first');
 assert.equal(disp.assignments[1].costTier,'paid_complex');
 assert.ok(capturedBody.messages[0].content.includes('简单任务优先免费额度'));

 // 6. Employee 1v1 chat + SSRF check
 globalThis.fetch=async()=>new Response(JSON.stringify({
  choices:[{
   finish_reason:'stop',
   message:{content:JSON.stringify({
    answer:'收到老板！我先把 3 组 Veo 3 运镜方案列出来。',
    readyPrompt:'Slow dolly-in on matte black 5G router, 4k',
    suggestedStatus:'working'
   })}
  }]
 }),{status:200,headers:{'Content-Type':'application/json'}});

 const chatRes=await aiHqRoute(
  new Request('https://me.louiehub.win/api/ai-hq/chat',{method:'POST',body:JSON.stringify({employee:roster[4],message:'给个科技感开场镜头',history:[],tasks:[]})}),
  {DEEPSEEK_API_KEY:'test-only'},{role:'edit'},'/api/ai-hq/chat',H
 );
 assert.equal(chatRes.status,200);
 const chat=await chatRes.json();
 assert.ok(chat.answer.includes('Veo 3'));

 const ssrfRes=await aiHqRoute(
  new Request('https://me.louiehub.win/api/ai-hq/chat',{method:'POST',body:JSON.stringify({
   employee:roster[1],message:'hi',customProvider:{baseUrl:'http://127.0.0.1:8080/v1',apiKey:'k',model:'m'}
  })}),
  {DEEPSEEK_API_KEY:''},{role:'edit'},'/api/ai-hq/chat',H
 );
 assert.equal(ssrfRes.status,400);
}finally{
 globalThis.fetch=realFetch;
}

console.log('test-ai-hq: PASS');
