// Browser-side authenticated encryption. No passwords, recovery secrets or raw keys are persisted.
const enc=new TextEncoder(),dec=new TextDecoder(),CHUNK=1024*1024,MAX=20*1024*1024*1024;
export function b64(v){let s='';for(let i=0;i<v.length;i+=8192)s+=String.fromCharCode(...v.subarray(i,i+8192));return btoa(s).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')}
export function bytes(s){if(typeof s!=='string'||!/^[\w-]+$/.test(s))throw Error('加密数据格式不正确');return Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0))}
const random=n=>crypto.getRandomValues(new Uint8Array(n));
const key=raw=>crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
export async function digest(v){return b64(new Uint8Array(await crypto.subtle.digest('SHA-256',v)))}
async function passwordKey(password,salt){if(typeof password!=='string'||password.length<10||password.length>256)throw Error('密码需为10至256个字符');const k=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function seal(k,raw,aad){const iv=random(12);return {iv:b64(iv),ct:b64(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(aad),tagLength:128},k,raw)))}}
async function open(k,box,aad){if(!box||bytes(box.iv).length!==12)throw Error('加密数据格式不正确');return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(box.iv),additionalData:enc.encode(aad),tagLength:128},k,bytes(box.ct)))}
// Wrap the live key in memory for an explicitly requested, single-use reload.
const refreshBoxes=new WeakMap();
async function liveKey(raw,id){
 const live=await key(raw),secret=random(32);
 try{
  refreshBoxes.set(live,{secret:b64(secret),box:await seal(await key(secret),raw,id+':refresh')});
  return live;
 }finally{secret.fill(0)}
}
export function refreshBox(live){return refreshBoxes.get(live)}
export async function restoreRefreshKey(id,box,secret){
 const wrapping=bytes(secret);
 let raw;
 try{
  if(wrapping.length!==32)throw Error('刷新凭据无效');
  raw=await open(await key(wrapping),box,id+':refresh');
  if(raw.length!==32)throw Error('刷新凭据无效');
  return await liveKey(raw,id);
 }finally{wrapping.fill(0);raw?.fill(0)}
}
export async function recoveryProof(secret){const raw=bytes(secret);if(raw.length!==32)throw Error('恢复密钥格式不正确');return digest(enc.encode('louie-recovery-proof-v1:'+secret))}
export async function create(password){const raw=random(32),recovery=random(32),salt=random(16),id=crypto.randomUUID(),secret=b64(recovery);const config={v:1,id,kdf:'PBKDF2-SHA256',iterations:600000,salt:b64(salt),password:await seal(await passwordKey(password,salt),raw,id+':password'),recovery:await seal(await key(recovery),raw,id+':recovery'),proofHash:await digest(enc.encode(await recoveryProof(secret)))};const result={config,key:await liveKey(raw,id),recovery:{format:'louie-vault-recovery',v:1,id,secret}};raw.fill(0);recovery.fill(0);return result}
export function validConfig(c){try{return c?.v===1&&/^[\w-]{1,100}$/.test(c.id)&&c.kdf==='PBKDF2-SHA256'&&c.iterations===600000&&bytes(c.salt).length===16&&[c.password,c.recovery].every(b=>bytes(b.iv).length===12&&bytes(b.ct).length===48)&&bytes(c.proofHash).length===32}catch{return false}}
export async function unlock(config,password){if(!validConfig(config))throw Error('加密配置格式不正确');try{const raw=await open(await passwordKey(password,bytes(config.salt)),config.password,config.id+':password');try{return await liveKey(raw,config.id)}finally{raw.fill(0)}}catch{throw Error('解密密码不正确，或加密配置损坏；可使用离线恢复文件。')}}
export async function recover(config,recovery,password){if(!validConfig(config)||recovery?.format!=='louie-vault-recovery'||recovery.id!==config.id)throw Error('恢复文件不属于这个私密空间');const proof=await recoveryProof(recovery.secret);if(await digest(enc.encode(proof))!==config.proofHash)throw Error('恢复密钥不正确');const secret=bytes(recovery.secret);let raw;try{raw=await open(await key(secret),config.recovery,config.id+':recovery')}finally{secret.fill(0)}const salt=random(16),next={...config,salt:b64(salt),password:await seal(await passwordKey(password,salt),raw,config.id+':password')};const k=await key(raw);raw.fill(0);return {config:next,key:k,proof}}
export const encryptJSON=(k,id,v)=>seal(k,enc.encode(JSON.stringify(v)),id+':records');
export const decryptJSON=async(k,id,v)=>JSON.parse(dec.decode(await open(k,v,id+':records')));
export async function encryptFile(k,vaultId,fileId,blob){if(!blob.size||blob.size>MAX)throw Error('单份最多20 GiB');const size=blob.size,header={v:1,vaultId,fileId,size,chunk:CHUNK},raw=enc.encode(JSON.stringify(header)),length=new Uint8Array(4);new DataView(length.buffer).setUint32(0,raw.length);const parts=[length,raw];for(let p=0,i=0;p<size;p+=CHUNK,i++){const iv=random(12),body=await blob.slice(p,p+CHUNK).arrayBuffer();parts.push(iv,await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(JSON.stringify(header)+':'+i),tagLength:128},k,body))}return new Blob(parts,{type:'application/octet-stream'})}
export async function decryptFile(k,vaultId,fileId,blob,mime='application/octet-stream'){if(blob.size<4)throw Error('加密文件不完整');const n=new DataView(await blob.slice(0,4).arrayBuffer()).getUint32(0);if(n>2048||n<1)throw Error('加密文件头不正确');const raw=await blob.slice(4,4+n).text(),h=JSON.parse(raw);if(h.v!==1||h.vaultId!==vaultId||h.fileId!==fileId||h.chunk!==CHUNK||!Number.isSafeInteger(h.size)||h.size<1||h.size>MAX||blob.size!==4+n+h.size+28*Math.ceil(h.size/CHUNK))throw Error('加密文件不完整或不属于此空间');const parts=[];for(let p=4+n,i=0,left=h.size;left>0;i++){const count=Math.min(CHUNK,left),iv=new Uint8Array(await blob.slice(p,p+12).arrayBuffer()),ct=await blob.slice(p+12,p+12+count+16).arrayBuffer();parts.push(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:enc.encode(raw+':'+i),tagLength:128},k,ct));p+=12+count+16;left-=count}return new Blob(parts,{type:mime})}
// Re-readable encrypted source: only the requested chunks are held in memory.
// Its IVs belong to this immutable Blob and are reused only for identical bytes on retries.
export async function encryptedUploadSource(k,vaultId,fileId,blob){
 if(!blob.size||blob.size>MAX)throw Error('单份最多20 GiB');
 const header={v:1,vaultId,fileId,size:blob.size,chunk:CHUNK},raw=enc.encode(JSON.stringify(header)),prefix=new Uint8Array(4+raw.length);new DataView(prefix.buffer).setUint32(0,raw.length);prefix.set(raw,4);
 const count=Math.ceil(blob.size/CHUNK),ivs=Array.from({length:count},()=>random(12)),size=prefix.length+blob.size+28*count,unit=CHUNK+28;
 let cachedIndex=-1,cached;
 const chunk=async i=>{if(cachedIndex===i)return cached;const body=await blob.slice(i*CHUNK,Math.min((i+1)*CHUNK,blob.size)).arrayBuffer(),ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:ivs[i],additionalData:enc.encode(JSON.stringify(header)+':'+i),tagLength:128},k,body)),bytes=new Uint8Array(12+ct.length);bytes.set(ivs[i]);bytes.set(ct,12);cachedIndex=i;cached=bytes;return bytes};
 return {size,type:'application/octet-stream',slice(start=0,end=size){start=Math.max(0,start<0?size+start:start);end=Math.min(size,end<0?size+end:end);const read=async()=>{const out=new Uint8Array(Math.max(0,end-start));let position=start,target=0;while(position<end){if(position<prefix.length){const n=Math.min(end,prefix.length)-position;out.set(prefix.subarray(position,position+n),target);position+=n;target+=n}else{const i=Math.floor((position-prefix.length)/unit),offset=(position-prefix.length)%unit,bytes=await chunk(i),n=Math.min(end-position,bytes.length-offset);out.set(bytes.subarray(offset,offset+n),target);position+=n;target+=n}}return out.buffer};return {arrayBuffer:read,text:async()=>dec.decode(await read())}}};
}
// Used for explicit downloads to a user-selected file; no decrypted browser cache is created.
export async function decryptFileToWritable(k,vaultId,fileId,source,writable){
 try{const n=new DataView(await source.slice(0,4).arrayBuffer()).getUint32(0);if(n<1||n>2048)throw Error('加密文件头不正确');const raw=await source.slice(4,4+n).text(),h=JSON.parse(raw);if(h.v!==1||h.vaultId!==vaultId||h.fileId!==fileId||h.chunk!==CHUNK||!Number.isSafeInteger(h.size)||h.size<1||h.size>MAX||source.size!==4+n+h.size+28*Math.ceil(h.size/CHUNK))throw Error('加密文件不完整或不属于此空间');for(let p=4+n,i=0,left=h.size;left>0;i++){const count=Math.min(CHUNK,left),iv=new Uint8Array(await source.slice(p,p+12).arrayBuffer()),ct=await source.slice(p+12,p+12+count+16).arrayBuffer();await writable.write(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:enc.encode(raw+':'+i),tagLength:128},k,ct));p+=12+count+16;left-=count}await writable.close()}catch(e){await writable.abort?.().catch(()=>{});throw e}
}
