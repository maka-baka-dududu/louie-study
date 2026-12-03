import assert from 'node:assert/strict';
import {inquiryAssistRoute,inquiryDraft} from './inquiry-assist.mjs';

const mail='From: Alex <alex@example.com>\nSubject: Router inquiry\nCould we try two units?';
const draft={name:'Example Distribution',country:'',contact:'Alex',email:'alex@example.com',
 background:'',subject:'Router inquiry',answer:'客户想试用两台路由器。',nextStep:'确认所需型号。',kind:'客户来信'};
assert.equal(inquiryDraft({...draft,email:'other@example.com',date:'2026-02-30'},mail).email,'');
assert.equal(inquiryDraft({...draft,date:'2026-02-30'},mail).date,'');
assert.throws(()=>inquiryDraft({...draft,answer:''},mail));

let providerCalls=0,unlocked=0,blocked=false;
const originalFetch=globalThis.fetch;
globalThis.fetch=async(url,options)=>{
 assert.equal(url,'https://api.deepseek.com/chat/completions');
 assert.equal(JSON.parse(options.body).messages[1].content,mail,'only the user-selected email goes to the model');
 providerCalls++;
 return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({...draft,ignored:'discard'})}}]});
};
const responseJSON=(value,status=200)=>Response.json(value,{status});
const H={
 json:responseJSON,fail:(error,status)=>responseJSON({error},status),readJSON:request=>request.json(),
 stateCall:async(_,path)=>{
  if(path==='/teacher-lock')return responseJSON({acquired:!blocked});
  if(path==='/teacher-unlock')unlocked++;
  return responseJSON(null);
 }
};
const request=(allowDeepSeek=true)=>new Request('https://example.com/api/work/inquiry-assist',{
 method:'POST',body:JSON.stringify({mail,allowDeepSeek,unused:'not transmitted'})
});
try{
 const env={DEEPSEEK_API_KEY:'synthetic-only'};
 assert.equal((await inquiryAssistRoute(request(),env,{role:'read'},H)).status,403);
 assert.equal((await inquiryAssistRoute(request(false),env,{role:'edit'},H)).status,400);
 blocked=true;
 assert.equal((await inquiryAssistRoute(request(),env,{role:'edit'},H)).status,409);
 assert.equal(providerCalls,0);
 assert.equal(unlocked,0);
 blocked=false;
 const result=await (await inquiryAssistRoute(request(),env,{role:'edit'},H)).json();
 assert.equal(result.draft.email,draft.email);
 assert.equal(result.draft.answer,draft.answer);
 assert(!Object.hasOwn(result.draft,'ignored'));
 assert.match(result.fingerprint,/^[a-f0-9]{64}$/);
 assert.equal(unlocked,1);
}finally{globalThis.fetch=originalFetch}
console.log('PASS: owner and consent gates, minimal provider payload, structured draft validation and lease release.');

{
 const stored={format:'louie-private-sync',version:1,id:'s1',data:{version:1,mastery:{},settings:{},personal:{workSpace:{notes:[],customers:[]}}},files:{}};
 let savedDoc=null;
 const {inquiryInboxRoute,verifySyncBearer}=await import('./inquiry-assist.mjs');
 const H={json:(v,s=200)=>Response.json(v,{status:s}),fail:(e,s=400)=>Response.json({error:e},{status:s}),readJSON:async r=>r.json(),head:async()=>({revision:1,driveId:'d1'}),document:async()=>stored,storeSnapshot:async doc=>{savedDoc=doc;return Response.json({revision:2})}};
 const env={INQUIRY_SYNC_TOKEN:'synthetic-sync-token-32-characters-long'};
 assert.equal(await verifySyncBearer(new Request('https://x/api/work/inquiry-inbox',{headers:{Authorization:'Bearer '+env.INQUIRY_SYNC_TOKEN}}),env),true);
 assert.equal(await verifySyncBearer(new Request('https://x/api/work/inquiry-inbox',{headers:{Authorization:'Bearer wrong'}}),env),false);
 const denied=await inquiryInboxRoute(new Request('https://x/api/work/inquiry-inbox',{method:'POST',body:JSON.stringify({items:[]})}),env,{role:'read'},H);
 assert.equal(denied.status,403);
 const ok=await inquiryInboxRoute(new Request('https://x/api/work/inquiry-inbox',{method:'POST',body:JSON.stringify({items:[{messageId:'<m1@test>',folder:'Cudy / 客户 / 开发信',date:'2026-12-03',sender:'buyer@example.com',subject:'RFQ Wi-Fi 6',mail:'From: buyer@example.com\nSubject: RFQ Wi-Fi 6\n\nInterested in router.'},{messageId:'<m1@test>',folder:'Cudy / 客户 / 开发信',date:'2026-12-03',sender:'buyer@example.com',subject:'RFQ Wi-Fi 6',mail:'From: buyer@example.com\nSubject: RFQ Wi-Fi 6\n\nInterested in router.'}]})}),env,{role:'edit'},H);
 assert.equal(ok.status,200);
 const body=await ok.json();
 assert.equal(body.added,1);assert.equal(body.skipped,1);assert.equal(savedDoc.data.personal.workSpace.inquiryInbox.length,1);
 console.log('PASS: inquiry-inbox enforces owner/bearer auth, deduplicates by messageId/fingerprint and stores pending inquiries without calling AI.');
}
