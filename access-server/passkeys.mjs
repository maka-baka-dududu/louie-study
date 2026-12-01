import {generateRegistrationOptions,verifyRegistrationResponse,generateAuthenticationOptions,verifyAuthenticationResponse} from '@simplewebauthn/server';
import {b64,unb64,issueSession} from './auth.mjs';
import {issuePrivateGrant,privateLockCookie} from './private-auth.mjs';
const origin='https://louie-study-access.louie-zhuo-lv.workers.dev',rpID=new URL(origin).hostname;
const cookieName='__Host-louie-passkey';
const cookie=(id,age=300)=>`${cookieName}=${id}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
const keyID=s=>typeof s==='string'&&/^[\w-]{1,1500}$/.test(s);
export async function passkeyRoute(request,env,identity,grant,path,H){
 if(!path.startsWith('/auth/passkeys/'))return null;
 if(request.method!=='POST'||request.headers.get('Origin')!==origin||!request.headers.get('Content-Type')?.startsWith('application/json'))return H.fail('无效的通行密钥请求',403);
 const run=async(p,b={})=>{const r=await H.stateCall(env,p,b);if(!r.ok)throw Error('通行密钥设置已变化，请重试');return r.json()};
 try{
 const body=await H.readJSON(request,64000),keys=await run('/passkeys-get'),owner=identity?.role==='edit'&&grant;
 if(path==='/auth/passkeys/list'){if(!owner)return H.fail('请先解锁私密空间',403);const meta=await run('/private-auth-get');return H.json({keys:keys.map(k=>({id:k.id,label:k.label,createdAt:k.createdAt,vaultReady:!!k.vault&&k.vault.version===meta?.version}))})}
 if(path==='/auth/passkeys/remove'){if(!owner||!keyID(body.id))return H.fail('请先解锁私密空间',403);await run('/passkeys-remove',{id:body.id});return H.json({ok:true})}
 if(path==='/auth/passkeys/wrap'){if(!owner||!keyID(body.id))return H.fail('请先解锁私密空间',403);const meta=await run('/private-auth-get'),v=body.vault;if(!v||v.version!==meta?.version||!keyID(v.vaultId)||!keyID(v.iv)||unb64(v.iv).length!==12||!keyID(v.ct)||(unb64(v.ct).length<26||unb64(v.ct).length>1040))return H.fail('解锁配置无效');await run('/passkeys-wrap',{id:body.id,vault:{version:v.version,vaultId:v.vaultId,iv:v.iv,ct:v.ct}});return H.json({ok:true})}
 if(['/auth/passkeys/register/options','/auth/passkeys/authenticate/options'].includes(path)){
  const register=path==='/auth/passkeys/register/options',mode=register?'register':body.mode;
  if(!['register','login','private','bind'].includes(mode))return H.fail('无效操作');
  if(mode!=='login'&&!owner&&mode!=='private')return H.fail('请先解锁私密空间',403);
  if(mode==='private'&&identity?.role!=='edit')return H.fail('请先进入个人模式',403);
  const permitted=mode==='register'?keys:keys.filter(k=>k.authVersion===(env.AUTH_VERSION||'1')&&(!body.id||k.id===body.id)&&(mode!=='private'||k.vault));
  if(register&&keys.length>=5)return H.fail('最多绑定5个通行密钥');if(!register&&!permitted.length)return H.fail('尚未绑定可用通行密钥，请使用密码');
  const rateKey=b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(mode+':'+(request.headers.get('CF-Connecting-IP')||'unknown')+':'+Math.floor(Date.now()/900000))));const limited=await run('/rate',{key:'passkey:'+rateKey});if(!limited.allowed)return H.fail('尝试较多，请稍后重试',429);
  const salt=b64(crypto.getRandomValues(new Uint8Array(32))),options=register?await generateRegistrationOptions({rpID,rpName:'Louie 的小站',userID:new TextEncoder().encode('louie-owner'),userName:'Louie',userDisplayName:'Louie 个人模式',attestationType:'none',authenticatorSelection:{residentKey:'required',userVerification:'required',authenticatorAttachment:'platform'},supportedAlgorithmIDs:[-7,-257],excludeCredentials:keys.map(k=>({id:k.id})),timeout:60000}):await generateAuthenticationOptions({rpID,userVerification:'required',allowCredentials:permitted.map(k=>({id:k.id})),timeout:60000});
  if(register)options.extensions={prf:{eval:{first:salt}}};
  else if(mode==='private'||mode==='bind')options.extensions={prf:{evalByCredential:Object.fromEntries(permitted.map(k=>[k.id,{first:k.salt}]))}};
  const id=b64(crypto.getRandomValues(new Uint8Array(32))),meta=mode==='private'||register?await run('/private-auth-get'):null;
  await run('/passkey-flow-put',{id,value:{mode,challenge:options.challenge,parent:mode==='login'?null:identity.nonce,expires:Date.now()+300000,salt,version:meta?.version,credentialIds:permitted.map(k=>k.id),label:typeof body.label==='string'?body.label.trim().slice(0,40):'我的设备'}});
  return H.json({options},200,{'Set-Cookie':cookie(id)});
 }
 if(['/auth/passkeys/register/verify','/auth/passkeys/authenticate/verify'].includes(path)){
  const raw=(request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1);if(!keyID(raw))return H.fail('验证已过期，请重试',403);
  const flow=await run('/passkey-flow-take',{id:raw});if(!flow||flow.expires<Date.now()||flow.parent&&flow.parent!==identity?.nonce)return H.fail('验证已过期，请重试',403);
  const response=body.response;if(!response||!keyID(response.id))return H.fail('验证信息无效');
  // PRF secrets are never accepted from the network or persisted by the server.
  response.clientExtensionResults={};
  if(flow.mode==='register'){
   if(!owner||flow.version!==(await run('/private-auth-get'))?.version)return H.fail('请重新解锁后绑定',403);
   const verified=await verifyRegistrationResponse({response,expectedChallenge:flow.challenge,expectedOrigin:origin,expectedRPID:rpID,requireUserVerification:true,supportedAlgorithmIDs:[-7,-257]});if(!verified.verified)return H.fail('系统验证未通过',403);const c=verified.registrationInfo.credential;
   await run('/passkeys-add',{value:{id:c.id,publicKey:b64(c.publicKey),counter:c.counter,salt:flow.salt,label:flow.label||'我的设备',createdAt:new Date().toISOString(),authVersion:env.AUTH_VERSION||'1'}});
   return H.json({ok:true,id:c.id,salt:flow.salt,version:flow.version},200,{'Set-Cookie':cookie('',0)});
  }
  const k=keys.find(k=>k.id===response.id);if(!k||k.authVersion!==(env.AUTH_VERSION||'1')||!flow.credentialIds.includes(k.id))return H.fail('此通行密钥不可用',403);
  const result=await verifyAuthenticationResponse({response,expectedChallenge:flow.challenge,expectedOrigin:origin,expectedRPID:rpID,credential:{id:k.id,publicKey:unb64(k.publicKey),counter:k.counter},requireUserVerification:true});if(!result.verified)return H.fail('系统验证未通过',403);
  await run('/passkeys-counter',{id:k.id,expected:k.counter,counter:result.authenticationInfo.newCounter});
  if(flow.mode==='login'){const token=await issueSession('edit',env);const r=H.json({ok:true,role:'edit'},200,{'Set-Cookie':'__Host-louie='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=3600'});r.headers.append('Set-Cookie',privateLockCookie());r.headers.append('Set-Cookie',cookie('',0));return r}
  if(flow.mode==='bind'){if(!owner)return H.fail('请先解锁私密空间',403);return H.json({ok:true,id:k.id,salt:k.salt},200,{'Set-Cookie':cookie('',0)})}
  const meta=await run('/private-auth-get');if(!k.vault||k.vault.version!==meta?.version||flow.version!==meta.version)return H.fail('私密密码已变化，请重新绑定解锁',403);
  const issued=await issuePrivateGrant(env,identity,meta,H),r=H.json({ok:true,vault:k.vault,id:k.id,until:issued.exp},200,{'Set-Cookie':issued.cookie});r.headers.append('Set-Cookie',cookie('',0));return r;
 }
 return H.fail('无效操作',404);
 }catch{return H.fail('通行密钥验证未完成，请重试或使用密码',403)}
}
