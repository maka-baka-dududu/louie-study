import {privateMediaResponse} from '/private-media.js';
const media=new Map();
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('message',event=>{const value=event.data||{},port=event.ports?.[0],clientId=event.source?.id;if(!clientId)return;for(const [id,item]of media)if(item.expires<=Date.now())media.delete(id);
 if(value.type==='forget'){const item=media.get(value.token);if(item?.clientId===clientId){item.expires=0;media.delete(value.token)}return}
 if(value.type!=='preview'||!/^[\w-]{1,100}$/.test(value.fileId||'')||!/^[\w-]{1,100}$/.test(value.vaultId||'')||!value.key||!Number.isSafeInteger(value.size)||value.size<1||value.size>20*1024**3||!/^video\/[\w.+-]+$/.test(value.mime||'')){port?.postMessage({error:'预览参数无效'});return}
 if(media.size>=16){port?.postMessage({error:'预览过多，请先关闭其他预览'});return}const token=crypto.randomUUID();media.set(token,{clientId,key:value.key,fileId:value.fileId,vaultId:value.vaultId,size:value.size,mime:value.mime,expires:Math.min(Number(value.expires)||0,Date.now()+15*60000)});port?.postMessage({token,url:'/__private_media/'+token});
});
self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(url.origin!==self.location.origin||!url.pathname.startsWith('/__private_media/'))return;const token=url.pathname.slice('/__private_media/'.length);event.respondWith(privateMediaResponse(event.request,media.get(token),event.clientId))});
