import assert from 'node:assert/strict';
import {passkeyRoute} from './passkeys.mjs';
import {AccessState} from './worker.mjs';
import {b64,unb64,session} from './auth.mjs';
import {isoCBOR} from '@simplewebauthn/server/helpers';
const origin='https://louie-study-access.louie-zhuo-lv.workers.dev',rpID=new URL(origin).hostname,enc=new TextEncoder();
const values=new Map([['private-auth',{version:'private-v1'}]]),storage={get:async k=>structuredClone(values.get(k)),put:async(k,v)=>values.set(k,structuredClone(v)),delete:async k=>values.delete(k),transaction:async f=>f(storage)};
const env={SESSION_SECRET:'passkey-tests-only-'.repeat(3),AUTH_VERSION:'1'},obj=new AccessState({storage},env),identity={role:'edit',nonce:'owner-session',exp:Math.floor(Date.now()/1000)+3600};
const H={json:(v,status=200,extra={})=>Response.json(v,{status,headers:extra}),fail:(error,status=400)=>Response.json({error},{status}),readJSON:r=>r.json(),stateCall:(_env,path,body={})=>obj.fetch(new Request('https://internal'+path,{method:'POST',body:JSON.stringify(body)}))};
let cookie='';const request=(path,body,who=identity,grant=true,reqOrigin=origin)=>passkeyRoute(new Request(origin+path,{method:'POST',headers:{Origin:reqOrigin,'Content-Type':'application/json',Cookie:cookie,'CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify(body)}),env,who,grant,path,H);
async function start(mode){const path=mode==='register'?'/auth/passkeys/register/options':'/auth/passkeys/authenticate/options',r=await request(path,mode==='register'?{}:{mode});assert.equal(r.status,200);cookie=r.headers.get('Set-Cookie').split(';')[0];return (await r.json()).options}
const concat=(...a)=>{const out=new Uint8Array(a.reduce((n,v)=>n+v.length,0));let p=0;for(const x of a){out.set(x,p);p+=x.length}return out};
const kp=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']),jwk=await crypto.subtle.exportKey('jwk',kp.publicKey),id=crypto.getRandomValues(new Uint8Array(32)),credId=b64(id),rpHash=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(rpID)));
const cose=isoCBOR.encode(new Map([[1,2],[3,-7],[-1,1],[-2,unb64(jwk.x)],[-3,unb64(jwk.y)]]));
const client=(type,challenge,site=origin)=>enc.encode(JSON.stringify({type,challenge,origin:site,crossOrigin:false}));
assert.equal((await request('/auth/passkeys/register/options',{},null,false)).status,403);
assert.equal((await request('/auth/passkeys/list',{},identity,false)).status,403);
assert.equal((await request('/auth/passkeys/authenticate/options',{mode:'login'},null,false,'https://evil.test')).status,403);
const reg=await start('register');assert.equal(reg.authenticatorSelection.userVerification,'required');
const authData=concat(rpHash,new Uint8Array([0x45]),new Uint8Array(4),new Uint8Array(16),new Uint8Array([0,id.length]),id,cose),att=isoCBOR.encode(new Map([['fmt','none'],['attStmt',new Map()],['authData',authData]]));
const registered=await request('/auth/passkeys/register/verify',{response:{id:credId,rawId:credId,type:'public-key',response:{attestationObject:b64(att),clientDataJSON:b64(client('webauthn.create',reg.challenge)),transports:['internal']},clientExtensionResults:{prf:{results:{first:'must-not-be-persisted'}}}}});assert.equal(registered.status,200);assert.equal(values.get('passkeys').length,1);assert(!JSON.stringify(values.get('passkeys')).includes('must-not-be-persisted'));
function der(raw){const r=new Uint8Array(raw),integer=a=>{let b=a;while(b.length>1&&b[0]===0)b=b.slice(1);if(b[0]&128)b=concat(new Uint8Array([0]),b);return concat(new Uint8Array([2,b.length]),b)},body=concat(integer(r.slice(0,32)),integer(r.slice(32)));return concat(new Uint8Array([0x30,body.length]),body)}
async function assertion(o,site=origin,uv=true){const cd=client('webauthn.get',o.challenge,site),ad=concat(rpHash,new Uint8Array([uv?5:1]),new Uint8Array(4)),hash=new Uint8Array(await crypto.subtle.digest('SHA-256',cd)),sig=der(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},kp.privateKey,concat(ad,hash)));return {id:credId,rawId:credId,type:'public-key',response:{clientDataJSON:b64(cd),authenticatorData:b64(ad),signature:b64(sig)},clientExtensionResults:{}}}
const login=await start('login'),body={response:await assertion(login)},logged=await request('/auth/passkeys/authenticate/verify',body,null,false);assert.equal(logged.status,200);const token=/__Host-louie=([^;]+)/.exec(logged.headers.get('Set-Cookie'))[1];assert.equal((await session(token,env)).role,'edit');assert.equal((await request('/auth/passkeys/authenticate/verify',body,null,false)).status,403);
const wrongOrigin=await start('login');assert.equal((await request('/auth/passkeys/authenticate/verify',{response:await assertion(wrongOrigin,'https://evil.test')},null,false)).status,403);
const noUV=await start('login');assert.equal((await request('/auth/passkeys/authenticate/verify',{response:await assertion(noUV,origin,false)},null,false)).status,403);
assert.equal((await request('/auth/passkeys/wrap',{id:credId,vault:{version:'private-v1',vaultId:'vault1',iv:b64(new Uint8Array(12)),ct:b64(new Uint8Array(48))}})).status,200);
const priv=await start('private'),unlocked=await request('/auth/passkeys/authenticate/verify',{response:await assertion(priv)},identity,false);assert.equal(unlocked.status,200);assert(unlocked.headers.get('Set-Cookie').includes('__Host-louie-private='));assert.equal((await unlocked.json()).vault.version,'private-v1');
values.set('private-auth',{version:'private-v2'});const stale=await start('private');assert.equal((await request('/auth/passkeys/authenticate/verify',{response:await assertion(stale)},identity,false)).status,403);
assert.equal((await request('/auth/passkeys/remove',{id:credId})).status,200);assert.equal(values.get('passkeys').length,0);
console.log('PASS: real ES256 registration/signatures; origin, UV and replay checks; owner/private registration gate; private grant, password-version binding, secret exclusion and removal.');
