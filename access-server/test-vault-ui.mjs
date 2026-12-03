import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs/promises';import {create,encryptJSON,decryptJSON} from './vault-core.mjs';import {lockedOwnerDocument} from './visitor-data.mjs';
const v=await create('ui-test000'),data={version:1,settings:{school:'old'},materials:[{id:'secret',trackId:'privateSpace',fileId:'cipher'}],personal:{privateSpace:{diary:[{id:'d',content:'secret words'}],attachments:[{id:'poster',videoDuration:125.4,videoPoster:{fileId:'cipher',src:'data:image/jpeg;base64,/9j/'}}]},disciplineEntries:[],tracks:[{id:'privateSpace'}]}};
let onSubmit;const registered=new Promise(resolve=>{onSubmit=resolve}),form={password:{value:'ui-test000'},querySelector:()=>({disabled:false}),reset(){this.password.value=''}};Object.defineProperty(form,'onsubmit',{set(fn){onSubmit(fn)}});const status={textContent:''},panel={style:{},set innerHTML(v){assert(v.includes('解密私密空间'))},querySelector:s=>s==='form'?form:status,append(){},remove(){}};
const window={LouiePrivatePage:true},sandbox=vm.createContext({window,document:{createElement:t=>t==='section'?panel:{},body:{append(){}}},location:{pathname:'/private'},Blob,URL,crypto,TextEncoder,TextDecoder,console,fetch(){throw Error('Unlock must not send password to network')},setTimeout,clearTimeout});
new vm.Script(await fs.readFile(new URL('../private-ui/vault-ui.js',import.meta.url),'utf8'),{importModuleDynamically:specifier=>import(specifier==='/vault-core.js'?'./vault-core.mjs':'./visitor-data.mjs')}).runInContext(sandbox);
const outer=lockedOwnerDocument({data,files:{}}).data;outer.settings.school='newer normal update';const result={data:outer,vault:{v:1,config:v.config,payload:await encryptJSON(v.key,v.config.id,data),fileIds:['cipher']}};
const promise=window.LouieVault.prepare(result);const submit=await registered;await submit({preventDefault(){},target:form});const decoded=await promise;assert.equal(decoded.data.personal.privateSpace.diary[0].content,'secret words');assert.equal(decoded.data.settings.school,'newer normal update');assert.equal(form.password.value,'');
const request=await window.LouieVault.wrapWrite('/api/private/state',{method:'PUT',body:JSON.stringify({revision:2,data:decoded.data})}),body=JSON.parse(request.body);assert(!JSON.stringify(body).includes('secret words'));assert(!JSON.stringify(body).includes('data:image/jpeg')); assert(!body.data.personal.privateSpace);assert.deepEqual(body.vault.fileIds,['cipher']);assert.deepEqual(await decryptJSON(v.key,v.config.id,body.vault.payload),decoded.data);
const repeated=await window.LouieVault.wrapWrite('/api/private/state',{method:'PUT',body:JSON.stringify({revision:3,data:decoded.data})});assert.deepEqual(JSON.parse(repeated.body).vault.payload,body.vault.payload,'unchanged plaintext reuses authenticated ciphertext to avoid duplicate snapshots');
console.log('Private UI: client-only password unlock, preserving newer normal updates, clearing password field, and encrypting outbound state before network passed');
// New entry flow: one password form verifies the gate and decrypts locally, without a second prompt.
{
 let submitReady;const ready=new Promise(r=>submitReady=r);let panels=0,authCalls=0;const f={password:{value:'ui-test000'},querySelector:()=>({disabled:false}),reset(){this.password.value=''}};Object.defineProperty(f,'onsubmit',{set(fn){submitReady(fn)}});
 const p={style:{},set innerHTML(v){assert(v.includes('解锁私密空间'))},querySelector:s=>s==='form'?f:{textContent:''},append(){},remove(){}};
 const win={LouiePrivatePage:true},ctx=vm.createContext({window:win,document:{createElement:t=>{if(t==='section'){panels++;return p}return {}},body:{append(){}}},location:{pathname:'/private'},Blob,URL,crypto,TextEncoder,TextDecoder,setTimeout,clearTimeout,localStorage:{setItem(){throw Error('must not persist password')}},fetch:async(path,opt={})=>{if(path==='/auth/private/status')return Response.json({configured:true});if(path==='/auth/private'){assert.equal(JSON.parse(opt.body).password,'ui-test000');authCalls++;return Response.json({ok:true})}if(path==='/api/private/bootstrap')return Response.json({data:outer,vault:result.vault});throw Error('unexpected request')}});
 new vm.Script(await fs.readFile(new URL('../private-ui/vault-ui.js',import.meta.url),'utf8'),{importModuleDynamically:specifier=>import(specifier==='/vault-core.js'?'./vault-core.mjs':'./visitor-data.mjs')}).runInContext(ctx);
 const entered=win.LouieVault.enter();await (await ready)({preventDefault(){},target:f});const opened=await win.LouieVault.prepare(await entered);assert.equal(opened.data.personal.privateSpace.diary[0].content,'secret words');assert.equal(panels,1);assert.equal(authCalls,1);assert.equal(f.password.value,'');console.log('Single-entry password: exactly one form and one authentication call, followed by local decryption; no browser credential storage');
}
// A verified passkey provides the locally unwrapped password; no password authentication request.
{
 let submitReady;const ready=new Promise(r=>submitReady=r),button={disabled:false},f={password:{value:''},reset(){this.password.value=''},querySelector:()=>({disabled:false})};Object.defineProperty(f,'onsubmit',{set(fn){submitReady(fn)}});
 const p={style:{},set innerHTML(v){assert(v.includes('使用通行密钥解锁'))},querySelector:s=>s==='form'?f:s==='#vault-passkey'?button:{textContent:''},append(){},remove(){}};
 const win={LouiePrivatePage:true,LouiePasskeys:{unlock:async()=> 'ui-test000'}},ctx=vm.createContext({window:win,document:{createElement:t=>t==='section'?p:{},body:{append(){}}},location:{pathname:'/private'},Blob,URL,crypto,TextEncoder,TextDecoder,setTimeout,clearTimeout,fetch:async path=>{if(path==='/auth/private/status')return Response.json({configured:true});if(path==='/api/private/bootstrap')return Response.json({data:outer,vault:result.vault});throw Error('Passkey unlock must not send a plaintext password')}});
 new vm.Script(await fs.readFile(new URL('../private-ui/vault-ui.js',import.meta.url),'utf8'),{importModuleDynamically:specifier=>import(specifier==='/vault-core.js'?'./vault-core.mjs':'./visitor-data.mjs')}).runInContext(ctx);
 const entering=win.LouieVault.enter();await ready;await button.onclick();const opened=await win.LouieVault.prepare(await entering);assert.equal(opened.data.personal.privateSpace.diary[0].content,'secret words');console.log('Passkey entry: local password unwrap unlocks existing vault without posting the password or creating another password form.');
}

// Exercise the touch gesture independently of a browser's native pull-to-refresh.
{
 const text=await fs.readFile(new URL('../private-ui/vault-ui.js',import.meta.url),'utf8');
 const gestureCode=text.slice(text.indexOf('function installPrivatePullRefresh()'),text.indexOf('async function enter()'));
 const listeners={},target={closest:()=>null};
 let refreshes=0,dialog=false,prevented=0;
 const view={window:{scrollY:0},document:{
  scrollingElement:{scrollTop:0},querySelector:()=>dialog?{}:null,
  addEventListener:(name,fn)=>{listeners[name]=fn}
 },refreshPrivateTab:async()=>{refreshes++}};
 vm.runInNewContext(gestureCode+'\ninstallPrivatePullRefresh();',view);
 const touch=(name,x,y)=>listeners[name]({target,touches:[{clientX:x,clientY:y}],cancelable:true,preventDefault:()=>prevented++});
 touch('touchstart',10,20);touch('touchmove',12,120);listeners.touchend();
 assert.equal(refreshes,1);assert.equal(prevented,1);await Promise.resolve();
 touch('touchstart',10,20);touch('touchmove',110,30);listeners.touchend();assert.equal(refreshes,1);
 view.window.scrollY=50;touch('touchstart',10,20);touch('touchmove',10,120);listeners.touchend();assert.equal(refreshes,1);
 view.window.scrollY=0;dialog=true;touch('touchstart',10,20);touch('touchmove',10,120);listeners.touchend();assert.equal(refreshes,1);
 console.log('PASS: pull refresh triggers from the page top only; sideways gestures, scrolling and open dialogs do not reload.');
}
