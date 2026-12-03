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
