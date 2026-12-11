import assert from 'node:assert/strict';import worker,{AccessState} from './worker.mjs';import {issueSession,session} from './auth.mjs';import {issuePrivateGrant} from './private-auth.mjs';
const values=new Map([['head',{revision:1,driveId:'snapshot',vaultEnabled:false}],['private-auth',{version:'synthetic-version'}]]),storage={get:async k=>values.get(k),put:async(k,v)=>values.set(k,v),delete:async k=>values.delete(k),transaction:async fn=>fn(storage)},env={SESSION_SECRET:'synthetic-execution-secret-'.repeat(3),AUTH_VERSION:'1',READ_VERIFIER:'configured',EDIT_VERIFIER:'configured',DRIVE_ROOT_ID:'root',DRIVE_REFRESH_TOKEN:'synthetic-refresh',GOOGLE_CLIENT_ID:'synthetic',GOOGLE_CLIENT_SECRET:'synthetic'},state=new AccessState({storage},env),calls=[];env.ACCESS_STATE={idFromName:()=>0,get:()=>({fetch:async(input,options)=>{const r=input instanceof Request?input:new Request(input,options);calls.push(new URL(r.url).pathname);return state.fetch(r)}})};
storage.list=async({prefix})=>new Map([...values].filter(([key])=>key.startsWith(prefix)));
const edit=await issueSession('edit',env),read=await issueSession('read',env);
const owner=(token,body)=>worker.fetch(new Request('https://site/api/work/shared-meetings',{method:body?'POST':'GET',headers:{Cookie:'__Host-louie='+token,'Content-Type':'application/json',Origin:'https://site'},body:body?JSON.stringify(body):undefined}),env,{});
const team=(method='GET',origin='https://maka-baka-dududu.github.io',authorization='Bearer github_pat_syntheticTestToken')=>worker.fetch(new Request('https://site/api/team-meetings',{method,headers:{Origin:origin,Authorization:authorization}}),env,{});
const data={op:'publish',confirmed:true,id:'note1',title:'Demo',date:'2026-12-15',content:'Demo summary',actions:'next',transcript:'never share',privateNote:'private'};
const orig=globalThis.fetch;
try{
 globalThis.fetch=async url=>{assert.ok(String(url).startsWith('https://api.github.com/repos/maka-baka-dududu/cudy-work-data'));return Response.json({private:true})};
 assert.equal((await owner(read,data)).status,403);
 assert.equal((await owner(read)).status,403);
 assert.equal((await team('POST')).status,405);
 assert.equal((await team('GET','https://bad.example')).status,403);
 assert.equal((await team('GET',undefined,'')).status,403);
 assert.equal((await owner(edit,{...data,confirmed:false})).status,400);
 assert.equal((await owner(edit,data)).status,200);
 assert.equal((await owner(edit,{...data,title:'Updated'})).status,200);
 const records=(await(await team()).json()).meetings;
 assert.equal(records.length,1);assert.equal(records[0].title,'Updated');
 assert.deepEqual(Object.keys(records[0]).sort(),['actions','content','date','id','published','title']);
 assert.equal((await owner(edit,{op:'remove',id:data.id,confirmed:true})).status,200);
 assert.deepEqual((await(await team()).json()).meetings,[]);
 console.log('PASS: owner-only, auth, CORS, no transcript, replacement and withdrawal');
}finally{globalThis.fetch=orig}
