/* Local statement parsing & optional owner-only original file archiving. Never send ZIP passwords or raw order IDs. */
(()=>{
'use strict';
const clean=v=>String(v??'').replace(/^\uFEFF/,'').trim();
const fail=message=>{throw Error(message)};
const channels={wx:'微信支付',ali:'支付宝'};
const MAX=32*1024*1024;
function mimeForName(name){
 const ext=(String(name||'').match(/\.([a-z0-9]+)$/i)?.[1]||'').toLowerCase();
 return ({csv:'text/csv',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',zip:'application/zip'})[ext]||'application/octet-stream';
}
function cleanFileName(name,fallback='账单原文件.csv'){
 const raw=String(name||'').split(/[\\/]/).pop().replace(/[\r\n\0:*?"<>|]/g,'').trim();
 return (raw||fallback).slice(0,240);
}
function cleanInnerName(entryName,outerName){
 const raw=String(entryName||'').split(/[\\/]/).pop().replace(/[\r\n\0:*?"<>|]/g,'').trim();
 const ext=(raw.match(/\.(xlsx|csv)$/i)?.[1]||'csv').toLowerCase();
 const bad=!raw||raw.includes('\uFFFD')||/[\x00-\x1f\x80-\x9f]/.test(raw);
 const base=String(outerName||'账单原文件').replace(/\.zip$/i,'').replace(/[\r\n\0:*?"<>|]/g,'').trim()||'账单原文件';
 return (bad?(base+'.'+ext):raw).slice(0,240);
}
function formatBytes(n){
 if(!Number.isFinite(n)||n<0)return '';
 if(n<1024)return n+' B';
 if(n<1024*1024)return (n/1024).toFixed(1)+' KB';
 return (n/(1024*1024)).toFixed(2)+' MB';
}
function periodLabel(dates){
 const sorted=dates.filter(Boolean).sort();
 if(!sorted.length)return '';
 const first=sorted[0],last=sorted.at(-1);
 if(first.slice(0,7)===last.slice(0,7))return first.slice(0,7);
 return (first+' ~ '+last).slice(0,40);
}
function csv(bytes){
 let s;
 try{s=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{s=new TextDecoder('gb18030',{fatal:true}).decode(bytes)}
 const sep=s.split(/\r?\n/).slice(0,100).some(line=>/交易时间\t/.test(line)&&!line.includes(','))?'\t':',';
 const rows=[];let row=[],value='',quote=false;
 for(let i=0;i<=s.length;i++){
  const c=s[i]??'\n';
  if(quote){
   if(c!=='"')value+=c;
   else if(s[i+1]==='"'){value+='"';i++}
   else quote=false;
  }else if(c==='"'&&!value.trim()){quote=true;value=''}
  else if(c===sep||c==='\n'||c==='\r'){
   row.push(value);value='';
   if(row.length>256)fail('列数过多，请使用原始对账文件。');
   if(c!==sep){if(row.some(x=>x.trim()))rows.push(row);row=[];if(c==='\r'&&s[i+1]==='\n')i++}
  }else value+=c;
  if(rows.length>30000||value.length>100000)fail('文件过大，请按较短的日期范围重新导出。');
 }
 if(quote)fail('CSV 引号不完整，请重新下载原始文件。');
 return rows;
}
function xml(bytes){
 const text=new TextDecoder().decode(bytes);
 if(/<!DOCTYPE|<!ENTITY/i.test(text))fail('无法读取该工作簿。');
 const doc=new DOMParser().parseFromString(text,'application/xml');
 if(doc.querySelector('parsererror'))fail('工作簿数据不完整，请重新下载。');
 return doc;
}
const tags=(el,name)=>Array.from(el.getElementsByTagNameNS('*',name));
const rich=el=>tags(el,'t').map(t=>t.textContent).join('');
function worksheet(bytes,strings){
 const doc=xml(bytes),rows=tags(doc,'row');
 if(rows.length>30000)fail('工作表行数过多，请分段导出。');
 return rows.map(row=>{
  const fields=[];
  for(const cell of tags(row,'c')){
   let col=0;
   for(const ch of (cell.getAttribute('r')||'').match(/^[A-Z]+/)?.[0]||'')col=26*col+ch.charCodeAt(0)-64;
   if(col>128)continue;
   const type=cell.getAttribute('t'),v=tags(cell,'v')[0]?.textContent??'';
   fields[col?col-1:fields.length]=type==='s'?strings[Number(v)]||'':type==='inlineStr'?rich(cell):v;
  }
  return fields;
 });
}
async function unpack(bytes,passwordFor,label,depth=0,extracted=null){
 if(bytes[0]!==80||bytes[1]!==75){if(bytes.length>12*1024*1024)fail('单个 CSV 请控制在 12 MB 以内。');return [csv(bytes)]}
 if(!window.zip)fail('解压组件未加载，请重新打开导入。');
 const z=window.zip;
 const reader=new z.ZipReader(new z.Uint8ArrayReader(bytes),{useWebWorkers:false});
 try{
  const entries=(await reader.getEntries()).filter(e=>!e.directory&&!/(^|\/)(__MACOSX|\.)/.test(e.filename));
  if(entries.length>500)fail('压缩包内容过多。');
  const sheets=entries.filter(e=>/^xl\/worksheets\/sheet\d+\.xml$/i.test(e.filename));
  let password,remaining=MAX;
  async function read(entry){
   if(!entry||entry.uncompressedSize>remaining)fail('解压后文件过大，请分段导出。');
   if(entry.encrypted&&!password)password=await passwordFor(label);
   const chunks=[];let size=0;
   const sink=new WritableStream({write(chunk){
    size+=chunk.length;
    if(size>remaining)fail('解压数据超出限制。');
    chunks.push(chunk);
   }});
   try{await entry.getData(sink,{password,checkSignature:true,useWebWorkers:false})}
   catch{fail(entry.encrypted?'解压失败，请检查这份账单的解压码。':'文件损坏或压缩格式不受支持。')}
   remaining-=size;
   return new Uint8Array(await new Blob(chunks).arrayBuffer());
  }
  if(sheets.length){
   const shared=entries.find(e=>e.filename==='xl/sharedStrings.xml');
   const strings=shared?tags(xml(await read(shared)),'si').map(rich):[];
   const tables=[];
   for(const sheet of sheets)tables.push(worksheet(await read(sheet),strings));
   return tables;
  }
  const bills=entries.filter(e=>/\.(xlsx|csv)$/i.test(e.filename));
  if(depth||!bills.length||bills.length>6)fail('请选择包含 CSV 或 XLSX 的原始账单压缩包。');
  const tables=[];
  for(const e of bills){
   const inner=await read(e);
   const start=tables.length;
   tables.push(...await unpack(inner,passwordFor,label,depth+1));
   if(extracted&&tables.length>start){
    const name=cleanInnerName(e.filename,label),mime=mimeForName(name);
    extracted.push({name,mime,size:inner.byteLength,blob:new Blob([inner],{type:mime}),fromZip:true,tableStart:start,tableEnd:tables.length});
   }
  }
  return tables;
 }finally{await reader.close()}
}
function timestamp(v){
 let s=clean(v);
 if(/^\d{5}(\.\d+)?$/.test(s))s=new Date(Date.UTC(1899,11,30)+Math.round(Number(s)*86400)*1000).toISOString().slice(0,19).replace('T',' ');
 const m=s.match(/^(20\d\d)[年./-](\d{1,2})[月./-](\d{1,2})日?(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
 if(!m)return '';
 const pad=n=>String(n||0).padStart(2,'0'),date=m[1]+'-'+pad(m[2])+'-'+pad(m[3]),time=[m[4],m[5],m[6]].map(pad).join(':');
 const full=date+'T'+time+'Z',d=new Date(full);
 return !isNaN(d)&&d.toISOString().slice(0,19)===full.slice(0,19)?date+' '+time:'';
}
const categories=[
 ['医疗',/医院|医疗|药房|药店|门诊|美团买药|阿里健康|京东健康/],
 ['旅行',/飞猪|携程|去哪儿|同程|旅游|旅行|酒店|住宿|机票|航空|航司|民宿|景区|门票/],
 ['交通',/交通|出行|地铁|公交|滴滴|打车|网约车|高德打车|曹操出行|T3出行|顺风车|加油|停车|铁路|12306|高铁|火车票|动车|共享单车|高速费|ETC/],
 ['餐饮',/餐饮|美食|外卖|美团外卖|饿了么|淘宝闪购|京东秒送|咖啡|瑞幸|星巴克|库迪|奶茶|霸王茶姬|喜茶|蜜雪|面馆|饭店|食堂|小吃|早餐|火锅|肯德基|麦当劳|餐厅|茶饮|餐费/],
 ['住房',/房租|房东|租金|租房|物业|住房|水电|燃气|电费|水费/],
 ['日用',/便利店|生鲜|超市|菜市|水果|日用|百货|盒马|叮咚|朴朴|山姆/],
 ['学习',/教育|培训|书店|考试|课程|学费/],
 ['娱乐',/电影|猫眼|淘票票|大麦|演出|娱乐|游戏|音乐|视频|会员/],
 ['通信',/话费|宽带|中国移动|联通|电信/],
 ['购物',/购物|淘宝|天猫|京东|拼多多|服饰|数码|网购|得物|唯品会/]
];
function classify(type,note,kind){
 if(kind==='income')return /工资|薪资|薪酬/.test(type+note)?'工资':'其他收入';
 return categories.find(([,re])=>re.test(type+' '+note))?.[0]||'其他';
}
const normalize=v=>clean(v).replace(/[\s\u200b\uFEFF]/g,'').replace(/[（(]元[)）]/g,'');
const numberId=s=>clean(s).replace(/^['`]/,'').replace(/^="(.+)"$/,'$1').trim();
function parseTable(table,forced){
 const idx=table.slice(0,120).findIndex(row=>{const a=row.map(normalize);return a.includes('交易时间')&&a.includes('金额')&&a.some(v=>['收/支','收支类型','收支','收入/支出'].includes(v))});
 if(idx<0)return null;
 const header=table[idx].map(normalize);
 const col=(...names)=>header.findIndex(s=>names.includes(s));
 const platform=header.includes('交易号')||header.includes('交易订单号')||header.includes('交易分类')||header.includes('收/付款方式')?'ali':
  header.includes('当前状态')||header.includes('支付方式')?'wx':/支付宝/.test(table.slice(0,idx).flat().join(''))?'ali':/微信/.test(table.slice(0,idx).flat().join(''))?'wx':forced;
 if(!platform)fail('无法识别支付平台，请分别选择对应平台后再试。');
 if(forced&&forced!==platform)fail('表头与所选平台不符，请换用自动识别。');
 const c={time:col('交易时间'),type:col('交易分类','交易类型'),peer:col('交易对方','对方名称'),desc:col('商品','商品说明','商品名称'),flow:col('收/支','收支类型','收支','收入/支出'),amount:col('金额'),status:col('交易状态','当前状态','状态'),id:col('交易订单号','交易单号','交易号'),merchant:col('商家订单号','商户单号','商户订单号')};
 if(c.status<0||c.peer<0)fail('缺少交易状态或交易对方，请选择个人对账明细。');
 const rows=[];
 for(let i=idx+1;i<table.length;i++){
  const row=table[i],get=k=>clean(row[c[k]]);
  if(!row.some(v=>clean(v))||normalize(get('time'))==='交易时间')continue;
  if(!get('amount')&&!get('flow')&&!get('status')&&!/^20\d\d/.test(get('time')))continue;
  const stamp=timestamp(get('time')),status=get('status'),flow=get('flow'),type=get('type');
  const raw=get('amount').replace(/[¥￥,\s]/g,'').replace(/^[-+]/,'');
  const amount=/^\d{1,10}(?:\.\d{1,2})?$/.test(raw)?Math.round(Number(raw)*100):0;
  const peer=get('peer'),desc=get('desc'),note=[...new Set([peer,desc].filter(v=>v&&v!=='/'))].join(' · ').slice(0,240);
  const refund=flow!=='支出'&&(/退款|退货|退费|退回/.test(type)||/退款成功|退款入账/.test(status)||/退款/.test(desc));
  const isTransfer=/转账|红包|亲属卡/.test(type+' '+peer);
  const isNonSpend=/信用卡还款|还信用卡|花呗还款|主动还款|自动还款|借呗|白条还款|余额宝|零钱通|理财|基金|提现|充值到余额|余额充值|零钱充值/.test(type+' '+peer+' '+desc);
  const rawKind=refund?'refund':flow==='收入'?'income':flow==='支出'?'expense':'';
  const kind=(!rawKind||isNonSpend)?'internal':rawKind;
  const order=numberId(get('id')),merchant=numberId(get('merchant'));
  const orderOK=order.length>=6&&!/^(?:\d+\.?\d*e[+-]?\d+|0+|\d+\.0)$/i.test(order);
  let skip='',review='',hint='',exclude=false;
  if(!stamp||!amount||amount>1e12)skip='日期或金额无效';
  else if(/失败|交易关闭|已关闭|已取消|已撤销|支付中|待付款|待支付|未支付|已过期|待收款|已拒收|退款处理中/.test(status))skip='未完成交易';
  else if(kind==='internal')hint=isNonSpend?'内部划转 / 还款（已自动导入，不计入消费，可在账本一键隐藏）':'不计收支 / 自己倒手（已自动导入，不计入消费，可在账本一键隐藏）';
  else if(refund)hint='退款冲减（默认已选）';
  else if(/退款|已退回|全额退|部分退/.test(status))hint='原交易含退款（默认已选）';
  else if(isTransfer)hint='转账 / 红包（默认已选，如系本人倒手可改为「内部划转」）';
  else if(!/成功|已收钱|已收款|已转账|已到账|已支付|已存入|已完成|对方已收钱|朋友已收钱|已收|已退/.test(status))hint='交易状态：'+(status||'待确认');
  if(!skip&&!exclude&&!orderOK&&!hint)hint='无完整单号（已按时间金额去重）';
  let category=kind==='internal'?'内部划转':classify(type,note,kind);
  if(isTransfer&&kind==='expense'&&category==='其他')category='转账';
  rows.push({platform,stamp,amount,kind,rawFlow:flow,category,note,status,type,skip,review,hint,exclude,isTransfer,line:i+1,
   identity:JSON.stringify([platform,refund?'refund':'payment',...(orderOK?[order]:[stamp,amount,peer,desc,flow,merchant])]),
   merchant:merchant.length>=6&&!/[eE]\+/.test(merchant)?platform+'|'+merchant:'',orderOK});
 }
 return rows;
}
const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))).slice(0,16),b=>b.toString(16).padStart(2,'0')).join('');
async function prepare(files,existing,passwordFor,forced='',archiveOut=null){
 if(!files.length||files.length>8||files.reduce((n,f)=>n+f.size,0)>MAX)fail('请每次选择 1–8 个文件，合计不超过 32 MB。');
 const rows=[];
 for(const file of files){
  if(!/\.(csv|xlsx|zip)$/i.test(file.name))fail('请选择 CSV、XLSX 或 ZIP 文件。');
  const extracted=[];
  const tables=await unpack(new Uint8Array(await file.arrayBuffer()),passwordFor,file.name,0,archiveOut?extracted:null);
  const parsed=tables.map((t,ti)=>({ti,rows:parseTable(t,forced)})).filter(x=>x.rows&&x.rows.length);
  if(!parsed.length)fail('未找到交易明细。请使用「用于个人对账」导出的原始文件。');
  if(archiveOut){
   if(extracted.length){
    for(const ex of extracted){
     const matched=parsed.filter(p=>p.ti>=ex.tableStart&&p.ti<ex.tableEnd);
     if(!matched.length)continue;
     const idx=archiveOut.length;
     archiveOut.push({name:ex.name,mime:ex.mime,size:ex.size,blob:ex.blob,fromZip:true});
     for(const p of matched)for(const r of p.rows)r.archiveIndex=idx;
    }
   }else{
    const idx=archiveOut.length;
    const name=cleanFileName(file.name),mime=mimeForName(name);
    archiveOut.push({name,mime,size:file.size,blob:file,fromZip:false});
    for(const p of parsed)for(const r of p.rows)r.archiveIndex=idx;
   }
  }
  for(const p of parsed)for(const row of p.rows){row.file=file.name;rows.push(row)}
  if(rows.length>25000)fail('一次最多核对 25,000 行，请分批导入。');
 }
 const keys=new Set(existing.map(e=>e.billKey).filter(Boolean));
 const manual=new Set(existing.filter(e=>!e.billKey&&!e.archived&&e.currency==='CNY').map(e=>[e.date,e.kind,e.amount].join('|')));
 const payments=new Map(),refunds=new Map(),previousRefunds=new Map();
 for(const e of existing){
  if(e.archived||!e.billMerchant||e.kind!=='expense'||e.currency!=='CNY')continue;
  if(e.refund)previousRefunds.set(e.billMerchant,(previousRefunds.get(e.billMerchant)||0)+e.amount);
  else{
   if(!payments.has(e.billMerchant))payments.set(e.billMerchant,[]);
   payments.get(e.billMerchant).push(e);
  }
 }
 for(let i=0;i<rows.length;i+=80)await Promise.all(rows.slice(i,i+80).map(async r=>{
  r.key=await hash(r.identity);delete r.identity;
  if(r.merchant)r.merchant=await hash(r.merchant);
 }));
 for(const r of rows){
  if(r.skip)continue;
  if(keys.has(r.key)){
   if(r.orderOK){r.skip='重复交易';continue}
   r.review='疑似重复';r.exclude=true;
  }
  keys.add(r.key);
  if(manual.has([r.stamp.slice(0,10),r.kind,r.amount].join('|'))){r.review='可能已手记';r.exclude=true;}
  if(r.merchant){
   const dict=r.kind==='refund'?refunds:payments;
   if(!dict.has(r.merchant))dict.set(r.merchant,[]);
   dict.get(r.merchant).push(r);
  }
 }
 for(const [key,rr] of refunds){
  const candidates=payments.get(key)||[];
  if(candidates.length!==1)continue;
  const original=candidates[0],sum=rr.reduce((n,r)=>n+r.amount,0)+(previousRefunds.get(key)||0);
  if(original.kind!=='expense'||sum>original.amount||rr.some(r=>!r.orderOK||r.exclude||!/成功|已到账|已退款|已退回/.test(r.status)))continue;
  if(original.hint==='原交易含退款（默认已选）'&&original.orderOK){
   const reported=original.status.match(/[￥¥]\s*([\d,.]+)/);
   if((/全额/.test(original.status)&&sum!==original.amount)||(reported&&Math.round(Number(reported[1].replaceAll(',',''))*100)!==sum))continue;
   original.hint='';
  }
  if(original.exclude)continue;
  for(const r of rr){r.category=original.category;r.matched=true;r.pairedWith=original.key;r.hint='已匹配原消费，自动冲减'}
 }
 for(const r of rows)r.selected=!r.skip&&!r.exclude&&!!r.kind;
 return rows;
}
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const yuan=new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY'});
const money=n=>yuan.format(n/100);
const kinds={expense:'支出',income:'收入',refund:'退款冲减',internal:'内部划转'};
const pageSize=40;
function open({get,getFiles,commit,finish,uid,show,today,uploadFile,downloadFile}){
 show('<section id="billApp"></section>');
 const root=document.getElementById('billApp'),dialog=root.closest('dialog');
 const canUpload=typeof uploadFile==='function';
 const todayDate=()=>typeof today==='function'?today():new Date().toISOString().slice(0,10);
 let items=[],sourceFiles=[],stagedUploads=new Map(),saveOriginals=canUpload,filter='all',sort='date-desc',page=0,query='',busy=false,closed=false,cancelPassword;
 const $=id=>root.querySelector('#'+id);
 const active=()=>!closed&&root.isConnected&&dialog.open;
 const stop=e=>{if(busy)e.preventDefault()};
 dialog.addEventListener('cancel',stop);
 dialog.addEventListener('close',()=>{closed=true;items=[];sourceFiles=[];stagedUploads.clear();cancelPassword?.();root.remove();dialog.removeEventListener('cancel',stop)},{once:true});
 function saving(value){
  busy=value;
  dialog.querySelectorAll('button,select,input').forEach(el=>{if(value){if(!el.disabled)el.dataset.unlock='1';el.disabled=true}else if(el.dataset.unlock){delete el.dataset.unlock;el.disabled=false}});
 }
 function message(text){if(active())$('billMessage').textContent=text}
 function start(error=''){
  items=[];sourceFiles=[];stagedUploads.clear();saveOriginals=canUpload;page=0;query='';filter='all';sort='date-desc';
  const groups=new Map();
  for(const e of get())if(e.billBatch){
   if(!groups.has(e.billBatch))groups.set(e.billBatch,{id:e.billBatch,at:e.billAt,count:0,platforms:new Set(),files:[]});
   const group=groups.get(e.billBatch);group.count++;if(channels[e.billSource])group.platforms.add(channels[e.billSource]);
  }
  const savedFiles=(typeof getFiles==='function'?getFiles():[]).filter(x=>x&&!x.archived);
  for(const bf of savedFiles){
   const gid=bf.billBatch||('file-'+bf.id);
   if(!groups.has(gid))groups.set(gid,{id:gid,at:bf.at,count:0,platforms:new Set(),files:[]});
   const group=groups.get(gid);
   for(const p of bf.platforms||[])if(channels[p])group.platforms.add(channels[p]);
   if(!group.at||(bf.at&&String(bf.at)>String(group.at)))group.at=bf.at;
   group.files.push(bf);
  }
  const batches=[...groups.values()].sort((a,b)=>String(b.at||'').localeCompare(String(a.at||'')));
  const privacyNote=canUpload
   ?'账单明细与勾选保存的原文件仅同步到你的私人账号与云盘，访客不可见，也不会发送给 AI；ZIP 解压码只在本机临时使用，永不上传或保存。账本与资产余额分开统计。'
   :'原文件和解压码只在此设备使用。确认的收支记录将同步到个人账户，不会发送给 AI。账本与资产余额分开统计。';
  root.innerHTML=`<span class="eyebrow">个人账户 / 收支账本</span><h2>导入账单</h2>
   <p class="muted">微信和支付宝可以一起选。先核对明细，确认后才会写入账本${canUpload?'，并可自动把账单原文件存到私人云盘':''}。</p>
   <div class="bi-drop"><b>微信支付 · 支付宝</b><p>支持 XLSX、CSV 和带解压码的 ZIP</p>
   <button type="button" class="primary" id="biChoose">选择账单文件</button>
   <input type="file" multiple hidden id="biFile" accept=".xlsx,.csv,.zip,application/zip,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet">
   <small>每次最多 8 个文件，合计 32 MB</small></div>
   <p id="billMessage" role="status">${h(error)}</p>
   <details><summary>如何导出？</summary><p>微信 → 我 → 服务 → 钱包 → 账单 → 下载账单。支付宝 → 我的 → 账单 → 右上角更多 → 开具交易流水证明。</p>
   <p>选择「用于个人对账」。在 iPhone 上把文件存到「文件」后选择即可。若解压失败，请先解压再选 CSV 或 XLSX。</p>
   <label>文件没有平台标识时<select id="biPlatform"><option value="">自动识别</option><option value="wx">微信支付</option><option value="ali">支付宝</option></select></label></details>
   <p class="muted bi-small">${privacyNote}</p>
   <h3>导入历史</h3>${batches.map((g,i)=>`<div class="bi-history"><div class="bi-wrap"><b>${h([...g.platforms].join('、')||'账单原文件')} · ${g.count?g.count+' 笔':'仅存档原文件'}</b><small>${h(g.at?new Date(g.at).toLocaleString('zh-CN'):'')}</small>${g.files.length?`<div class="bi-file-chips">${g.files.map(bf=>`<button type="button" class="bi-file-chip" data-dl-file="${h(bf.id)}" title="下载原文件：${h(bf.name)}">📎 ${h(bf.name)}${bf.size?' · '+h(formatBytes(bf.size)):''}</button>`).join('')}</div>`:''}</div>${g.count?`<button type="button" data-undo="${i}">撤销本批</button>`:''}</div>`).join('')||'<p class="muted">还没有导入记录。</p>'}`;
  $('biChoose').onclick=()=>$('biFile').click();
  $('biFile').onchange=()=>read([...$('biFile').files]);
  const drop=root.querySelector('.bi-drop');
  drop.ondragover=e=>e.preventDefault();drop.ondrop=e=>{e.preventDefault();void read([...e.dataTransfer.files])};
  if(typeof downloadFile==='function'){
   for(const b of root.querySelectorAll('[data-dl-file]'))b.onclick=()=>void downloadFile(b.dataset.dlFile);
  }
  for(const b of root.querySelectorAll('[data-undo]'))b.onclick=async()=>{
   const g=batches[+b.dataset.undo];
   const extra=g.files.length?'\n已保存的账单原文件会保留在「账单原文件」列表中，可随时下载或归档。':'';
   if(busy||!confirm('撤销这批 '+g.count+' 笔记录？本批后来编辑和归档的记录也会移除，不影响手记和其他批次。'+extra))return;
   saving(true);message('正在撤销…');
   try{
    if(!await commit(f=>{f.entries=f.entries.filter(e=>e.billBatch!==g.id)}))fail('未撤销，请重试。');
    saving(false);finish('','已撤销 '+g.count+' 笔记录');
   }catch(e){saving(false);message(e.message)}
  };
 }
 function passwordFor(label){
  if(!active())fail('已取消');
  return new Promise((resolve,reject)=>{
   cancelPassword=()=>reject(Error('已取消'));
   root.innerHTML=`<h2>解压账单</h2><p class="bi-wrap">${h(label)}</p><form id="biPass"><label>账单解压码<input type="password" autocomplete="off" required maxlength="160" placeholder="请勿输入支付密码"></label><p class="muted">使用账单通知中的解压码。仅在本机解压，不保存解压码。</p><div class="actions"><button class="primary">继续</button><button type="button" id="biCancel">取消</button></div></form>`;
   const field=root.querySelector('input');field.focus();
   $('biCancel').onclick=()=>{field.value='';cancelPassword()};
   $('biPass').onsubmit=e=>{e.preventDefault();const pass=field.value;field.value='';cancelPassword=null;loading();resolve(pass)};
  });
 }
 function loading(){root.innerHTML='<h2>导入账单</h2><p role="status">正在本机读取、分类和核对交易…</p>'}
 async function read(files){
  if(!files.length||busy||!active())return;
  const forced=$('biPlatform').value;loading();
  try{
   const archived=[];
   const rows=await prepare(files,get(),passwordFor,forced,canUpload?archived:null);
   if(!active())return;
   items=rows;sourceFiles=archived;stagedUploads.clear();saveOriginals=canUpload&&sourceFiles.length>0;preview();
  }catch(e){if(active())start(e.message==='已取消'?'':e.message||'读取失败，请检查文件格式。')}
 }
 function preview(){
  const valid=items.filter(r=>!r.skip),excluded=valid.filter(r=>r.exclude),skipped=items.length-valid.length;
  const internalCount=valid.filter(r=>r.kind==='internal').length;
  const uncat=valid.filter(r=>!r.exclude&&r.kind!=='internal'&&(r.category==='其他'||r.category==='转账'||r.isTransfer));
  const dates=items.map(r=>r.stamp.slice(0,10)).filter(Boolean).sort();
  const totalBytes=sourceFiles.reduce((n,s)=>n+(s.size||0),0);
  const hasZip=sourceFiles.some(s=>s.fromZip);
  const archiveOption=canUpload&&sourceFiles.length?`<label class="bi-archive-opt"><input type="checkbox" id="biSaveFiles" ${saveOriginals?'checked':''}><span>同时保存账单原文件到私人云盘（${sourceFiles.length} 个文件 · ${h(formatBytes(totalBytes))}${hasZip?' · 压缩包已解包为免密原表':''}）</span></label>`:'';
  root.innerHTML=`<span class="eyebrow">导入前核对</span><h2>${[...new Set(items.map(r=>channels[r.platform]))].join(' + ')} · ${items.length} 笔</h2>
  <div class="muted">${dates.length?dates[0]+' 至 '+dates.at(-1):'未识别日期'} · 金额均为人民币</div>
  <div class="bi-amounts" id="biTotals"></div>
  <p class="bi-small">所有已完成交易（含转账、退款、自己倒手/花呗还款/余额宝等）已全部默认勾选导入。内部划转会自动标为「内部划转」，不计入真实消费，进入账本后可一键隐藏或显示。</p>
  <div class="bi-tools"><select id="biFilter" aria-label="筛选记录"><option value="all">全部明细 (${items.length})</option><option value="selected">已勾选</option><option value="uncat">转账 / 其他分类 (${uncat.length})</option><option value="internal">内部划转 / 自己倒手 (${internalCount})</option><option value="review">可能重复 / 已手记 (${excluded.length})</option><option value="skip">已跳过 / 重复 (${skipped})</option></select>
  <select id="biSort" aria-label="排序方式"><option value="date-desc">时间：从新到旧</option><option value="amount-desc">金额：从高到低</option><option value="amount-asc">金额：从低到高</option></select>
  <input type="search" id="biQuery" aria-label="搜索账单" placeholder="商户、类型、分类或金额"></div>
  <div class="actions"><button id="biAuto">恢复默认全选</button><button id="biNone">清空勾选</button></div>
  <div id="biRows"></div><div id="biPager" class="actions"></div>
  <div class="bi-footer">${archiveOption}<div id="billMessage" role="status"></div><div class="actions"><button id="biReset">重选文件</button><button id="biSave" class="primary">确认导入</button></div></div>`;
  $('biReset').onclick=()=>start();
  if($('biSaveFiles'))$('biSaveFiles').onchange=e=>{saveOriginals=e.target.checked;totals()};
  $('biAuto').onclick=()=>{for(const r of items)r.selected=!r.skip&&!r.exclude&&!!r.kind;draw()};
  $('biNone').onclick=()=>{for(const r of items)r.selected=false;draw()};
  $('biFilter').onchange=e=>{filter=e.target.value;page=0;draw()};
  $('biSort').onchange=e=>{sort=e.target.value;page=0;draw()};
  $('biQuery').oninput=e=>{query=e.target.value.trim().toLowerCase();page=0;draw()};
  $('biRows').onchange=e=>{
   const el=e.target,r=items[+el.closest('.bi-row').dataset.idx];if(!r||r.skip)return;
   if(el.type==='checkbox')r.selected=el.checked;
   if(el.tagName==='SELECT'){r.kind=el.value;if(r.kind==='internal'&&(!r.category||r.category==='其他'||r.category==='转账'))r.category='内部划转';else if(r.kind!=='internal'&&r.category==='内部划转')r.category='其他';r.selected=!!r.kind;draw();return}
   if(el.type==='text')r.category=el.value.trim().slice(0,40);
   if(filter==='selected'&&!r.selected)draw();else totals();
  };
  $('biSave').onclick=saveRows;draw();dialog.scrollTop=0;
 }
 function totals(){
  let plus=0,minus=0,count=0,internal=0;
  for(const r of items)if(r.selected){count++;if(r.kind==='internal')internal++;else if(r.kind==='income')plus+=r.amount;else minus+=r.kind==='refund'?-r.amount:r.amount}
  $('biTotals').innerHTML=`<div>已选<b>${count} 笔</b>${internal?`<small>含内部划转 ${internal} 笔</small>`:''}</div><div>真实收入<b>${money(plus)}</b></div><div>真实净支出<b>${money(minus)}</b></div>`;
  const archiveOnly=!count&&canUpload&&saveOriginals&&sourceFiles.length>0;
  $('biSave').textContent=archiveOnly?('仅保存原文件 ('+sourceFiles.length+' 个)'):('确认导入 '+count+' 笔'+(canUpload&&saveOriginals&&sourceFiles.length?' 并存原文件':''));
  $('biSave').disabled=(!count&&!archiveOnly)||busy;
 }
 function draw(){
  const indices=[];
  items.forEach((r,i)=>{
   if(filter==='review'&&(!r.exclude||r.skip))return;
   if(filter==='skip'&&!r.skip)return;
   if(filter==='selected'&&!r.selected)return;
   if(filter==='internal'&&(r.skip||r.kind!=='internal'))return;
   if(filter==='uncat'&&(r.skip||r.exclude||r.kind==='internal'||!(r.category==='其他'||r.category==='转账'||r.isTransfer)))return;
   if(query&&![r.note,r.stamp,r.type,r.category,r.review,r.hint,r.skip,r.status,channels[r.platform],String(r.amount/100)].join(' ').toLowerCase().includes(query))return;
   indices.push(i);
  });
  if(sort==='amount-desc')indices.sort((a,b)=>items[b].amount-items[a].amount||items[b].stamp.localeCompare(items[a].stamp));
  else if(sort==='amount-asc')indices.sort((a,b)=>items[a].amount-items[b].amount||items[b].stamp.localeCompare(items[a].stamp));
  const pages=Math.max(1,Math.ceil(indices.length/pageSize));page=Math.min(page,pages-1);
  $('biRows').innerHTML=indices.slice(page*pageSize,(page+1)*pageSize).map(i=>{
   const r=items[i];
   const tag=r.skip||r.review||r.hint||'';
   return `<div class="bi-row" data-idx="${i}">
   <input type="checkbox" aria-label="选择第 ${i+1} 笔" ${r.selected?'checked':''} ${r.skip||!r.kind?'disabled':''}>
   <div class="bi-wrap"><b>${h(r.note||r.type||'未识别记录')}</b><small>${channels[r.platform]} · ${h(r.stamp||'第 '+r.line+' 行')} · ${h(r.status)}</small>
   ${tag?`<span class="${r.skip||r.hint&&!r.review?'muted':'bi-review'}">${h(tag)}</span>`:''}</div>
   <strong>${money(r.amount)}</strong>
   ${r.skip?'':`<div class="bi-fields"><select aria-label="收支类型">${Object.entries({'':'选类型',...kinds}).map(([k,v])=>`<option value="${k}" ${r.kind===k?'selected':''}>${v}</option>`).join('')}</select><input type="text" aria-label="交易分类" maxlength="40" value="${h(r.category)}"></div>`}</div>`;
  }).join('')||'<p class="muted">没有符合条件的记录。</p>';
  $('biPager').innerHTML=pages===1?'':`<button id="biPrev" ${page?'':'disabled'}>上一页</button><span>${page+1} / ${pages}</span><button id="biNext" ${page===pages-1?'disabled':''}>下一页</button>`;
  if(pages>1)for(const [id,n] of [['biPrev',-1],['biNext',1]])$(id).onclick=()=>{page+=n;draw();$('biFilter').scrollIntoView({block:'start'})};
  totals();
 }
 async function saveRows(){
  if(busy||!active())return;
  const selected=items.filter(r=>r.selected&&!r.skip&&r.kind);
  const wantFiles=canUpload&&saveOriginals&&sourceFiles.length>0;
  if(!selected.length&&!wantFiles)return;
  if(selected.some(r=>!r.category.trim()))return message('请补齐已选记录的分类。');
  const payments=new Set(selected.filter(r=>r.kind==='expense').map(r=>r.key));
  if(selected.some(r=>r.kind==='refund'&&r.pairedWith&&!payments.has(r.pairedWith))&&!confirm('已选退款的原消费未勾选。仍要单独冲减支出吗？'))return;
  const batch=uid(),at=new Date().toISOString(),created=todayDate();
  const entries=selected.map(r=>({id:uid(),kind:r.kind==='refund'?'expense':r.kind==='internal'?(r.rawFlow==='收入'?'income':'expense'):r.kind,...(r.kind==='refund'?{refund:true}:{}),...(r.kind==='internal'?{internal:true}:{}),amount:r.amount,currency:'CNY',date:r.stamp.slice(0,10),category:r.category||(r.kind==='internal'?'内部划转':'其他'),note:r.note,goalId:'',archived:false,
   billSource:r.platform,billKey:r.key,billBatch:batch,billAt:at,...(r.merchant?{billMerchant:r.merchant}:{})}));
  saving(true);
  try{
   const newMaterials=[],newBillFiles=[];
   if(wantFiles){
    for(let i=0;i<sourceFiles.length;i++){
     const src=sourceFiles[i];
     let uploaded=stagedUploads.get(i);
     if(!uploaded){
      message('正在保存账单原文件到私人云盘（'+(i+1)+'/'+sourceFiles.length+'）…');
      uploaded=await uploadFile(src.blob,src.name,src.mime);
      if(!uploaded?.fileId||!uploaded?.materialId)fail('原文件上传结果不完整，请重试。');
      stagedUploads.set(i,uploaded);
     }
     const fileRows=items.filter(r=>r.archiveIndex===i);
     const fileSelected=selected.filter(r=>r.archiveIndex===i);
     const platforms=[...new Set(fileRows.map(r=>r.platform).filter(p=>p==='wx'||p==='ali'))];
     const period=periodLabel(fileRows.map(r=>r.stamp.slice(0,10)));
     const note=[platforms.map(p=>channels[p]).filter(Boolean).join(' / '),period].filter(Boolean).join(' · ');
     newMaterials.push({id:uploaded.materialId,trackId:'savings',title:uploaded.name,subject:'收支记录',tags:'账单原文件',fileId:uploaded.fileId,fileName:uploaded.name,mime:uploaded.mime,size:uploaded.size,current:0,total:0,unit:'份',status:'已完成',created,note,archived:false});
     newBillFiles.push({id:uid(),materialId:uploaded.materialId,billBatch:batch,name:uploaded.name,size:uploaded.size,at,platforms,period,count:fileSelected.length,archived:false});
    }
   }
   message('正在同步到个人账户…');
   const ok=await commit((f,materials)=>{
    if(f.entries.length+entries.length>20000)fail('账本最多容纳 20,000 笔，请减少勾选。');
    const known=new Set(f.entries.map(e=>e.billKey).filter(Boolean));
    if(selected.some(r=>r.orderOK&&known.has(r.key)))fail('账本已更新，请重新选择文件并查重。');
    if(newBillFiles.length){
     f.billFiles??=[];
     if(f.billFiles.length+newBillFiles.length>2000)fail('已存账单原文件已达上限（2,000 份），请先整理。');
     if(Array.isArray(materials)&&materials.length+newMaterials.length>10000)fail('站点资料附件已达上限，请先整理。');
     f.billFiles.push(...newBillFiles);
     if(Array.isArray(materials))materials.push(...newMaterials);
    }
    if(entries.length)f.entries.push(...entries);
   });
   if(!ok)fail('同步未完成，未写入本批。请保留页面重试。');
   stagedUploads.clear();sourceFiles=[];
   saving(false);
   const targetMonth=entries.length?entries.map(e=>e.date.slice(0,7)).sort().at(-1):items.map(r=>r.stamp.slice(0,7)).filter(Boolean).sort().at(-1)||'';
   const msg=entries.length
    ?('已导入 '+entries.length+' 笔'+(newBillFiles.length?'，并已保存 '+newBillFiles.length+' 份账单原文件':'，可在导入历史中撤销'))
    :('已保存 '+newBillFiles.length+' 份账单原文件到私人云盘');
   finish(targetMonth,msg);
  }catch(e){saving(false);message(e.message||'未保存，请重试。')}
 }
 start();
}
window.LouieBillImport={open,prepare};
})();
