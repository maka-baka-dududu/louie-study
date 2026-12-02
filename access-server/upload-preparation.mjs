// Temporary ciphertext only. Master keys and selected plaintext stay in page memory.
const MIB=1024*1024,MAX_STAGED=256*MIB,MIN_STAGED=8*MIB;
export function encryptedSpoolFactory(storage,clock=Date.now){
 let staged=0,cleanup;
 return async function begin(size){
  if(!Number.isSafeInteger(size)||!storage?.getDirectory||!storage?.estimate||size<MIN_STAGED||size>MAX_STAGED||staged+size>MAX_STAGED)return null;
  const estimate=await storage.estimate();if(!Number.isFinite(estimate.quota)||!Number.isFinite(estimate.usage)||estimate.quota-estimate.usage<size*2+64*MIB)return null;
  const root=await storage.getDirectory(),dir=await root.getDirectoryHandle('louie-upload-ciphertext-v1',{create:true});
  if(!cleanup)cleanup=(async()=>{for await(const [name]of dir.entries()){const m=/^cipher-(\d+)-[\w-]+$/.exec(name);if(m&&clock()-Number(m[1])>86400000)await dir.removeEntry(name).catch(()=>{})}})().catch(()=>{});
  await cleanup;
  const name='cipher-'+clock()+'-'+crypto.randomUUID(),handle=await dir.getFileHandle(name,{create:true});let writer,removed=false,failed=false,written=0;
  const remove=async()=>{if(removed)return;removed=true;staged-=size;await dir.removeEntry(name).catch(()=>{})};
  staged+=size;
  try{if(!handle.createWritable)throw Error('UNSUPPORTED');writer=await handle.createWritable()}catch{await remove();return null}
  return {
   async write(bytes){if(failed)return;try{await writer.write(bytes);written+=bytes.byteLength}catch{failed=true;await writer.abort?.().catch(()=>{});await remove()}},
   async finish(){if(failed)return null;try{if(written!==size)throw Error('INCOMPLETE');await writer.close();const file=await handle.getFile();if(file.size!==size)throw Error('INCOMPLETE');return file}catch{await writer.abort?.().catch(()=>{});await remove();return null}},
   async dispose(){failed=true;await writer.abort?.().catch(()=>{});await remove()}
  };
 };
}
export class UploadPreparations{
 constructor({encryptSource,hashBlob,beginSpool=async()=>null,maxEntries=4}){this.encryptSource=encryptSource;this.hashBlob=hashBlob;this.beginSpool=beginSpool;this.maxEntries=maxEntries;this.entries=new Map()}
 async prepare({id,file,key,vaultId,check=()=>{},progress=()=>{}}){
  check();let record=this.entries.get(id);
  if(record&&(record.file!==file||record.key!==key||record.vaultId!==vaultId)){await this.release(id);record=null}
  if(!record){while(this.entries.size>=this.maxEntries)await this.release(this.entries.keys().next().value);record={file,key,vaultId,blob:await this.encryptSource(key,vaultId,id,file),sha256:null,dispose:null};this.entries.set(id,record)}
  if(record.sha256)return record;
  let spool;try{spool=await this.beginSpool(record.blob.size)}catch{spool=null}
  try{const source=record.blob,tracked={size:source.size,slice(start,end){return {arrayBuffer:async()=>{check();let bytes;try{bytes=await source.slice(start,end).arrayBuffer()}catch(error){if(error.cancelled)throw error;throw Object.assign(Error('读取／加密文件分块失败（'+String(error.name||'Error')+'）；请保持原文件可用，必要时重新选择。'),{pauseQueue:true,code:'UPLOAD_FILE_READ_FAILED'})}check();await spool?.write(bytes);progress(Math.min(end,source.size),source.size);return bytes}}}};
   const hash=await this.hashBlob(tracked);check();if(!/^[a-f0-9]{64}$/.test(hash))throw Error('HASH_INVALID');const staged=await spool?.finish();check();record.blob=staged||source;record.dispose=staged?()=>spool.dispose():null;record.sha256=hash;return record;
  }catch(error){await spool?.dispose();throw error}
 }
 async release(id){const record=this.entries.get(id);this.entries.delete(id);await record?.dispose?.()}
 async clear(){const old=[...this.entries.values()];this.entries.clear();await Promise.allSettled(old.map(record=>record.dispose?.()))}
}
