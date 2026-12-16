/* Personal-mode workspace. File bytes remain in the authenticated private Drive service. */
(function(){
const id='privateSpace',owner=()=>window.LouieAccessRole==='edit'&&window.LouiePrivatePage===true,empty=()=>({diary:[],attachments:[],goals:[],pendingDeletes:[],emergencyVault:[],capsules:[]}),state=()=>({...empty(),...(db.personal.privateSpace||{})}),isDecoy=()=>state().isDecoy===true;let tab='home',queue=Promise.resolve();
const dateOK=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
const idOK=s=>typeof s==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(s),text=(s,n)=>typeof s==='string'&&s.length<=n;
function diaryOK(e){return e&&idOK(e.id)&&dateOK(e.date)&&text(e.title,120)&&text(e.content,20000)&&e.content.trim().length>0&&(e.rich===undefined||text(e.rich,60000))&&typeof e.archived==='boolean'}
const pendingPhotoThumbs=new Map(),photoThumbOK=t=>t&&idOK(t.fileId)&&t.version===1&&typeof t.src==='string'&&t.src.length<=6000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(t.src);
let photoThumbFlushTimer=null;
function schedulePhotoThumbFlush(){
 if(typeof setTimeout!=='function'||!owner())return;
 if(photoThumbFlushTimer)clearTimeout(photoThumbFlushTimer);
 photoThumbFlushTimer=setTimeout(()=>{
  photoThumbFlushTimer=null;
  if(!owner()||uploadBatch?.busy||!pendingPhotoThumbs.size)return;
  const hasMissing=state().attachments.some(a=>!a.archived&&!photoThumbOK(a.photoThumb)&&pendingPhotoThumbs.has(db.materials.find(m=>m.id===a.materialId&&m.trackId===id)?.fileId));
  if(hasMissing)void commit(()=>{}).catch(()=>{});
 },2500);
}
window.privateRememberPhotoThumb=function(fileId,src){if(!owner()||!photoThumbOK({fileId,src,version:1}))return;pendingPhotoThumbs.set(fileId,src);while(pendingPhotoThumbs.size>96)pendingPhotoThumbs.delete(pendingPhotoThumbs.keys().next().value);schedulePhotoThumbFlush()};
window.addEventListener?.('pagehide',()=>pendingPhotoThumbs.clear());
function attachmentOK(e){return e&&idOK(e.id)&&idOK(e.materialId)&&(e.photoThumb===undefined||photoThumbOK(e.photoThumb))&&['photo','file'].includes(e.kind)&&dateOK(e.date)&&typeof e.archived==='boolean'&&(e.favorite===undefined||typeof e.favorite==='boolean')&&(e.videoDuration===undefined||Number.isFinite(e.videoDuration)&&e.videoDuration>0&&e.videoDuration<1e9)&&(e.videoPoster===undefined||e.videoPoster&&idOK(e.videoPoster.fileId)&&typeof e.videoPoster.src==='string'&&e.videoPoster.src.length<=12000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(e.videoPoster.src))}
const vaultCategories={identity:'重要证件',bank:'银行卡与跨境账户',password:'核心密码与恢复码',contract:'保单合同与应急',health:'体检与健康档案'};
function vaultFieldOK(f){return f&&text(f.label,60)&&f.label.trim().length>0&&text(f.value,2000)&&typeof f.sensitive==='boolean'}
function vaultItemOK(v){return v&&idOK(v.id)&&Object.hasOwn(vaultCategories,v.category)&&text(v.title,120)&&v.title.trim().length>0&&text(v.identifier||'',200)&&text(v.secret||'',4000)&&text(v.note||'',4000)&&(v.expiresAt===''||v.expiresAt===undefined||dateOK(v.expiresAt))&&Array.isArray(v.extraFields||[])&&(v.extraFields||[]).length<=12&&(v.extraFields||[]).every(vaultFieldOK)&&Array.isArray(v.materialIds||[])&&(v.materialIds||[]).length<=20&&(v.materialIds||[]).every(idOK)&&typeof v.pinned==='boolean'&&typeof v.archived==='boolean'&&text(v.updatedAt||'',40)}
function capsuleOK(c){return c&&idOK(c.id)&&text(c.title,120)&&c.title.trim().length>0&&text(c.hint||'',300)&&text(c.createdAt||'',40)&&Number.isSafeInteger(c.unlockAt)&&c.unlockAt>0&&typeof c.opened==='boolean'&&(c.hasOfflineFile===undefined||typeof c.hasOfflineFile==='boolean')&&c.cipher&&c.cipher.v===1&&typeof c.cipher.iv==='string'&&c.cipher.iv.length>=12&&c.cipher.iv.length<=40&&typeof c.cipher.ct==='string'&&c.cipher.ct.length>=16&&c.cipher.ct.length<=200000&&(c.openedContent===undefined||c.openedContent&&text(c.openedContent.message||'',40000)&&text(c.openedContent.mood||'',60)&&text(c.openedContent.openedAt||'',40)&&(c.openedContent.materialIds===undefined||Array.isArray(c.openedContent.materialIds)&&c.openedContent.materialIds.length<=20&&c.openedContent.materialIds.every(idOK)))}
const oldValid=validData;validData=function(d){if(!oldValid(d))return false;const s=d.personal?.privateSpace;return s===undefined||s&&(s.isDecoy===undefined||typeof s.isDecoy==='boolean')&&(s.pendingDeletes===undefined||Array.isArray(s.pendingDeletes)&&s.pendingDeletes.length<=1000&&new Set(s.pendingDeletes.map(x=>x?.fileId)).size===s.pendingDeletes.length&&s.pendingDeletes.every(x=>x&&idOK(x.id)&&idOK(x.fileId)&&text(x.title,160)))&&(s.fileCategories===undefined||Array.isArray(s.fileCategories)&&s.fileCategories.length<=100&&new Set(s.fileCategories.map(c=>c?.id)).size===s.fileCategories.length&&s.fileCategories.every(c=>c&&idOK(c.id)&&!['all','unfiled'].includes(c.id)&&text(c.name,60)&&c.name.trim().length>0&&(c.description===undefined||text(c.description,2000))))&&Array.isArray(s.diary)&&s.diary.length<=3000&&new Set(s.diary.map(x=>x?.id)).size===s.diary.length&&s.diary.every(diaryOK)&&Array.isArray(s.attachments)&&s.attachments.length<=1000&&new Set(s.attachments.map(x=>x?.id)).size===s.attachments.length&&s.attachments.every(e=>attachmentOK(e)&&(e.categoryId===undefined||e.categoryId===''||(s.fileCategories||[]).some(c=>c.id===e.categoryId))&&(d.materials||[]).some(m=>m.id===e.materialId&&m.trackId===id))&&(s.goals===undefined||Array.isArray(s.goals)&&s.goals.length<=500&&new Set(s.goals.map(g=>g?.id)).size===s.goals.length&&s.goals.every(goalOK))&&(s.emergencyVault===undefined||Array.isArray(s.emergencyVault)&&s.emergencyVault.length<=500&&new Set(s.emergencyVault.map(v=>v?.id)).size===s.emergencyVault.length&&s.emergencyVault.every(vaultItemOK))&&(s.capsules===undefined||Array.isArray(s.capsules)&&s.capsules.length<=500&&new Set(s.capsules.map(c=>c?.id)).size===s.capsules.length&&s.capsules.every(capsuleOK))};
const oldView=trackView;trackView=function(){return [id,'selfdiscipline'].includes(personalTrackId)?view():oldView()};
const oldNav=projectNavItems;projectNavItems=function(){return [id,'selfdiscipline'].includes(navigationProject)?['track']:oldNav()};
const oldLabel=projectNavLabel;projectNavLabel=function(key){return [id,'selfdiscipline'].includes(navigationProject)&&key==='track'?'私密空间':oldLabel(key)};
const oldMatches=window.LouiePersonal.matches;window.LouiePersonal.matches=function(m){return m.trackId!==id&&oldMatches(m)};
const oldOpen=openTrack;openTrack=function(project){if(project==='selfdiscipline'){window.openPrivateSpace('discipline');return}oldOpen(project)};
const allowedTabs=()=>isDecoy()?['home','files','diary','goals']:['home','files','diary','vault','capsules','goals','discipline'];
window.openPrivateSpace=async function(next='home'){if(window.LouieAccessRole!=='edit')return;if(!window.LouiePrivatePage){try{if(typeof diskQueue!=='undefined')await diskQueue;const r=await fetch('/auth/private/lock',{method:'POST'});if(!r.ok)throw Error();location.assign('/private')}catch{toast('暂时无法打开私密空间，请重试。')}return}tab=allowedTabs().includes(next)?next:'home';oldOpen(id)};
window.leavePrivateSpace=async function(){if(window.privateUploadsBusy?.()&&!confirm('仍有文件正在上传，锁定并退出会中断。确定退出？'))return;clearRevealedSecrets();stopCapsuleTicker();try{if(typeof diskQueue!=='undefined')await diskQueue;const r=await fetch('/auth/private/lock',{method:'POST'});if(!r.ok)throw Error();window.LouiePrivateLocking=true;location.replace('/')}catch{toast('请先完成保存，再退出私密空间。')}};
const oldGo=go;go=function(target){if(window.LouiePrivatePage&&target!=='track'){void window.leavePrivateSpace();return}oldGo(target)};
window.privateSpaceTab=function(next){if(!owner()||!allowedTabs().includes(next))return;if(tab==='vault'&&next!=='vault')clearRevealedSecrets();if(tab==='capsules'&&next!=='capsules')stopCapsuleTicker();resetPrivateFileSelection();tab=next;if(next==='capsules')void syncCapsuleServerClock();render()};
const portals=[['files','私密文件','照片、文件，安心珍藏。','<rect x="4" y="4" width="22" height="22" rx="4"/><path d="m5 22 7-7 5 5 4-4 5 5"/><circle cx="21" cy="10" r="2"/>','#9bb9d9'],['diary','日记','留给自己的文字。','<path d="M7 4h17v24H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Zm1 0v24m4-17h8m-8 5h8"/>','#b3a8d7'],['vault','应急保险箱','证件、银行卡、密码与恢复码，端到端加密。','<rect x="5" y="13" width="22" height="15" rx="3"/><path d="M10 13V9a6 6 0 0 1 12 0v4"/><circle cx="16" cy="20.5" r="2"/><path d="M16 22.5v2"/>','#d8b577'],['capsules','时间胶囊','写给未来的自己，强制倒计时与离线封存。','<path d="M9 4h14M9 28h14M11 4v5c0 3 5 5 5 7s-5 4-5 7v5M21 4v5c0 3-5 5-5 7s5 4 5 7v5"/>','#88c4b8'],['goals','个人目标','把野心，写成下一步。','<circle cx="16" cy="16" r="12"/><circle cx="16" cy="16" r="7"/><path d="m16 16 11-11m-1-3v4h4"/>','#c7b88f'],['discipline','自慰记录','了解节奏，掌握自己。','<path d="M16 3 5 8v8c0 6 6 11 11 13 5-2 11-7 11-13V8L16 3Z"/><path d="m11 16 4 4 7-8"/>','#a4c2af']];
const visiblePortals=()=>isDecoy()?portals.filter(([k])=>['files','diary','goals'].includes(k)):portals;
function view(){if(!owner())return '<section class="card empty">仅个人模式可查看。</section>';const decoy=isDecoy();if(!allowedTabs().includes(tab))tab='home';const top=`<div class="private-topbar"><span class="private-brand"><i></i>LOUIE / PRIVATE</span><div class="private-top-actions">${window.LouieSiteSearchReady?'<button type="button" onclick="openSiteSearch()">搜索</button>':''}${decoy?'':'<button onclick="managePrivatePasskeys()">通行密钥</button><button onclick="managePrivateDuress()">诱饵口令</button>'}<button onclick="exportData()">导出备份</button><button onclick="leavePrivateSpace()">锁定并退出 ↗</button></div></div>`;if(tab==='home')return `<section class="private-page">${top}<div class="private-hero"><p class="private-eyebrow">YOUR INNER WORLD</p><h1>只属于你的空间。</h1><p>安静记录，自由生长。</p></div><div class="private-portals">${visiblePortals().map(([key,label,desc,icon,color])=>`<button class="private-portal" style="--portal-color:${color}" onclick="privateSpaceTab('${key}')"><span class="portal-icon"><svg viewBox="0 0 32 32" aria-hidden="true">${icon}</svg></span><span class="portal-name">${label}</span><span class="portal-description">${desc}</span><span class="portal-arrow">↗</span></button>`).join('')}</div></section>`;const body=tab==='files'?filesView():tab==='diary'?diaryView():tab==='goals'?goalsView():tab==='vault'?emergencyVaultView():tab==='capsules'?capsulesView():window.LouieDisciplineView();if(tab==='capsules')startCapsuleTicker();return `<section class="private-page">${top}<div class="private-section-heading"><button onclick="privateSpaceTab('home')">← 返回私密空间</button><h1>${visiblePortals().find(p=>p[0]===tab)?.[1]||'私密空间'}</h1></div><div class="private-content">${body}</div></section>`}

const categories=()=>state().fileCategories||[],categoryOK=value=>!value||categories().some(c=>c.id===value);let fileCategory='all',mediaFolder='',favoriteVideosOnly=false;const favoriteWrites=new Set();
window.privateMediaFolder=function(type){if(!owner()||!['','image','video','other'].includes(type))return;resetPrivateFileSelection();mediaFolder=type;favoriteVideosOnly=false;render()};
const selectedPrivateFiles=new Set();let selectingFiles=false,batchFileBusy=false;
function resetPrivateFileSelection(){selectedPrivateFiles.clear();selectingFiles=false}
function visiblePrivateFiles(){return state().attachments.filter(a=>!a.archived&&(fileCategory==='all'||(fileCategory==='unfiled'?!a.categoryId:a.categoryId===fileCategory))).filter(a=>{const m=db.materials.find(m=>m.id===a.materialId&&m.trackId===id);return m&&(!mediaFolder||privateMediaType(m,a)===mediaFolder)&&(!favoriteVideosOnly||mediaFolder!=='video'||a.favorite===true)})}
function selectedPrivateEntries(){const visible=visiblePrivateFiles(),keys=new Set(visible.map(a=>a.id));for(const key of selectedPrivateFiles)if(!keys.has(key))selectedPrivateFiles.delete(key);return visible.filter(a=>selectedPrivateFiles.has(a.id))}
window.privateVideoFavorites=function(only){if(!owner()||mediaFolder!=='video'||batchFileBusy)return;resetPrivateFileSelection();favoriteVideosOnly=only===true;render()};
function paintPrivateFavorites(){if(typeof document.querySelectorAll!=='function'){render();return}for(const button of document.querySelectorAll('[data-private-favorite]')){const key=button.dataset.privateFavorite,a=state().attachments.find(a=>a.id===key),favorite=a?.favorite===true;button.disabled=favoriteWrites.has(key);button.classList.toggle('is-favorite',favorite);button.setAttribute('aria-pressed',String(favorite));button.setAttribute('aria-label',favorite?'取消星标':'标为最喜欢');button.title=favorite?'取消星标':'标为最喜欢';button.textContent=favorite?'★':'☆'}}
window.privateToggleFavorite=async function(key){if(!owner()||selectingFiles||favoriteWrites.has(key))return;const a=state().attachments.find(a=>a.id===key&&!a.archived),m=db.materials.find(m=>m.id===a?.materialId&&m.trackId===id);if(!a||!m||privateMediaType(m,a)!=='video')return;const value=a.favorite!==true;favoriteWrites.add(key);paintPrivateFavorites();try{if(!await commit(s=>{const entry=s.attachments.find(a=>a.id===key&&!a.archived);if(!entry)throw Error('文件列表已更新');entry.favorite=value}))throw Error('星标尚未保存，请重试。')}catch(e){toast(e.message||'星标尚未保存，请重试。')}finally{favoriteWrites.delete(key);if(favoriteVideosOnly)render();else paintPrivateFavorites()}};
window.privateSelectFiles=function(){if(!owner()||!mediaFolder||batchFileBusy)return;if(selectingFiles)resetPrivateFileSelection();else selectingFiles=true;render()};
window.privateToggleFile=function(key,checked){if(!owner()||!selectingFiles||batchFileBusy||!visiblePrivateFiles().some(a=>a.id===key))return;const value=checked===undefined?!selectedPrivateFiles.has(key):checked;if(value)selectedPrivateFiles.add(key);else selectedPrivateFiles.delete(key);updatePrivateSelection()};
window.privateSelectAllFiles=function(){if(!owner()||!selectingFiles||batchFileBusy)return;const visible=visiblePrivateFiles(),all=visible.every(a=>selectedPrivateFiles.has(a.id));selectedPrivateFiles.clear();if(!all)for(const a of visible)selectedPrivateFiles.add(a.id);updatePrivateSelection()};
function updatePrivateSelection(){if(typeof document.querySelectorAll!=='function'){render();return}for(const card of document.querySelectorAll('[data-private-file-key]')){const chosen=selectedPrivateFiles.has(card.dataset.privateFileKey);card.classList.toggle('private-file-selected',chosen);const input=card.querySelector('.private-file-select input');if(input)input.checked=chosen}const toolbar=document.querySelector('.private-file-selection');if(toolbar)toolbar.outerHTML=privateSelectionToolbar()}
function privateSelectionToolbar(){if(!selectingFiles)return '';const count=selectedPrivateEntries().length,total=visiblePrivateFiles().length;return `<div class="private-file-selection" role="group" aria-label="批量文件操作"><strong>已选 ${count} 项</strong><button onclick="privateSelectAllFiles()" ${batchFileBusy?'disabled':''}>${count===total&&total?'取消全选':'全选当前列表'}</button><button onclick="privateBatchDownloadFiles()" ${!count||batchFileBusy?'disabled':''}>批量下载</button><button onclick="privateBatchEditFiles()" ${!count||batchFileBusy?'disabled':''}>批量编辑</button><button onclick="privateBatchDeleteFiles()" ${!count||batchFileBusy?'disabled':''}>删除所选</button><button onclick="privateSelectFiles()" ${batchFileBusy?'disabled':''}>完成选择</button></div>`}
window.privateBatchDownloadFiles=function(){if(!owner()||!selectingFiles||batchFileBusy)return;const ids=selectedPrivateEntries().map(a=>db.materials.find(m=>m.id===a.materialId)?.fileId).filter(Boolean);if(!ids.length)return;show(`<h2>批量下载 · ${ids.length} 项</h2><form id="privateDownloadCheck"><label>你小学阶段的时候和zjh一起背的东西的第一部分<input name="answer" type="password" autocomplete="off" maxlength="256" required></label><p role="status"></p><button type="submit">验证并下载</button></form>`);const form=document.querySelector('#privateDownloadCheck');form.onsubmit=async e=>{e.preventDefault();if(batchFileBusy)return;const button=form.querySelector('button'),status=form.querySelector('[role=status]');batchFileBusy=true;button.disabled=true;let answer=form.elements.answer.value;form.reset();try{await window.LouieVault.downloadFiles(ids,answer);answer=null;if(form.isConnected){closeModal();toast('已处理所选文件的下载，请查看浏览器下载列表')}}catch(e){if(form.isConnected)status.textContent=e.message||'下载未完成，请重试'}finally{answer=null;batchFileBusy=false;button.disabled=false;updatePrivateSelection()}}};
window.privateBatchDeleteFiles=async function(){if(!owner()||!selectingFiles||batchFileBusy)return;const keys=selectedPrivateEntries().map(a=>a.id);if(!keys.length||!confirm(`将所选 ${keys.length} 个文件移至回收站？之后可以恢复。`))return;batchFileBusy=true;refreshPrivateFileList();try{if(!await commit(s=>{for(const key of keys){const a=s.attachments.find(a=>a.id===key&&!a.archived);if(!a)throw Error('所选文件已变化，请重新选择');a.archived=true}}))throw Error('保存失败');resetPrivateFileSelection()}catch{toast('批量删除尚未保存，文件保留，请重试。')}finally{batchFileBusy=false;refreshPrivateFileList()}};
window.privateBatchEditFiles=function(){if(!owner()||!selectingFiles||batchFileBusy)return;const entries=selectedPrivateEntries();if(!entries.length)return;const rows=entries.map(a=>({key:a.id,materialId:a.materialId,title:db.materials.find(m=>m.id===a.materialId)?.title||''}));show(`<h2>批量编辑 · ${rows.length} 项</h2><form id="privateBatchEditForm"><label class="private-bulk-category"><input name="changeCategory" type="checkbox">统一修改分类</label>${categoryField(selectedCategory())}<div class="private-bulk-names">${rows.map((r,i)=>`<label>${i+1}. 显示名称<input name="title_${r.key}" value="${esc(r.title)}" required maxlength="160"></label>`).join('')}</div><p id="privateBatchEditStatus" role="status"></p><button class="primary" type="submit">保存全部修改</button></form>`);let saving=false;document.querySelector('#privateBatchEditForm').onsubmit=async event=>{event.preventDefault();if(saving||!owner())return;const form=event.target,fields=new FormData(form),changeCategory=fields.get('changeCategory')!==null,categoryId=String(fields.get('categoryId')||''),changes=rows.map(r=>({...r,title:String(fields.get('title_'+r.key)||'').trim()})),status=document.querySelector('#privateBatchEditStatus');if(changes.some(r=>!r.title||r.title.length>160)||changeCategory&&!categoryOK(categoryId)){status.textContent='请检查显示名称和分类。';return}saving=true;batchFileBusy=true;const button=form.querySelector('button[type=submit]');button.disabled=true;try{if(!await commit((s,materials)=>{for(const row of changes){const a=s.attachments.find(a=>a.id===row.key&&!a.archived),i=materials.findIndex(m=>m.id===row.materialId&&m.trackId===id);if(!a||a.materialId!==row.materialId||i<0)throw Error('所选文件已变化');materials[i]={...materials[i],title:row.title};if(changeCategory)a.categoryId=categoryId}}))throw Error('保存失败');resetPrivateFileSelection();closeModal();render()}catch{status.textContent='批量修改尚未保存，请重试。'}finally{saving=false;batchFileBusy=false;button.disabled=false}}};
function privateMediaType(m,a){const mime=String(m?.mime||'').toLowerCase(),name=m?.fileName||m?.title||'';if(/^video\//.test(mime)||/\.(mp4|m4v|mov|webm|ogv|mkv|avi|3gp)$/i.test(name))return 'video';if(/^image\//.test(mime)||/\.(jpe?g|png|gif|webp|heic|heif|avif|bmp|tiff?|svg)$/i.test(name)||a?.kind==='photo')return 'image';return 'other'}
window.privateFileCategory=function(value){if(!owner()||!['all','unfiled',...categories().map(c=>c.id)].includes(value))return;resetPrivateFileSelection();fileCategory=value;mediaFolder='';favoriteVideosOnly=false;render()};
const recoveredCandidates=new Map();
const recoveredActionsBusy=new Set();
const selectedRecovered=new Set();
let recoveredBatchBusy=false,recoveredNextAfter='';
async function recoveredInfo(key){const candidate=recoveredCandidates.get(key);if(!candidate)throw Error('请重新检查未登记文件');if(!candidate.info)candidate.info=await window.LouieVault.inspectUploadCandidate(key,candidate.size);return candidate.info}
function drawRecoveredList(){
 const box=document.querySelector('#privateRecoverStatus');
 if(!box||box.isConnected===false)return;
 for(const key of [...selectedRecovered])if(!recoveredCandidates.has(key))selectedRecovered.delete(key);
 const entries=[...recoveredCandidates.values()],count=selectedRecovered.size,allSelected=entries.length>0&&count===entries.length;
 const toolbar=entries.length?`<div class="private-batch-bar" role="region" aria-label="未登记文件批量操作"><strong>已选 ${count} / ${entries.length} 项</strong><button type="button" onclick="privateSelectAllRecovered()" ${recoveredBatchBusy?'disabled':''}>${allSelected?'取消全选':'全选'}</button><button type="button" class="primary" onclick="privateBatchRecoverUploads()" ${!count||recoveredBatchBusy?'disabled':''}>批量恢复</button><button type="button" onclick="privateBatchDiscardRecoveredUploads()" ${!count||recoveredBatchBusy?'disabled':''}>批量删除</button></div>`:'';
 box.innerHTML=toolbar+(entries.map((a,i)=>`<div class="row private-recovery-row"><label class="private-trash-check"><input type="checkbox" aria-label="选择未登记上传 ${i+1}" ${selectedRecovered.has(a.id)?'checked':''} onchange="privateToggleRecovered('${a.id}',this.checked)" ${recoveredBatchBusy?'disabled':''}><span>未登记上传 ${i+1} · ${(a.size/1024**2).toFixed(1)} MiB</span></label><div class="actions"><button onclick="privatePreviewRecoveredUpload('${a.id}')" ${recoveredBatchBusy?'disabled':''}>预览</button><button onclick="privateRecoverUploadForm('${a.id}')" ${recoveredBatchBusy?'disabled':''}>补存到分类</button><button onclick="privateDiscardRecoveredUpload('${a.id}')" ${recoveredBatchBusy?'disabled':''}>删除</button></div></div>`).join('')||'<p>这批没有找到未登记的已完成上传。未传完或已保存的文件不会列在这里。</p>')+(recoveredNextAfter?`<button onclick="privateRecoverUploads('${esc(recoveredNextAfter)}')" ${recoveredBatchBusy?'disabled':''}>继续检查下一批</button>`:'');
}
window.privateToggleRecovered=function(key,checked){if(!owner()||recoveredBatchBusy||!recoveredCandidates.has(key))return;if(checked)selectedRecovered.add(key);else selectedRecovered.delete(key);drawRecoveredList()};
window.privateSelectAllRecovered=function(){if(!owner()||recoveredBatchBusy)return;const ids=[...recoveredCandidates.keys()];if(ids.length&&ids.every(k=>selectedRecovered.has(k)))selectedRecovered.clear();else ids.forEach(k=>selectedRecovered.add(k));drawRecoveredList()};
window.privateBatchRecoverUploads=async function(){
 if(!owner()||recoveredBatchBusy)return;
 const keys=[...selectedRecovered].filter(k=>recoveredCandidates.has(k));
 if(!keys.length)return;
 recoveredBatchBusy=true;drawRecoveredList();
 try{
  const prepared=[],failed=[];
  for(const key of keys){
   try{const info=await recoveredInfo(key);prepared.push({key,info})}
   catch{failed.push(key)}
  }
  if(!prepared.length)throw Error('选中的文件暂时无法验证，云端原文件保留');
  const categoryId=selectedCategory();
  let added=0;
  if(!await commit((s,materials)=>{
   const room=1000-s.attachments.length;
   const todo=prepared.filter(({key})=>!materials.some(m=>m.fileId===key&&m.trackId===id));
   if(todo.length>room)throw Error('文件记录剩余位置不足，请先整理回收站');
   for(const {key,info} of todo){
    const name=(info.mime.startsWith('video/')?'找回的视频':info.mime.startsWith('image/')?'找回的图片':'找回的文件')+info.extension,materialId=uid(),attachmentId=uid();
    materials.push({id:materialId,trackId:id,title:name,subject:'私密文件',tags:info.mime.startsWith('image/')?'私密照片':'私密文件',fileId:key,fileName:name,mime:info.mime,size:info.size,current:0,total:0,unit:'份',status:'已完成',created:today(),note:'找回已上传未登记的文件'});
    s.attachments.push({id:attachmentId,materialId,kind:info.mime.startsWith('image/')?'photo':'file',categoryId,date:today(),archived:false});
    added++;
   }
  },true))throw Error(typeof diskError!=='undefined'&&diskError?diskError:'云端尚未确认记录');
  for(const {key} of prepared){recoveredCandidates.delete(key);selectedRecovered.delete(key)}
  render();drawRecoveredList();
  toast(failed.length?`已恢复 ${added} 个文件，另有 ${failed.length} 个未通过校验保留在列表中。`:`已批量恢复 ${added} 个文件，没有重新上传。`);
 }catch(e){toast('尚未恢复，云端原文件保留：'+e.message)}finally{recoveredBatchBusy=false;drawRecoveredList()}
};
window.privateBatchDiscardRecoveredUploads=async function(){
 if(!owner()||recoveredBatchBusy)return;
 const keys=[...selectedRecovered].filter(k=>recoveredCandidates.has(k));
 if(!keys.length||!confirm(`将选中的 ${keys.length} 份未登记文件移到文件回收站？之后可以恢复；不会立即永久删除。`))return;
 recoveredBatchBusy=true;drawRecoveredList();
 try{
  const prepared=[];
  for(const key of keys){
   const candidate=recoveredCandidates.get(key);if(!candidate)continue;
   let info=candidate.info;
   try{info=info||await recoveredInfo(key)}catch{await window.LouieVault.verifyPendingUpload(key,candidate.size);info=null}
   prepared.push({key,info});
  }
  if(!prepared.length)return;
  if(!await commit((s,materials)=>{
   const todo=prepared.filter(({key})=>!materials.some(m=>m.fileId===key));
   if(todo.length>1000-s.attachments.length)throw Error('文件记录已达上限，请先整理回收站');
   for(const {key,info} of todo){
    const title=info?(info.mime.startsWith('video/')?'未登记视频':info.mime.startsWith('image/')?'未登记图片':'未登记文件')+info.extension:'未识别的加密文件',materialId=uid(),attachmentId=uid();
    materials.push({id:materialId,trackId:id,title,subject:'私密文件',tags:'私密文件',fileId:key,fileName:title,mime:info?.mime||'application/octet-stream',size:info?.size||0,current:0,total:0,unit:'份',status:'已完成',created:today(),note:'未登记上传移入回收站；原名称未保存，文件内容未改动'});
    s.attachments.push({id:attachmentId,materialId,kind:info?.mime?.startsWith('image/')?'photo':'file',categoryId:'',date:today(),archived:true});
   }
  },true))throw Error(typeof diskError!=='undefined'&&diskError?diskError:'删除状态尚未保存');
  for(const {key} of prepared){recoveredCandidates.delete(key);selectedRecovered.delete(key)}
  render();drawRecoveredList();
  toast(`已将 ${prepared.length} 份未登记文件移到文件回收站，可以恢复或再决定永久删除。`);
 }catch(e){toast('未移入回收站，原文件保留：'+e.message)}finally{recoveredBatchBusy=false;drawRecoveredList()}
};
window.privatePreviewRecoveredUpload=async function(key){if(!owner()||recoveredActionsBusy.has(key))return;const candidate=recoveredCandidates.get(key);if(!candidate)return;recoveredActionsBusy.add(key);try{const info=await recoveredInfo(key);await window.LouieVault.previewPendingUpload(key,info)}catch(e){toast(e.message||'暂时无法预览；可以移到回收站，原文件不会被直接删除。')}finally{recoveredActionsBusy.delete(key)}};
window.privateDiscardRecoveredUpload=async function(key){if(!owner()||recoveredActionsBusy.has(key))return;const candidate=recoveredCandidates.get(key);if(!candidate||!confirm('将这份未登记文件移到文件回收站？之后可以恢复；不会立即永久删除。'))return;recoveredActionsBusy.add(key);try{let info=candidate.info;try{info=info||await recoveredInfo(key)}catch{await window.LouieVault.verifyPendingUpload(key,candidate.size);info=null}const title=info?(info.mime.startsWith('video/')?'未登记视频':info.mime.startsWith('image/')?'未登记图片':'未登记文件')+info.extension:'未识别的加密文件',materialId=uid(),attachmentId=uid();if(!await commit((s,materials)=>{if(materials.some(m=>m.fileId===key))throw Error('该文件已登记，请在文件列表确认后删除');if(s.attachments.length>=1000)throw Error('文件记录已达上限，请先整理回收站');materials.push({id:materialId,trackId:id,title,subject:'私密文件',tags:'私密文件',fileId:key,fileName:title,mime:info?.mime||'application/octet-stream',size:info?.size||0,current:0,total:0,unit:'份',status:'已完成',created:today(),note:'未登记上传移入回收站；原名称未保存，文件内容未改动'});s.attachments.push({id:attachmentId,materialId,kind:info?.mime?.startsWith('image/')?'photo':'file',categoryId:'',date:today(),archived:true})},true))throw Error(typeof diskError!=='undefined'&&diskError?diskError:'删除状态尚未保存');recoveredCandidates.delete(key);selectedRecovered.delete(key);render();await window.privateRecoverUploads();toast('已移到文件回收站，可以恢复或再决定永久删除。')}catch(e){toast('未移入回收站，原文件保留：'+e.message)}finally{recoveredActionsBusy.delete(key)}};
window.privateRecoverUploads=async function(after=''){if(!owner())return;selectedRecovered.clear();recoveredNextAfter='';show('<h2>找回未登记文件</h2><p>可以先预览已上传的内容，再补存到分类或移到回收站。</p><div id="privateRecoverStatus" role="status">正在检查…</div>');const box=document.querySelector('#privateRecoverStatus');try{const r=await fetch('/api/private/upload-recovery'+(after?'?after='+encodeURIComponent(after):''),{cache:'no-store'}),v=await r.json().catch(()=>({}));if(!r.ok)throw Error(v.error||'检查暂未完成，请稍后再试');if(box.isConnected===false)return;recoveredCandidates.clear();for(const a of v.items||[])if(idOK(a.id)&&Number.isSafeInteger(a.size)&&a.size>0)recoveredCandidates.set(a.id,a);recoveredNextAfter=v.after&&/^file:[\w-]{1,160}$/.test(v.after)?v.after:'';drawRecoveredList()}catch(e){if(box.isConnected!==false)box.textContent=e.message||'检查未完成'}};
window.privateRecoverUploadForm=async function(key){if(!owner())return;const candidate=recoveredCandidates.get(key);if(!candidate)return;show('<h2>验证未登记文件</h2><p id="privateRecoverStatus" role="status">正在验证加密文件…</p>');const node=document.querySelector('#privateRecoverStatus');try{const info=await recoveredInfo(key);if(node.isConnected===false)return;const name=(info.mime.startsWith('video/')?'找回的视频':info.mime.startsWith('image/')?'找回的图片':'找回的文件')+info.extension;show(`<h2>补存已上传文件</h2><p>文件已加密上传，只补存名称与分类。原名称尚未登记，请自行填写；下方日期为恢复日期。</p><form id="privateRecoverForm"><label>显示名称<input name="title" required maxlength="160" value="${esc(name)}"></label>${categoryField(selectedCategory())}<p id="privateRecoverStatus" role="status"></p><button class="primary" type="submit">保存到分类</button></form>`);let busy=false;document.querySelector('#privateRecoverForm').onsubmit=async event=>{event.preventDefault();if(busy||!owner())return;const fields=new FormData(event.target),title=String(fields.get('title')||'').trim(),categoryId=String(fields.get('categoryId')||''),status=document.querySelector('#privateRecoverStatus');if(!title||title.length>160||!categoryOK(categoryId))return;const button=event.target.querySelector('button[type=submit]');busy=true;button.disabled=true;try{const materialId=uid(),attachmentId=uid(),fileName=/\.[A-Za-z0-9]{1,8}$/.test(title)?title:title+info.extension;if(!await commit((s,materials)=>{if(materials.some(m=>m.fileId===key&&m.trackId===id))return;if(s.attachments.length>=1000)throw Error('文件记录已达上限，请先整理回收站');materials.push({id:materialId,trackId:id,title,subject:'私密文件',tags:info.mime.startsWith('image/')?'私密照片':'私密文件',fileId:key,fileName,mime:info.mime,size:info.size,current:0,total:0,unit:'份',status:'已完成',created:today(),note:'找回已上传未登记的文件'});s.attachments.push({id:attachmentId,materialId,kind:info.mime.startsWith('image/')?'photo':'file',categoryId,date:today(),archived:false})},true))throw Error(typeof diskError!=='undefined'&&diskError?diskError:'云端尚未确认记录');recoveredCandidates.delete(key);closeModal();render();toast('已补存，没有重新上传文件。')}catch(e){if(status.isConnected!==false)status.textContent='尚未补存，云端原文件保留：'+e.message}finally{busy=false;button.disabled=false}}}catch(e){if(node.isConnected!==false)node.textContent='暂时无法验证此文件，云端原文件保留：'+(e.message||'请稍后再试')}};
window.privateCategoryManage=function(){if(!owner())return;show(`<h2>文件分类</h2><button class="primary" onclick="privateCategoryForm()">＋ 新建分类</button>${categories().map(c=>`<div class="row"><b>${esc(c.name)}</b><button onclick="privateCategoryForm('${c.id}')">编辑</button></div>`).join('')||'<p class="muted">按照片、视频或用途整理文件。</p>'}`)};
window.privateCategoryForm=function(key){if(!owner())return;const old=categories().find(c=>c.id===key);if(key&&!old)return;const c=old||{id:uid(),name:''};show(`<h2>${old?'编辑':'新建'}分类</h2><form id="privateCategoryForm"><label>分类名称<input name="name" required maxlength="60" value="${esc(c.name)}" placeholder="例如：生活照片、视频、个人文件"></label><label>分类介绍（选填）<textarea name="description" maxlength="2000" rows="5" placeholder="写下这个分类的介绍…">${esc(c.description||'')}</textarea></label><p id="privateCategoryStatus" role="status"></p><div class="actions"><button class="primary" type="submit">保存分类</button>${old?`<button type="button" onclick="privateDeleteCategory('${c.id}')">删除分类</button>`:''}</div></form>`);let busy=false;document.querySelector('#privateCategoryForm').onsubmit=async event=>{event.preventDefault();if(busy)return;const fields=new FormData(event.target),name=String(fields.get('name')||'').trim(),description=String(fields.get('description')||'').trim(),status=document.querySelector('#privateCategoryStatus'),button=event.target.querySelector('button[type=submit]');if(!name||name.length>60||description.length>2000)return;if(!old&&categories().length>=100){status.textContent='最多保存100个分类。';return}busy=true;button.disabled=true;try{if(await commit(s=>{s.fileCategories??=[];const i=s.fileCategories.findIndex(x=>x.id===c.id);if(i<0)s.fileCategories.push({...c,name,description});else s.fileCategories[i]={...s.fileCategories[i],name,description}})){closeModal();render()}else status.textContent='尚未保存，请重试。'}catch{status.textContent='尚未保存，请重试。'}finally{busy=false;button.disabled=false}}};
window.privateDeleteCategory=async function(key){if(!owner())return;const old=categories().find(c=>c.id===key);if(!old)return;const count=state().attachments.filter(a=>a.categoryId===key).length;if(!confirm(count?`确定删除分类「${old.name}」？该分类下的 ${count} 个文件会安全移到「未分类」，不会被删除。`:`确定删除空分类「${old.name}」？`))return;const status=document.querySelector('#privateCategoryStatus');if(status)status.textContent='正在删除…';try{if(await commit(s=>{s.fileCategories=(s.fileCategories||[]).filter(x=>x.id!==key);for(const a of s.attachments||[]){if(a.categoryId===key)a.categoryId=''}})){if(fileCategory===key)fileCategory='all';closeModal();render();toast('分类已删除')}else if(status)status.textContent='尚未保存，请重试。'}catch{if(status)status.textContent='尚未保存，请重试。'}};
function categoryOptions(value){return '<option value="">未分类</option>'+categories().map(c=>`<option value="${c.id}" ${c.id===value?'selected':''}>${esc(c.name)}</option>`).join('')}
window.privateFileDetails=function(key){
 if(!owner())return;const a=state().attachments.find(a=>a.id===key),m=db.materials.find(m=>m.id===a?.materialId&&m.trackId===id);if(!a||!m)return;const video=privateMediaType(m,a)==='video';show(`<h2>编辑文件</h2><form id="privateFileDetails"><label>显示名称<input name="title" maxlength="160" required value="${esc(m.title)}"></label>${categoryField(a.categoryId||'')}${video?`<label class="private-file-picker"><input class="private-file-input" id="privateCoverFile" type="file" accept="image/*,video/*"><span>＋ 设置本地封面</span><small>选择图片，或选择原视频截取画面；不会重新上传视频</small></label><img id="privateCoverPreview" ${a.videoPoster?.src?'src="'+esc(a.videoPoster.src)+'"':'hidden'} alt="封面预览" style="display:block;max-width:160px;max-height:180px;object-fit:contain;border-radius:10px;margin:12px 0">`:''}<small class="muted">原文件名：${esc(m.fileName||'文件')}</small><p id="privateFileDetailsStatus" role="status"></p><button class="primary" type="submit">保存修改</button></form>`);let busy=false,coverBusy=false,replacement=null;const form=document.querySelector('#privateFileDetails'),status=document.querySelector('#privateFileDetailsStatus'),picker=video?document.querySelector('#privateCoverFile'):null;
 if(picker)picker.onchange=async()=>{const file=picker.files?.[0];if(!file||busy||coverBusy)return;coverBusy=true;status.textContent='正在从本地生成封面…';const button=form.querySelector('button[type=submit]');button.disabled=true;try{replacement=await window.privateCreateLocalCover(file);const image=document.querySelector('#privateCoverPreview');image.src=replacement.src;image.hidden=false;status.textContent='封面已在本地生成，点击保存修改即可。'}catch(e){replacement=null;status.textContent=e.message||'封面生成失败，请换一张图片'}finally{coverBusy=false;button.disabled=false}};
 form.onsubmit=async event=>{event.preventDefault();if(busy||coverBusy)return;const f=new FormData(event.target),title=String(f.get('title')||'').trim(),categoryId=String(f.get('categoryId')||''),button=event.target.querySelector('button[type=submit]');if(!title||title.length>160||!categoryOK(categoryId))return;busy=true;button.disabled=true;try{if(await commit((s,materials)=>{const entry=s.attachments.find(x=>x.id===key),index=materials.findIndex(x=>x.id===m.id);if(!entry||index<0)throw Error('文件未找到');materials[index]={...materials[index],title};entry.categoryId=categoryId;if(replacement?.src)entry.videoPoster={fileId:m.fileId,src:replacement.src,version:3};if(Number.isFinite(replacement?.duration)&&replacement.duration>0)entry.videoDuration=replacement.duration})){closeModal();render()}else status.textContent='尚未保存，请重试。'}catch{status.textContent='尚未保存，请重试。'}finally{busy=false;button.disabled=false}}
};
const durationLabel=n=>{if(!Number.isFinite(n)||n<=0)return '';const total=Math.floor(n),h=Math.floor(total/3600),m=Math.floor(total%3600/60),s=String(total%60).padStart(2,'0');return h?h+':'+String(m).padStart(2,'0')+':'+s:m+':'+s};
function categoryIntroduction(){if(mediaFolder)return '';const c=categories().find(c=>c.id===fileCategory);if(!c)return '';return `<section class="card private-category-introduction" style="min-width:0;margin-bottom:24px;padding:22px 24px"><div class="pagehead" style="margin-bottom:${c.description?'12':'0'}px"><h3 style="margin:0">${esc(c.name)}</h3><button onclick="privateCategoryForm('${c.id}')">${c.description?'编辑介绍':'＋ 添加介绍'}</button></div>${c.description?`<p style="white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.8;margin:0;color:var(--muted,#9da5b6)">${esc(c.description)}</p>`:''}</section>`}
function filesView(){const all=state().attachments.filter(a=>!a.archived),items=all.filter(a=>fileCategory==='all'||(fileCategory==='unfiled'?!a.categoryId:a.categoryId===fileCategory)).filter(a=>mediaFolder!=='video'||!favoriteVideosOnly||a.favorite===true);const card=a=>{const m=db.materials.find(m=>m.id===a.materialId&&m.trackId===id);if(!m)return '';const type=privateMediaType(m,a),chosen=selectedPrivateFiles.has(a.id),video=type==='video';return `<article data-private-file-key="${a.id}" class="card private-file-card ${selectingFiles&&chosen?'private-file-selected':''}">${video&&!selectingFiles?`<button class="private-favorite ${a.favorite?'is-favorite':''}" data-private-favorite="${a.id}" onclick="privateToggleFavorite('${a.id}')" aria-pressed="${a.favorite===true}" aria-label="${a.favorite?'取消星标':'标为最喜欢'}" title="${a.favorite?'取消星标':'标为最喜欢'}" ${favoriteWrites.has(a.id)?'disabled':''}>${a.favorite?'★':'☆'}</button>`:''}${selectingFiles?`<label class="private-file-select"><input type="checkbox" aria-label="选择 ${esc(m.title)}" ${chosen?'checked':''} onchange="privateToggleFile('${a.id}',this.checked)" ${batchFileBusy?'disabled':''}></label>`:''}${type==='image'?`<button class="private-file-cover" onclick="${selectingFiles?`privateToggleFile('${a.id}')`:`privateOpenEncrypted('${esc(m.fileId)}')`}"><img data-private-photo="${esc(m.fileId)}" ${photoThumbOK(a.photoThumb)&&a.photoThumb.fileId===m.fileId?'src="'+esc(a.photoThumb.src)+'"':''} loading="lazy" decoding="async" alt="${esc(m.title)}" style="width:100%;height:190px;object-fit:cover;border-radius:10px"></button>`:video?`<button class="private-file-cover private-video-cover" data-private-video="${esc(m.fileId)}" onclick="${selectingFiles?`privateToggleFile('${a.id}')`:`privateOpenEncrypted('${esc(m.fileId)}')`}" aria-label="播放 ${esc(m.title)}"><img data-private-saved-cover ${a.videoPoster?.fileId===m.fileId?'src="'+esc(a.videoPoster.src)+'"':'hidden'} alt="${esc(m.title)}的视频首帧"><span>▷</span><small ${a.videoPoster?.fileId===m.fileId?'hidden':''}>未设置封面</small><em class="private-video-duration" title="${a.videoDuration?'视频时长':'时长稍后读取'}">${durationLabel(a.videoDuration)||'--:--'}</em></button>`:''}<h3 style="overflow-wrap:anywhere">${esc(m.title)}</h3><small>${esc(a.date)} · ${esc(categories().find(c=>c.id===a.categoryId)?.name||'未分类')}</small>${selectingFiles?'':`<div class="actions${video?' private-video-actions':''}" style="margin-top:14px"><button onclick="${selectingFiles?`privateToggleFile('${a.id}')`:`privateOpenEncrypted('${esc(m.fileId)}')`}">${video?'播放':'查看'}</button><button onclick="privateFileDetails('${a.id}')">编辑</button><button onclick="archivePrivateFile('${a.id}',true)">删除</button></div>`}</article>`};return `<section data-private-files><div class="pagehead"><h2>照片与文件</h2><div class="actions">${mediaFolder?`<button onclick="privateSelectFiles()">${selectingFiles?'取消选择':'批量选择'}</button>`:''}<button onclick="privateRecoverUploads()">找回未登记文件</button><button onclick="privateCategoryManage()">管理分类</button><button class="primary" onclick="privateFileForm()">＋ 上传</button></div></div>${categories().length?`<div class="private-file-categories" aria-label="自定义分类">${[['all','全部分类'],['unfiled','未分类'],...categories().map(c=>[c.id,c.name])].map(([key,name])=>`<button class="${fileCategory===key?'primary':''}" aria-pressed="${fileCategory===key}" onclick="privateFileCategory('${key}')">${esc(name)}</button>`).join('')}</div>`:''}${categoryIntroduction()}${mediaFolder?`<div class="private-media-folder-head"><button onclick="privateMediaFolder('')">← 返回${esc(fileCategory==='all'?'全部分类':fileCategory==='unfiled'?'未分类':categories().find(c=>c.id===fileCategory)?.name||'当前分类')}</button><h3>${{image:'图片',video:'视频',other:'其他文件'}[mediaFolder]}</h3>${mediaFolder==='video'?`<div class="private-favorite-filter" role="group" aria-label="视频星标筛选"><button aria-pressed="${!favoriteVideosOnly}" class="${favoriteVideosOnly?'':'primary'}" onclick="privateVideoFavorites(false)">全部视频</button><button aria-pressed="${favoriteVideosOnly}" class="${favoriteVideosOnly?'primary':''}" onclick="privateVideoFavorites(true)">★ 星标</button></div>`:''}</div>${privateSelectionToolbar()}${items.some(a=>privateMediaType(db.materials.find(m=>m.id===a.materialId&&m.trackId===id),a)===mediaFolder)?'<div class="direction-grid private-file-grid">'+items.filter(a=>privateMediaType(db.materials.find(m=>m.id===a.materialId&&m.trackId===id),a)===mediaFolder).slice().reverse().map(card).join('')+'</div>':'<section class="card empty">'+(mediaFolder==='video'&&favoriteVideosOnly?'还没有星标视频，点击视频上的 ☆ 即可收藏。':'这里还没有'+({image:'图片',video:'视频',other:'其他文件'}[mediaFolder])+'。')+'</section>'}`:`<div class="private-media-folders">${[['image','图片','▧'],['video','视频','▷'],['other','其他文件','▤']].map(([type,title,icon])=>{const count=items.filter(a=>privateMediaType(db.materials.find(m=>m.id===a.materialId&&m.trackId===id),a)===type).length;return type==='other'&&!count?'':`<button class="private-media-folder" onclick="privateMediaFolder('${type}')"><span class="private-media-folder-icon" aria-hidden="true">${icon}</span><span><strong>${title}</strong><small>${count} ${type==='image'?'张':'个'}</small></span><span class="private-media-folder-arrow" aria-hidden="true">↗</span></button>`}).join('')}</div>`}<details class="card" data-private-file-trash><summary>文件回收站</summary>${(()=>{const archived=state().attachments.filter(a=>a.archived);for(const k of [...selectedTrashFiles])if(!archived.some(a=>a.id===k))selectedTrashFiles.delete(k);const count=selectedTrashFiles.size,allSelected=archived.length>0&&count===archived.length;return (archived.length?`<div class="private-batch-bar" role="region" aria-label="回收站批量操作"><strong>已选 ${count} / ${archived.length} 项</strong><button type="button" onclick="privateSelectAllTrashFiles()" ${trashBatchBusy?'disabled':''}>${allSelected?'取消全选':'全选'}</button><button type="button" class="primary" onclick="privateBatchRestoreFiles()" ${!count||trashBatchBusy?'disabled':''}>批量恢复</button><button type="button" onclick="privateBatchPurgeTrashFiles()" ${!count||trashBatchBusy?'disabled':''}>批量永久删除</button></div>`:'')+(archived.map(a=>{const title=db.materials.find(m=>m.id===a.materialId)?.title||'文件';return `<div class="row"><label class="private-trash-check"><input type="checkbox" aria-label="选择 ${esc(title)}" ${selectedTrashFiles.has(a.id)?'checked':''} onchange="privateToggleTrashFile('${a.id}',this.checked)" ${trashBatchBusy?'disabled':''}><span>${esc(title)}</span></label><div class="actions"><button onclick="archivePrivateFile('${a.id}',false)" ${trashBatchBusy?'disabled':''}>恢复</button><button onclick="privateDeleteFile('${a.id}')" ${trashBatchBusy?'disabled':''}>永久删除</button></div></div>`}).join('')||'<p class="muted">暂无</p>')})()}${state().pendingDeletes.map(a=>`<div class="row"><span>${esc(a.title)} · 等待完成云端删除</span><button onclick="privateRetryDelete('${a.id}')">重试删除</button></div>`).join('')}</details></section>`}
const categoryStyle=document.createElement('style');categoryStyle.textContent='.private-file-categories{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 24px}.private-file-categories button{font-size:12px;padding:8px 14px}.private-file-cover{padding:0!important;width:100%;display:block;overflow:hidden;border:0!important;margin-bottom:16px}.private-file-cover img{display:block}.private-video-cover{position:relative;height:auto!important;aspect-ratio:3/4;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:radial-gradient(ellipse at top,#303a51,#11141d)!important}.private-video-cover>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.private-video-cover>img[hidden]{display:none}.private-video-cover>span{position:relative;z-index:1;font-size:36px;line-height:1;width:56px;height:56px;display:grid;place-items:center;border-radius:50%;background:#080b1280;color:#fff;text-shadow:0 1px 4px #000}.private-video-cover>small{position:relative;z-index:1}.private-video-cover small{font-size:11px}dialog:has(.private-video-preview){max-width:960px!important;width:calc(100vw - 28px)!important}.private-video-preview h2{font-size:19px}.private-video-preview p{font-size:12px;color:#8a8f9e}';document.head.append(categoryStyle);
let diarySelectedId='',diaryDraftNew=false,diarySaving=false,diarySidebarCollapsed=false;
window.privateDiaryToggleSidebar=function(button){
 const shell=button.closest('.diary-shell');
 if(!owner()||!shell)return;
 diarySidebarCollapsed=shell.classList.toggle('diary-shell-collapsed');
 button.setAttribute('aria-expanded',String(!diarySidebarCollapsed));
 button.title=diarySidebarCollapsed?'展开日记列表':'收起日记列表';
};
function diaryFormatDate(iso){
 if(!iso||!/^\d{4}-\d{2}-\d{2}$/.test(iso))return {full:iso||'',short:iso||''};
 const [y,m,d]=iso.split('-').map(Number);
 const weeks=['周日','周一','周二','周三','周四','周五','周六'];
 const wk=weeks[new Date(Date.UTC(y,m-1,d,12)).getUTCDay()]||'';
 return {full:`${y}.${String(m).padStart(2,'0')}.${String(d).padStart(2,'0')} ${wk}`,short:`${String(m).padStart(2,'0')}/${String(d).padStart(2,'0')} ${wk}`};
}
const diaryTags=new Set(['div','p','br','h2','h3','strong','b','em','i','u','s','strike','ul','ol','li','blockquote','span','font']);
const diaryFonts=['system-ui','serif','monospace'];
let diarySelection=null;

function diaryColor(value){
 if(/^#[0-9a-f]{6}$/i.test(value))return value.toLowerCase();
 const channels=/^rgb\(\s*(\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})\s*\)$/.exec(value);
 if(!channels)return '';
 const rgb=channels.slice(1).map(Number);
 return rgb.every(v=>v<=255)?'#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join(''):'';
}

// Parse in a detached template and rebuild only the formatting that the diary offers.
function cleanDiaryHTML(markup){
 const template=document.createElement('template');
 template.innerHTML=markup;
 const clean=(node,depth)=>{
  if(node.nodeType===3)return esc(node.textContent);
  if(node.nodeType!==1||depth>100)return '';
  const tag=node.localName;
  if(['script','style','iframe','object','template','svg','math'].includes(tag))return '';
  const content=Array.from(node.childNodes,child=>clean(child,depth+1)).join('');
  if(!diaryTags.has(tag))return content;
  if(tag==='br')return '<br>';
  const styles=[];
  const color=diaryColor(node.style.color||node.getAttribute('color')||'');
  if(color)styles.push('color:'+color);
  const face=(node.style.fontFamily||node.getAttribute('face')||'').replace(/["']/g,'').toLowerCase();
  if(diaryFonts.includes(face))styles.push('font-family:'+face);
  const sizes={2:'0.875em',3:'1em',4:'1.25em',5:'1.5em','small':'0.875em','medium':'1em','large':'1.25em','x-large':'1.5em'};
  const sizeAttribute=node.getAttribute('size'),fontSize=node.style.fontSize;
  const size=(Object.hasOwn(sizes,sizeAttribute)?sizes[sizeAttribute]:'')
   ||(Object.hasOwn(sizes,fontSize)?sizes[fontSize]:'')
   ||(['0.875em','1em','1.25em','1.5em'].includes(node.style.fontSize)?node.style.fontSize:'');
  if(size)styles.push('font-size:'+size);
  if(['bold','700'].includes(node.style.fontWeight))styles.push('font-weight:bold');
  if(node.style.fontStyle==='italic')styles.push('font-style:italic');
  if(node.style.textDecorationLine==='underline')styles.push('text-decoration:underline');
  const safeTag=tag==='font'?'span':tag;
  return `<${safeTag}${styles.length?' style="'+styles.join(';')+'"':''}>${content}</${safeTag}>`;
 };
 return Array.from(template.content.childNodes,node=>clean(node,0)).join('');
}
function diaryBodyHTML(entry){
 if(entry.rich){const html=cleanDiaryHTML(entry.rich);if(html)return html}
 return esc(entry.content).replace(/\r?\n/g,'<br>');
}
window.privateDiaryRememberSelection=function(){
 const editor=document.querySelector('#diaryCanvasBody'),selection=window.getSelection();
 if(editor&&selection?.rangeCount&&editor.contains(selection.getRangeAt(0).commonAncestorContainer)){
  diarySelection=selection.getRangeAt(0).cloneRange();
 }
};
window.privateDiaryFormat=function(command,value){
 if(!owner())return;
 const editor=document.querySelector('#diaryCanvasBody');
 if(!editor)return;
 const permitted=['bold','italic','underline','insertUnorderedList','insertOrderedList','removeFormat'].includes(command)
  ||command==='foreColor'&&!!diaryColor(value)
  ||command==='fontName'&&diaryFonts.includes(value)
  ||command==='fontSize'&&['2','3','4','5'].includes(value)
  ||command==='formatBlock'&&['p','h2','h3','blockquote'].includes(value);
 if(!permitted)return;
 const selection=window.getSelection();
 const range=diarySelection&&editor.contains(diarySelection.commonAncestorContainer)?diarySelection:null;
 editor.focus({preventScroll:true});
 if(range){selection.removeAllRanges();selection.addRange(range)}
 else if(!selection.rangeCount||!editor.contains(selection.getRangeAt(0).commonAncestorContainer)){
  const end=document.createRange();end.selectNodeContents(editor);end.collapse(false);
  selection.removeAllRanges();selection.addRange(end);
 }
 try{document.execCommand(command,false,value)}catch{}
 window.privateDiaryRememberSelection();
 window.privateDiaryCount(editor);
};
window.privateDiaryPaste=function(event){
 event.preventDefault();
 const plain=event.clipboardData?.getData('text/plain')||'';
 if(plain)document.execCommand('insertText',false,plain.slice(0,20000));
};
function diaryToolbar(){
 const button=(cmd,label,glyph)=>`<button type="button" title="${label}" aria-label="${label}" onmousedown="event.preventDefault()" onclick="privateDiaryFormat('${cmd}')">${glyph}</button>`;
 return `<div class="diary-formatbar" role="group" aria-label="日记编辑工具" onpointerdown="privateDiaryRememberSelection()">
  <button type="button" class="diary-sidebar-toggle" aria-expanded="${!diarySidebarCollapsed}" aria-controls="diarySidebar" title="${diarySidebarCollapsed?'展开日记列表':'收起日记列表'}" onclick="privateDiaryToggleSidebar(this)"><span aria-hidden="true" class="diary-sidebar-caret">‹</span> 日记列表</button>
  <div class="diary-format-selects">
  <select aria-label="段落格式" onchange="privateDiaryFormat('formatBlock',this.value);this.selectedIndex=0"><option value="" selected disabled>段落</option><option value="p">正文</option><option value="h2">大标题</option><option value="h3">小标题</option><option value="blockquote">引用</option></select>
  <select aria-label="字体" onchange="privateDiaryFormat('fontName',this.value);this.selectedIndex=0"><option value="" selected disabled>字体</option><option value="system-ui">系统字体</option><option value="serif">衬线体</option><option value="monospace">等宽体</option></select>
  <select aria-label="字号" onchange="privateDiaryFormat('fontSize',this.value);this.selectedIndex=0"><option value="" selected disabled>字号</option><option value="2">小</option><option value="3">标准</option><option value="4">大</option><option value="5">特大</option></select>
  <label class="diary-ink-color" title="文字颜色"><span>颜色</span><input type="color" aria-label="文字颜色" value="#e9eaf0" onchange="privateDiaryFormat('foreColor',this.value)"></label>
  </div>
  <div class="diary-format-buttons">${button('bold','加粗','<b>B</b>')}${button('italic','斜体','<i>I</i>')}${button('underline','下划线','<u>U</u>')}${button('insertUnorderedList','项目列表','•≡')}${button('insertOrderedList','编号列表','1≡')}${button('removeFormat','清除文字格式','清除')}</div>
 </div>`;
}

window.privateDiarySelect=function(key){if(!owner())return;diaryDraftNew=false;diarySelectedId=key;render()};
window.privateDiaryNew=function(){
 if(!owner())return;
 diaryDraftNew=true;
 diarySelectedId='';
 render();
 document.querySelector('#diaryCanvasTitle')?.focus();
};
window.privateDiarySaveInline=async function(){
 if(!owner()||diarySaving)return;
 const dateEl=document.querySelector('#diaryCanvasDate'),titleEl=document.querySelector('#diaryCanvasTitle'),bodyEl=document.querySelector('#diaryCanvasBody'),statusEl=document.querySelector('#diaryCanvasStatus');
 if(!dateEl||!titleEl||!bodyEl)return;
 const existing=!diaryDraftNew?state().diary.find(d=>d.id===diarySelectedId&&!d.archived):null;
 const value={
  id:existing?existing.id:uid(),
  date:String(dateEl.value||today()),
  title:String(titleEl.value||'').trim(),
  content:bodyEl.innerText.trim(),
  rich:cleanDiaryHTML(bodyEl.innerHTML),
  archived:false
 };
 if(!value.content){if(statusEl)statusEl.textContent='先写点内容再保存';return}
 if(!diaryOK(value)||value.date>today()||(!existing&&state().diary.length>=3000)){if(statusEl)statusEl.textContent='请检查日期或字数限制';return}
 diarySaving=true;
 if(statusEl)statusEl.textContent='保存中…';
 try{
  if(await commit(s=>{const i=s.diary.findIndex(e=>e.id===value.id);if(i<0)s.diary.push(value);else s.diary[i]=value})){
   diaryDraftNew=false;
   diarySelectedId=value.id;
   toast('已保存');
   render();
  }else if(statusEl)statusEl.textContent='尚未保存，请重试';
 }catch{if(statusEl)statusEl.textContent='尚未保存，请重试'}
 finally{diarySaving=false}
};
window.privateDiaryKey=function(e){
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'){e.preventDefault();void window.privateDiarySaveInline()}
};
window.privateDiaryCount=function(el){
 if(!el)return;
 const cnt=document.querySelector('#diaryCanvasCount');
 if(cnt)cnt.textContent=el.innerText.replace(/\s+/g,'').length+' 字';
};
function diaryView(){
 const entries=state().diary.filter(d=>!d.archived).slice().sort((a,b)=>b.date.localeCompare(a.date));
 if(!diaryDraftNew&&!entries.some(d=>d.id===diarySelectedId))diarySelectedId=entries[0]?.id||'';
 const active=diaryDraftNew?{id:'',date:today(),title:'',content:''}:(entries.find(d=>d.id===diarySelectedId)||{id:'',date:today(),title:'',content:''});
 const isNew=diaryDraftNew||!entries.length;
 const archived=state().diary.filter(d=>d.archived).slice().sort((a,b)=>b.date.localeCompare(a.date));
 const listHtml=entries.map(d=>{
  const info=diaryFormatDate(d.date);
  const label=(d.title||d.content.split(/\r?\n/).find(x=>x.trim())||'无题').trim().slice(0,26);
  return `<button type="button" class="diary-nav-item ${!isNew&&d.id===diarySelectedId?'is-active':''}" onclick="privateDiarySelect('${d.id}')"><strong>${esc(label)}</strong><small>${esc(info.full)}</small></button>`;
 }).join('')||'<p class="diary-nav-empty">暂无日记</p>';
 const trashHtml=archived.length?`<details class="diary-trash-min"><summary>回收站（${archived.length}）</summary>${archived.map(d=>`<div class="diary-trash-item"><span>${esc(d.date)} · ${esc(d.title||'无题')}</span><div><button type="button" onclick="archivePrivateDiary('${d.id}',false)">恢复</button><button type="button" onclick="privateDeleteRecord('diary','${d.id}')">删除</button></div></div>`).join('')}</details>`:'';
 const chars=(active.content||'').replace(/\s+/g,'').length;
 return `<section class="diary-shell${diarySidebarCollapsed?' diary-shell-collapsed':''}">
  <nav class="diary-sidebar" id="diarySidebar" aria-label="日记列表">
   <div class="diary-sidebar-head"><strong>日记 <small>${entries.length}</small></strong><button type="button" onclick="privateDiaryNew()">＋ 新建</button></div>
   <div class="diary-nav-list">${listHtml}</div>
   ${trashHtml}
  </nav>
  <div class="diary-canvas" onkeydown="privateDiaryKey(event)">
   ${diaryToolbar()}
   <div class="diary-writing">
   <div class="diary-canvas-bar">
    <input id="diaryCanvasDate" class="diary-date-inline" type="date" max="${today()}" value="${esc(active.date)}" aria-label="日记日期">
    <div class="diary-canvas-actions">
     <span id="diaryCanvasCount" class="diary-meta-muted">${chars} 字</span>
     <span id="diaryCanvasStatus" class="diary-meta-muted" role="status"></span>
     ${!isNew&&active.id?`<button type="button" class="diary-subtle-btn" onclick="archivePrivateDiary('${active.id}',true)">删除</button>`:''}
     <button type="button" class="primary diary-save-btn" onclick="privateDiarySaveInline()">保存</button>
    </div>
   </div>
   <input id="diaryCanvasTitle" class="diary-title-inline" maxlength="120" value="${esc(active.title)}" placeholder="写下标题…" aria-label="日记标题">
   <div id="diaryCanvasBody" class="diary-body-inline" contenteditable="true" role="textbox" aria-multiline="true" aria-label="日记正文" data-placeholder="写下此刻的想法…" oninput="privateDiaryCount(this)" onpaste="privateDiaryPaste(event)" ondrop="event.preventDefault()">${diaryBodyHTML(active)}</div>
   </div>
  </div>
 </section>`;
}
function refreshPrivateFileList(){
 if(!owner()||tab!=='files'||!document.querySelectorAll)return render();
 const current=document.querySelector('#view [data-private-files]');if(!current)return render();
 const template=document.createElement('template');template.innerHTML=filesView();const next=template.content.firstElementChild;
 const loaded=new Map();current.querySelectorAll('img[data-private-photo]').forEach(img=>{if(img.getAttribute('src'))loaded.set(img.dataset.privatePhoto,img)});
 next.querySelectorAll('img[data-private-photo]').forEach(img=>{const previous=loaded.get(img.dataset.privatePhoto);if(previous){previous.alt=img.alt;img.replaceWith(previous)}});
 const trash=next.querySelector('[data-private-file-trash]');if(trash)trash.open=!!current.querySelector('[data-private-file-trash]')?.open;
 current.replaceWith(next);window.LouieVault?.hydratePhotoCovers?.(next)
}
function commit(change,retryUpload=false){if(!owner())return Promise.resolve(false);const run=async()=>{for(let attempt=0;attempt<(retryUpload?3:1);attempt++){if(typeof diskQueue!=='undefined')await diskQueue.catch(()=>{});if(attempt){if(!window.LouieVault?.refreshUploadBase)throw Error('其他窗口已更新，上传文件保留；请同步最新记录后重试');await window.LouieVault.refreshUploadBase()}const before=db.personal.privateSpace,next=structuredClone(state()),materials=db.materials.slice();change(next,materials);const appliedThumbs=[];for(const a of next.attachments){if(a.archived)continue;const m=materials.find(m=>m.id===a.materialId&&m.trackId===id),src=pendingPhotoThumbs.get(m?.fileId);if(src&&!photoThumbOK(a.photoThumb)){a.photoThumb={fileId:m.fileId,src,version:1};appliedThumbs.push([m.fileId,src])}}db.personal.privateSpace=next;const oldMaterials=db.materials;db.materials=materials;try{const ok=await save();if(ok){for(const [key,src] of appliedThumbs)if(pendingPhotoThumbs.get(key)===src)pendingPhotoThumbs.delete(key);return true}if(before===undefined)delete db.personal.privateSpace;else db.personal.privateSpace=before;db.materials=oldMaterials;const conflict=typeof diskError!=='undefined'&&/其他设备已更新|未覆盖记录/.test(diskError);const temporary=typeof diskError!=='undefined'&&/HTTP 5\d{2}|网络连接中断/.test(diskError);if(!retryUpload||!conflict&&!temporary)return false;if(temporary)await new Promise(r=>setTimeout(r,1000*(attempt+1)));}catch(e){if(before===undefined)delete db.personal.privateSpace;else db.personal.privateSpace=before;db.materials=oldMaterials;throw e}}throw Error('云端尚未确认记录，已上传文件保留；'+(typeof diskError!=='undefined'?diskError:''))};const job=queue.then(run,run);queue=job.catch(()=>{});return job}
window.privateDiaryForm=function(key){
 if(!owner())return;
 if(key)window.privateDiarySelect(key);
 else window.privateDiaryNew();
};

let uploadBatch=null;
const uploadLabels={pending:'等待上传',checking:'正在加密校验',uploading:'正在上传',retrying:'正在重试',cover:'正在保存本地封面',saving:'正在保存记录',done:'已完成',error:'未完成',stopped:'已终止'};
const selectedCategory=()=>categoryOK(fileCategory)?fileCategory:'';
function categoryField(value){return `<div class="private-category-field"><label>文件分类</label><input type="hidden" name="categoryId" value="${esc(value)}"><button type="button" class="private-category-trigger" aria-haspopup="listbox" aria-expanded="false" onclick="privateChooseCategory(this)">${esc(categories().find(c=>c.id===value)?.name||'未分类')} <span aria-hidden="true">⌄</span></button><div class="private-category-options" role="listbox" aria-label="文件分类" hidden>${[['','未分类'],...categories().map(c=>[c.id,c.name])].map(([id,name])=>`<button type="button" role="option" aria-selected="${id===value}" onclick="privateSelectCategory(this,'${id}')">${esc(name)}</button>`).join('')}</div></div>`}
window.privateChooseCategory=function(button){const field=button.closest('.private-category-field'),list=field.querySelector('.private-category-options'),open=list.hidden;document.querySelectorAll('.private-category-options').forEach(n=>{n.hidden=true;n.previousElementSibling?.setAttribute('aria-expanded','false')});list.hidden=!open;button.setAttribute('aria-expanded',String(open))};
window.privateSelectCategory=function(button,value){if(!categoryOK(value))return;const field=button.closest('.private-category-field');field.querySelector('input').value=value;if(field.closest('#privateFileForm')&&uploadBatch&&!uploadBatch.categoryLocked)uploadBatch.category=value;const trigger=field.querySelector('.private-category-trigger'),label=categories().find(c=>c.id===value)?.name||'未分类';trigger.innerHTML=esc(label)+' <span aria-hidden="true">⌄</span>';trigger.setAttribute('aria-expanded','false');field.querySelectorAll('[role=option]').forEach(n=>n.setAttribute('aria-selected',String(n===button)));field.querySelector('.private-category-options').hidden=true;trigger.focus()};
if(typeof document.addEventListener==='function'){document.addEventListener('click',e=>{if(!e.target.closest?.('.private-category-field'))document.querySelectorAll('.private-category-options').forEach(n=>{n.hidden=true;n.previousElementSibling?.setAttribute('aria-expanded','false')})});document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.private-category-options').forEach(n=>{n.hidden=true;n.previousElementSibling?.setAttribute('aria-expanded','false')})})}
window.privateUploadsBusy=()=>!!uploadBatch?.busy;
window.LouiePrivateUploadCancelled=id=>!!uploadBatch?.items.find(item=>item.fileId===id)?.cancelRequested;
function canStopUpload(item){
 return item&&!item.cancelRequested&&['pending','checking','uploading','retrying','cover'].includes(item.phase);
}
window.privateStopUpload=function(index){
 const batch=uploadBatch,item=batch?.items[index];
 if(!owner()||!canStopUpload(item))return;
 if(item.phase==='pending'){
  item.phase='stopped';
  item.error='已终止';
 }else{
  item.cancelRequested=true;
  batch.cancelCover?.();
  window.LouieCancelPrivateUpload?.(item.fileId);
 }
 drawUpload(batch);
};
window.privateRetryUpload=async function(index){
 const batch=uploadBatch,item=batch?.items[index];
 if(!owner()||!item||!['stopped','error'].includes(item.phase))return;
 if(!batch.started&&!batch.busy){
  item.phase='pending';
  item.error='';
  drawUpload(batch);
  return;
 }
 if(!item.title.trim()){batch.notice='请填写文件名称。';drawUpload(batch);return}
 item.cancelRequested=false;
 item.phase='pending';
 item.error='';
 batch.notice='';
 if(batch.busy){batch.runQueue.add(item);drawUpload(batch);return}
 await runUpload(batch,[item]);
};
function uploadItemAction(item,index){
 if(item.cancelRequested&&item.phase!=='stopped')return '<button type="button" disabled>正在终止</button>';
 if(canStopUpload(item))return `<button type="button" onclick="privateStopUpload(${index})">终止此文件</button>`;
 if(['stopped','error'].includes(item.phase)){
  return `<button type="button" onclick="privateRetryUpload(${index})">${item.uploaded?'重试保存':uploadBatch.started?'重新上传':'加入队列'}</button>`;
 }
 return '';
}
function uploadProgressText(item){
 if(item.cancelRequested&&item.phase!=='stopped')return '正在终止';
 if(item.phase==='retrying')return '正在重试'+(item.networkIssue?' · '+item.networkIssue:'');
 if(item.phase==='uploading'&&!item.loaded)return '等待首个分块确认';
 return uploadLabels[item.phase];
}
function uploadItemPercent(item){
 if(item?.phase==='done')return 100;
 if(item?.uploaded)return 99;
 return item?.uploadPercent??0;
}
function uploadProgressBar(percent,label){
 return `<div class="private-upload-progress" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><span style="width:${percent}%"></span></div>`;
}
function uploadTimingText(item){
 const timing=item?.timing;
 if(!timing)return '';
 const stages=[
  ['加密准备',timing.prepareMs],
  ['上传与确认',timing.transferMs],
  ['封面与保存',timing.finalizeMs]
 ];
 return stages.filter(([,ms])=>Number.isFinite(ms)).map(([label,ms])=>{
  const seconds=ms/1000;
  return `${label} ${seconds<1?'<1':Math.round(seconds)} 秒`;
 }).join(' · ');
}
function renderUploadTiming(item){
 const timing=uploadTimingText(item);
 return timing?`<small class="private-upload-timing">${esc(timing)}</small>`:'';
}
function uploadCount(batch){return batch.items.filter(i=>i.phase==='done').length}
function uploadStatus(batch){const count=uploadCount(batch);if(!batch.items.length)return batch.notice;const active=batch.items.findIndex(i=>i.fileId===batch.currentFileId&&!['pending','done','error','stopped'].includes(i.phase)),index=active>=0?active:batch.items.findIndex(i=>!['pending','done','error','stopped'].includes(i.phase));return batch.notice||(batch.busy?`已完成 ${count} / ${batch.items.length}`+(index>=0?`，正在处理 ${index+1}`:''):`已完成 ${count} / ${batch.items.length}`+(count===batch.items.length?'，全部加密保存成功。':'；可重试未完成文件。'))}
function drawUpload(batch){
 const form=document.querySelector('#privateFileForm'),list=document.querySelector('#privateUploadQueue'),status=document.querySelector('#privateUploadStatus');
 if(form&&uploadBatch===batch){if(list)list.innerHTML=batch.items.map((item,index)=>`<div class="private-upload-item"><label><small>${index+1}. ${esc(item.name)}</small><input aria-label="第${index+1}个文件名称" data-private-upload-title="${index}" maxlength="160" value="${esc(item.title)}" ${batch.busy||item.phase==='done'?'disabled':''}></label><span role="status">${esc(item.error||uploadProgressText(item))} · ${uploadItemPercent(item)}%</span>${uploadProgressBar(uploadItemPercent(item),`第${index+1}个文件进度`)}${renderUploadTiming(item)}${uploadItemAction(item,index)}</div>`).join('');if(status)status.textContent=uploadStatus(batch);const input=form.elements.file;if(input)input.disabled=batch.busy;
  const pickerTitle=form.querySelector('.private-picker-title');
  if(pickerTitle)pickerTitle.textContent=batch.busy?'正在上传':batch.items.length?'重新选择':'选择照片、视频或文件';
  const cat=form.elements.categoryId;if(cat)cat.disabled=batch.categoryLocked;const picker=form.querySelector('.private-category-trigger');if(picker)picker.disabled=batch.categoryLocked;const submit=form.querySelector('button[type=submit]');if(submit){submit.disabled=batch.busy||!batch.items.some(item=>['pending','error'].includes(item.phase));submit.textContent=batch.busy?'正在后台上传':uploadCount(batch)===batch.items.length&&batch.items.length?'已全部完成':batch.items.some(i=>i.phase==='error')?'重试失败文件':'开始后台上传'}}
 if(typeof document.getElementById!=='function')return;
 let tray=document.getElementById('privateUploadTray');if(!tray){tray=document.createElement('section');tray.id='privateUploadTray';tray.setAttribute('aria-label','私密文件上传进度');document.body.append(tray)}
 tray.hidden=!batch.items.length||!batch.started||batch.dismissed;document.body.classList.toggle('private-upload-active',!tray.hidden);if(tray.hidden)return;const count=uploadCount(batch),item=batch.items.find(i=>i.fileId===batch.currentFileId)||batch.items.find(i=>i.phase!=='done')||batch.items.at(-1),percent=uploadItemPercent(item);
 tray.innerHTML=`<div><strong>${batch.busy?'正在上传':count===batch.items.length?'上传完成':'有文件未完成'} · ${count} / ${batch.items.length}</strong><small class="private-upload-current">${item?esc(item.title||item.name):''} · ${percent}%</small><small>${item?esc(item.error||uploadProgressText(item)):''}</small></div><button onclick="privateFileForm()">查看队列</button>${batch.busy&&item&&item.phase!=='pending'&&canStopUpload(item)?`<button onclick="privateStopUpload(${batch.items.indexOf(item)})">终止当前</button>`:''}${!batch.busy&&count===batch.items.length?'<button onclick="privateDismissUploads()" aria-label="收起上传进度">×</button>':''}${uploadProgressBar(percent,'当前文件上传进度')}`;
}
function clearUploadAutoClose(batch){if(batch?.autoCloseTimer){if(typeof clearTimeout==='function')clearTimeout(batch.autoCloseTimer);batch.autoCloseTimer=null}}
function scheduleUploadAutoClose(batch){
 clearUploadAutoClose(batch);
 if(!batch?.items.length||batch.busy||uploadCount(batch)!==batch.items.length||typeof setTimeout!=='function')return;
 batch.autoCloseTimer=setTimeout(()=>{
  batch.autoCloseTimer=null;
  if(uploadBatch!==batch||batch.busy||!batch.items.length||uploadCount(batch)!==batch.items.length)return;
  batch.dismissed=true;
  drawUpload(batch);
  if(document.querySelector('#privateFileForm'))closeModal();
 },1000);
}
window.privateDismissUploads=function(){if(uploadBatch&&!uploadBatch.busy){clearUploadAutoClose(uploadBatch);uploadBatch.dismissed=true;drawUpload(uploadBatch)}};
window.LouiePrivateUploadProgress=function(fileId,phase,loaded,total,reason){const batch=uploadBatch,item=batch?.items.find(i=>i.fileId===fileId);if(!item||item.phase==='done'||item.cancelRequested)return;const changed=item.phase!==phase;item.networkIssue=phase==='retrying'?String(reason||'').slice(0,180):'';item.phase=phase;item.loaded=Math.max(0,loaded||0);item.total=total||0;
 if(['uploading','retrying'].includes(phase)){
  item.uploadPercent=item.total>0?Math.min(99,Math.floor(item.loaded/item.total*100)):0;
 }
 const now=Date.now();
 if(phase==='uploading'&&item.timing?.prepareStarted!==undefined&&item.timing.transferStarted===undefined){
  item.timing.prepareMs=now-item.timing.prepareStarted;
  item.timing.transferStarted=now;
 }
 if(changed||!item.lastDraw||now-item.lastDraw>250||loaded===total){item.lastDraw=now;drawUpload(batch)}};
window.privateLocalPosters=new Set();
function localCoverFor(item){if(item.localCoverPromise)return item.localCoverPromise;if(/^image\//.test(item.mime)||/\.(jpe?g|png|gif|webp|heic|heif|avif|bmp)$/i.test(item.name)){item.localCoverPromise=Promise.resolve().then(()=>window.privatePhotoThumbnail?.(item.file)).then(src=>{const thumb={fileId:item.fileId,src,version:1};return photoThumbOK(thumb)?{photo:true,src}:null}).catch(()=>null);return item.localCoverPromise}if(!/^video\//.test(item.mime)&&! /\.(mp4|m4v|mov|webm|ogv)$/i.test(item.name))return Promise.resolve(null);item.localCoverPromise=Promise.resolve().then(()=>window.privateCaptureVideoInfo?.(item.file)).then(info=>{const src=typeof info?.src==='string'&&info.src.length<=12000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(info.src)?info.src:null,duration=Number.isFinite(info?.duration)&&info.duration>0&&info.duration<1e9?info.duration:null;item.localCover={src,duration};return item.localCover}).catch(()=>null);return item.localCoverPromise}
async function waitLocalCover(batch,promise){let stop;const cancelled=new Promise((_,reject)=>{stop=()=>reject(Object.assign(Error('上传已终止'),{cancelled:true}));batch.cancelCover=stop});try{return await Promise.race([promise,cancelled])}finally{if(batch.cancelCover===stop)batch.cancelCover=null}}
async function runUpload(batch,scheduled){
 clearUploadAutoClose(batch);
 const runQueue=new Set(scheduled);
 batch.runQueue=runQueue;
 batch.busy=true;
 batch.started=true;
 batch.notice='';
 drawUpload(batch);
 closeModal();
 render();
 try{
  while(owner()){
   const item=[...runQueue].find(item=>item.phase==='pending');
   if(!item)break;
   runQueue.delete(item);
   batch.currentFileId=item.fileId;
   item.error='';
   const timing={};
   item.timing=timing;
   const coverPromise=localCoverFor(item);
   try{
    if(state().attachments.length>=1000)throw Error('文件记录已达上限');
    if(!item.uploaded){
     timing.prepareStarted=Date.now();
     item.phase='checking';
     item.uploadPercent=0;
     item.loaded=0;
     item.total=item.size;
     drawUpload(batch);
     await fileOp('put',item.fileId,item.file);
     item.uploaded=true;
     if(timing.transferStarted!==undefined)timing.transferMs=Date.now()-timing.transferStarted;
    }
    if(item.cancelRequested)throw Object.assign(Error('已终止'),{cancelled:true});
    timing.finalizeStarted=Date.now();
    item.phase='cover';
    drawUpload(batch);
    const coverInfo=await waitLocalCover(batch,coverPromise);
    if(item.cancelRequested)throw Object.assign(Error('上传已终止'),{cancelled:true});
    item.phase='saving';
    drawUpload(batch);

    const photo=/^image\/(jpeg|png|gif|webp)$/.test(item.mime);
    const material={
     id:item.materialId,trackId:id,title:item.title.trim(),subject:'私密文件',
     tags:photo?'私密照片':'私密文件',fileId:item.fileId,fileName:item.name,mime:item.mime,
     size:item.size,current:0,total:0,unit:'份',status:'已完成',created:today(),note:''
    };
    const attachment={
     id:item.attachmentId,materialId:item.materialId,kind:photo?'photo':'file',
     categoryId:categoryOK(batch.category)?batch.category:'',date:today(),archived:false
    };
    if(coverInfo?.src){
     if(coverInfo.photo)attachment.photoThumb={fileId:item.fileId,src:coverInfo.src,version:1};
     else attachment.videoPoster={fileId:item.fileId,src:coverInfo.src,version:3};
    }
    if(Number.isFinite(coverInfo?.duration)&&coverInfo.duration>0)attachment.videoDuration=coverInfo.duration;
    window.privateLocalPosters.add(item.fileId);
    const saved=await commit((next,materials)=>{
     if(!materials.some(entry=>entry.id===item.materialId))materials.push(material);
     if(!next.attachments.some(entry=>entry.id===item.attachmentId))next.attachments.push(attachment);
    },true);
    if(!saved){
     const reason=typeof diskError!=='undefined'&&diskError?diskError:'云端暂未确认记录，请保留原文件。';
     throw Error('文件已上传，记录未保存：'+reason);
    }
    timing.finalizeMs=Date.now()-timing.finalizeStarted;
    item.phase='done';
    item.file=null;
    drawUpload(batch);
    if(owner())render();
    if(runQueue.size&&typeof requestAnimationFrame==='function')await new Promise(resolve=>setTimeout(resolve,250));
   }catch(error){
    const ended=Date.now();
    if(timing.finalizeStarted!==undefined)timing.finalizeMs=ended-timing.finalizeStarted;
    else if(timing.transferStarted!==undefined)timing.transferMs=ended-timing.transferStarted;
    else if(timing.prepareStarted!==undefined)timing.prepareMs=ended-timing.prepareStarted;
    item.phase=item.cancelRequested||error.cancelled?'stopped':'error';
    item.cancelRequested=false;
    item.error=item.phase==='stopped'?'已终止':error.message||'上传未完成，请重试';
    if(item.uploaded&&item.phase==='error'&&!item.error.startsWith('文件已上传')){
     item.error='文件已上传，记录未保存：'+item.error;
    }
    if(item.phase!=='stopped'&&(error.pauseQueue||[401,403,423].includes(error.status))){
     batch.notice='上传已暂停，后续文件保留在队列中；'+item.error;
     break;
    }
   }
   drawUpload(batch);
  }
 }finally{
  batch.busy=false;
  batch.runQueue=null;
  drawUpload(batch);
  scheduleUploadAutoClose(batch);
  if(owner())render();
 }
}
window.privateFileForm=function(){
 if(!owner())return;if(!uploadBatch)uploadBatch={items:[],busy:false,category:selectedCategory(),categoryLocked:false,started:false,notice:''};const batch=uploadBatch;
 show(`
  <h2 class="private-upload-heading">上传文件</h2>
  <form id="privateFileForm">
   <label class="private-file-picker">
    <input class="private-file-input" name="file" type="file" multiple aria-label="选择照片、视频或文件">
    <span class="private-picker-icon" aria-hidden="true">＋</span>
    <span class="private-picker-title">${batch.items.length?'重新选择':'选择照片、视频或文件'}</span>
    <small>支持多选</small>
   </label>
   ${categoryField(batch.category)}
   <div id="privateUploadQueue" class="private-upload-queue"></div>
   <p id="privateUploadStatus" role="status" aria-live="polite"></p>
   <div class="private-upload-controls">
    <button class="primary" type="submit">开始后台上传</button>
   </div>
   <p class="private-upload-hint">上传时可关闭弹窗。请保持网页打开，直到上传完成。单个文件最多 20 GiB。</p>
  </form>`);
 const form=document.querySelector('#privateFileForm'),input=form.elements.file,list=document.querySelector('#privateUploadQueue');
 input.onchange=function(){if(batch.busy)return;if(batch.items.some(i=>i.uploaded&&i.phase!=='done')){batch.notice='请先重试保存已上传的文件，再选择新一批。';drawUpload(batch);return}const files=Array.from(input.files||[]);if(!files.length)return;if(batch.items.some(i=>i.phase!=='done')&&batch.items.length&&!confirm('重新选择会替换尚未上传的队列，继续？'))return;const room=1000-state().attachments.length;if(files.length>room){batch.items=[];batch.started=false;input.value='';batch.notice='本次选择 '+files.length+' 个，剩余记录位置 '+room+' 个。请减少选择；本批尚未开始上传。';drawUpload(batch);return}if(files.some(f=>!f.size||f.size>20*1024**3)){batch.items=[];batch.started=false;input.value='';batch.notice='包含空文件或超过20 GiB的文件，请重新选择；本批尚未开始上传。';drawUpload(batch);return}void window.LouieVault?.clearUploadPreparations?.();clearUploadAutoClose(batch);batch.items=files.map(file=>({file,name:file.name||'文件',mime:file.type||'application/octet-stream',size:file.size,title:(file.name||'文件').slice(0,160),fileId:uid(),materialId:uid(),attachmentId:uid(),uploaded:false,phase:'pending',loaded:0,total:0,error:''}));batch.categoryLocked=false;batch.started=false;batch.dismissed=false;batch.notice='已选择 '+files.length+' 个，将全部加入上传队列。';drawUpload(batch)};
 list.oninput=function(e){const i=e.target.dataset?.privateUploadTitle;if(i!==undefined&&!batch.busy){const item=batch.items[Number(i)];if(item&&item.phase!=='done')item.title=String(e.target.value).slice(0,160)}};
 form.onsubmit=async function(e){e.preventDefault();if(batch.busy||!owner())return;if(!batch.items.length){batch.notice='请先选择文件。';drawUpload(batch);return}const runnable=batch.items.filter(i=>['pending','error'].includes(i.phase));if(!runnable.length)return;if(runnable.some(i=>!i.title.trim())){batch.notice='请填写每个文件名称。';drawUpload(batch);return}if(!batch.categoryLocked){batch.category=String(form.elements.categoryId?.value||'');if(!categoryOK(batch.category)){batch.notice='请选择有效分类。';drawUpload(batch);return}batch.categoryLocked=true}for(const item of runnable)item.phase='pending';await runUpload(batch,runnable)};drawUpload(batch);
};
if(typeof window.addEventListener==='function')window.addEventListener('beforeunload',e=>{if(!uploadBatch?.busy||window.LouiePrivateLocking)return;e.preventDefault();e.returnValue=''});

const uploadStyle=document.createElement('style');uploadStyle.textContent='.private-upload-queue{display:grid;gap:10px;margin-top:18px;max-height:45dvh;overflow:auto}.private-upload-item{display:flex;align-items:center;gap:14px;padding:10px 0;border-bottom:1px solid #292c37}.private-upload-item label{flex:1;min-width:0;margin:0}.private-upload-item small{display:block;overflow-wrap:anywhere;font-size:11px}.private-upload-item input{width:100%;margin:5px 0 0;font-size:13px}.private-upload-item>span{font-size:11px;max-width:40%;overflow-wrap:anywhere;color:#a4c2af}@media(max-width:600px){.private-upload-item{align-items:flex-start;flex-direction:column;gap:6px}.private-upload-item label{width:100%}.private-upload-item>span{max-width:100%}.private-upload-item input{font-size:16px}}';document.head.append(uploadStyle);
window.privateSaveVideoPoster=async function(key,fileId,src,duration){const hasImage=typeof src==='string'&&src.length<=12000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src),hasDuration=Number.isFinite(duration)&&duration>0&&duration<1e9;if(!owner()||src!==null&&!hasImage||!hasImage&&!hasDuration)return false;const a=state().attachments.find(a=>a.id===key),m=db.materials.find(m=>m.id===a?.materialId&&m.trackId===id);if(!a||m?.fileId!==fileId)return false;if((!hasImage||a.videoPoster?.fileId===fileId&&a.videoPoster?.version===2)&&(!hasDuration||a.videoDuration===duration))return true;try{return await commit(s=>{const entry=s.attachments.find(a=>a.id===key);if(!entry)return;if(hasImage)entry.videoPoster={fileId,src,version:2};if(hasDuration)entry.videoDuration=duration})}catch{return false}};

const deleting=new Set();
const selectedTrashFiles=new Set();
let trashBatchBusy=false;
window.privateToggleTrashFile=function(key,checked){if(!owner()||trashBatchBusy)return;if(!state().attachments.some(a=>a.id===key&&a.archived))return;if(checked)selectedTrashFiles.add(key);else selectedTrashFiles.delete(key);refreshPrivateFileList()};
window.privateSelectAllTrashFiles=function(){if(!owner()||trashBatchBusy)return;const ids=state().attachments.filter(a=>a.archived).map(a=>a.id);if(ids.length&&ids.every(k=>selectedTrashFiles.has(k)))selectedTrashFiles.clear();else ids.forEach(k=>selectedTrashFiles.add(k));refreshPrivateFileList()};
window.privateBatchRestoreFiles=async function(){
 if(!owner()||trashBatchBusy)return;
 const keys=[...selectedTrashFiles].filter(k=>state().attachments.some(a=>a.id===k&&a.archived));
 if(!keys.length)return;
 trashBatchBusy=true;refreshPrivateFileList();
 try{
  if(!await commit(s=>{for(const a of s.attachments)if(keys.includes(a.id)&&a.archived)a.archived=false}))throw Error('尚未保存，请重试。');
  keys.forEach(k=>selectedTrashFiles.delete(k));
  refreshPrivateFileList();toast(`已恢复 ${keys.length} 个文件。`);
 }catch(e){refreshPrivateFileList();toast(e.message||'尚未保存，请重试。')}finally{trashBatchBusy=false;refreshPrivateFileList()}
};
window.privateBatchPurgeTrashFiles=async function(){
 if(!owner()||trashBatchBusy)return;
 const keys=[...selectedTrashFiles].filter(k=>!deleting.has(k)&&state().attachments.some(a=>a.id===k&&a.archived));
 if(!keys.length)return;
 const eligible=[];let skipped=0;
 for(const key of keys){
  const entry=state().attachments.find(x=>x.id===key),material=db.materials.find(m=>m.id===entry?.materialId&&m.trackId===id);
  if(!entry?.archived||!material?.fileId)continue;
  if(db.materials.some(m=>m.id!==material.id&&m.fileId===material.fileId)){skipped++;continue}
  eligible.push({key,material});
 }
 if(!eligible.length){toast('选中的文件仍被其他资料引用，未删除');return}
 if(!confirm(`永久删除选中的 ${eligible.length} 个文件？云端加密原件也会删除，无法恢复。旧备份中的记录或独立副本可能仍保留。`))return;
 trashBatchBusy=true;eligible.forEach(({key})=>deleting.add(key));refreshPrivateFileList();
 try{
  const queued=[];
  if(!await commit((s,materials)=>{
   s.pendingDeletes??=[];
   for(const {key,material} of eligible){
    const a=s.attachments.find(x=>x.id===key);
    if(!a?.archived)continue;
    s.pendingDeletes.push({id:key,fileId:material.fileId,title:material.title});
    s.attachments=s.attachments.filter(x=>x.id!==key);
    if(s.protectedMaterialIds)s.protectedMaterialIds=s.protectedMaterialIds.filter(x=>x!==material.id);
    const i=materials.findIndex(m=>m.id===material.id);
    if(i>=0)materials.splice(i,1);
    queued.push(key);
   }
  }))throw Error('删除状态未保存，原文件未删除');
  queued.forEach(k=>selectedTrashFiles.delete(k));
  refreshPrivateFileList();
  let failed=0;
  for(const key of queued){
   try{await finishFileDelete(key)}catch{failed++}
  }
  refreshPrivateFileList();
  if(failed)toast(`有 ${failed} 个文件的云端删除未完成，请在回收站点击重试删除。`);
  else if(skipped)toast(`已永久删除 ${queued.length} 个文件，另有 ${skipped} 个被其他资料引用已跳过。`);
  else toast(`已永久删除 ${queued.length} 个文件。`);
 }catch(e){refreshPrivateFileList();toast(e.message||'删除未完成，请在回收站重试')}finally{eligible.forEach(({key})=>deleting.delete(key));trashBatchBusy=false;refreshPrivateFileList()}
};
async function finishFileDelete(key){const pending=state().pendingDeletes.find(x=>x.id===key);if(!pending)return;await window.privatePurgeEncryptedFile(pending.fileId);if(!await commit(s=>{s.pendingDeletes=(s.pendingDeletes||[]).filter(x=>x.id!==key)}))throw Error('云端文件已删除，状态尚未保存，请点击重试删除');refreshPrivateFileList();toast('文件已永久删除')}
window.privateDeleteFile=async function(key){if(!owner()||deleting.has(key))return;const entry=state().attachments.find(x=>x.id===key),material=db.materials.find(m=>m.id===entry?.materialId&&m.trackId===id);if(!entry?.archived||!material?.fileId)return;if(db.materials.some(m=>m.id!==material.id&&m.fileId===material.fileId)){toast('其他资料仍在使用此文件，未删除');return}if(!confirm('永久删除这个文件？云端加密原件也会删除，无法恢复。旧备份中的记录或独立副本可能仍保留。'))return;deleting.add(key);try{if(!await commit((s,materials)=>{const a=s.attachments.find(x=>x.id===key);if(!a?.archived)throw Error('文件状态已变化');s.pendingDeletes??=[];s.pendingDeletes.push({id:key,fileId:material.fileId,title:material.title});s.attachments=s.attachments.filter(x=>x.id!==key);if(s.protectedMaterialIds)s.protectedMaterialIds=s.protectedMaterialIds.filter(x=>x!==material.id);const i=materials.findIndex(m=>m.id===material.id);if(i>=0)materials.splice(i,1)}))throw Error('删除状态未保存，原文件未删除');refreshPrivateFileList();await finishFileDelete(key)}catch(e){refreshPrivateFileList();toast(e.message||'删除未完成，请在回收站重试')}finally{deleting.delete(key)}};
window.privateRetryDelete=async function(key){if(!owner()||deleting.has(key)||!state().pendingDeletes.some(x=>x.id===key))return;if(!confirm('继续永久删除此文件？完成后无法恢复。'))return;deleting.add(key);try{await finishFileDelete(key)}catch(e){toast(e.message||'删除未完成，请稍后重试')}finally{deleting.delete(key)}};
window.privateDeleteRecord=async function(kind,key){if(!owner()||!['diary','goals'].includes(kind)||deleting.has(key)||!state()[kind].some(x=>x.id===key&&x.archived))return;if(!confirm('从当前资料中永久删除这条记录？网站内无法恢复；历史备份中可能仍有副本。'))return;deleting.add(key);try{if(await commit(s=>{s[kind]=s[kind].filter(x=>x.id!==key||!x.archived)})){render();toast('记录已删除')}else toast('未保存，记录仍保留在回收站')}catch{toast('未保存，记录仍保留在回收站')}finally{deleting.delete(key)}};
window.archivePrivateFile=async function(key,value){if(!owner()||value&&!confirm('移至文件回收站？之后可以恢复。'))return;try{if(await commit(s=>{const a=s.attachments.find(a=>a.id===key);if(a)a.archived=value}))refreshPrivateFileList();else toast('尚未保存，请重试。')}catch{toast('尚未保存，请重试。')}};
window.archivePrivateDiary=async function(key,value){if(!owner()||value&&!confirm('移至日记回收站？之后可以恢复。'))return;try{if(await commit(s=>{const d=s.diary.find(d=>d.id===key);if(d)d.archived=value}))refreshPrivateFileList();else toast('尚未保存，请重试。')}catch{toast('尚未保存，请重试。')}};
function goalOK(g){return g&&idOK(g.id)&&text(g.title,160)&&g.title.trim().length>0&&text(g.why,1000)&&text(g.next,1000)&&(g.deadline===''||dateOK(g.deadline))&&typeof g.completed==='boolean'&&typeof g.archived==='boolean'&&Array.isArray(g.steps)&&g.steps.length<=50&&new Set(g.steps.map(s=>s?.id)).size===g.steps.length&&g.steps.every(s=>s&&idOK(s.id)&&text(s.title,160)&&s.title.trim().length>0&&typeof s.done==='boolean')}
function goalsView(){const goals=state().goals,card=g=>{const done=g.steps.filter(s=>s.done).length,percent=g.steps.length?Math.round(done/g.steps.length*100):g.completed?100:0;return `<article class="card" id="private-goal-${esc(g.id)}"><div class="pagehead"><h3 style="margin:0;overflow-wrap:anywhere">${esc(g.title)}</h3><span class="tag">${g.completed?'已完成':'进行中'}</span></div>${g.deadline?`<p class="muted">目标日期：${esc(g.deadline)}</p>`:''}${g.why?`<details><summary>为什么要实现</summary><p class="session-note">${esc(g.why)}</p></details>`:''}${g.next?`<p class="session-note"><b>下一步：</b>${esc(g.next)}</p>`:''}<div class="actions" style="margin:16px 0 8px"><span>${g.steps.length?`${done} / ${g.steps.length} 步`:'自主记录进度'}</span><b>${percent}%</b></div><progress aria-label="${esc(g.title)}完成进度" max="100" value="${percent}" style="width:100%;height:9px;accent-color:var(--accent,var(--green,#466b5a))">${percent}%</progress>${g.steps.map(s=>`<label class="check" style="margin-top:12px"><input type="checkbox" ${s.done?'checked':''} onchange="privateGoalStep('${g.id}','${s.id}',this.checked)"><span class="${s.done?'done':''}">${esc(s.title)}</span></label>`).join('')}<div class="actions" style="margin-top:18px"><button onclick="privateGoalForm('${g.id}')">编辑</button>${!g.steps.length?`<button onclick="privateGoalComplete('${g.id}')">${g.completed?'撤销完成':'标记完成'}</button>`:''}<button onclick="archivePrivateGoal('${g.id}',true)">移至回收站</button></div></article>`};return `<div class="pagehead"><div><h2>个人目标</h2><p class="muted">为了我的野心，不断前进。</p></div><button class="primary" onclick="privateGoalForm()">＋ 新目标</button></div><blockquote class="card" style="margin:0 0 24px;border-left:4px solid var(--accent,var(--green,#466b5a));font-size:clamp(17px,2vw,23px);line-height:1.8">前进，前进，不择手段地前进。</blockquote>${goals.filter(g=>!g.archived&&!g.completed).map(card).join('')||'<section class="card empty">写下真正想实现的目标，再拆成能执行的步骤。</section>'}${goals.some(g=>!g.archived&&g.completed)?`<details class="card"><summary>已实现的目标</summary>${goals.filter(g=>!g.archived&&g.completed).map(card).join('')}</details>`:''}<details class="card"><summary>目标回收站</summary>${goals.filter(g=>g.archived).map(g=>`<div class="row"><span>${esc(g.title)}</span><div class="actions"><button onclick="archivePrivateGoal('${g.id}',false)">恢复</button><button onclick="privateDeleteRecord('goals','${g.id}')">永久删除</button></div></div>`).join('')||'<p class="muted">暂无</p>'}</details>`}
window.privateGoalForm=function(key){if(!owner())return;const old=state().goals.find(g=>g.id===key);if(key&&!old)return;const g=old||{id:uid(),title:'',why:'',next:'',deadline:'',steps:[],completed:false,archived:false};show(`<h2>${old?'编辑目标':'新目标'}</h2><form id="privateGoalForm"><label>我要实现什么<input name="title" maxlength="160" required value="${esc(g.title)}"></label><label>目标日期（选填）<input type="date" name="deadline" value="${esc(g.deadline)}"></label><label>为什么要实现（选填）<textarea name="why" maxlength="1000">${esc(g.why)}</textarea></label><label>下一步行动（选填）<textarea name="next" maxlength="1000">${esc(g.next)}</textarea></label><label>行动步骤（每行一项，选填）<textarea name="steps" rows="5" maxlength="8100">${esc(g.steps.map(s=>s.title).join('\n'))}</textarea></label><p id="privateGoalStatus" role="status"></p><button class="primary">保存目标</button></form>`);let saving=false;document.querySelector('#privateGoalForm').onsubmit=async event=>{event.preventDefault();if(saving)return;const f=new FormData(event.target),lines=String(f.get('steps')||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean),used=new Set(),steps=lines.map(title=>{const existing=g.steps.find(s=>s.title===title&&!used.has(s.id));if(existing){used.add(existing.id);return {...existing}}return {id:uid(),title,done:false}}),value={...g,title:String(f.get('title')||'').trim(),deadline:String(f.get('deadline')||''),why:String(f.get('why')||'').trim(),next:String(f.get('next')||'').trim(),steps,completed:steps.length?steps.every(s=>s.done):g.completed},status=document.querySelector('#privateGoalStatus');if(!goalOK(value)){status.textContent='请检查目标和日期；最多50个步骤，每项最多160字。';return}if(!old&&state().goals.length>=500){status.textContent='目标已达上限，请先备份整理。';return}const button=event.target.querySelector('button');saving=true;button.disabled=true;try{if(await commit(s=>{const i=s.goals.findIndex(x=>x.id===g.id);if(i<0)s.goals.push(value);else s.goals[i]=value})){closeModal();render()}else status.textContent='尚未保存，请重试。'}catch{status.textContent='尚未保存，请重试。'}finally{saving=false;button.disabled=false}}};
window.privateOpenSearchGoal=function(key){
 if(!owner()||!state().goals.some(goal=>goal.id===key&&!goal.archived))return;
 window.privateSpaceTab('goals');
 document.getElementById('private-goal-'+key)?.scrollIntoView({block:'center'});
};
window.privateGoalStep=async function(key,stepId,done){if(!owner())return;try{if(await commit(s=>{const g=s.goals.find(g=>g.id===key),step=g?.steps.find(s=>s.id===stepId);if(!step)return;step.done=!!done;g.completed=g.steps.every(s=>s.done)}))render();else{toast('进度尚未保存，请重试。');render()}}catch{toast('进度尚未保存，请重试。');render()}};
window.privateGoalComplete=async function(key){if(!owner())return;try{if(await commit(s=>{const g=s.goals.find(g=>g.id===key);if(g&&!g.steps.length)g.completed=!g.completed}))refreshPrivateFileList();else toast('尚未保存，请重试。')}catch{toast('尚未保存，请重试。')}};
window.archivePrivateGoal=async function(key,value){if(!owner()||value&&!confirm('移至目标回收站？之后可以恢复。'))return;try{if(await commit(s=>{const g=s.goals.find(g=>g.id===key);if(g)g.archived=!!value}))refreshPrivateFileList();else toast('尚未保存，请重试。')}catch{toast('尚未保存，请重试。')}};

const diaryCss=document.createElement('style');diaryCss.textContent=`
.private-shell .diary-shell {
 display:grid;
 grid-template-columns:220px minmax(0,1fr);
 gap:16px;
 align-items:stretch;
 width:100%;
 max-width:1160px;
 margin:0;
}
.private-shell .diary-shell-collapsed {grid-template-columns:minmax(0,1fr)}
.private-shell .diary-shell.diary-shell-collapsed .diary-sidebar {display:none}
.private-shell .diary-sidebar,
.private-shell .diary-canvas {
 min-width:0;
 border:1px solid #303543;
 border-radius:16px;
 background:#161922;
}
.private-shell .diary-shell .diary-sidebar {
 position:static!important;
 width:auto!important;
 height:auto!important;
 display:flex;
 flex-direction:column;
 gap:10px;
 margin:0;
 padding:12px;
}
.private-shell .diary-shell .diary-sidebar-head {
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:8px;
 font-size:12px;
 color:#8a8f9e;
 min-height:40px;
 padding:0 3px 10px;
 border-bottom:1px solid rgba(187,197,236,.1);
}
.private-shell .diary-sidebar-head strong {font-size:14px;color:#e3e7f2}
.private-shell .diary-sidebar-head small {margin-left:4px;font-weight:400;color:#a8b0c3;font-variant-numeric:tabular-nums}
.private-shell .diary-shell .diary-sidebar-head button {padding:6px 9px;font-size:12px;border-radius:8px}
.private-shell .diary-shell .diary-nav-list {display:grid;gap:4px;overflow:auto;max-height:calc(100dvh - 340px)}
.private-shell .diary-shell button.diary-nav-item {
 width:100%;
 text-align:left;
 padding:10px 12px!important;
 border:1px solid transparent!important;
 border-radius:12px!important;
 background:transparent!important;
 box-shadow:none!important;
 cursor:pointer;
 transition:background .15s,border-color .15s;
}
.private-shell .diary-shell button.diary-nav-item:hover {background:rgba(187,197,236,.07)!important}
.private-shell .diary-shell button.diary-nav-item.is-active {background:rgba(187,197,236,.12)!important;border-color:rgba(187,197,236,.22)!important}
.private-shell .diary-shell .diary-nav-item strong {display:block;font-size:13.5px;font-weight:550;color:#eeeff4!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.private-shell .diary-shell .diary-nav-item small {display:block;font-size:11px;color:#8a8f9e!important;margin-top:3px}
.private-shell .diary-shell .diary-nav-empty {font-size:13px;color:#6f7587;padding:18px 4px;margin:0;text-align:center}
.private-shell .diary-shell .diary-trash-min {margin-top:auto;padding-top:12px;border-top:1px solid rgba(187,197,236,.1);font-size:12px;color:#8a8f9e}
.private-shell .diary-shell .diary-trash-min > summary {cursor:pointer}
.private-shell .diary-shell .diary-trash-item {display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 0;font-size:12px}
.private-shell .diary-shell .diary-trash-item button {font-size:11px;padding:3px 8px;border-radius:999px}
.private-shell .diary-shell .diary-canvas {
 min-height:560px;
 display:flex;
 flex-direction:column;
}
.private-shell .diary-writing {
 width:100%;
 max-width:860px;
 margin:0 auto;
 padding:20px clamp(18px,4vw,48px) 32px;
 flex:1;
 display:flex;
 flex-direction:column;
}
.private-shell .diary-shell .diary-canvas-bar {
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:12px;
 flex-wrap:wrap;
 margin-bottom:18px;
}
.private-shell .diary-shell input.diary-date-inline {
 width:auto!important;
 border:0!important;
 background:transparent!important;
 box-shadow:none!important;
 padding:4px 0!important;
 margin:0!important;
 font-size:13px!important;
 letter-spacing:.04em;
 color:#8a8f9e!important;
 cursor:pointer;
}
.private-shell .diary-shell .diary-canvas-actions {display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.private-shell .diary-shell .diary-meta-muted {font-size:12px;color:#8a8f9e}
.private-shell .diary-shell button.diary-subtle-btn {border:0!important;background:transparent!important;color:#8a8f9e!important;padding:6px 8px!important;font-size:12.5px;box-shadow:none!important}
.private-shell .diary-shell button.diary-subtle-btn:hover {color:#eeeff4!important;background:transparent!important}
.private-shell .diary-shell button.diary-save-btn {padding:7px 18px;font-size:12.5px;border-radius:999px}
.private-shell .diary-shell input.diary-title-inline {
 width:100%!important;
 border:0!important;
 background:transparent!important;
 box-shadow:none!important;
 outline:none!important;
 padding:0 0 16px!important;
 margin:0!important;
 font-size:28px!important;
 font-weight:600!important;
 line-height:1.35!important;
 color:#eeeff4!important;
 letter-spacing:-.02em;
}
.private-shell .diary-shell input.diary-title-inline::placeholder {color:rgba(238,239,244,.28)}
.private-shell .diary-shell .diary-body-inline {
 width:100%!important;
 flex:1;
 min-height:380px;
 border:0!important;
 background:transparent!important;
 box-shadow:none!important;
 outline:none!important;
 resize:none;
 padding:4px 0!important;
 margin:0!important;
 font-size:16px!important;
 line-height:2!important;
 color:rgba(238,239,244,.9)!important;
 letter-spacing:.01em;
}
.private-shell .diary-shell .diary-body-inline:empty::before {content:attr(data-placeholder);color:#8991a5;pointer-events:none}
.private-shell .diary-shell .diary-body-inline {overflow-wrap:anywhere;white-space:pre-wrap;caret-color:#c5d2ff}
.diary-body-inline :is(h2,h3,p,ul,ol,blockquote) {margin:.35em 0}
.diary-body-inline :is(ul,ol) {padding-inline-start:1.5em}
.diary-body-inline h2 {font-size:1.45em;line-height:1.45}
.diary-body-inline h3 {font-size:1.2em;line-height:1.45}
.diary-body-inline blockquote {border-inline-start:2px solid #66769a;padding-inline-start:1em}
.private-shell .diary-formatbar {
 display:flex;align-items:center;flex-wrap:wrap;gap:5px 10px;padding:8px 10px;
 border-bottom:1px solid #303543;border-radius:15px 15px 0 0;background:#1c202b;
}
.diary-format-selects,.diary-format-buttons {display:flex;align-items:center;flex-wrap:wrap;gap:3px}
.private-shell .diary-formatbar :is(button,select,.diary-ink-color) {
 min-height:36px;margin:0;padding:4px 8px;border-radius:7px;
 border:1px solid transparent!important;background-color:transparent!important;box-shadow:none!important;
 font-size:13px;color:#e0e4ee!important;
}
.private-shell .diary-formatbar :is(button,select,.diary-ink-color):hover {background-color:#292f3e!important}
.private-shell .diary-formatbar .diary-sidebar-toggle {display:inline-flex;align-items:center;gap:5px;border-color:#3a4254!important}
.diary-sidebar-caret {font-size:19px;line-height:1;color:#b4c0d9}
.diary-sidebar-toggle[aria-expanded="false"] .diary-sidebar-caret {transform:rotate(180deg)}
.private-shell .diary-formatbar button {min-width:34px}
.private-shell .diary-formatbar select {width:auto;max-width:100%;padding-inline-end:18px}
.private-shell .diary-formatbar .diary-ink-color {
 display:flex;align-items:center;gap:6px;color:#d1d7e8;
}
.private-shell .diary-formatbar input[type=color] {width:28px;height:28px;min-height:0;margin:0;padding:2px}
@media (max-width:650px){
 .private-shell .diary-formatbar :is(button,select,.diary-ink-color){min-height:44px}
 .private-shell .diary-formatbar button{min-width:40px}
}

@media(max-width:820px){
 .private-shell .diary-shell {grid-template-columns:minmax(0,1fr);gap:14px}
 .private-shell .diary-shell .diary-nav-list {
  grid-auto-flow:column;grid-auto-columns:minmax(125px,45%);grid-template-rows:auto;
  max-height:none;overflow-x:auto;overflow-y:hidden;
 }
 .private-shell .diary-shell .diary-canvas {min-height:420px}
 .private-shell .diary-writing {padding-top:16px}
 .private-shell .diary-shell input.diary-title-inline {font-size:24px!important}
 .private-shell .diary-shell .diary-canvas-bar {margin-bottom:14px;gap:8px}
 .private-shell .diary-shell .diary-meta-muted:first-child {display:none}
}
`;document.head.append(diaryCss);

/* ===== 应急保险箱 (End-to-End Encrypted Emergency Vault) ===== */
let vaultFilter='all',vaultQuery='',vaultShowTrash=false;
const revealedSecrets=new Map();
let clipboardClearTimer=null,lastCopiedSecret='';
function clearRevealedSecrets(){
 for(const entry of revealedSecrets.values()){clearTimeout(entry.timer);clearInterval(entry.tick)}
 revealedSecrets.clear();
}
if(typeof document.addEventListener==='function'){
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&revealedSecrets.size){clearRevealedSecrets();if(tab==='vault')render()}});
}
window.addEventListener?.('blur',()=>{if(revealedSecrets.size){clearRevealedSecrets();if(tab==='vault')render()}});
window.addEventListener?.('pagehide',()=>{clearRevealedSecrets();stopCapsuleTicker();if(clipboardClearTimer){clearTimeout(clipboardClearTimer);clipboardClearTimer=null}});

function generateStrongSecret(len=20,alnumOnly=false){
 const chars=alnumOnly?'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789':'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%&*_-+?';
 const buf=new Uint32Array(len);crypto.getRandomValues(buf);
 let out='';for(let i=0;i<len;i++)out+=chars[buf[i]%chars.length];
 return out;
}
function daysUntilDate(iso){
 if(!iso||!dateOK(iso))return null;
 const target=Date.parse(iso+'T00:00:00Z'),now=Date.parse(today()+'T00:00:00Z');
 return Math.round((target-now)/86400000);
}
function vaultSecretValue(itemId,fieldKey){
 const item=(state().emergencyVault||[]).find(x=>x.id===itemId);
 if(!item)return '';
 if(fieldKey==='secret')return item.secret||'';
 const idx=Number(fieldKey);
 return Number.isInteger(idx)&&item.extraFields?.[idx]?item.extraFields[idx].value||'':'';
}
window.privateVaultTrashToggle=function(open){vaultShowTrash=!!open};
window.privateVaultFilter=function(cat){if(!owner()||isDecoy())return;vaultFilter=cat==='all'||Object.hasOwn(vaultCategories,cat)?cat:'all';render()};
window.privateVaultSearch=function(val){if(!owner()||isDecoy())return;vaultQuery=String(val||'').slice(0,80);render()};
window.privateVaultReveal=function(itemId,fieldKey){
 if(!owner()||isDecoy())return;
 const key=itemId+':'+fieldKey;
 if(revealedSecrets.has(key)){
  const old=revealedSecrets.get(key);clearTimeout(old.timer);clearInterval(old.tick);revealedSecrets.delete(key);render();return;
 }
 const expiresAt=Date.now()+20000;
 const timer=setTimeout(()=>{const cur=revealedSecrets.get(key);if(cur){clearInterval(cur.tick);revealedSecrets.delete(key);if(tab==='vault')render()}},20000);
 const tick=setInterval(()=>{
  const el=document.querySelector?.(`[data-vault-countdown="${key}"]`);
  if(!el)return;
  const sec=Math.max(0,Math.ceil((expiresAt-Date.now())/1000));
  el.textContent='隐藏 ('+sec+'s)';
 },500);
 revealedSecrets.set(key,{timer,tick,expiresAt});
 render();
};
window.privateVaultCopy=async function(itemId,fieldKey,sensitive=true){
 if(!owner()||isDecoy())return;
 const val=vaultSecretValue(itemId,fieldKey);
 if(!val)return toast('该字段为空');
 try{
  await navigator.clipboard.writeText(val);
  if(sensitive){
   lastCopiedSecret=val;
   if(clipboardClearTimer)clearTimeout(clipboardClearTimer);
   toast('已复制，30 秒后自动清空剪贴板');
   clipboardClearTimer=setTimeout(()=>{
    clipboardClearTimer=null;lastCopiedSecret='';
    try{navigator.clipboard?.writeText?.('').catch(()=>{})}catch{}
   },30000);
  }else toast('已复制到剪贴板');
 }catch{toast('复制失败，请点击「显示」后手动复制')}
};
window.privateVaultTogglePin=async function(itemId){
 if(!owner()||isDecoy())return;
 try{
  if(await commit(s=>{s.emergencyVault??=[];const x=s.emergencyVault.find(v=>v.id===itemId);if(x){x.pinned=!x.pinned;x.updatedAt=today()}}))render();
  else toast('尚未保存，请重试');
 }catch{toast('尚未保存，请重试')}
};
window.privateVaultArchive=async function(itemId,value){
 if(!owner()||isDecoy()||value&&!confirm('移至保险箱回收站？之后可恢复。'))return;
 clearRevealedSecrets();
 try{
  if(await commit(s=>{s.emergencyVault??=[];const x=s.emergencyVault.find(v=>v.id===itemId);if(x){x.archived=!!value;x.updatedAt=today()}}))render();
  else toast('尚未保存，请重试');
 }catch{toast('尚未保存，请重试')}
};
window.privateVaultDelete=async function(itemId){
 if(!owner()||isDecoy())return;
 if(!confirm('永久删除这条保险箱记录？删除后无法恢复。'))return;
 clearRevealedSecrets();
 try{
  if(await commit(s=>{s.emergencyVault=(s.emergencyVault||[]).filter(v=>v.id!==itemId||!v.archived)})){render();toast('记录已永久删除')}
  else toast('尚未保存，请重试');
 }catch{toast('尚未保存，请重试')}
};
function vaultActiveAttachments(){
 return state().attachments.filter(a=>!a.archived).map(a=>{
  const m=db.materials.find(x=>x.id===a.materialId&&x.trackId===id);
  return m?{materialId:m.id,fileId:m.fileId,title:m.title,date:a.date}:null;
 }).filter(Boolean);
}
function emergencyVaultView(){
 if(isDecoy())return '';
 const all=state().emergencyVault||[],active=all.filter(x=>!x.archived),trashed=all.filter(x=>x.archived);
 const expiring=active.map(x=>({item:x,days:daysUntilDate(x.expiresAt)})).filter(x=>x.days!==null&&x.days<=90).sort((a,b)=>a.days-b.days);
 const q=vaultQuery.trim().toLowerCase();
 const shown=active.filter(x=>(vaultFilter==='all'||x.category===vaultFilter)&&(!q||[x.title,x.identifier,x.note,vaultCategories[x.category],...(x.extraFields||[]).map(f=>f.label)].join(' ').toLowerCase().includes(q))).sort((a,b)=>(b.pinned-a.pinned)||String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));
 const renderField=(item,label,fieldKey,sensitive,plainVal)=>{
  const rkey=item.id+':'+fieldKey,rev=revealedSecrets.get(rkey),shownNow=!sensitive||!!rev;
  const leftSec=rev?Math.max(1,Math.ceil((rev.expiresAt-Date.now())/1000)):0;
  return `<div class="ev-field"><span class="ev-field-label">${esc(label)}</span><code class="ev-field-val${shownNow?' is-shown':''}">${shownNow?esc(plainVal):'••••••••••••'}</code><div class="ev-field-ops">${sensitive?`<button type="button" onclick="privateVaultReveal('${item.id}','${fieldKey}')"><span data-vault-countdown="${rkey}">${rev?'隐藏 ('+leftSec+'s)':'显示 20s'}</span></button>`:''}<button type="button" onclick="privateVaultCopy('${item.id}','${fieldKey}',${sensitive})">复制</button></div></div>`;
 };
 const card=item=>{
  const dLeft=daysUntilDate(item.expiresAt);
  const expBadge=dLeft===null?'':dLeft<0?`<span class="ev-badge is-danger">已过期 ${Math.abs(dLeft)} 天</span>`:dLeft<=90?`<span class="ev-badge is-warn">${dLeft} 天后到期 (${esc(item.expiresAt)})</span>`:`<span class="ev-badge">有效期至 ${esc(item.expiresAt)}</span>`;
  const linked=(item.materialIds||[]).map(mid=>db.materials.find(m=>m.id===mid&&m.trackId===id)).filter(Boolean);
  return `<article class="card ev-card${item.pinned?' is-pinned':''}"><div class="ev-card-head"><div><div class="ev-card-tags"><span class="tag">${esc(vaultCategories[item.category]||'其他')}</span>${item.pinned?'<span class="ev-badge is-gold">★ 应急置顶</span>':''}${expBadge}</div><h3>${esc(item.title)}</h3>${item.identifier?`<p class="ev-ident">${esc(item.identifier)}</p>`:''}</div><div class="actions"><button type="button" onclick="privateVaultTogglePin('${item.id}')" title="${item.pinned?'取消置顶':'应急置顶'}">${item.pinned?'★':'☆'}</button><button type="button" onclick="privateVaultForm('${item.id}')">编辑</button><button type="button" onclick="privateVaultArchive('${item.id}',true)">移至回收站</button></div></div><div class="ev-fields">${item.secret?renderField(item,'主敏感信息','secret',true,item.secret):''}${(item.extraFields||[]).map((f,idx)=>renderField(item,f.label,String(idx),f.sensitive,f.value)).join('')}</div>${linked.length?`<div class="ev-linked"><small>关联加密扫描件</small><div class="actions">${linked.map(m=>`<button type="button" onclick="privateOpenEncrypted('${esc(m.fileId)}')">🔒 ${esc(m.title)}</button>`).join('')}</div></div>`:''}${item.note?`<p class="ev-note">${esc(item.note)}</p>`:''}</article>`;
 };
 return `<div class="pagehead"><div><h2>人生应急保险箱</h2><p class="muted">浏览器本地 AES-256-GCM 端到端加密 · 默认打码防窥 · 失联/丢手机时的数字黑匣子</p></div><button class="primary" onclick="privateVaultForm()">＋ 新增凭证 / 证件</button></div>
 <section class="ev-banner"><span>🔐 本区敏感内容<strong>不参与站内搜索、不发给 AI、不出现在诱饵空间</strong>；明文展开 20 秒或切屏自动重新遮盖，复制 30 秒后自动清剪贴板。</span></section>
 ${expiring.length?`<section class="ev-alert"><strong>⚠ 证件 / 凭证到期提醒</strong><div>${expiring.map(({item,days})=>`<span>${esc(item.title)}：${days<0?`已过期 ${Math.abs(days)} 天`:days===0?'今天到期':`剩余 ${days} 天`}（${esc(item.expiresAt)}）</span>`).join('')}</div></section>`:''}
 <div class="ev-toolbar"><div class="ev-cats">${[['all','全部 ('+active.length+')'],...Object.entries(vaultCategories).map(([k,v])=>[k,v+' ('+active.filter(x=>x.category===k).length+')'])].map(([k,lbl])=>`<button type="button" class="${vaultFilter===k?'primary':''}" onclick="privateVaultFilter('${k}')">${esc(lbl)}</button>`).join('')}</div><input type="search" placeholder="搜索标题、机构或字段名（不搜密文值）…" value="${esc(vaultQuery)}" oninput="privateVaultSearch(this.value)"></div>
 <div class="ev-grid">${shown.length?shown.map(card).join(''):`<section class="card empty">${active.length?'没有匹配的凭证记录。':'点击右上角「＋ 新增凭证 / 证件」，存入护照、港卡信息、2FA 恢复码或重要密码。'}</section>`}</div>
 <details class="card" style="margin-top:20px" ${vaultShowTrash?'open':''} ontoggle="privateVaultTrashToggle(this.open)"><summary>保险箱回收站（${trashed.length}）</summary>${trashed.length?trashed.map(x=>`<div class="row"><span>${esc(x.title)} · ${esc(vaultCategories[x.category]||'')}</span><div class="actions"><button onclick="privateVaultArchive('${x.id}',false)">恢复</button><button onclick="privateVaultDelete('${x.id}')">永久删除</button></div></div>`).join(''):'<p class="muted">暂无</p>'}</details>`;
}
window.privateVaultForm=function(key){
 if(!owner()||isDecoy())return;
 const old=(state().emergencyVault||[]).find(x=>x.id===key);
 if(key&&!old)return;
 const item=old||{id:uid(),category:'identity',title:'',identifier:'',secret:'',extraFields:[],materialIds:[],expiresAt:'',note:'',pinned:false,archived:false,updatedAt:today()};
 const files=vaultActiveAttachments();
 const extraRow=(f={label:'',value:'',sensitive:true},i=0)=>`<div class="ev-extra-row"><input name="ef_label_${i}" placeholder="字段名（如 SWIFT / 预留手机）" maxlength="60" value="${esc(f.label)}"><input name="ef_val_${i}" placeholder="内容" maxlength="2000" value="${esc(f.value)}"><label class="ev-inline-check"><input type="checkbox" name="ef_sens_${i}" ${f.sensitive?'checked':''}>打码</label><button type="button" onclick="this.parentElement.remove()">×</button></div>`;
 show(`<h2>${old?'编辑保险箱凭证':'新增保险箱凭证'}</h2><form id="privateVaultForm" autocomplete="off">
  <div class="formgrid"><label>分类<select name="category">${Object.entries(vaultCategories).map(([k,v])=>`<option value="${k}" ${item.category===k?'selected':''}>${v}</option>`).join('')}</select></label><label>到期日（选填，用于提前90天提醒）<input type="date" name="expiresAt" value="${esc(item.expiresAt||'')}"></label></div>
  <label>名称<input name="title" required maxlength="120" placeholder="如：中国护照 / 汇丰香港 One / Google 2FA 备用码" value="${esc(item.title)}"></label>
  <label>账号 / 持有人 / 机构（选填，不打码）<input name="identifier" maxlength="200" placeholder="如：邮箱、开户行、保险公司" value="${esc(item.identifier||'')}"></label>
  <label>主敏感信息（证件号 / 卡号 / 密码 / 恢复码，默认打码）<div class="ev-secret-input"><input name="secret" type="password" autocomplete="new-password" maxlength="4000" value="${esc(item.secret||'')}"><button type="button" id="evToggleSecret">显隐</button><button type="button" id="evGenSecret">生成20位强密码</button></div></label>
  <div class="ev-extra-section"><div class="ev-extra-head"><span>附加字段（最多12项，如卡有效期 / SWIFT / 安全问题）</span><button type="button" id="evAddExtra">＋ 添加字段</button></div><div id="evExtraList">${(item.extraFields||[]).map((f,i)=>extraRow(f,i)).join('')}</div></div>
  ${files.length?`<details style="margin:12px 0"><summary>关联已加密扫描件（已选 ${(item.materialIds||[]).length} 份）</summary><div class="ev-file-picks">${files.map(f=>`<label class="ev-inline-check"><input type="checkbox" name="matIds" value="${esc(f.materialId)}" ${(item.materialIds||[]).includes(f.materialId)?'checked':''}><span>${esc(f.title)} <small>(${esc(f.date)})</small></span></label>`).join('')}</div></details>`:'<p class="muted" style="font-size:12px">提示：可先在「私密文件」上传护照/证件高清加密照片，再回来这里一键关联。</p>'}
  <label>备注 / 应急说明（选填）<textarea name="note" maxlength="4000" rows="3" placeholder="如：补办流程、客服电话、取用说明">${esc(item.note||'')}</textarea></label>
  <label class="ev-inline-check"><input type="checkbox" name="pinned" ${item.pinned?'checked':''}> 应急置顶（最上方优先显示）</label>
  <p id="privateVaultStatus" role="status"></p>
  <button class="primary" type="submit">端到端加密保存</button>
 </form>`);
 const form=document.querySelector('#privateVaultForm'),extraList=document.querySelector('#evExtraList');
 let extraSeq=(item.extraFields||[]).length;
 document.querySelector('#evToggleSecret').onclick=()=>{const i=form.elements.secret;i.type=i.type==='password'?'text':'password'};
 document.querySelector('#evGenSecret').onclick=()=>{const i=form.elements.secret;i.value=generateStrongSecret(20);i.type='text';toast('已生成 20 位高熵随机密码')};
 document.querySelector('#evAddExtra').onclick=()=>{if(extraList.children.length>=12)return toast('最多添加 12 个附加字段');extraList.insertAdjacentHTML('beforeend',extraRow({label:'',value:'',sensitive:true},extraSeq++))};
 let saving=false;
 form.onsubmit=async e=>{
  e.preventDefault();if(saving)return;
  const f=new FormData(form),status=document.querySelector('#privateVaultStatus');
  const extraFields=[];
  extraList.querySelectorAll('.ev-extra-row').forEach(row=>{
   const inputs=row.querySelectorAll('input');
   const label=String(inputs[0]?.value||'').trim(),value=String(inputs[1]?.value||'').trim(),sensitive=!!inputs[2]?.checked;
   if(label&&value)extraFields.push({label:label.slice(0,60),value:value.slice(0,2000),sensitive});
  });
  const materialIds=f.getAll('matIds').map(String).filter(idOK).slice(0,20);
  const next={
   id:item.id,category:String(f.get('category')||'identity'),title:String(f.get('title')||'').trim(),
   identifier:String(f.get('identifier')||'').trim(),secret:String(f.get('secret')||''),
   extraFields,materialIds,expiresAt:String(f.get('expiresAt')||'').trim(),
   note:String(f.get('note')||'').trim(),pinned:f.get('pinned')!==null,archived:item.archived,updatedAt:today()
  };
  if(!vaultItemOK(next)){status.textContent='请检查名称、分类与日期格式。';return}
  if(!old&&(state().emergencyVault||[]).length>=500){status.textContent='保险箱记录已达上限（500条）。';return}
  saving=true;const btn=form.querySelector('button[type=submit]');btn.disabled=true;status.textContent='正在本地 AES-256-GCM 加密并同步…';
  try{
   if(await commit(s=>{s.emergencyVault??=[];const i=s.emergencyVault.findIndex(v=>v.id===next.id);if(i<0)s.emergencyVault.push(next);else s.emergencyVault[i]=next})){closeModal();render();toast('凭证已加密存入保险箱')}
   else status.textContent='尚未保存，请重试。';
  }catch(err){status.textContent=err?.message||'尚未保存，请重试。'}
  finally{saving=false;btn.disabled=false}
 };
};

/* ===== 跨时空时间胶囊 (Server Time-Lock + Permanent Offline GitHub Capsule) ===== */
let capsuleServerOffset=0,capsuleTicker=null,capsuleOpening=new Set();
async function syncCapsuleServerClock(){
 if(!owner()||isDecoy()||!window.LouieVault?.capsuleStatus)return;
 try{
  const res=await window.LouieVault.capsuleStatus();
  if(res&&Number.isFinite(res.serverNow)){capsuleServerOffset=res.serverNow-Date.now();if(tab==='capsules')tickCapsules()}
 }catch{}
}
function formatCountdown(ms){
 if(ms<=0)return '已到达解锁时间';
 const s=Math.ceil(ms/1000),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),sec=s%60;
 return (d?d+' 天 ':'')+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':'+String(sec).padStart(2,'0');
}
function tickCapsules(){
 if(typeof document.querySelectorAll!=='function')return;
 const now=Date.now()+capsuleServerOffset;
 let becameReady=false;
 document.querySelectorAll('[data-capsule-unlock]').forEach(el=>{
  const target=Number(el.dataset.capsuleUnlock),left=target-now;
  if(left<=0){
   if(el.dataset.capsuleWasLocked==='1'){becameReady=true;el.dataset.capsuleWasLocked='0'}
   el.textContent='已到期 · 可拆封';
  }else el.textContent='倒计时 '+formatCountdown(left);
 });
 if(becameReady&&tab==='capsules')render();
}
function startCapsuleTicker(){
 stopCapsuleTicker();
 if(typeof setInterval==='function')capsuleTicker=setInterval(()=>{if(tab==='capsules')tickCapsules();else stopCapsuleTicker()},1000);
}
function stopCapsuleTicker(){if(capsuleTicker){clearInterval(capsuleTicker);capsuleTicker=null}}
function capsulesView(){
 if(isDecoy())return '';
 const list=(state().capsules||[]).slice().sort((a,b)=>(a.opened-b.opened)||a.unlockAt-b.unlockAt);
 const now=Date.now()+capsuleServerOffset;
 const locked=list.filter(c=>!c.opened&&c.unlockAt>now),ready=list.filter(c=>!c.opened&&c.unlockAt<=now),opened=list.filter(c=>c.opened);
 const card=c=>{
  const left=c.unlockAt-now,canOpen=!c.opened&&left<=0,busy=capsuleOpening.has(c.id);
  const unlockStr=new Date(c.unlockAt).toLocaleString(),createdStr=new Date(c.createdAt).toLocaleDateString();
  return `<article class="card cap-card${c.opened?' is-opened':canOpen?' is-ready':' is-locked'}">
   <div class="cap-head"><span class="ev-badge${c.opened?' is-gold':canOpen?' is-ready-badge':''}">${c.opened?'已开启':canOpen?'✨ 已到期可拆封':'🔒 服务端强制封存中'}</span>${c.hasOfflineFile?'<span class="ev-badge">GitHub 离线副本</span>':''}</div>
   <h3>${esc(c.title)}</h3>
   <p class="muted cap-dates">封存于 ${esc(createdStr)} · 目标解锁：${esc(unlockStr)}</p>
   ${c.hint?`<p class="cap-hint">引子：${esc(c.hint)}</p>`:''}
   ${c.opened?`<p class="cap-preview">${esc((c.openedContent?.message||'').slice(0,140))}${(c.openedContent?.message||'').length>140?'…':''}</p><div class="actions"><button class="primary" onclick="privateViewOpenedCapsule('${c.id}')">重读这封信</button><button onclick="privateDestroyCapsule('${c.id}')">删除</button></div>`:`<div class="cap-clock" data-capsule-unlock="${c.unlockAt}" data-capsule-was-locked="${left>0?'1':'0'}">${left>0?'倒计时 '+formatCountdown(left):'已到期 · 可拆封'}</div><div class="actions">${canOpen?`<button class="primary" ${busy?'disabled':''} onclick="privateOpenCapsule('${c.id}')">${busy?'正在向云端核验时间并解密…':'✨ 拆封时间胶囊'}</button>`:`<button disabled title="密钥托管于云端，未到期前服务端拒绝释放，改本机时间也无法解锁">未到期 · 无法提前拆封</button>`}<button onclick="privateDestroyCapsule('${c.id}')">销毁</button></div>`}
  </article>`;
 };
 return `<div class="pagehead"><div><h2>跨时空时间胶囊</h2><p class="muted">加密密钥托管在云端直到解锁时刻，改电脑时间或开控制台也无法偷看；同时支持导出零依赖离线 HTML 存进 GitHub 私有仓库永久保存</p></div><button class="primary" onclick="privateCapsuleForm()">＋ 封存新胶囊</button></div>
 <div class="grid cap-stats"><section class="card"><small>倒计时封存中</small><div class="stat">${locked.length}</div></section><section class="card"><small>已到期可拆封</small><div class="stat" style="color:#d8b577">${ready.length}</div></section><section class="card"><small>已拆封珍藏</small><div class="stat" style="color:#88c4b8">${opened.length}</div></section></div>
 <div class="cap-grid">${list.length?list.map(card).join(''):'<section class="card empty">给 1 年后、3 年后或 30 岁的自己写一封信。封存后密钥锁在云端，不到时间谁也打不开；还能一键导出永久单文件存入 GitHub。</section>'}</div>`;
}
function toLocalDatetimeInput(ms){
 const d=new Date(ms),pad=n=>String(n).padStart(2,'0');
 return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
window.privateCapsulePreset=function(type){
 const input=document.querySelector('#privateCapsuleForm input[name="unlockAt"]');
 if(!input)return;
 const d=new Date(Date.now()+capsuleServerOffset);
 if(type==='1m')d.setMinutes(d.getMinutes()+2);
 else if(type==='3m')d.setMonth(d.getMonth()+3);
 else if(type==='6m')d.setMonth(d.getMonth()+6);
 else if(type==='1y')d.setFullYear(d.getFullYear()+1);
 else if(type==='3y')d.setFullYear(d.getFullYear()+3);
 else if(type==='5y')d.setFullYear(d.getFullYear()+5);
 input.value=toLocalDatetimeInput(d.getTime());
};
window.privateCapsuleForm=function(){
 if(!owner()||isDecoy())return;
 const files=vaultActiveAttachments(),defTime=toLocalDatetimeInput(Date.now()+capsuleServerOffset+365*86400000);
 show(`<h2>封存时间胶囊</h2><form id="privateCapsuleForm" autocomplete="off">
  <label>胶囊标题<input name="title" required maxlength="120" placeholder="如：给 1 年后的 Louie / 30 岁再看"></label>
  <div class="formgrid"><label>当时心情 / 标签（拆封后可见）<input name="mood" maxlength="60" placeholder="如：迷茫但有干劲 / 刚签下大单"></label><label>封存引子（锁定时卡片可见，选填）<input name="hint" maxlength="300" placeholder="留给等待期间的一句提示"></label></div>
  <label>解锁时间（到达前服务端拒绝释放密钥，你自己也解不开）
   <div class="cap-presets"><button type="button" onclick="privateCapsulePreset('1m')">2分钟体验</button><button type="button" onclick="privateCapsulePreset('3m')">3个月</button><button type="button" onclick="privateCapsulePreset('6m')">半年</button><button type="button" onclick="privateCapsulePreset('1y')">1年后</button><button type="button" onclick="privateCapsulePreset('3y')">3年后</button><button type="button" onclick="privateCapsulePreset('5y')">5年后</button></div>
   <input name="unlockAt" type="datetime-local" required value="${defTime}">
  </label>
  <label>写给未来的话<textarea name="message" required rows="7" maxlength="40000" placeholder="此刻最真实、不加滤镜的想法…"></textarea></label>
  ${files.length?`<details style="margin:10px 0"><summary>可选：封存关联的私密文件（拆封前完全隐藏）</summary><div class="ev-file-picks">${files.map(f=>`<label class="ev-inline-check"><input type="checkbox" name="matIds" value="${esc(f.materialId)}"><span>${esc(f.title)} <small>(${esc(f.date)})</small></span></label>`).join('')}</div></details>`:''}
  <section class="cap-offline-box">
   <label class="ev-inline-check"><input type="checkbox" name="exportOffline" checked> <strong>同时导出 GitHub 永久离线单文件胶囊 (.html)</strong></label>
   <p class="muted" style="margin:6px 0 8px;font-size:12px">即使 10 年后本网站不存在，把导出的单文件存进 GitHub 私有仓库，双击浏览器输入下方独立离线口令依然能永久解密。网站本身绝不保存此口令。</p>
   <div class="ev-secret-input"><input name="offlinePass" type="text" maxlength="256" placeholder="设定离线解封口令（至少8位），或点右侧随机生成"><button type="button" id="capGenPass">生成24位解封码</button></div>
  </section>
  <p id="privateCapsuleStatus" role="status"></p>
  <button class="primary" type="submit">🔒 立即加密并锁死封存</button>
 </form>`);
 const form=document.querySelector('#privateCapsuleForm');
 document.querySelector('#capGenPass').onclick=()=>{form.elements.offlinePass.value=generateStrongSecret(24,true)};
 let saving=false;
 form.onsubmit=async e=>{
  e.preventDefault();if(saving)return;
  const f=new FormData(form),status=document.querySelector('#privateCapsuleStatus');
  const title=String(f.get('title')||'').trim(),hint=String(f.get('hint')||'').trim(),mood=String(f.get('mood')||'').trim(),message=String(f.get('message')||'').trim();
  const unlockAt=Date.parse(String(f.get('unlockAt')||''));
  const exportOffline=f.get('exportOffline')!==null;
  let offlinePass=String(f.get('offlinePass')||'').trim();
  if(!title||!message){status.textContent='请填写标题和写给未来的内容。';return}
  if(!Number.isFinite(unlockAt)||unlockAt<Date.now()+capsuleServerOffset+30000){status.textContent='解锁时间至少需要在当前时间 30 秒之后。';return}
  if(exportOffline){
   if(!offlinePass)offlinePass=generateStrongSecret(24,true);
   if(offlinePass.length<8){status.textContent='离线解封口令至少需要 8 个字符。';return}
  }
  if((state().capsules||[]).length>=500){status.textContent='时间胶囊已达上限（500枚）。';return}
  const materialIds=f.getAll('matIds').map(String).filter(idOK).slice(0,20);
  const capId='cap-'+uid(),createdAt=new Date().toISOString();
  saving=true;const btn=form.querySelector('button[type=submit]');btn.disabled=true;status.textContent='正在生成独立随机密钥并在云端托管时间锁…';
  try{
   const sealed=await window.LouieVault.sealCapsule({id:capId,title,hint,createdAt,unlockAt,content:{message,mood,materialIds,createdAt},offlinePassphrase:exportOffline?offlinePass:''});
   if(Number.isFinite(sealed.serverNow))capsuleServerOffset=sealed.serverNow-Date.now();
   const entry={id:capId,title,hint,createdAt,unlockAt,opened:false,hasOfflineFile:!!sealed.offlineHtml,cipher:sealed.cipher};
   if(!await commit(s=>{s.capsules??=[];s.capsules.push(entry)})){
    await window.LouieVault.deleteCapsuleKey(capId).catch(()=>{});
    throw Error('胶囊记录保存未完成，请重试。');
   }
   if(sealed.offlineHtml){
    const safeName=title.replace(/[\\/:*?"<>|]/g,'').slice(0,30)||'胶囊';
    const dTag=new Date(unlockAt).toISOString().slice(0,10);
    window.LouieVault.downloadOfflineFile(sealed.offlineHtml,`Louie-时间胶囊-${dTag}-${safeName}.html`);
    show(`<h2>🔒 时间胶囊已成功封存</h2><p>云端已锁死至 <b>${esc(new Date(unlockAt).toLocaleString())}</b>，到期前本站无法提前解锁。</p><p>你的 <b>GitHub 永久离线单文件 (.html)</b> 已开始下载，直接上传到私有 GitHub 仓库即可永久保存。</p><section class="cap-offline-box"><p style="margin:0 0 8px"><strong>离线应急解封口令（仅展示这一次，本站不保存）：</strong></p><code style="display:block;word-break:break-all;font-size:15px;padding:10px;background:#0e121e;border-radius:8px;color:#f4d793">${esc(offlinePass)}</code><div class="actions" style="margin-top:10px"><button type="button" id="capCopyOfflineBtn">复制离线口令</button><button type="button" class="primary" onclick="closeModal()">我已记好，关闭</button></div></section>`);
    const cpBtn=document.querySelector('#capCopyOfflineBtn');if(cpBtn)cpBtn.onclick=()=>navigator.clipboard?.writeText?.(offlinePass).then(()=>toast('已复制离线解封口令'));
   }else{closeModal();toast('时间胶囊已加密锁死！')}
   render();
  }catch(err){status.textContent=err?.message||'封存未完成，请重试。'}
  finally{saving=false;btn.disabled=false}
 };
};
window.privateOpenCapsule=async function(capId){
 if(!owner()||isDecoy()||capsuleOpening.has(capId))return;
 const cap=(state().capsules||[]).find(c=>c.id===capId&&!c.opened);
 if(!cap)return;
 capsuleOpening.add(capId);render();
 try{
  const res=await window.LouieVault.openCapsule({id:cap.id,unlockAt:cap.unlockAt,cipher:cap.cipher});
  if(Number.isFinite(res.serverNow))capsuleServerOffset=res.serverNow-Date.now();
  const openedContent={message:String(res.content?.message||''),mood:String(res.content?.mood||''),materialIds:Array.isArray(res.content?.materialIds)?res.content.materialIds.filter(idOK):[],openedAt:new Date().toISOString()};
  if(!await commit(s=>{const target=(s.capsules||[]).find(c=>c.id===capId);if(target){target.opened=true;target.openedContent=openedContent}}))throw Error('解密成功但状态保存失败，请重试拆封。');
  void window.LouieVault.deleteCapsuleKey(capId).catch(()=>{});
  render();
  window.privateViewOpenedCapsule(capId);
 }catch(err){
  toast(err?.message||'尚未到达解锁时间，云端拒绝释放密钥');
  void syncCapsuleServerClock();
 }finally{capsuleOpening.delete(capId);if(tab==='capsules')render()}
};
window.privateViewOpenedCapsule=function(capId){
 if(!owner()||isDecoy())return;
 const cap=(state().capsules||[]).find(c=>c.id===capId&&c.opened);
 if(!cap)return;
 const content=cap.openedContent||{},linked=(content.materialIds||[]).map(mid=>db.materials.find(m=>m.id===mid&&m.trackId===id)).filter(Boolean);
 show(`<h2>✨ ${esc(cap.title)}</h2><p class="muted">封存于 ${esc(new Date(cap.createdAt).toLocaleString())} · 解锁于 ${esc(new Date(content.openedAt||cap.unlockAt).toLocaleString())}${content.mood?' · 当时心情：'+esc(content.mood):''}</p><div class="cap-letter">${esc(content.message||'')}</div>${linked.length?`<div class="ev-linked" style="margin-top:16px"><small>当年封存的附件</small><div class="actions">${linked.map(m=>`<button type="button" onclick="privateOpenEncrypted('${esc(m.fileId)}')">🔓 ${esc(m.title)}</button>`).join('')}</div></div>`:''}`);
};
window.privateDestroyCapsule=async function(capId){
 if(!owner()||isDecoy())return;
 const cap=(state().capsules||[]).find(c=>c.id===capId);
 if(!cap)return;
 const check=prompt(cap.opened?'彻底删除这枚已开启的时间胶囊？请输入「确认删除」继续：':'警告：这枚胶囊尚未到期，销毁后永远无法恢复！请输入「确认销毁」继续：');
 if(check!==(cap.opened?'确认删除':'确认销毁'))return;
 try{
  if(!await commit(s=>{s.capsules=(s.capsules||[]).filter(c=>c.id!==capId)}))throw Error('删除尚未保存');
  await window.LouieVault.deleteCapsuleKey(capId).catch(()=>{});
  render();toast('时间胶囊已移除');
 }catch(err){toast(err?.message||'操作未完成，请重试')}
};

/* ===== 双口令诱饵空间配置 (Duress Mode) ===== */
function defaultDecoySpace(seed=true){
 const d=today();
 const base={diary:[],attachments:[],goals:[],pendingDeletes:[],isDecoy:true};
 if(!seed)return base;
 base.diary=[
  {id:uid(),date:d,title:'年度阅读摘录与笔记',content:'最近重读《纳瓦尔宝典》和《原则》，记几句觉得很实用的话：\n1. 把时间花在有复利的事情上，少做短期情绪驱动的决定。\n2. 复杂的沟通尽量落书面、给明确时间节点，能省掉一半反复确认的成本。\n3. 保持早睡和规律运动，精力充沛时工作效率高得多。',archived:false},
  {id:uid(),date:d,title:'周末节奏调整小结',content:'这两周尽量减少熬夜刷手机，周末抽了半天整理房间和待办清单，整个人清爽很多。下周继续坚持晚上十一点半前放下手机。',archived:false}
 ];
 base.goals=[
  {id:uid(),title:'今年读完 12 本好书并写简短书摘',why:'拓宽思维边界，沉淀自己的判断框架。',next:'本周读完手头这一本的后半部分',deadline:'',completed:false,archived:false,steps:[{id:uid(),title:'整理年度书单',done:true},{id:uid(),title:'完成前 6 本阅读与摘录',done:true},{id:uid(),title:'完成全部 12 本并做年度复盘',done:false}]},
  {id:uid(),title:'保持每周 3 次规律运动',why:'维持好体能和专注力。',next:'周三、周五晚间各训练 45 分钟',deadline:'',completed:false,archived:false,steps:[{id:uid(),title:'固定晚间训练时段',done:true},{id:uid(),title:'连续打卡 8 周',done:false}]}
 ];
 return base;
}
window.managePrivateDuress=async function(){
 if(!owner()||isDecoy())return;
 show('<h2>双口令 · 诱饵空间（Duress Mode）</h2><div id="duressPanel" role="status">正在读取当前状态…</div>');
 const box=document.querySelector('#duressPanel');
 try{
  const st=await window.LouieVault.duressStatus();
  if(!box.isConnected)return;
  box.innerHTML=`<p class="muted" style="line-height:1.8">在同一私密空间登录框中：输入<b>真实主密码</b>进入你的真实保险箱；输入<b>诱饵口令</b>则静默进入完全隔离的伪装空间（仅显示普通的私密文件、日记、个人目标），<strong>云端不会下发任何真实加密数据，且任何写入绝不触碰你的真实资料</strong>。</p>
   <p>当前状态：<strong>${st.enabled?'已开启'+(st.updatedAt?' · 更新于 '+esc(new Date(st.updatedAt).toLocaleString()):''):'未开启'}</strong></p>
   <form id="duressSetupForm" autocomplete="off">
    <label>${st.enabled?'更换诱饵口令（至少10位，且不同于所有其他密码）':'设置诱饵口令（至少10位，且不同于所有其他密码）'}<input name="password" type="password" autocomplete="new-password" minlength="10" maxlength="256" required></label>
    <label>再输入一次诱饵口令<input name="confirm" type="password" autocomplete="new-password" minlength="10" maxlength="256" required></label>
    <label class="ev-inline-check"><input type="checkbox" name="seed" checked> 初始化自然无害的默认随笔与目标（以后也可直接用诱饵口令登进去自由编辑）</label>
    <p id="duressStatusText" role="status"></p>
    <div class="actions"><button class="primary" type="submit">${st.enabled?'更新诱饵口令并重置诱饵库':'开启双口令诱饵空间'}</button>${st.enabled?'<button type="button" id="duressDisableBtn">关闭并清除诱饵空间</button>':''}</div>
   </form>`;
  const form=box.querySelector('#duressSetupForm'),statusEl=box.querySelector('#duressStatusText');
  let busy=false;
  form.onsubmit=async e=>{
   e.preventDefault();if(busy)return;
   const pw=form.elements.password.value,cf=form.elements.confirm.value,seed=form.elements.seed.checked;
   if(pw!==cf){statusEl.textContent='两次输入的诱饵口令不一致。';return}
   if(pw.length<10){statusEl.textContent='诱饵口令至少需要 10 个字符。';return}
   busy=true;const btn=form.querySelector('button[type=submit]');btn.disabled=true;statusEl.textContent='正在本地派生独立 AES-256-GCM 诱饵密钥并封存…';
   try{
    const decoyData={personal:{tracks:[{id:'privateSpace',name:'私密空间',goal:'',icon:'✦',kind:'life',subjects:['私密文件'],milestones:[]}],privateSpace:defaultDecoySpace(seed)},materials:[]};
    const vault=await window.LouieVault.createDecoyVault(pw,decoyData);
    await window.LouieVault.setupDuress(pw,vault);
    form.reset();
    toast('双口令诱饵空间已启用！锁定后可用诱饵口令体验。');
    await window.managePrivateDuress();
   }catch(err){statusEl.textContent=err?.message||'配置未完成，请重试。'}
   finally{busy=false;btn.disabled=false}
  };
  const disBtn=box.querySelector('#duressDisableBtn');
  if(disBtn)disBtn.onclick=async()=>{
   if(busy||!confirm('关闭诱饵空间并清除诱饵数据？不影响你的真实私密空间。'))return;
   busy=true;disBtn.disabled=true;statusEl.textContent='正在清除诱饵空间…';
   try{await window.LouieVault.disableDuress();toast('诱饵空间已关闭');await window.managePrivateDuress()}
   catch(err){statusEl.textContent=err?.message||'操作未完成';busy=false;disBtn.disabled=false}
  };
 }catch(err){if(box.isConnected)box.textContent=err?.message||'状态读取失败，请重试。'}
};

const extrasCss=document.createElement('style');extrasCss.textContent=`
.ev-banner{padding:12px 16px;border-radius:12px;background:rgba(216,181,119,.09);border:1px solid rgba(216,181,119,.24);font-size:13px;color:#e5d3aa;margin-bottom:16px;line-height:1.7}
.ev-alert{padding:14px 16px;border-radius:12px;background:rgba(217,108,92,.12);border:1px solid rgba(217,108,92,.36);color:#f3c4bc;margin-bottom:16px;font-size:13px;line-height:1.7}
.ev-alert>div{display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:6px}
.ev-toolbar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:18px}
.ev-cats{display:flex;flex-wrap:wrap;gap:6px}
.ev-cats button{font-size:12px;padding:7px 11px}
.ev-toolbar input[type=search]{min-width:220px;flex:1;max-width:340px}
.ev-grid,.cap-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(360px,100%),1fr));gap:16px}
.ev-card.is-pinned{border-color:rgba(216,181,119,.45)!important}
.ev-card-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px}
.ev-card-head h3{margin:8px 0 4px;font-size:17px}
.ev-card-tags{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.ev-ident{margin:0;font-size:12.5px;color:#9aa3b8}
.ev-badge{font-size:11px;padding:2px 8px;border-radius:999px;background:rgba(187,197,236,.12);color:#c2cbdf}
.ev-badge.is-gold{background:rgba(216,181,119,.18);color:#ebd29c}
.ev-badge.is-warn{background:rgba(230,164,74,.2);color:#f4cd8b}
.ev-badge.is-danger{background:rgba(220,96,82,.22);color:#f7b4ab}
.ev-badge.is-ready-badge{background:rgba(136,196,184,.2);color:#9ee0d3}
.ev-fields{display:grid;gap:8px}
.ev-field{display:grid;grid-template-columns:minmax(78px,auto) minmax(0,1fr) auto;align-items:center;gap:10px;padding:9px 12px;border-radius:10px;background:#101420;border:1px solid #262c3d}
.ev-field-label{font-size:12px;color:#98a1b6;white-space:nowrap}
.ev-field-val{font:13px/1.5 ui-monospace,SFMono-Regular,monospace;color:#8e96aa;overflow-wrap:anywhere;letter-spacing:.08em}
.ev-field-val.is-shown{color:#f4e2b8;letter-spacing:0}
.ev-field-ops{display:flex;gap:6px;flex-shrink:0}
.ev-field-ops button{padding:5px 8px;font-size:11px}
.ev-linked{margin-top:12px;padding-top:10px;border-top:1px solid #262c3d}
.ev-linked>small{display:block;font-size:11px;color:#98a1b6;margin-bottom:6px}
.ev-linked button{font-size:12px;padding:6px 10px}
.ev-note{margin:12px 0 0;font-size:12.5px;color:#9aa3b8;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.7}
.ev-secret-input{display:flex;gap:8px;align-items:center;margin-top:6px}
.ev-secret-input input{flex:1;min-width:0;margin:0}
.ev-secret-input button{flex:none;white-space:nowrap;font-size:12px;padding:9px 10px}
.ev-extra-section{margin:14px 0}
.ev-extra-head{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12.5px;margin-bottom:8px}
.ev-extra-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr) auto auto;gap:6px;align-items:center;margin-bottom:8px}
.ev-extra-row input{margin:0;min-width:0}
.ev-inline-check{display:inline-flex!important;align-items:center;gap:6px;margin:8px 0!important;font-size:13px;cursor:pointer}
.ev-inline-check input{width:16px!important;height:16px!important;margin:0!important;flex:none}
.ev-file-picks{display:grid;gap:4px;max-height:160px;overflow:auto;padding:8px 0}
.cap-stats{margin-bottom:18px}
.cap-card.is-ready{border-color:rgba(136,196,184,.5)!important;box-shadow:0 0 28px rgba(136,196,184,.12)}
.cap-card.is-opened{border-color:rgba(216,181,119,.35)!important}
.cap-head{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.cap-card h3{margin:0 0 6px;font-size:18px}
.cap-dates{font-size:12px;margin:0 0 10px}
.cap-hint{margin:0 0 12px;padding:9px 12px;border-radius:9px;background:rgba(216,181,119,.08);color:#e4cfa1;font-size:13px}
.cap-clock{font:600 17px/1.4 ui-monospace,SFMono-Regular,monospace;color:#c2d0f7;background:#101420;border:1px solid #283044;border-radius:10px;padding:10px 12px;margin:0 0 14px;text-align:center}
.cap-preview{font-size:13.5px;color:#cfd5e4;line-height:1.8;white-space:pre-wrap;margin:0 0 14px}
.cap-presets{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
.cap-presets button{font-size:11.5px;padding:5px 9px}
.cap-offline-box{padding:12px 14px;border-radius:12px;background:#101420;border:1px solid #2c344a;margin:14px 0}
.cap-letter{white-space:pre-wrap;overflow-wrap:anywhere;font-size:15.5px;line-height:2;padding:18px;border-radius:14px;background:#101420;border:1px solid #2b3348;color:#eef1f8;margin-top:12px;max-height:52dvh;overflow:auto}
@media(max-width:650px){
 .ev-field{grid-template-columns:minmax(0,1fr);gap:6px}
 .ev-extra-row{grid-template-columns:1fr 1fr}
 .ev-secret-input{flex-wrap:wrap}
}
`;document.head.append(extrasCss);
if(personalTrackId==='selfdiscipline')tab='discipline';window.LouiePrivateSpaceReady=true;
})();
