'use strict';
const calligraphyStyles=['篆书','隶书','楷书','行书','草书'];
function normalizeStudio(){db.studio??={version:1,comparisons:[],plans:[],workoutDrafts:{}}}
normalizeStudio();Object.assign(labels,{calligraphyStudio:'书法练习室',fitnessStudio:'训练计划'});
let comparisonId=null,comparisonMode='side',comparisonZoom=100,comparisonOpacity=50,fitnessPlanId=null,fitnessWeekDay=0,studioDraftTimer=null,studioSaving=false,studioImageGeneration=0;
const studioImageURLs=new Map(),studioStagedImages=new WeakMap();
let restTimer=null,restEnd=0,restRemaining=0;
const currentComparison=()=>db.studio.comparisons.find(c=>c.id===comparisonId&&!c.archived)||db.studio.comparisons.find(c=>!c.archived)||null;
const currentFitnessPlan=()=>db.studio.plans.find(p=>p.id===fitnessPlanId)||db.studio.plans.find(p=>!p.archived)||null;
const renderBeforeStudio=render;
const calligraphyLanding=target=>navigationProject==='calligraphy'&&['track','today'].includes(target)?'calligraphyStudio':target;
const studioNavItems=projectNavItems;
projectNavItems=function(){
 const items=studioNavItems();
 return navigationProject==='calligraphy'?items.filter(item=>item!=='track'&&item!=='today'):items;
};
const studioNavLabel=projectNavLabel;
projectNavLabel=function(key){return navigationProject==='calligraphy'&&key==='tracking'?'练习记录':studioNavLabel(key)};
render=function(){
 normalizeStudio();
 if(navigationProject==='fitness'&&page==='today')page='track';
 page=calligraphyLanding(page);
 const target=page;
 if(!['calligraphyStudio','fitnessStudio'].includes(target))return renderBeforeStudio();
 page='track';renderBeforeStudio();page=target;
 $('#view').innerHTML=target==='calligraphyStudio'?calligraphyStudioView():fitnessStudioView();
 renderPersonalNav();renderNavigationContext();
 if(target==='calligraphyStudio')void Promise.resolve().then(()=>{if(page===target)return loadStudioImages()});
 else{updatePracticeClock();updateRestClock()}
};
const studioTrackActionBefore=window.LouiePractice.trackAction;
window.LouiePractice.trackAction=id=>id==='calligraphy'?'<button class="primary" onclick="openStudio(\'calligraphy\')">书法练习室</button>':id==='fitness'?'<button class="primary" onclick="openStudio(\'fitness\')">↗ 训练计划</button>':studioTrackActionBefore(id);
function openStudio(id){if(!preparePracticeLeave())return;setProjectContext(id);go(id==='calligraphy'?'calligraphyStudio':'fitnessStudio')}
const goBeforeStudio=go;
go=function(target){
 const before=page;
 if(navigationProject==='calligraphy'&&target==='track')scriptTab='home';
 goBeforeStudio(calligraphyLanding(target));
 if(page!==before){flushStudioDraft();stopRestTimer();releaseStudioImages()}
};
function releaseStudioImages(){studioImageGeneration++;for(const url of studioImageURLs.values())URL.revokeObjectURL(url);studioImageURLs.clear()}
async function loadStudioImages(){
 const generation=++studioImageGeneration;
 const images=[...document.querySelectorAll('[data-studio-image]')];
 if(!images.length)return;
 const materials=new Map(db.materials.map(m=>[m.id,m]));
 let next=0;
 async function load(){
  while(generation===studioImageGeneration&&next<images.length){
   const img=images[next++],id=img.dataset.studioImage,m=materials.get(id);
   if(!m?.fileId)continue;
   try{
    let url=studioImageURLs.get(id);
    if(!url){
     const raw=await fileOp('get',m.fileId);
     if(generation!==studioImageGeneration)return;
     url=studioImageURLs.get(id)||URL.createObjectURL(new Blob([raw],{type:m.mime||'image/jpeg'}));
     studioImageURLs.set(id,url);
    }
    if(img.isConnected){img.decoding='async';img.src=url}
   }catch(_){if(img.isConnected&&generation===studioImageGeneration){img.alt='图片未能读取，可检查资料附件或恢复完整备份。';img.classList.add('image-error')}}
  }
 }
 await Promise.all(Array.from({length:Math.min(3,images.length)},load));
}
const scriptModels={
 sheng:{title:'怀仁集王羲之《圣教序》',meta:'唐刻集字 · 国立故宫博物院藏拓本',focus:'单字结构',task:'选同一页里 4–6 个字，先看主笔、重心和疏密。临一遍，合帖背写一遍，再打开原帖比较。',source:'https://digitalarchive.npm.gov.tw/Collection/Detail/36283?dep=P',credit:'唐懷仁集王聖教序',pages:['sheng-1','sheng-2','sheng-3']},
 lanting:{title:'王羲之《兰亭序》定武本',meta:'定武拓本 · 国立故宫博物院藏',focus:'字组与行气',task:'挑一组相邻的字，先标出每字的倾斜方向，再连着写。选几个字换顺序，在新字组里练呼应。',source:'https://digitalarchive.npm.gov.tw/Collection/Detail/31280?dep=P',credit:'晉王羲之定武蘭亭序墨拓本　冊　晉王羲之蘭亭序',pages:['lanting-1','lanting-2']},
 shusu:{title:'米芾《蜀素帖》',meta:'北宋墨迹 · 国立故宫博物院藏',focus:'节奏与取势',task:'看一行里哪些字收紧、哪些字放开。临一组后，挑同类结构的字换进去，写一句自己的话。',source:'https://digitalarchive.npm.gov.tw/Collection/Detail/912?dep=P',credit:'宋米芾蜀素帖　卷',pages:['shusu-1','shusu-2','shusu-3']},
 hanshi:{title:'苏轼《黄州寒食诗帖》',focus:'行书 · 大小与疏密',task:'先临开头较平稳的几行，再临后半段字形变大的几行。对照两段，看字的大小和行内留白怎样随笔势变化。',source:'https://digitalarchive.npm.gov.tw/opendata/Pub/DetailEng/14714?dep=P&mode=full',pages:[]},
 jizhi:{title:'颜真卿《祭侄文稿》',focus:'行草 · 提按与连贯',task:'先临卷首字形较清晰的两行，留意转折处是提笔还是按笔。再看后半段，沿相邻几字找出笔势的衔接。',source:'https://digitalarchive.npm.gov.tw/Collection/Detail?dep=P&id=3',pages:[]}
};
const scriptScans={
 sheng:{title:'怀仁集王羲之《圣教序》',credit:'上海博物馆藏拓本',size:'4742 × 4209',source:'https://commons.wikimedia.org/wiki/File:怀仁集王圣教序_6.jpg',pages:2,chars:'綜括宏遠具有文義道源其化旨極空精微體生滅機要顯幽履者莫測聖慈所被業開法維紀'},
 lanting:{title:'王羲之《兰亭序》神龙本',credit:'冯承素摹本 · 故宫博物院藏',size:'3629 × 1190',source:'https://commons.wikimedia.org/wiki/File:LantingXu_Shenglongben.jpg',pages:3,chars:'永和九年歲在暮春天朗氣清之初會于山陰之亭稧事賢畢至少長咸有崇山峻茂林脩又有清流激日也惠風和暢觀宇宙之俯察盛遊目騁懷足以極聽之娛信也夫人俯仰或取諸懷抱悟一室之內老之及之為陳跡猶若合一契未嘗不文嗟悼斯'},
 shusu:{title:'米芾《蜀素帖》',credit:'宋米芾蜀素帖 卷 · 國立故宮博物院，臺北',size:'3058 × 2289',source:'https://commons.wikimedia.org/wiki/File:NPM-故書000071_宋米芾蜀素帖_卷.pdf',pages:6,ccBy:true,chars:'擬古青松勁挺姿凌霄恥屈出盤種枝連上松秋花起絳烟雲錦不自立光見青松葉牽端旖旎殷羞舒射丸保歲寒吐子效鶴疑縮還龜鶴年壽齊所託種是靈得形軀鶴有霄龜將雲衢報汝慎語苧東南入境寄集賢揚帆載月遠過佳時和天分秋'},
 hanshi:{title:scriptModels.hanshi.title,credit:'北宋蘇東坡書黃州寒食詩 卷 · 國立故宮博物院，臺北',size:'3058 × 2289',source:'https://commons.wikimedia.org/wiki/File:NPM-購書001001_北宋蘇東坡書黃州寒食詩_卷.pdf',pages:3,chars:'',ccBy:true},
 jizhi:{title:scriptModels.jizhi.title,credit:'唐顏真卿祭姪文稿 卷 · 國立故宮博物院，臺北',size:'3058 × 2289',source:'https://commons.wikimedia.org/wiki/File:NPM-故書000060_唐顏真卿祭姪文稿_卷.pdf',pages:3,chars:'',ccBy:true}
};
const shengAlbum={
 pages:34,firstText:5,credit:'宋拓聖教序 冊 · 國立故宮博物院，臺北',
 source:'https://digitalarchive.npm.gov.tw/Collection/Detail/1940?dep=P',
 pdf:'https://commons.wikimedia.org/wiki/File:NPM-故帖000012_宋拓聖教序_冊.pdf',
};
const albumFile=index=>`full-sheng-${String(index+1).padStart(2,'0')}`;
const glyphFile=(model,index)=>`zi-${model}-${String(index+1).padStart(2,'0')}`;
const scanFile=(model,index)=>`hd-${model}-${index+1}`;
function scriptModeSamples(model,mode){
 const scan=scriptScans[model];
 if(mode==='album')return model==='sheng'?Array.from({length:shengAlbum.pages},(_,i)=>[albumFile(i),`宋拓全册 · 第 ${i+1} 页`]):[];
 if(mode==='glyphs')return [...scan.chars].map((char,i)=>[glyphFile(model,i),char]);
 return Array.from({length:scan.pages},(_,i)=>[scanFile(model,i),`高清第 ${i+1} 幅`]);
}
function scriptSamples(model){
 const scan=scriptScans[model];
 const current=['album','scans','glyphs'].flatMap(mode=>scriptModeSamples(model,mode).map(([id,label])=>[id,`${scan.title} · ${label}`]));
 const legacy=scriptModels[model];
 return [...current,...legacy.pages.map((id,index)=>[id,`${legacy.title} · 馆藏图 ${index+1}`])];
}
function scriptSampleTitle(model,sample){
 return scriptSamples(model).find(([id])=>id===sample)?.[1]||scriptModels[model].title;
}
function scriptCredit(model,sample){
 const scan=scriptScans[model],isNew=sample.startsWith('hd-')||sample.startsWith('zi-'),legacy=scriptModels[model];
 const album=sample.startsWith('full-sheng-');
 const source=album?shengAlbum.source:isNew?scan.source:legacy.source;
 const credit=album?shengAlbum.credit:isNew?scan.credit:'國立故宮博物院，臺北';
 const publicDomain=isNew&&!scan.ccBy;
 const license=publicDomain?'https://creativecommons.org/publicdomain/mark/1.0/':'https://creativecommons.org/licenses/by/4.0/';
 return `<a href="${source}" target="_blank" rel="noopener noreferrer">${esc(credit)}</a> · <a href="${license}" target="_blank" rel="noopener noreferrer">${publicDomain?'公版图像，裁切':isNew?'CC BY 4.0，裁切':'CC BY 4.0'}</a>`;
}
const scriptPractice=['对临','背临','集字','自写'];
const scriptStages=[
 ['copy','对临','看着字帖写一遍，留意笔画和重心。'],
 ['recall','背临','合上字帖，把同一组字再写一遍。'],
 ['own','自写','换成自己的一句话，试着用上刚练过的结构。']
];
function scriptStageFields(stages,accept){
 return `<div class="script-stage-fields">${scriptStages.map(([key,label,guide])=>`<fieldset>
  <legend>${label}</legend><small class="muted">${guide}</small>
  <label>照片<input type="file" name="${key}Upload" accept="${accept}"></label>
  ${stages?.[key]?'<small>已保存照片，留空会保留。</small>':''}
 </fieldset>`).join('')}</div>`;
}
const scriptEditable=()=>window.LouieAccessRole!=='read'&&!window.LouiePrivatePage;
const scriptAsset=id=>'/calligraphy-assets/'+id+'.jpg'+(/^(?:hd|zi)-shusu-/.test(id)?'?v=museum-1':'');
const scriptImageOK=(model,sample)=>Object.hasOwn(scriptModels,model)&&scriptSamples(model).some(([id])=>id===sample);
let scriptTab='home',scriptModel='sheng',scriptSample=shengAlbum.firstText,scriptDisplay='album';
function setScriptTab(tab){if(['home','models','dictionary','works'].includes(tab)){scriptTab=tab;render()}}
function scriptDefaultDisplay(model){return model==='sheng'?'album':scriptScans[model].chars?'glyphs':'scans'}
function selectScriptModel(model){
 if(!Object.hasOwn(scriptModels,model))return;
 if(model==='sheng'||!scriptScans[scriptModel].chars||!scriptModeSamples(model,scriptDisplay).length)scriptDisplay=scriptDefaultDisplay(model);
 scriptModel=model;scriptSample=scriptDisplay==='album'?shengAlbum.firstText:0;
 render();
}
function setScriptDisplay(display){
 if(!['album','glyphs','scans'].includes(display)||!scriptModeSamples(scriptModel,display).length)return;
 scriptDisplay=display;scriptSample=display==='album'?shengAlbum.firstText:0;render();
}
function selectScriptSample(index,control=''){
 const count=scriptModeSamples(scriptModel,scriptDisplay).length;
 if(!Number.isInteger(index)||index<0||index>=count)return;
 const scroll=document.querySelector('.script-sample-selector')?.scrollTop||0;
 scriptSample=index;render();
 const list=document.querySelector('.script-sample-selector');
 if(list)list.scrollTop=scroll;
 const target=document.getElementById(control||'script-sample-'+index);
 (target?.disabled?document.getElementById('script-album-page'):target)?.focus({preventScroll:true});
}
function scriptModelView(){
 const model=scriptModels[scriptModel],scan=scriptScans[scriptModel];
 const glyphMode=scriptDisplay==='glyphs',albumMode=scriptDisplay==='album';
 const samples=scriptModeSamples(scriptModel,scriptDisplay),count=samples.length;
 const [sample]=samples[scriptSample],title=scriptSampleTitle(scriptModel,sample);
 const views=scriptModel==='sheng'?[['album','全本拓片'],['glyphs','单字临摹'],['scans','精选局部']]:
  [['glyphs','单字临摹'],['scans','高清原帖']];

 return `<section class="card script-shelf"><div class="script-catalog" role="group" aria-label="行书字帖">
  ${Object.entries(scriptModels).map(([id,entry])=>`<button type="button" aria-pressed="${id===scriptModel}" class="${id===scriptModel?'primary':''}" onclick="selectScriptModel('${id}')"><strong>${esc(scriptScans[id].title)}</strong><small>${esc(entry.focus)} · ${id==='sheng'?shengAlbum.pages+' 页全册':scriptScans[id].chars?scriptScans[id].chars.length+' 张单字图':scriptScans[id].pages+' 幅高清图'}</small></button>`).join('')}
 </div>${scan.chars?`<div class="script-reader-controls">
   <div class="actions script-pages" role="group" aria-label="字帖查看方式">
    ${views.map(([mode,label])=>`<button type="button" class="${scriptDisplay===mode?'primary':''}" aria-pressed="${scriptDisplay===mode}" onclick="setScriptDisplay('${mode}')">${label}</button>`).join('')}
   </div>
 </div>`:''}<div class="script-choices">
  ${albumMode?`<div class="actions script-album-pages" role="group" aria-label="全本翻页">
   <button id="script-album-prev" type="button" ${scriptSample===0?'disabled':''} onclick="selectScriptSample(${scriptSample-1},'script-album-prev')">上一页</button>
   <select id="script-album-page" aria-label="跳到指定页" onchange="selectScriptSample(Number(this.value),this.id)">
    ${samples.map((_,index)=>`<option value="${index}" ${index===scriptSample?'selected':''}>第 ${index+1} / ${count} 页${index===shengAlbum.firstText?' · 正文起首':''}</option>`).join('')}
   </select>
   <button id="script-album-next" type="button" ${scriptSample===count-1?'disabled':''} onclick="selectScriptSample(${scriptSample+1},'script-album-next')">下一页</button>
  </div>`:`<div class="actions script-pages script-sample-selector" role="group" aria-label="${glyphMode?'全部单字':'选择图页'}">
   ${samples.map(([,label],index)=>`<button type="button" id="script-sample-${index}" aria-pressed="${index===scriptSample}" class="${index===scriptSample?'primary':''}" onclick="selectScriptSample(${index})">${glyphMode?label:index+1}</button>`).join('')}
  </div>
  <p class="muted script-position">${glyphMode?'已收录 '+count+' 张 · 当前第 '+(scriptSample+1)+' 张':'第 '+(scriptSample+1)+' / '+count+' 幅'}</p>`}
 </div><div class="script-reader">
  <figure class="${glyphMode?'script-glyph':''}">
   <a href="${scriptAsset(sample)}" target="_blank" rel="noopener" title="${glyphMode?'打开单字原图':'打开高清原图'}"><img src="${scriptAsset(sample)}" alt="${esc(title)}" decoding="async"></a>
   <figcaption>${scriptCredit(scriptModel,sample)}${glyphMode?'':albumMode?' · 2953 × 2370':` · 原扫描 ${scan.size}`}</figcaption>
  </figure>
  <div class="script-reader-tools"><h2>${esc(scan.title)}</h2>
   <p>${esc(model.task)}</p>
   <div class="actions">${glyphMode?`<button type="button" onclick="openScriptLookup('${scan.chars[scriptSample]}')">比较这个字</button>`:''}${scriptEditable()?`<button type="button" class="primary" onclick="comparisonForm('', '${scriptModel}', '${sample}', true)">${glyphMode?'用这个字做三联练习':'用这幅图做三联练习'}</button><button type="button" onclick="comparisonForm('', '${scriptModel}', '${sample}')">上传单张</button>`:''}
    ${scriptModel==='lanting'?`<a href="${scriptAsset('full-lanting')}" target="_blank" rel="noopener noreferrer">打开正文全图 ↗</a>`:''}
    ${albumMode?`<a href="${shengAlbum.pdf}" target="_blank" rel="noopener noreferrer">馆藏全册 PDF ↗</a>`:`<a href="${scan.source}" target="_blank" rel="noopener noreferrer">${scriptModel==='shusu'?'故宫高清全卷 PDF':'扫描来源'} ↗</a>${scan.source!==model.source?`<a href="${model.source}" target="_blank" rel="noopener noreferrer">${scriptModel==='lanting'?'定武本馆藏':'馆藏全帖'} ↗</a>`:''}`}</div></div>
 </div></section><details class="card script-method"><summary>从临帖到自己写</summary><ol>
  <li><b>对临</b>　一次盯一个问题，如重心或左右比例，临 4–6 字。</li>
  <li><b>背临</b>　合上帖再写，把记错的结构圈出来，对着原帖改一遍。</li>
  <li><b>集字</b>　从帖里找几个会写的字，换顺序组成新的一句话。</li>
  <li><b>自写</b>　自己选一句话，把帖里的笔意用进去。上传成稿，记下下次想改的一个地方。</li>
 </ol></details>`;
}
function scriptHomeView(){
 const works=db.studio.comparisons.filter(item=>!item.archived).slice().reverse().sort((a,b)=>b.date.localeCompare(a.date));
 const latest=works[0],hasReference=latest?.modelId&&/^(?:zi|hd|full-sheng)-/.test(latest.sampleId)&&scriptImageOK(latest.modelId,latest.sampleId);
 const reference=hasReference?scriptSampleTitle(latest.modelId,latest.sampleId):'怀仁集王羲之《圣教序》';
 const next=hasReference?`continueScriptModel('${latest.modelId}','${latest.sampleId}')`:"continueScriptModel('sheng')";
 const minutes=db.sessions.filter(item=>recordTrack(item)==='calligraphy'&&item.date>=plusDay(-6)&&item.date<=today())
  .reduce((sum,item)=>sum+item.minutes,0);
 return `<section class="card script-home">
  <div><h2>${hasReference?'接着练':'从行书字帖开始'}</h2>
  <p class="script-home-title">${esc(reference)}</p>
  <p>${latest?.note?'上次练习笔记 · '+esc(latest.note):'选一个字，先对临，再合帖写一遍，记下下次要改的一笔。'}</p>
  <div class="actions"><button type="button" class="primary" onclick="${next}">${hasReference?'打开上次用的字帖':'打开字帖'}</button>
   ${scriptEditable()?'<button type="button" onclick="sessionForm(undefined,\'calligraphy\')">记录练习时长</button><button type="button" onclick="trackForm(\'calligraphy\')">编辑项目</button>':''}</div>
  </div><div class="script-home-stats"><div><strong>${works.length}</strong><span>现有作品</span></div>
  <div><strong>${minutes}</strong><span>近 7 天 · 分钟</span></div></div>
 </section>${works.length?`<section class="card script-recent"><div class="actions" style="justify-content:space-between"><h2>最近作品</h2><button type="button" onclick="setScriptTab('works')">全部作品</button></div>
  ${works.slice(0,3).map(item=>`<button type="button" onclick="selectComparison('${item.id}')"><strong>${esc(item.title)}</strong><small>${esc(item.date)} · ${esc(item.practice||item.style)}</small></button>`).join('')}</section>`:''}`;
}
function continueScriptModel(model,sample=''){
 if(!Object.hasOwn(scriptScans,model))return;
 scriptDisplay=scriptDefaultDisplay(model);scriptSample=scriptDisplay==='album'?shengAlbum.firstText:0;
 for(const mode of ['album','glyphs','scans']){
  const index=scriptModeSamples(model,mode).findIndex(([id])=>id===sample);
  if(index>=0){scriptDisplay=mode;scriptSample=index;break}
 }
 scriptModel=model;setScriptTab('models');
}

const scriptSimplified={"內":"内","勁":"劲","嘗":"尝","報":"报","壽":"寿","娛":"娱","將":"将","恥":"耻","懷":"怀","揚":"扬","擬":"拟","時":"时","暢":"畅","會":"会","東":"东","業":"业","極":"极","機":"机","歲":"岁","氣":"气","測":"测","滅":"灭","為":"为","牽":"牵","猶":"犹","畢":"毕","盤":"盘","種":"种","紀":"纪","絳":"绛","綜":"综","維":"维","縮":"缩","義":"义","聖":"圣","聽":"听","苧":"苎","葉":"叶","見":"见","觀":"观","託":"托","語":"语","諸":"诸","賢":"贤","跡":"迹","軀":"躯","載":"载","連":"连","遊":"游","過":"过","遠":"远","還":"还","錦":"锦","長":"长","開":"开","陰":"阴","陳":"陈","雲":"云","靈":"灵","顯":"显","風":"风","騁":"骋","體":"体","鶴":"鹤","齊":"齐","龜":"龟"};
const scriptLookupKey=char=>scriptSimplified[char]||char;
let scriptLookup='',scriptLookupSource='all',scriptLookupLimit=24;
function scriptDictionaryResults(){
 const query=new Set([...scriptLookup.normalize('NFKC')].filter(char=>/\p{Script=Han}/u.test(char)).map(scriptLookupKey));
 const sources=Object.entries(scriptScans).filter(([model])=>scriptLookupSource==='all'||scriptLookupSource===model);
 const matches=sources.flatMap(([model,scan])=>[...scan.chars].map((char,index)=>({char,model,sample:glyphFile(model,index)})))
  .filter(row=>!scriptLookup.trim()||query.has(scriptLookupKey(row.char)));
 const position=query.size?[...query]:[];
 if(position.length>1)matches.sort((a,b)=>position.indexOf(scriptLookupKey(a.char))-position.indexOf(scriptLookupKey(b.char)));
 const cards=matches.slice(0,scriptLookupLimit).map(({char,model,sample})=>`<article class="script-dict-entry">
  <a class="script-dict-image" href="${scriptAsset(sample)}" target="_blank" rel="noopener noreferrer" aria-label="打开${char}字原图"><img src="${scriptAsset(sample)}" alt="${esc(scriptSampleTitle(model,sample))}" loading="lazy" decoding="async"></a>
  <div class="script-dict-label"><strong>${char}</strong><span>${esc(scriptScans[model].title)}</span></div>
  <details><summary>字帖与出处</summary><p>${scriptCredit(model,sample)}</p></details>
  <div class="actions"><button type="button" onclick="continueScriptModel('${model}','${sample}')">看字帖</button>
   ${scriptEditable()?`<button type="button" onclick="comparisonForm('', '${model}', '${sample}', true)">练这个字</button>`:''}</div>
 </article>`).join('');
 return `<p class="muted" role="status">${matches.length?'找到 '+matches.length+' 个字形':'没有收录这个字形。可以换个字或切回全部字帖。'}</p>
  ${cards?`<div class="script-dict-grid">${cards}</div>`:''}
  ${matches.length>scriptLookupLimit?`<button type="button" class="script-dict-more" onclick="moreScriptDictionary()">再看 ${Math.min(24,matches.length-scriptLookupLimit)} 个字形</button>`:''}`;
}
function scriptLookupUpdate(input){
 scriptLookup=String(input.value).slice(0,16);
 scriptLookupLimit=24;
 $('#scriptDictionaryResults').innerHTML=scriptDictionaryResults();
}
function scriptLookupFilter(source){
 if(source!=='all'&&!Object.hasOwn(scriptScans,source))return;
 scriptLookupSource=source;scriptLookupLimit=24;
 $('#scriptDictionaryResults').innerHTML=scriptDictionaryResults();
}
function moreScriptDictionary(){
 const previouslyShown=scriptLookupLimit;
 scriptLookupLimit+=24;
 const results=$('#scriptDictionaryResults');
 results.innerHTML=scriptDictionaryResults();
 results.querySelectorAll('.script-dict-image')[previouslyShown]?.focus();
}
function openScriptLookup(char){
 scriptLookup=char;scriptLookupSource='all';scriptLookupLimit=24;
 setScriptTab('dictionary');
}
function scriptDictionaryView(){
 return `<section class="card script-dictionary">
  <div class="script-dict-filter">
   <input id="scriptDictionaryQuery" type="search" aria-label="输入要查的汉字" placeholder="查单字，支持简繁体" maxlength="16" value="${esc(scriptLookup)}" oninput="scriptLookupUpdate(this)">
   <select aria-label="按字帖筛选" onchange="scriptLookupFilter(this.value)">
    <option value="all">全部字帖</option>${Object.entries(scriptScans).filter(([,scan])=>scan.chars).map(([model,scan])=>`<option value="${model}" ${model===scriptLookupSource?'selected':''}>${esc(scan.title)}</option>`).join('')}
   </select>
  </div>
  <div class="actions script-dict-shortcuts" aria-label="常练字">${['之','永','春','秋','和'].map(char=>`<button type="button" onclick="openScriptLookup('${char}')">${char}</button>`).join('')}</div>
  <div id="scriptDictionaryResults">${scriptDictionaryResults()}</div>
 </section>`;
}

function calligraphyStudioView(){
 return `<div class="pagehead"><h1>书法练习室</h1>${scriptEditable()?'<div class="actions"><button class="primary" onclick="comparisonForm(\'\',\'\',\'\',true)">＋ 三联练习</button><button onclick="comparisonForm()">上传单张作品</button></div>':''}</div>
 <div class="actions script-tabs" role="group" aria-label="书法练习室">
  <button type="button" class="${scriptTab==='home'?'primary':''}" aria-pressed="${scriptTab==='home'}" onclick="setScriptTab('home')">练习首页</button>
  <button type="button" class="${scriptTab==='models'?'primary':''}" aria-pressed="${scriptTab==='models'}" onclick="setScriptTab('models')">行书字帖</button>
  <button type="button" class="${scriptTab==='dictionary'?'primary':''}" aria-pressed="${scriptTab==='dictionary'}" onclick="setScriptTab('dictionary')">行书字典</button>
  <button type="button" class="${scriptTab==='works'?'primary':''}" aria-pressed="${scriptTab==='works'}" onclick="setScriptTab('works')">我的作品</button>
 </div>${scriptTab==='home'?scriptHomeView():scriptTab==='models'?scriptModelView():scriptTab==='dictionary'?scriptDictionaryView():scriptWorksView()}`;
}
const scriptStyle=document.createElement('style');
scriptStyle.textContent=`
.script-tabs{margin-bottom:16px}.script-catalog{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.script-catalog button{text-align:left;min-width:0;overflow-wrap:anywhere}.script-catalog small{display:block;margin-top:3px;opacity:.8}
.script-reader{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:24px;padding-top:20px;align-items:start}
.script-reader figure{margin:0;min-width:0}.script-reader img{display:block;width:100%;max-height:64dvh;object-fit:contain;background:#242321;border-radius:10px}
.script-reader .script-glyph img{height:clamp(220px,40vh,390px);background:var(--bg)}.script-sample-selector button{min-width:38px;min-height:40px;font-size:16px;padding:6px 10px}
.script-reader figcaption{font-size:11px;color:var(--muted);margin-top:8px;overflow-wrap:anywhere}
.script-reader-controls{display:flex;align-items:center;flex-wrap:wrap;gap:8px 18px;margin-top:12px}.script-reader-controls .script-pages{margin:0}.script-choices{margin-top:10px}.script-choices .script-pages{margin:0}.script-choices .script-sample-selector{max-height:170px;overflow:auto;scrollbar-width:thin;align-content:start;padding:2px 6px 4px 2px}.script-album-pages select{width:auto;max-width:100%;margin:0}.script-position{margin:8px 0 0;font-size:12px}.script-reader-tools h2{margin-top:0}.script-reader-tools p{margin:0 0 12px}.script-pages{margin:14px 0}
.script-home{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:22px;align-items:start}.script-home h2,.script-recent h2{margin:0}.script-home p{white-space:pre-wrap;overflow-wrap:anywhere}.script-home-title{font-size:20px;font-weight:650;margin:8px 0}.script-home-stats{display:flex;gap:24px}.script-home-stats div{display:grid;gap:2px}.script-home-stats strong{font-size:23px;font-variant-numeric:tabular-nums}.script-home-stats span,.script-recent small{color:var(--muted);font-size:12px}.script-recent>button{display:flex;width:100%;justify-content:space-between;align-items:baseline;text-align:left;gap:12px;margin-top:8px}.script-recent>button strong{overflow-wrap:anywhere}
@media(max-width:620px){.script-home{grid-template-columns:minmax(0,1fr);gap:14px}.script-recent>button{flex-wrap:wrap;gap:3px 12px}}
.script-dict-filter{display:grid;grid-template-columns:minmax(0,1fr) minmax(10rem,auto);gap:10px}.script-dict-filter :is(input,select){margin:0;width:100%;min-width:0}.script-dict-shortcuts{margin:10px 0}
.script-dict-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(185px,100%),1fr));gap:12px}.script-dict-entry{border:1px solid var(--line);border-radius:12px;padding:10px;display:grid;align-content:start;gap:8px;min-width:0}
.script-dict-image{display:grid;place-items:center;aspect-ratio:1;background:var(--bg);border-radius:8px;overflow:hidden}.script-dict-image img{height:88%;width:88%;object-fit:contain}.script-dict-label{display:grid;gap:2px;overflow-wrap:anywhere}.script-dict-label span,.script-dict-entry details{font-size:12px;color:var(--muted)}.script-dict-entry .actions{flex-wrap:wrap}.script-dict-more{margin-top:12px}
@media(max-width:520px){.script-dict-filter{grid-template-columns:1fr}.script-dict-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.script-dict-entry .actions button{padding:5px}}
.script-three-up,.script-stage-fields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.script-three-up figure{min-width:0;margin:0}.script-three-up figcaption{font-weight:600;margin-bottom:6px}.script-three-up .comparison-image{min-height:130px}.script-three-up img{display:block;max-width:100%;max-height:400px;object-fit:contain;margin:auto}.script-stage-fields fieldset{min-width:0;padding:10px;border:1px solid var(--line);border-radius:10px}.script-stage-fields input{min-width:0;width:100%}.script-series-reference{margin-top:14px}
@media(max-width:680px){.script-three-up,.script-stage-fields{grid-template-columns:minmax(0,1fr)}}
.script-method li{margin:7px 0}.script-caption{margin:0 0 10px}.comparison-board.script-work-only{grid-template-columns:minmax(0,1fr)}
@media(max-width:640px){.script-reader{grid-template-columns:minmax(0,1fr);gap:15px}.script-catalog{grid-template-columns:repeat(2,minmax(0,1fr))}.script-reader img{max-height:53dvh}}
`;
document.head?.append(scriptStyle);
function scriptWorksView(){
 const current=currentComparison(),editable=scriptEditable();
 const active=db.studio.comparisons.filter(item=>!item.archived);
 const archived=db.studio.comparisons.filter(item=>item.archived);
 const archive=editable&&archived.length?`<details class="card"><summary>已归档作品（${archived.length}）</summary>
  ${archived.slice().reverse().map(item=>`<div class="row"><b>${esc(item.title)}</b><button type="button" onclick="restoreStudioItem('comparison','${item.id}')">恢复</button></div>`).join('')}
 </details>`:'';
 if(!current||current.archived)return '<section class="card empty"><h2>还没有作品</h2><p>可以单独上传作品照片，也可以选一页字帖一起对照。</p></section>'+archive;
 const model=Object.hasOwn(scriptModels,current.modelId)?scriptModels[current.modelId]:null;
 const hasReference=Boolean(model||current.referenceId);
 const overlay=hasReference&&!current.stages&&comparisonMode==='overlay';
 const scale=`style="transform:scale(${comparisonZoom/100})"`;
 const localImage=(id,label)=>id&&db.materials.some(material=>material.id===id)
  ?`<img data-studio-image="${esc(id)}" alt="${label}" ${scale}>`
  :`<p class="empty">${label}暂无图片</p>`;
 const reference=model?`<img src="${scriptAsset(current.sampleId)}" alt="${esc(model.title)}节选" ${scale}>`:localImage(current.referenceId,'参考字帖');
 const referenceFigure=hasReference?`<figure><figcaption>${model?esc(scriptSampleTitle(current.modelId,current.sampleId)):'参考字帖'}</figcaption>
  <div class="comparison-image">${reference}</div>${model?`<small>${scriptCredit(current.modelId,current.sampleId)}</small>`:''}</figure>`:'';
 const trilogy=current.stages?`<div class="script-three-up">${scriptStages.map(([key,label])=>`<figure>
  <figcaption>${label}</figcaption><div class="comparison-image">${localImage(current.stages[key],label)}</div>
 </figure>`).join('')}</div>`:'';
 return `<section class="card">
  <div class="studio-toolbar"><label>当前作品<select aria-label="当前作品" onchange="selectComparison(this.value)">
   ${active.slice().reverse().map(item=>`<option value="${item.id}" ${item.id===current.id?'selected':''}>${esc(item.title)} · ${item.date}</option>`).join('')}
  </select></label><span class="tag">${esc(current.style)}</span>${current.stages?'<span class="tag">三联练习</span>':current.practice?`<span class="tag">${esc(current.practice)}</span>`:''}
  ${editable?`<button type="button" onclick="comparisonForm('${current.id}')">编辑</button><button type="button" onclick="archiveStudioItem('comparison','${current.id}')">归档</button>`:''}</div>
  <div class="studio-toolbar comparison-tools">
   ${hasReference&&!current.stages?`<button class="${overlay?'':'primary'}" onclick="comparisonMode='side';render()">并排对照</button><button class="${overlay?'primary':''}" onclick="comparisonMode='overlay';render()">叠图对照</button>`:''}
   <label>缩放 <input aria-label="对照缩放" type="range" min="100" max="250" step="10" value="${comparisonZoom}" oninput="setComparisonZoom(this.value)"></label>
   ${overlay?`<label>作品透明度 <input aria-label="作品透明度" type="range" min="0" max="100" value="${comparisonOpacity}" oninput="setComparisonOpacity(this.value)"></label>`:''}</div>
  ${trilogy?`${trilogy}${hasReference?`<details class="script-series-reference"><summary>查看参考字帖</summary><div class="comparison-board script-work-only">${referenceFigure}</div></details>`:''}`:`
  <div class="comparison-board ${hasReference?(overlay?'overlay':''):'script-work-only'}">${referenceFigure}
   <figure class="work-image"><figcaption>我的作品</figcaption><div class="comparison-image" style="${overlay?'opacity:'+comparisonOpacity/100:''}">${localImage(current.workId,'我的作品')}</div></figure>
  </div>`}
  ${current.note?`<p class="practice-note">${esc(current.note)}</p>`:''}
  ${overlay?'<small class="muted">叠图按图片外框对齐，适合拍摄角度接近的图片。</small>':''}
 </section>${archive}`;
}
function selectComparison(id){scriptTab='works';releaseStudioImages();comparisonId=id;comparisonZoom=100;comparisonOpacity=50;render()}
function setComparisonZoom(value){comparisonZoom=Math.max(100,Math.min(250,Number(value)));document.querySelectorAll('.comparison-image img').forEach(img=>img.style.transform=`scale(${comparisonZoom/100})`)}
function setComparisonOpacity(value){comparisonOpacity=Math.max(0,Math.min(100,Number(value)));const node=$('.work-image .comparison-image');if(node)node.style.opacity=comparisonOpacity/100}
function imageChoices(selected){return '<option value="">选择已有图片，或下方上传</option>'+db.materials.filter(m=>recordTrack(m)==='calligraphy'&&m.fileId&&/^image\/(jpeg|png|webp|gif)$/.test(m.mime||'')).map(m=>`<option value="${m.id}" ${m.id===selected?'selected':''}>${esc(m.title)}</option>`).join('')}
async function stageStudioImage(file,existing,title,ownerOnly){
 if(!file?.size){
  if(existing&&db.materials.some(material=>material.id===existing&&recordTrack(material)==='calligraphy'))return {id:existing};
  throw Error('请上传或选择一张习作图。');
 }
 const staged=studioStagedImages.get(file);
 if(staged?.ownerOnly===ownerOnly)return staged;
 if(file.size>50*1024*1024)throw Error('单张图片不能超过50MB。');
 let mime=file.type;
 if(!/^image\/(jpeg|png|webp|gif)$/.test(mime)){
  mime=({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif'})[(file.name||'').split('.').pop().toLowerCase()];
  if(!mime)throw Error('请使用 JPG、PNG、WebP 或 GIF 图片。');
 }
 const fileId=uid(),id=uid();
 await fileOp('put',fileId,file);
 const material={id,ownerOnly,trackId:'calligraphy',title,subject:'习作与字帖',tags:'临帖对照',fileId,fileName:file.name||'calligraphy-image',mime,size:file.size,current:0,total:0,unit:'张',status:'已完成',created:today(),note:''};
 studioStagedImages.set(file,material);
 return material;
}
function comparisonForm(id='',model='',sample='',threeStage=false){
 if(!scriptEditable()||model&&!scriptImageOK(model,sample))return;
 const old=db.studio.comparisons.find(item=>item.id===id);
 if(id&&!old)return;
 const c=old||{id:uid(),title:model?scriptSampleTitle(model,sample)+' · 对临':'',style:'行书',date:today(),referenceId:'',workId:'',note:'',sessionId:uid(),modelId:model,sampleId:sample,practice:model?'对临':'自写',ownerOnly:true};
 const session=db.sessions.find(item=>item.id===c.sessionId),series=old?Boolean(old.stages):threeStage;
 const selectedSample=c.sampleId||'';
 const sampleOptions=Object.entries(scriptScans).map(([key,scan])=>`<optgroup label="${esc(scan.title)}">${scriptSamples(key).map(([image,label])=>`<option value="${key}:${image}" ${image===selectedSample?'selected':''}>${esc(label)}</option>`).join('')}</optgroup>`).join('');
 const accept='image/jpeg,image/png,image/webp,image/gif';
 show(`<h2>${series?(id?'编辑三联练习':'新建三联练习'):(id?'编辑作品':'上传书法作品')}</h2><form id="comparisonForm">
  <label>作品名称<input name="title" required maxlength="120" value="${esc(c.title)}" placeholder="比如：兰亭序节选 / 今日自写"></label>
  <div class="formgrid">${series?'':`<label>练习方式<select name="practice">${opts(scriptPractice,c.practice||(c.referenceId?'对临':'自写'))}</select></label>`}
   <label>书体<select name="style">${opts(calligraphyStyles,c.style)}</select></label>
   <label>日期<input name="date" type="date" required max="${today()}" value="${esc(c.date)}"></label></div>

  ${series?scriptStageFields(c.stages,accept)+ '<small class="muted">可以先传一张，其他阶段以后在「我的作品 → 编辑」补上。</small>':`
  <label>作品照片<input name="workUpload" type="file" accept="${accept}"></label>
  <details ${c.workId?'open':''}><summary>从已有资料选照片</summary><label>已有习作<select name="workId">${imageChoices(c.workId)}</select></label></details>`}
  <label>馆藏字帖（可选）<select name="modelSample"><option value="">不选馆藏字帖</option>${sampleOptions}</select></label>
  <details ${c.referenceId?'open':''}><summary>使用自己的字帖照片</summary><label>已有参考图<select name="referenceId">${imageChoices(c.referenceId)}</select></label><label>上传参考图<input name="referenceUpload" type="file" accept="${accept}"></label></details>
  <label>练习分钟<input name="minutes" type="number" min="0" max="720" value="${session?.minutes||0}" required></label>
  <small class="muted">只存照片时填 0。填写实际分钟才计入练习记录。</small>
  <label>这次观察与下次改进<textarea rows="4" name="note" maxlength="2000" placeholder="哪一笔写顺了？下次只改一个什么地方？">${esc(c.note)}</textarea></label>
  <p id="studioSaveError" class="practice-error" role="status"></p><button id="studioSaveButton" class="primary">保存作品</button></form>`);
 $('#comparisonForm').onsubmit=async event=>{
  event.preventDefault();
  if(studioSaving||!scriptEditable())return;
  const f=new FormData(event.target);
  const title=String(f.get('title')||'').trim(),minutes=Number(f.get('minutes')),date=f.get('date'),style=f.get('style'),practice=f.get('practice')||'对临';
  const [modelId='',sampleId='']=String(f.get('modelSample')||'').split(':');
  if(!title||date>today()||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isInteger(minutes)||minutes<0||minutes>720||!calligraphyStyles.includes(style)||!scriptPractice.includes(practice)||modelId&&!scriptImageOK(modelId,sampleId))return toast('请检查作品名称、日期及练习信息。');
  if(!id&&db.studio.comparisons.length>=1000)return toast('作品最多保存 1000 份。');
  const button=$('#studioSaveButton'),status=$('#studioSaveError');
  studioSaving=true;button.disabled=true;
  let rollback;
  try{
   const ownerOnly=c.ownerOnly===true;
   let work;
   const stages={},stageMaterials=[];
   if(series){
    for(const [key,label] of scriptStages){
     const upload=f.get(key+'Upload'),existing=c.stages?.[key];
     if(!upload?.size&&!existing)continue;
     status.textContent='正在保存'+label+'照片…';
     const material=await stageStudioImage(upload,existing,title+' · '+label,ownerOnly);
     stages[key]=material.id;stageMaterials.push(material);
    }
    work=stageMaterials[0];
    if(!work)throw Error('至少上传一张练习照片。');
   }else work=await stageStudioImage(f.get('workUpload'),f.get('workId'),title+' · 习作',ownerOnly);
   const referenceUpload=f.get('referenceUpload'),referenceId=f.get('referenceId');
   const reference=!modelId&&(referenceUpload?.size||referenceId)?await stageStudioImage(referenceUpload,referenceId,title+' · 参考',ownerOnly):null;
   const previous={materials:db.materials,sessions:db.sessions,comparisons:db.studio.comparisons};
   rollback=()=>{db.materials=previous.materials;db.sessions=previous.sessions;db.studio.comparisons=previous.comparisons};
   db.materials=previous.materials.slice();db.sessions=previous.sessions.slice();
   for(const material of [work,reference,...stageMaterials])if(material?.fileId&&!db.materials.some(item=>item.id===material.id))db.materials.push(material);
   const next={...c,...(series?{stages}:{}),title,date,style,practice,modelId,sampleId,referenceId:reference?.id||'',workId:work.id,note:String(f.get('note')||'').trim(),archived:false};
   db.studio.comparisons=old?previous.comparisons.map(item=>item.id===c.id?next:item):[...previous.comparisons,next];
   if(minutes)upsertPracticeSession({id:c.sessionId,date,trackId:'calligraphy',subject:style,minutes,note:next.note,studio:{kind:'calligraphy',comparisonId:c.id}});
   else db.sessions=db.sessions.filter(item=>item.id!==c.sessionId);
   status.textContent='正在保存练习记录…';
   if(!await save())throw Error('作品尚未保存，请保留页面并重试。');
   rollback=null;scriptTab='works';comparisonId=c.id;closeModal();render();
  }catch(error){rollback?.();status.textContent=error.message}
  finally{studioSaving=false;button.disabled=false}
 };
}
function fitnessExerciseRow(e={id:uid(),name:'',sets:3,reps:'8～12',weight:null,rest:90}){return `<div class="fitness-exercise-row"><input name="exerciseId" type="hidden" value="${e.id}"><label>动作<input name="exerciseName" required maxlength="80" value="${esc(e.name)}"></label><label>组数<input name="exerciseSets" type="number" min="1" max="20" required value="${e.sets}"></label><label>次数 / 时长<input name="exerciseReps" maxlength="40" required value="${esc(e.reps)}"></label><label>重量 kg<input name="exerciseWeight" type="number" min="0" max="1000" step="0.25" value="${e.weight??''}" placeholder="自重可留空"></label><label>休息秒<input name="exerciseRest" type="number" min="0" max="600" required value="${e.rest}"></label><button type="button" class="exercise-remove" aria-label="移除动作" onclick="this.closest('.fitness-exercise-row').remove()">×</button><label class="exercise-cue">动作要点<textarea name="exerciseCue" maxlength="600">${esc(e.cue||'')}</textarea></label></div>`}
function addFitnessExercise(){if(document.querySelectorAll('#fitnessExerciseRows .fitness-exercise-row').length>=30)return toast('每个计划最多30个动作。');$('#fitnessExerciseRows').insertAdjacentHTML('beforeend',fitnessExerciseRow())}
function parseFitnessExercises(f){const names=f.getAll('exerciseName'),ids=f.getAll('exerciseId'),sets=f.getAll('exerciseSets'),reps=f.getAll('exerciseReps'),weights=f.getAll('exerciseWeight'),rests=f.getAll('exerciseRest'),cues=f.getAll('exerciseCue');return names.map((name,i)=>({id:ids[i]||uid(),name:String(name).trim(),sets:Number(sets[i]),reps:String(reps[i]).trim(),weight:weights[i]===''?null:Number(weights[i]),rest:Number(rests[i]),cue:String(cues[i]||'').trim()}))}
function validFitnessExercise(e){return e&&(e.cue===undefined||typeof e.cue==='string'&&e.cue.length<=600)&&typeof e.name==='string'&&e.name.trim().length>0&&e.name.length<=80&&Number.isInteger(e.sets)&&e.sets>=1&&e.sets<=20&&typeof e.reps==='string'&&e.reps.trim().length>0&&e.reps.length<=40&&(e.weight===null||Number.isFinite(e.weight)&&e.weight>=0&&e.weight<=1000)&&Number.isInteger(e.rest)&&e.rest>=0&&e.rest<=600}
function fitnessPlanForm(id){const p=db.studio.plans.find(p=>p.id===id)||{id:uid(),title:'',note:'',exercises:[]};const formExercises=p.weekSchedule?fitnessDayExercises(p):p.exercises;show(`<h2>${p.weekSchedule?'编辑 '+esc(fitnessScheduleDay(p).label):(id?'编辑':'新建')+'训练计划'}</h2><form id="fitnessPlanForm"><label>计划名称<input name="title" maxlength="120" required value="${esc(p.title)}" placeholder="例如：上肢 A / 跑步与拉伸"></label><div id="fitnessExerciseRows">${formExercises.length?formExercises.map(fitnessExerciseRow).join(''):fitnessExerciseRow()}</div><button type="button" onclick="addFitnessExercise()">＋ 添加动作</button><label>计划备注<textarea name="note" maxlength="2000">${esc(p.note)}</textarea></label><p id="fitnessPlanError" class="practice-error"></p><button class="primary">保存计划</button></form>`);$('#fitnessPlanForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),title=String(f.get('title')).trim(),exercises=parseFitnessExercises(f);if(!title||!exercises.length||exercises.length>30||!exercises.every(validFitnessExercise))return $('#fitnessPlanError').textContent='请填写动作名称、组数、次数，并检查重量和休息时间。';if(!id&&db.studio.plans.length>=100)return toast('训练计划最多100份。');if(id&&db.studio.workoutDrafts[fitnessDraftKey(p)]){if(!confirm('更新计划会重置本次未保存的训练填写，继续？'))return;flushStudioDraft();delete db.studio.workoutDrafts[fitnessDraftKey(p)]}if(p.weekSchedule){const day=fitnessScheduleDay(p),previous=new Set(day.exerciseIds);p.exercises=p.exercises.filter(e=>!previous.has(e.id)).concat(exercises);day.exerciseIds=exercises.map(e=>e.id);Object.assign(p,{title,note:String(f.get('note')).trim(),archived:false})}else Object.assign(p,{title,note:String(f.get('note')).trim(),exercises,archived:false});if(!db.studio.plans.some(x=>x.id===p.id))db.studio.plans.push(p);fitnessPlanId=p.id;if(await save()){closeModal();render()}}}
function getWorkoutDraft(plan){const old=db.studio.workoutDrafts[fitnessDraftKey(plan)];if(old)return old;return {exercises:fitnessDayExercises(plan).map(e=>({id:e.id,name:e.name,rest:e.rest,sets:Array.from({length:e.sets},()=>({done:false,reps:e.reps,weight:e.weight}))})),note:''}}
function fitnessExerciseHistory(){
 const byId=new Map(),byName=new Map();
 const nameKey=name=>name.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
 const date=today();
 const sessions=db.sessions.filter(session=>session.studio?.kind==='fitness'&&session.date<=date)
  .map((session,index)=>({session,index})).sort((a,b)=>b.session.date.localeCompare(a.session.date)||b.index-a.index);
 for(const {session} of sessions){
  const grouped=new Map();
  for(const exercise of session.studio.exercises){
   const sets=exercise.sets.filter(set=>set.done&&validWorkoutSet(set));
   if(!sets.length)continue;
   const item={date:session.date,sets};
   const history=byId.get(exercise.id)||[];
   if(history.length<8){history.push(item);byId.set(exercise.id,history)}
   const key=nameKey(exercise.name);
   if(!grouped.has(key))grouped.set(key,item);
  }
  for(const [key,item] of grouped){
   const history=byName.get(key)||[];
   if(history.length<8){history.push(item);byName.set(key,history)}
  }
 }
 return exercise=>{
  const nameHistory=byName.get(nameKey(exercise.name));
  return nameHistory?.length?nameHistory:byId.get(exercise.id)||[];
 };
}
function fitnessPreviousSets(history){
 if(!history.length)return '';
 const summarize=sets=>sets.map(set=>`${set.weight===null?'自重':set.weight+' kg'} × ${esc(set.reps)}`).join(' · ');
 const [latest]=history;
 return `<details class="fitness-set-history"><summary><strong>上次训练</strong> <time datetime="${latest.date}">${latest.date}</time> · ${latest.sets.length} 组 <span>${summarize(latest.sets)}</span></summary>
  <ul>${history.map(item=>`<li><time datetime="${item.date}">${item.date}</time> · ${item.sets.length} 组 <span>${summarize(item.sets)}</span></li>`).join('')}</ul></details>`;
}
function fitnessStudioView(){const plan=currentFitnessPlan(),draft=plan?getWorkoutDraft(plan):null,previous=plan?fitnessExerciseHistory():null;return `<div class="pagehead"><div><h1>训练计划</h1></div><button class="primary" onclick="fitnessPlanForm()">＋ 新建计划</button></div>${plan?`<section class="card"><div class="studio-toolbar"><label>当前计划<select aria-label="当前训练计划" onchange="selectFitnessPlan(this.value)">${db.studio.plans.filter(p=>!p.archived&&!p.retired&&(!p.programId||p.programId!==db.studio.program?.id||p.phase<=db.studio.program.phase)).map(p=>`<option value="${p.id}" ${p.id===plan.id?'selected':''}>${esc(p.title)}</option>`).join('')}</select></label><button onclick="fitnessPlanForm('${plan.id}')">${plan.weekSchedule?'编辑当天':'编辑计划'}</button><button onclick="archiveStudioItem('plan','${plan.id}')">归档</button></div>${fitnessWeekPanel(plan)}${plan.note?(plan.programId||plan.weekSchedule?`<details><summary>${plan.weekSchedule?'整周说明':'本日说明'}</summary><p class="practice-note">${esc(plan.note)}</p></details>`:`<p class="practice-note">${esc(plan.note)}</p>`):''}<div class="workout-timerbar"><div class="actions"><b class="practice-clock" id="practiceClock">${practiceClock(practiceElapsed())}</b><button id="practiceTimerToggle" onclick="togglePracticeTimer()">${practiceTimer?'暂停计时':'开始计时'}</button></div><div class="actions"><span id="restClock">${restTimer?'休息 '+practiceClock(restRemaining):'组间休息'}</span><button id="restCancel" onclick="stopRestTimer()" ${restTimer?'':'hidden'}>结束休息</button></div></div>${draft.exercises.map((e,i)=>`<article class="workout-exercise"><div class="practice-section-title"><h2>${esc(e.name)}</h2><button onclick="startRestTimer(${e.rest})">休息 ${e.rest} 秒</button></div>${fitnessPreviousSets(previous(e))}${plan.exercises.find(x=>x.id===e.id)?.cue?`<p class="practice-note workout-cue">${esc(plan.exercises.find(x=>x.id===e.id).cue)}</p>`:''}<div class="workout-set-head"><span>完成</span><span>组</span><span>次数 / 时长</span><span>重量 kg</span></div>${e.sets.map((s,j)=>`<div class="workout-set"><input type="checkbox" aria-label="${esc(e.name)} 第${j+1}组完成" ${s.done?'checked':''} onchange="updateWorkoutSet(${i},${j},'done',this.checked)"><span>${j+1}</span><input aria-label="${esc(e.name)} 第${j+1}组次数" maxlength="40" value="${esc(s.reps)}" oninput="updateWorkoutSet(${i},${j},'reps',this.value)"><input aria-label="${esc(e.name)} 第${j+1}组重量" type="number" min="0" max="1000" step="0.25" placeholder="自重" value="${s.weight??''}" oninput="updateWorkoutSet(${i},${j},'weight',this.value)"></div>`).join('')}</article>`).join('')}<label>本次训练备注<textarea aria-label="本次训练备注" maxlength="2000" oninput="updateWorkoutNote(this.value)">${esc(draft.note)}</textarea></label><div class="actions"><button class="primary" onclick="workoutLogForm()">保存本次训练</button><button onclick="resetWorkoutDraft()">清空本次填写</button></div></section>`:'<section class="card empty"><h2>先添加你自己的训练计划</h2><p>记录动作、组数、次数、重量和组间休息。练完后逐组确认，保存真实完成的训练。</p></section>'}<section class="card"><h2>最近训练</h2>${db.sessions.filter(s=>s.studio?.kind==='fitness').slice(-10).reverse().map(s=>`<article class="practice-history-entry"><div class="actions" style="justify-content:space-between"><b>${esc(s.studio.title)}</b><small>${s.date} · ${s.minutes} 分钟</small></div>${s.studio.exercises.map(e=>`<p><b>${esc(e.name)}</b> ${e.sets.filter(s=>s.done).map(s=>`${esc(s.reps)}${s.weight===null?' · 自重':' × '+s.weight+'kg'}`).join('；')}</p>`).join('')}${s.note?`<p class="practice-note">${esc(s.note)}</p>`:''}<button onclick="sessionForm(${db.sessions.indexOf(s)})">修改时间 / 备注</button></article>`).join('')||'<p class="empty">暂无训练记录</p>'}</section><details class="card"><summary>已归档计划</summary>${db.studio.plans.filter(p=>p.archived&&!p.mergedInto&&!p.retired).map(p=>`<div class="row"><b>${esc(p.title)}</b><button onclick="restoreStudioItem('plan','${p.id}')">恢复</button></div>`).join('')||'<p class="muted">暂无</p>'}</details>`}
function selectFitnessPlan(id){const selected=db.studio.plans.find(p=>p.id===id);if(selected?.programId===db.studio.program?.id&&selected.phase>db.studio.program.phase)return toast('先完成当前阶段的达标检查。');flushStudioDraft();fitnessPlanId=id;fitnessWeekDay=0;resetPracticeTimer();stopRestTimer();render()}
function updateWorkoutSet(i,j,key,value){const plan=currentFitnessPlan();if(!plan)return;const draft=db.studio.workoutDrafts[fitnessDraftKey(plan)]??=getWorkoutDraft(plan),set=draft.exercises[i]?.sets[j];if(!set)return;set[key]=key==='weight'?(value===''?null:Number(value)):value;queueStudioDraft()}
function updateWorkoutNote(value){const p=currentFitnessPlan();if(!p)return;const draft=db.studio.workoutDrafts[fitnessDraftKey(p)]??=getWorkoutDraft(p);draft.note=value;queueStudioDraft()}
function queueStudioDraft(){clearTimeout(studioDraftTimer);studioDraftTimer=setTimeout(()=>{studioDraftTimer=null;save()},350)}
function flushStudioDraft(){if(studioDraftTimer){clearTimeout(studioDraftTimer);studioDraftTimer=null;save()}}
function resetWorkoutDraft(){const p=currentFitnessPlan();if(!p||!confirm('清空本次填写？已经保存的历史训练保留。'))return;delete db.studio.workoutDrafts[fitnessDraftKey(p)];resetPracticeTimer();stopRestTimer();save();render()}
function workoutLogForm(){const plan=currentFitnessPlan();if(!plan)return;flushStudioDraft();stopPracticeTimer();const draft=JSON.parse(JSON.stringify(getWorkoutDraft(plan))),exercises=draft.exercises.map(e=>({...e,sets:e.sets.filter(s=>s.done)})).filter(e=>e.sets.length);if(!exercises.length)return toast('先勾选实际完成的组，再保存训练。');if(!exercises.every(e=>e.sets.every(validWorkoutSet)))return toast('请检查完成组的次数和重量。');const sessionId=uid(),seconds=practiceElapsed();show(`<h2>保存本次训练</h2><form id="workoutLogForm"><p>${esc(plan.title)} · 已完成 ${exercises.reduce((n,e)=>n+e.sets.length,0)} 组</p><label>实际训练分钟<input name="minutes" type="number" min="1" max="720" value="${seconds?Math.max(1,Math.round(seconds/60)):30}" required></label><label>备注<textarea name="note" maxlength="2000">${esc(draft.note)}</textarea></label><button class="primary">保存训练</button></form>`);$('#workoutLogForm').onsubmit=async e=>{e.preventDefault();if(studioSaving)return;const f=new FormData(e.target),minutes=+f.get('minutes');if(!validPracticeMinutes(minutes))return;studioSaving=true;try{upsertPracticeSession({id:sessionId,date:today(),trackId:'fitness',subject:'训练',minutes,note:String(f.get('note')).trim(),studio:{kind:'fitness',planId:plan.id,title:plan.title+(plan.weekSchedule?' · '+fitnessScheduleDay(plan).label:''),exercises}});if(await save()){delete db.studio.workoutDrafts[fitnessDraftKey(plan)];await save();resetPracticeTimer();stopRestTimer();closeModal();render()}}finally{studioSaving=false}}}
function validWorkoutSet(s){return s&&typeof s.done==='boolean'&&typeof s.reps==='string'&&s.reps.length<=40&&(!s.done||s.reps.trim().length>0)&&(s.weight===null||Number.isFinite(s.weight)&&s.weight>=0&&s.weight<=1000)}
function startRestTimer(seconds){stopRestTimer();if(!Number.isInteger(seconds)||seconds<=0||seconds>600)return;restRemaining=seconds;restEnd=performance.now()+seconds*1000;restTimer=setInterval(()=>{restRemaining=Math.max(0,Math.ceil((restEnd-performance.now())/1000));updateRestClock();if(!restRemaining){clearInterval(restTimer);restTimer=null;const node=$('#restClock');if(node)node.textContent='休息结束';const button=$('#restCancel');if(button)button.hidden=true}},250);updateRestClock()}
function updateRestClock(){const node=$('#restClock');if(node)node.textContent=restTimer?'休息 '+practiceClock(restRemaining):'组间休息';const b=$('#restCancel');if(b)b.hidden=!restTimer}
function stopRestTimer(){clearInterval(restTimer);restTimer=null;restRemaining=0;updateRestClock()}
async function archiveStudioItem(kind,id){if(!confirm('归档后可恢复，历史记录和附件会保留。继续？'))return;const item=(kind==='comparison'?db.studio.comparisons:db.studio.plans).find(x=>x.id===id);if(!item)return;item.archived=true;if(kind==='comparison')comparisonId=null;else{fitnessPlanId=null;stopRestTimer();resetPracticeTimer()}if(await save())render()}
async function restoreStudioItem(kind,id){const item=(kind==='comparison'?db.studio.comparisons:db.studio.plans).find(x=>x.id===id);if(item){item.archived=false;if(await save())render()}}
function validScriptStages(stages,workId){
 if(!stages||typeof stages!=='object'||Array.isArray(stages))return false;
 const entries=Object.entries(stages);
 return entries.some(([,id])=>id===workId)&&entries.every(([key,id])=>scriptStages.some(([name])=>name===key)&&typeof id==='string'&&/^[A-Za-z0-9-]{1,100}$/.test(id));
}
const studioValidationBefore=validData;
validData=function(d){if(!studioValidationBefore(d))return false;const id=x=>typeof x==='string'&&/^[A-Za-z0-9-]{1,100}$/.test(x),text=(s,n)=>typeof s==='string'&&s.length<=n,array=(a,n)=>Array.isArray(a)&&a.length<=n,unique=a=>new Set(a.map(x=>x.id)).size===a.length;try{if(d.studio!==undefined){const s=d.studio;if(!s||s.version!==1||!array(s.comparisons,1000)||!array(s.plans,100)||!s.workoutDrafts||typeof s.workoutDrafts!=='object'||Array.isArray(s.workoutDrafts)||Object.keys(s.workoutDrafts).length>100)return false;if(!unique(s.comparisons)||!unique(s.plans))return false;if(!s.comparisons.every(c=>c&&id(c.id)&&text(c.title,120)&&calligraphyStyles.includes(c.style)&&/^\d{4}-\d{2}-\d{2}$/.test(c.date)&&(c.referenceId===''||id(c.referenceId))&&(!c.modelId||scriptImageOK(c.modelId,c.sampleId))&&(c.practice===undefined||scriptPractice.includes(c.practice))&&(c.ownerOnly===undefined||typeof c.ownerOnly==='boolean')&&id(c.workId)&&(c.stages===undefined||validScriptStages(c.stages,c.workId))&&id(c.sessionId)&&text(c.note,2000)&&typeof c.archived==='boolean'))return false;if(!s.plans.every(p=>p&&id(p.id)&&text(p.title,120)&&text(p.note,2000)&&typeof p.archived==='boolean'&&array(p.exercises,30)&&p.exercises.length>0&&unique(p.exercises)&&p.exercises.every(e=>id(e.id)&&validFitnessExercise(e))))return false;if(!Object.entries(s.workoutDrafts).every(([key,v])=>id(key)&&v&&text(v.note,2000)&&array(v.exercises,30)&&v.exercises.every(e=>id(e.id)&&text(e.name,80)&&Number.isInteger(e.rest)&&e.rest>=0&&e.rest<=600&&array(e.sets,20)&&e.sets.length>0&&e.sets.every(s=>s&&typeof s.done==='boolean'&&text(s.reps,40)&&(s.weight===null||Number.isFinite(s.weight))))))return false}return d.sessions.every(s=>{const p=s.studio;if(p===undefined)return true;if(!p||!id(s.id))return false;if(p.kind==='calligraphy')return id(p.comparisonId);return p.kind==='fitness'&&id(p.planId)&&text(p.title,120)&&array(p.exercises,30)&&p.exercises.length>0&&p.exercises.every(e=>id(e.id)&&text(e.name,80)&&Number.isInteger(e.rest)&&e.rest>=0&&e.rest<=600&&array(e.sets,20)&&e.sets.length>0&&e.sets.every(x=>validWorkoutSet(x)&&x.done))})}catch(_){return false}};
const importBeforeStudio=importData;
importData=async function(file){flushStudioDraft();stopRestTimer();releaseStudioImages();await importBeforeStudio(file);normalizeStudio();comparisonId=null;fitnessPlanId=null;render()};
window.addEventListener('beforeunload',flushStudioDraft);window.addEventListener('pagehide',()=>{stopRestTimer();releaseStudioImages()});
try{const route=JSON.parse(window.sessionStorage?.getItem('louie-project-route-v1')||'null');if(route&&typeof route.page==='string'&&labels[route.page]){if(route.project&&route.project!=='travel'&&db.personal.tracks.some(t=>t.id===route.project)&&['track','today','library','tracking','teacher',...(projectTools[route.project]||[])].includes(route.page)){setProjectContext(route.project);page=route.page}else if(!route.project&&stableNavItems.includes(route.page)){clearProjectContext();page=route.page}}}catch(_){}
render();window.LouieStudioReady=true;

// Personal program data stays in the private learning record, never in shipped code.
function fitnessProgramPanel(){
 const p=db.studio.program;if(!p||p.retired)return '';const selected=currentFitnessPlan();
 return `<section class="card fitness-program"><div class="studio-toolbar"><div><h2>${esc(p.title)}</h2><span class="tag">阶段 ${p.phase} / 3</span></div><button onclick="fitnessProgressForm()">${p.phase<3?'达标后进阶':'查看进阶标准'}</button></div><p>${esc(p.summary)}</p><div class="fitness-days">${[['push','周一 · 推'],['pull','周三 · 拉'],['legs','周五 · 腿']].map(([day,label])=>{const plan=db.studio.plans.find(x=>x.programId===p.id&&x.phase===p.phase&&x.day===day&&!x.archived);return plan?`<button class="${selected?.id===plan.id?'primary':''}" onclick="chooseFitnessDay('${day}')">${label}</button>`:''}).join('')}</div><details><summary>阶段、饮食与动作说明</summary><p class="practice-note">${esc(p.guide)}</p><p class="practice-note">${esc(p.nutrition)}</p><details><summary>原计划要点与修正</summary><p class="practice-note">${esc(p.corrections)}</p></details><div class="actions">${(p.sources||[]).map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>`).join('')}</div></details></section>`;
}
async function chooseFitnessDay(day){const p=db.studio.program,plan=p&&db.studio.plans.find(x=>x.programId===p.id&&x.phase===p.phase&&x.day===day&&!x.archived);if(!plan)return;flushStudioDraft();selectFitnessPlan(plan.id)}
function fitnessProgressForm(){const p=db.studio.program;if(!p)return;show(`<h2>${p.phase<3?'阶段 '+p.phase+' 达标检查':'阶段 3 加重检查'}</h2><p>达到标准再进阶，不按日历自动升级。</p><form id="fitnessGate"><label class="check"><input type="checkbox" required>本阶段已持续至少两周，且恢复良好</label><label class="check"><input type="checkbox" required>连续两次推日，上斜全部4组均达到10次，动作稳定，仍可再做1–2次</label><label class="check"><input type="checkbox" required>没有关节疼痛，没有靠变形或递减组强凑达标</label>${p.phase<3?'<button class="primary">确认达标，进入下一阶段</button>':'<p>满足以上条件后，再将上斜每侧增加最小重量（例如2–2.5kg）；不同时强行缩短休息。到“编辑计划”填写实际可控重量。</p>'}</form>`);const form=$('#fitnessGate');form.onsubmit=async e=>{e.preventDefault();if(p.phase>=3||!form.reportValidity())return;flushStudioDraft();const before=structuredClone(p);p.history??=[];p.history.push({from:p.phase,to:p.phase+1,date:today()});p.phase++;if(await save()){closeModal();chooseFitnessDay('push')}else{db.studio.program=before;toast('进阶未保存，请重试')}}}
const fitnessViewBeforeProgram=fitnessStudioView;
fitnessStudioView=function(){if(!fitnessPlanId){fitnessPlanId=db.studio.plans.find(x=>x.weekSchedule?.length&&!x.archived)?.id||null}const p=db.studio.program;if(p&&!p.retired&&!fitnessPlanId){fitnessPlanId=db.studio.plans.find(x=>x.programId===p.id&&x.phase===p.phase&&x.day==='push'&&!x.archived)?.id||null}return (currentFitnessPlan()?.weekSchedule?'':fitnessProgramPanel())+fitnessViewBeforeProgram()};
const fitnessValidBeforeProgram=validData;
validData=function(d){if(!fitnessValidBeforeProgram(d))return false;const p=d.studio?.program;if(p===undefined)return true;return p&&p.version===1&&typeof p.id==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(p.id)&&[1,2,3].includes(p.phase)&&['title','summary','guide','nutrition','corrections'].every(k=>typeof p[k]==='string'&&p[k].length<=12000)&&Array.isArray(p.history)&&p.history.length<=100&&p.history.every(h=>[1,2].includes(h.from)&&h.to===h.from+1&&/^\d{4}-\d{2}-\d{2}$/.test(h.date))&&Array.isArray(p.sources)&&p.sources.length<=10&&p.sources.every(x=>typeof x.title==='string'&&x.title.length<=120&&typeof x.url==='string'&&/^https:\/\/(?:acsm\.org|pubmed\.ncbi\.nlm\.nih\.gov|ods\.od\.nih\.gov)\//.test(x.url))};

// Weekly programs stay one plan; each training day has its own recoverable draft.
function fitnessScheduleDay(plan){return plan.weekSchedule?.[fitnessWeekDay]||plan.weekSchedule?.[0]}
function fitnessDraftKey(plan){const day=fitnessScheduleDay(plan);return day?plan.id+'-'+day.id:plan.id}
function fitnessDayExercises(plan){const day=fitnessScheduleDay(plan);return day?day.exerciseIds.map(id=>plan.exercises.find(e=>e.id===id)).filter(Boolean):plan.exercises}
function fitnessWeekPanel(plan){if(!plan.weekSchedule?.length)return '';return '<div class="fitness-days" role="group" aria-label="训练日">'+plan.weekSchedule.map((day,i)=>'<button aria-pressed="'+(i===fitnessWeekDay)+'" class="'+(i===fitnessWeekDay?'primary':'')+'" onclick="selectFitnessWeekDay('+i+')">'+esc(day.label)+'</button>').join('')+'</div>'}
function selectFitnessWeekDay(index){const p=currentFitnessPlan();if(!p?.weekSchedule?.[index]||index===fitnessWeekDay)return;flushStudioDraft();stopPracticeTimer();fitnessWeekDay=index;resetPracticeTimer();stopRestTimer();render()}
const fitnessTrackingView=trackingView;
trackingView=function(){const html=fitnessTrackingView();if(navigationProject!=='fitness')return html;return html.replaceAll('学习记录','练习记录').replaceAll('记录学习','记录练习').replace('时间与进度','练习记录').replaceAll('今日学习','今日练习').replaceAll('累计学习','累计练习').replace(/<section class="card"><h2>近7天学习节奏<\/h2>[\s\S]*?<\/section>/,fitnessTrendView())};
const fitnessSessionForm=sessionForm;
sessionForm=function(...args){const result=fitnessSessionForm(...args);if(navigationProject==='fitness'){const heading=document.querySelector('#modal h2');if(heading)heading.textContent=heading.textContent.replace('记录学习 / 练习','记录练习')}return result};
const fitnessWeekValidBefore=validData;
validData=function(d){return fitnessWeekValidBefore(d)&&(d.studio?.plans||[]).every(p=>p.weekSchedule===undefined||(Array.isArray(p.weekSchedule)&&p.weekSchedule.length===5&&new Set(p.weekSchedule.map(x=>x.id)).size===5&&p.weekSchedule.every(day=>day&&/^[a-z0-9-]{1,30}$/.test(day.id)&&typeof day.label==='string'&&day.label.length<=40&&Array.isArray(day.exerciseIds)&&day.exerciseIds.length>0&&day.exerciseIds.length<=30&&new Set(day.exerciseIds).size===day.exerciseIds.length&&day.exerciseIds.every(id=>p.exercises.some(e=>e.id===id))))) };

let fitnessTrendRange=30;
function setFitnessTrendRange(value){if(![7,30,90].includes(Number(value)))return;fitnessTrendRange=Number(value);render()}
function fitnessTrendData(records,range=30){const dates=Array.from({length:range},(_,i)=>plusDay(i-range+1)),values=dates.map(date=>records.filter(s=>s.date===date).reduce((sum,s)=>sum+(Number(s.minutes)||0),0));return {dates,values,hasRecords:records.some(s=>dates.includes(s.date))}}
function fitnessTrendView(showRecordsLink=false){const records=db.sessions.filter(s=>recordTrack(s)==='fitness'),{dates,values,hasRecords}=fitnessTrendData(records,fitnessTrendRange),buttons=[7,30,90].map(n=>`<button aria-pressed="${fitnessTrendRange===n}" class="${fitnessTrendRange===n?'primary':''}" onclick="setFitnessTrendRange(${n})">${n}天</button>`).join('');let content='<p class="empty">这段时间还没有练习记录，保存训练后会显示趋势。</p>';if(hasRecords){const w=Math.max(640,dates.length*46+78),h=230,left=54,right=24,top=20,bottom=42,max=Math.max(60,Math.ceil(Math.max(...values)/30)*30),x=i=>left+i*(w-left-right)/(values.length-1),y=v=>h-bottom-v/max*(h-top-bottom),ticks=dates.map((_,i)=>i);content=`<div class="fitness-trend-scroll" style="max-width:100%;min-width:0;overflow-x:auto"><svg role="img" aria-label="近${fitnessTrendRange}天每日已记录训练时长，单位分钟" viewBox="0 0 ${w} ${h}" style="display:block;width:100%;min-width:${w}px;height:auto"><title>每日已记录训练时长（分钟）</title>${[0,max/2,max].map(v=>`<line x1="${left}" y1="${y(v)}" x2="${w-right}" y2="${y(v)}" stroke="var(--line,#ddd)"/><text x="${left-12}" y="${y(v)+6}" text-anchor="end" font-size="18" fill="var(--muted,#888)">${v}</text>`).join('')}<polyline points="${values.map((v,i)=>x(i)+','+y(v)).join(' ')}" fill="none" stroke="var(--accent,var(--green,#466b5a))" stroke-width="3" vector-effect="non-scaling-stroke"/>${values.map((v,i)=>v?`<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="var(--accent,var(--green,#466b5a))"><title>${dates[i]}：${v}分钟</title></circle>`:'').join('')}${ticks.map(i=>`<line x1="${x(i)}" y1="${h-bottom}" x2="${x(i)}" y2="${h-bottom+5}" stroke="var(--line,#ddd)"/><text x="${x(i)}" y="${h-10}" text-anchor="middle" font-size="14" fill="var(--muted,#888)">${dates[i].slice(5)}</text>`).join('')}</svg></div>`}return `<section class="card fitness-trend" style="min-width:0;max-width:100%"><div class="studio-toolbar"><h2>训练时长趋势 · 分钟</h2><div class="actions" role="group" aria-label="训练趋势时间范围">${buttons}${showRecordsLink?`<button onclick="go('tracking')">练习记录 ↗</button>`:''}</div></div>${content}</section>`}

// Reuse the same saved-session trend on the fitness overview and records page.
const fitnessOverviewBefore=trackView;
trackView=function(){const html=fitnessOverviewBefore();if(personalTrackId!=='fitness')return html;return html.replace(/<div class="track-actions">[\s\S]*?<\/div>/,section=>section+fitnessTrendView(true))};

const fitnessHistoryStyle=document.createElement('style');
fitnessHistoryStyle.textContent='.fitness-set-history{margin:0 0 12px;font-size:13px;color:var(--muted);line-height:1.65}.fitness-set-history summary{cursor:pointer}.fitness-set-history strong{color:var(--ink)}.fitness-set-history span{overflow-wrap:anywhere}.fitness-set-history ul{padding-inline-start:22px;margin:6px 0 0}';
document.head.append(fitnessHistoryStyle);
