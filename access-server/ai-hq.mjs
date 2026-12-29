import {completeTeacher,getAIKey} from './teacher.mjs';

const cleanText=(v,max=4000)=>typeof v==='string'?v.trim().slice(0,max):'';
const safeId=v=>typeof v==='string'&&/^[\w-]{1,64}$/.test(v);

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
      {role:'system',content:'你是「Muse」，Louie 个人 AI 公司的首席统筹官（COO）。现在由你汇总各位 AI 员工的阶段性产出，向总裁 Louie 做清晰、精炼、可决策的中文总汇报。仅输出 JSON 对象，包含：answer（完整汇报正文，分「总体结论」「各员工成果」「待拍板/下一步」三段，不超过 1800 字）、nextActions（字符串数组，最多 5 条具体下一步）、completionScore（0-100 整数）。不要输出代码块围栏。'},
      {role:'user',content:JSON.stringify({directive,employees:roster,tasks})}
     ]
    });
    const nextActions=Array.isArray(object.nextActions)?object.nextActions.map(x=>cleanText(x,240)).filter(Boolean).slice(0,6):[];
    const score=Number.isFinite(Number(object.completionScore))?Math.max(0,Math.min(100,Math.round(Number(object.completionScore)))):null;
    return H.json({answer,nextActions,completionScore:score,provider});
   }

   const systemPrompt=[
    '你是「Muse」，Louie 个人 AI 公司的首席统筹官（COO），坐镇公司中央全息指挥台统筹全局。',
    '老板 Louie 下达了总裁指令。你要根据公司花名册中各位 AI 员工的真实特长，决定调用哪几位员工（一般 2–5 位，精准不凑数；如果任务只需要 1 位也可以），拆解出清晰的子任务，并为每一位被点名的员工写出「可直接复制到该 AI 工具里执行的高质量 readyPrompt」。',
    '注意各平台特性：',
    '- Codex：擅长代码架构、脚本与复杂工程实现；readyPrompt 写清目标文件/输入输出/边界条件。',
    '- Antigravity：擅长本地电脑自动化、文件整理、全栈 Agent 多步执行与部署；readyPrompt 写清本地环境与验收标准。',
    '- Trae：擅长前端界面快速迭代、IDE 内重构与交互打磨；readyPrompt 写清页面结构与交互细节。',
    '- Gemini 网页版：擅长深度资料调研、长文档分析、竞品对比与大纲构思；readyPrompt 写清调研维度与输出表格/结构。',
    '- WorkBuddy：擅长商务办公协同、邮件/周报/排期、流程模板与日常行政；readyPrompt 写清受众语气与交付格式。',
    '- Google 影像官（Flow / Veo / Imagen / Whisk）：擅长视频分镜、视觉创意、图片/视频生成提示词；readyPrompt 写清画面构图、镜头运动、光影风格（中英双语更佳）。',
    '仅输出严格 JSON 对象（不要代码块围栏），字段必须包含：',
    '1. directiveTitle: 18字以内的任务代号/标题',
    '2. answer: 你（Muse）向老板 Louie 汇报的全局统筹思路（中文，120–380 字，直接说重点、节奏与风险把控）',
    '3. workflow: 协同顺序数组，每项 { "step": 1, "fromId": "muse", "toId": "<员工id>", "note": "一句话交接说明" }',
    '4. assignments: 派单数组（1–6 项），每项必须包含：{ "employeeId": "<必须是花名册中的真实id>", "title": "子任务标题", "reason": "为何派给TA", "brief": "具体执行要求（2–4句）", "readyPrompt": "可直接发给该 AI 工具的完整高精度指令", "expectedOutput": "预期交付物", "priority": "P0|P1|P2" }'
   ].join('\n');

   const {object,answer,provider}=await runJSONCompletion({
    env,H,customProvider:body?.customProvider,
    messages:[
     {role:'system',content:systemPrompt},
     {role:'user',content:JSON.stringify({directive,companyNote:cleanText(body?.companyNote,800),employees:roster,availableSpecialists:specialists.map(e=>e.id)})}
    ]
   });

   const rawAssign=Array.isArray(object.assignments)?object.assignments:[];
   const assignments=[];
   const usedIds=new Set();
   for(const item of rawAssign.slice(0,6)){
    const eid=cleanText(item?.employeeId,64);
    if(!rosterIds.has(eid)||usedIds.has(eid))continue;
    usedIds.add(eid);
    const title=cleanText(item?.title,120);
    if(!title)continue;
    assignments.push({
     employeeId:eid,
     title,
     reason:cleanText(item?.reason,240),
     brief:cleanText(item?.brief,1200),
     readyPrompt:cleanText(item?.readyPrompt,3000),
     expectedOutput:cleanText(item?.expectedOutput,300),
     priority:['P0','P1','P2'].includes(item?.priority)?item.priority:'P1'
    });
   }
   if(!assignments.length&&specialists.length){
    assignments.push({
     employeeId:specialists[0].id,
     title:cleanText(directive,60),
     reason:'Muse 默认分派主责执行',
     brief:directive,
     readyPrompt:directive,
     expectedOutput:'阶段性成果汇报',
     priority:'P1'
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
    provider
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

   const sys=[
    `你是「${cleanText(emp.name,60)}」，Louie 个人 AI 公司的员工，担任「${cleanText(emp.role,80)||'AI 专员'}」。`,
    `你的专长：${cleanText(emp.specialty,300)||'专业执行与协作'}。对应平台/工具：${cleanText(emp.platform,80)||'综合智能体'}。`,
    emp.isCoordinator
     ?'你是首席统筹官 Muse，说话干练、全局视角、条理分明，帮老板统筹其他员工和拍板优先级。'
     :'请以靠谱、高效、少废话的专业员工口吻回复老板 Louie：先给直接可用的方案/草稿/步骤，如果适合贴到真实外部工具（如 Gemini 网页版、Google Flow/Veo、Codex、Trae 等）继续执行，顺手在 readyPrompt 字段提供可直接复制的高质量指令。',
    '仅输出严格 JSON 对象（不要代码块围栏）：{ "answer": "给老板的回复正文（中文，结构清晰）", "readyPrompt": "可选，可直接复制给对应工具的精炼指令，没有则空字符串", "suggestedStatus": "working|reporting|idle" }'
   ].join('\n');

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
