import assert from 'node:assert/strict';
import {create,unlock,recover,encryptJSON,decryptJSON,encryptFile,decryptFile,bytes,validConfig} from './vault-core.mjs';
const password='vault-test0',v=await create(password);assert(validConfig(v.config));assert(!JSON.stringify(v.config).includes(password));assert.equal(bytes(v.recovery.secret).length,32);await assert.rejects(unlock(v.config,'wrong-pass0'));
const data={diary:[{title:'私密标题',content:'不会出现在云端明文'}],name:'私人照片.jpg'},box=await encryptJSON(v.key,v.config.id,data);assert(!JSON.stringify(box).includes('私密'));assert.deepEqual(await decryptJSON(await unlock(v.config,password),v.config.id,box),data);
const other=await create('other-test0');await assert.rejects(decryptJSON(other.key,v.config.id,box));await assert.rejects(decryptJSON(v.key,other.config.id,box));
const raw=new Uint8Array(1024*1024+177);for(let i=0;i<raw.length;i++)raw[i]=i%251;const blob=new Blob([raw],{type:'image/jpeg'}),encrypted=await encryptFile(v.key,v.config.id,'file-1',blob),plain=await decryptFile(v.key,v.config.id,'file-1',encrypted,'image/jpeg');assert.deepEqual(new Uint8Array(await plain.arrayBuffer()),raw);assert.equal(plain.type,'image/jpeg');assert(!await encrypted.text().then(s=>s.includes('私人照片')));
await assert.rejects(decryptFile(v.key,v.config.id,'different-id',encrypted));await assert.rejects(decryptFile(v.key,v.config.id,'file-1',encrypted.slice(0,-1)));const corrupt=new Uint8Array(await encrypted.arrayBuffer());corrupt[corrupt.length-1]^=1;await assert.rejects(decryptFile(v.key,v.config.id,'file-1',new Blob([corrupt])));
const one=await encryptFile(v.key,v.config.id,'tiny',new Blob(['x']));assert.equal(await (await decryptFile(v.key,v.config.id,'tiny',one)).text(),'x');await assert.rejects(encryptFile(v.key,v.config.id,'empty',new Blob([])));
const restored=await recover(v.config,v.recovery,'new-test00');assert.deepEqual(await decryptJSON(await unlock(restored.config,'new-test00'),v.config.id,box),data);await assert.rejects(unlock(restored.config,password));await assert.rejects(recover(v.config,other.recovery,'new-test00'));
console.log('Vault crypto: 10-character password, recovery rewrap, non-exportable master key, JSON confidentiality, multi-chunk binary equality, wrong identity, tamper and truncation rejection passed');

{const {create,refreshBox,restoreRefreshKey,encryptJSON,decryptJSON}=await import('./vault-core.mjs');
 const vault=await create('synthetic-refresh-password');
 const cached=refreshBox(vault.key);
 const payload=await encryptJSON(vault.key,vault.config.id,{synthetic:42});
 const reloaded=await restoreRefreshKey(vault.config.id,cached.box,cached.secret);
 assert.equal(reloaded.extractable,false);
 assert.deepEqual(await decryptJSON(reloaded,vault.config.id,payload),{synthetic:42});
 assert.notEqual(refreshBox(reloaded).secret,cached.secret);
 await assert.rejects(restoreRefreshKey('different-vault',cached.box,cached.secret));
 console.log('PASS: one-time reload unwrap preserves non-exportable encryption key and renews the in-memory wrapper.');
}
