import assert from 'node:assert/strict';
import {aiHqRoute} from './ai-hq.mjs';
import {visitorDocument,lockedOwnerDocument} from './visitor-data.mjs';

const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json'}});
const fail=(error,status=400)=>json({error},status);
const readJSON=async req=>req.json();
const stateCall=async(_env,path)=>path==='/teacher-key-get'?json(null):json({ok:true});
const H={json,fail,readJSON,stateCall};

const roster=[
 {id:'muse',name:'Muse',role:'首席统筹官',specialty:'统筹全局',platform:'Meta Muse',isCoordinator:true,status:'orchestrating'},
 {id:'codex',name:'Codex',role:'首席研发',specialty:'写代码',platform:'OpenAI Codex',isCoordinator:false,status:'idle'},
 {id:'gemini',name:'Gemini 网页版',role:'首席研究官',specialty:'深度调研',platform:'Gemini Web',isCoordinator:false,status:'idle'},
 {id:'google_media',name:'Google 影像官',role:'视频与图片创意总监',specialty:'Flow/Veo/Imagen',platform:'Google Labs',isCoordinator:false,status:'idle'}
];

// 1. Visitor privacy stripping: aiCompany stripped for visitors, kept for owner
const sampleDoc={
 data:{
  version:1,settings:{},mastery:{},tasks:[],errors:[],sessions:[],mocks:[],attempts:[],materials:[],progress:[],
  personal:{tracks:[],aiCompany:{companyName:'Louie AI Corp',employees:roster,directives:[{id:'d1',title:'secret'}]}}
 },
 files:{}
};
assert.equal(visitorDocument(sampleDoc).data.personal.aiCompany,undefined,'visitorDocument must strip aiCompany');
assert.equal(lockedOwnerDocument(sampleDoc).data.personal.aiCompany.companyName,'Louie AI Corp','owner mode must preserve aiCompany');

// 2. Authorization check: read role rejected with 403
const unauthRes=await aiHqRoute(
 new Request('https://me.louiehub.win/api/ai-hq/orchestrate',{method:'POST',body:JSON.stringify({directive:'test',employees:roster})}),
 {DEEPSEEK_API_KEY:'test-only'},{role:'read'},'/api/ai-hq/orchestrate',H
);
assert.equal(unauthRes.status,403);

// 3. Muse dispatch orchestration + invalid employeeId filtering
const realFetch=globalThis.fetch;
let capturedBody=null;
globalThis.fetch=async(_url,opt)=>{
 capturedBody=JSON.parse(opt.body);
 return new Response(JSON.stringify({
  choices:[{
   finish_reason:'stop',
   message:{content:JSON.stringify({
    directiveTitle:'新品宣传短片全流程',
    answer:'已由 Muse 完成统筹：先让 Gemini 做竞品调研，再交由 Google 影像官输出 Veo 视频分镜。',
    workflow:[
     {step:1,fromId:'muse',toId:'gemini',note:'竞品调研与卖点提炼'},
     {step:2,fromId:'gemini',toId:'google_media',note:'基于卖点生成视频分镜'}
    ],
    assignments:[
     {employeeId:'gemini',title:'竞品卖点调研',reason:'擅长深度研究',brief:'对比三款主流 Wi-Fi 7 路由器卖点',readyPrompt:'请对比分析...',expectedOutput:'卖点对比表',priority:'P0'},
     {employeeId:'google_media',title:'Veo 短片分镜与提示词',reason:'负责视频视觉',brief:'输出 15 秒科技感镜头',readyPrompt:'Cinematic macro shot...',expectedOutput:'分镜脚本',priority:'P1'},
     {employeeId:'ghost_id',title:'不应出现的幽灵员工',reason:'无效',brief:'应被过滤',readyPrompt:'',expectedOutput:'',priority:'P2'}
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
 assert.equal(disp.directiveTitle,'新品宣传短片全流程');
 assert.equal(disp.assignments.length,2,'unknown employeeId must be filtered');
 assert.equal(disp.assignments[0].employeeId,'gemini');
 assert.equal(disp.assignments[1].employeeId,'google_media');
 assert.equal(disp.workflow.length,2);
 assert.ok(capturedBody.messages[0].content.includes('Muse'));

 // 4. Employee 1v1 chat
 globalThis.fetch=async()=>new Response(JSON.stringify({
  choices:[{
   finish_reason:'stop',
   message:{content:JSON.stringify({
    answer:'收到老板！我先把 3 组 Veo 3 运镜方案列出来。',
    readyPrompt:'Slow dolly-in on matte black 5G router on walnut desk, warm golden rim light, 4k',
    suggestedStatus:'working'
   })}
  }]
 }),{status:200,headers:{'Content-Type':'application/json'}});

 const chatRes=await aiHqRoute(
  new Request('https://me.louiehub.win/api/ai-hq/chat',{method:'POST',body:JSON.stringify({employee:roster[3],message:'给个科技感开场镜头',history:[],tasks:[]})}),
  {DEEPSEEK_API_KEY:'test-only'},{role:'edit'},'/api/ai-hq/chat',H
 );
 assert.equal(chatRes.status,200);
 const chat=await chatRes.json();
 assert.ok(chat.answer.includes('Veo 3'));
 assert.ok(chat.readyPrompt.includes('Slow dolly-in'));
 assert.equal(chat.suggestedStatus,'working');

 // 5. Custom provider SSRF rejection (localhost must be ignored / fall back safely)
 const ssrfRes=await aiHqRoute(
  new Request('https://me.louiehub.win/api/ai-hq/chat',{method:'POST',body:JSON.stringify({
   employee:roster[1],message:'hi',customProvider:{baseUrl:'http://127.0.0.1:8080/v1',apiKey:'k',model:'m'}
  })}),
  {DEEPSEEK_API_KEY:''},{role:'edit'},'/api/ai-hq/chat',H
 );
 assert.equal(ssrfRes.status,400,'localhost customProvider must be rejected rather than fetched');
}finally{
 globalThis.fetch=realFetch;
}

console.log('test-ai-hq: PASS');
