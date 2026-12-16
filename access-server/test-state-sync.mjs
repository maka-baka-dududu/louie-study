import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs/promises';
import {AccessState} from './worker.mjs';
import {expandStateChange,readStateWrite} from './state-sync.mjs';

const app=await fs.readFile(new URL('../private-ui/app.js',import.meta.url),'utf8');
const storage=new Map([['head',{driveId:'start',revision:7}]]);
storage.transaction=fn=>fn(storage);
storage.put=(k,v)=>storage.set(k,v);
const server=new AccessState({storage},{GOOGLE_CLIENT_ID:'mock',GOOGLE_CLIENT_SECRET:'mock',DRIVE_REFRESH_TOKEN:'mock',DRIVE_ROOT_ID:'mock'});
const data={version:1,settings:{},mastery:{},materials:[],personal:{tracks:[],privateSpace:{diary:['hidden']},workSpace:{notes:Array.from({length:4000},(_,i)=>({id:String(i),text:'客户跟进记录以及附件说明'.repeat(5)}))}}};
let saved={id:'base',format:'louie-private-sync',version:1,files:{},data},uploads=0;
const oldFetch=globalThis.fetch;
globalThis.fetch=async(url,init)=>{
 if(url.includes('oauth2.googleapis.com'))return Response.json({access_token:'fake',expires_in:3600});
 if(url.includes('/upload/drive/')){
  saved=JSON.parse(init.body.split('\r\n\r\n').at(-1).split('\r\n--')[0]);
  return Response.json({id:'fake'+(++uploads)});
 }
 if(url.includes('alt=media'))return Response.json(saved);
 throw Error('No live requests permitted');
};
const rpc=(path,options={})=>server.fetch(new Request('https://internal/execute-api',{...options,headers:{...options.headers,'X-Louie-Internal-Identity':JSON.stringify({version:'1',role:'edit',nonce:'test',exp:Math.floor(Date.now()/1000)+100}),'X-Louie-Internal-Path':path}}));
try{
 const initial=await(await rpc('/api/bootstrap')).json();
 assert.equal(initial.stateSync,1);
 const input=initial.data;
 assert(!input.personal.privateSpace);
 const sent=[];
 const context=vm.createContext({window:{LouieLocal:initial,LouieGateway:true,LouieAccessRole:'edit'},location:{pathname:'/'},crypto,CompressionStream,TextEncoder,Response,Blob,
  document:{querySelector:()=>({remove(){}})},fetch:(path,opt)=>{sent.push({size:new Blob([opt.body]).size,type:opt.headers['Content-Type']});return rpc(path,opt)}});
 vm.runInContext(app.slice(app.indexOf('const compactState='),app.indexOf('let db=blank()'))+
   app.slice(app.indexOf('const localDisk='),app.indexOf('save=function(){if(!localDisk)')),context);
 const note=input.personal.workSpace.notes[2000];
 note.text='跟进客户😀';
 const first=context.persistCandidate(input);
 assert.equal(first,context.persistCandidate(input));
 await first;
 assert.equal(uploads,1);assert.equal(sent.length,1);assert(sent[0].size<300);
 assert.deepEqual(saved.data.personal.privateSpace,{diary:['hidden']});
 assert.deepEqual(saved.data.personal.workSpace,input.personal.workSpace);
 console.log('Single edit bytes:',Buffer.byteLength(JSON.stringify({revision:7,data:input})),'=>',sent[0].size);
 note.text='跟进客户😁';await context.persistCandidate(input);
 assert.equal(saved.data.personal.workSpace.notes[2000].text,note.text);
 const count=sent.length;
 server.snapshotCache.entry.raw=server.snapshotCache.entry.raw.replace('"settings":{}','"settings":{"other":1}');
 note.text='changed';await context.persistCandidate(input);
 assert.equal(sent.length,count+2);assert.equal(sent.at(-1).type,'application/vnd.louie.state+gzip');
 assert.deepEqual(saved.data.personal.workSpace,input.personal.workSpace);
 console.log('Compressed full fallback bytes:',sent.at(-1).size);
 const jobs=['A','B','A'].map(x=>{note.text=x;return context.persistCandidate(input)});
 await Promise.all(jobs);assert.equal(saved.data.personal.workSpace.notes[2000].text,'A');assert.equal(uploads,6);
 storage.get('head').revision++;
 note.text='stale';const before=sent.length;
 await assert.rejects(context.persistCandidate(input),e=>e.status===409);
 assert.equal(sent.length,before+1);assert.equal(uploads,6);
 await assert.rejects(expandStateChange(input,{start:-1,end:1,insert:'x',digest:'0'.repeat(64)}));
 const bad=new Request('https://internal',{method:'PUT',headers:{'Content-Type':'application/vnd.louie.state+gzip'},body:'bad'});
 await assert.rejects(readStateWrite(bad,()=>{},false));
 assert.equal((await rpc('/api/state',{method:'PUT',headers:{'Content-Type':'application/vnd.louie.state+gzip'},body:'bad'})).status,400);
 console.log('PASS: private fields, duplicate saves, Unicode, gzip fallback, order, conflicts and invalid inputs');
}finally{globalThis.fetch=oldFetch}
