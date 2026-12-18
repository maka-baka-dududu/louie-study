'use strict';
const KEY='louie-study-pages:'+new URL('.',location.href).pathname;
const subjects=['数据结构','计算机组成原理','操作系统','计算机网络','数学二','英语二','政治'];
const chapters=[['数据结构',['复杂度与递归','线性表','栈与队列','串与模式匹配','树与二叉树','图与遍历','查找与散列表','排序']],['计算机组成原理',['计算机系统概述','数据表示与运算','存储系统与Cache','指令系统','CPU与流水线','总线','输入输出系统']],['操作系统',['操作系统概述','进程与线程','同步互斥与信号量','调度与死锁','内存管理','虚拟内存与页面置换','文件系统','设备与I/O']],['计算机网络',['网络体系结构','物理层','数据链路层','网络层与IP','传输层与TCP','应用层']]];
const blank=()=>({version:1,settings:{school:'南京理工大学（可更换）',major:'计算机专硕 · 22408',date:'',budget:240,focus:25},tasks:[],errors:[],mastery:{},sessions:[],mocks:[],attempts:[]});
// Capture the unmodified owner view before extensions normalize the live database.
const compactState=window.LouieGateway&&window.LouieAccessRole==='edit'&&!window.LouiePrivatePage&&
  location.pathname!=='/private-recovery'&&window.LouieLocal?.stateSync===1;
let syncBase=compactState&&window.LouieLocal.data
  ?{revision:window.LouieLocal.revision,text:JSON.stringify(window.LouieLocal.data)}:null;
let lastQueuedState=null;
let db=blank(),storageOK=true;try{if(window.LouiePublicSite&&window.LouiePublished?.data){db=structuredClone(window.LouiePublished.data)}else if(window.LouieLocal?.data){db=window.LouieLocal.data}else if(!window.LouieLocal){const raw=localStorage.getItem(KEY);if(raw)db=JSON.parse(raw)}}catch(e){storageOK=false}
let page='today',filter='全部',timer=null,endAt=0,remaining=0,focusTask=null;
const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const plusDay=n=>{const d=new Date();d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
function save(){try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){storageOK=false;toast('浏览器无法保存，请立即导出备份。')}}
function toast(s){$('#toast').textContent=s;$('#toast').style.display='block';setTimeout(()=>$('#toast').style.display='none',3500)}
const labels={today:'今日学习',knowledge:'专业课',errors:'错题与复习',resources:'考研信息',settings:'目标与备份'};
function go(p){page=labels[p]?p:'today';filter='全部';render()}
function render(){ $('#nav').innerHTML=Object.entries(labels).map(([k,v])=>`<button data-page="${k}" class="${page===k?'active':''}">${v}</button>`).join('');$('#crumb').textContent=labels[page];$('#view').innerHTML=({today:todayView,knowledge:knowledgeView,errors:errorsView,resources:resourcesView,math:mathView,settings:settingsView})[page](); if(!storageOK)$('#view').insertAdjacentHTML('afterbegin','<p class="note warn">本地存储不可用或读取失败。请导出已有数据，勿清理浏览器。</p>');}
const subjectLabel=s=>({'数学二':'数学','英语二':'英语','408':'专业课','408综合':'专业课综合','408复习':'专业课复习'}[s]||s);
const opts=(arr,sel)=>arr.map(x=>`<option value="${esc(x)}" ${x===sel?'selected':''}>${esc(subjectLabel(x))}</option>`).join('');
const due=()=>db.errors.filter(e=>e.due<=today());
function todayView(){const tasks=db.tasks.filter(t=>t.date===today()),done=tasks.filter(t=>t.done).length;const minutes=db.sessions.filter(t=>t.date===today()).reduce((a,t)=>a+t.minutes,0);const days=db.settings.date?Math.ceil((new Date(db.settings.date+'T00:00:00')-new Date(today()+'T00:00:00'))/86400000):null;return `<div class="hero"><div><small>ONE THING AT A TIME / ${today()}</small><h1>少安排一点，真正学会一点。</h1><span>先做一组题，再决定下一段时间补哪里。</span></div><div>${days===null?'<small>考试日期待设置</small>':`<small>距自定考试日期</small><div class="stat">${days>=0?days+' 天':'日期已过'}</div>`}</div></div><div class="grid"><div class="card"><small>今日完成</small><div class="stat">${done}<small> / ${tasks.length}</small></div><small>未完成不自动堆到明天</small></div><div class="card"><small>到期复习</small><div class="stat">${due().length}<small> 条</small></div><button onclick="go('errors')">先复习到期错题 →</button></div><div class="card"><small>今日已记录专注</small><div class="stat">${minutes}<small> 分钟</small></div><small>以完成和复盘为准，不追求时长</small></div></div><div class="two"><section class="card"><div class="actions" style="justify-content:space-between"><h2>今天只抓关键任务</h2><button onclick="taskForm()">＋ 添加任务</button></div>${tasks.length?tasks.map(t=>`<div class="row"><div><label class="check"><input type="checkbox" ${t.done?'checked':''} onchange="toggleTask('${t.id}')"><span class="${t.done?'done':''}">${esc(t.title)}</span></label><small>${esc(subjectLabel(t.subject))} · ${t.minutes} 分钟</small></div><div class="actions"><button onclick="startFocus('${t.id}')">专注</button><button aria-label="删除任务" onclick="removeTask('${t.id}')">×</button></div></div>`).join(''):'<p class="empty">还没有任务。用一键计划开始，再按实际教材调整。</p>'}<div class="actions" style="margin-top:20px"><button class="primary" onclick="plan()">生成今天的限量计划</button><button onclick="carry()">选择补做往日任务</button></div><small>自动计划按可用时间限制总量；最多生成 4 项。已存在今日任务时不会重复添加。</small></section><section><div class="card"><span class="eyebrow">专注 / FOCUS</span><h2 style="margin-top:12px">留出一段不切换的时间</h2><p>计时结束后才记录完整时段。中断可按实际分钟登记。</p><button class="primary" onclick="startFocus()">开始 ${db.settings.focus} 分钟</button><button onclick="logTime()">补记学习</button></div><div class="card"><h2>两分钟收尾</h2><p class="muted">今天做错了什么？只记“为什么错”和“下次怎么判断”。不要抄整页解析。</p><button onclick="errorForm()">记录一条错题</button></div></section></div>`}
function taskForm(){show(`<h2>添加任务</h2><form id="taskForm"><label>任务与完成标准<input name="title" required maxlength="160" placeholder="例：完成链表10题，并重写错题步骤"></label><div class="formgrid"><label>科目<select name="subject">${opts(subjects)}</select></label><label>预计分钟<input type="number" name="minutes" min="5" max="480" value="30" required></label></div><label>日期<input type="date" name="date" value="${today()}" required></label><button class="primary">保存任务</button></form>`);$('#taskForm').onsubmit=e=>{e.preventDefault();const d=new FormData(e.target);db.tasks.push({id:uid(),title:d.get('title').trim(),subject:d.get('subject'),minutes:+d.get('minutes'),date:d.get('date'),done:false});save();closeModal();render()}}
function toggleTask(id){let t=db.tasks.find(x=>x.id===id);t.done=!t.done;save();render()}
function removeTask(id){db.tasks=db.tasks.filter(x=>x.id!==id);save();render()}
function plan(){if(db.tasks.some(t=>t.date===today()))return toast('今天已有任务，请手动调整，避免重复安排。');let budget=+db.settings.budget,ideas=[];if(due().length)ideas.push(['到期错题闭卷重做，口述判断依据','408复习',Math.min(20,budget)]);const weak=chapters.flatMap(([s,cs])=>cs.map(c=>({s,c,l:db.mastery[s+'|'+c]||0}))).sort((a,b)=>a.l-b.l)[0];ideas.push([`${weak.c}：读例题后闭卷做3～5题，标记薄弱点`,weak.s,Math.min(60,budget)]);const mathWeak=mathChapters.flatMap(x=>x[1]).sort((a,b)=>(db.mastery['数学二|'+a]||0)-(db.mastery['数学二|'+b]||0))[0];ideas.push(['数学 · '+mathWeak+'：做一组题，复算错题','数学二',60]);ideas.push(['英语：精读一篇阅读，复述错项原因','英语二',40]);let used=0;for(const [title,subject,proposed] of ideas){let minutes=Math.min(proposed,budget-used);if(minutes<5)break;db.tasks.push({id:uid(),title,subject,minutes,date:today(),done:false});used+=minutes}save();render();toast('已按时间预算安排；请按当前教材调整题目。')}
function carry(){const old=db.tasks.filter(t=>!t.done&&t.date<today());show(`<h2>选择确实要补做的任务</h2><p>不会自动结转。可以放弃不再必要的任务。</p>${old.length?old.map(t=>`<div class="row"><span>${esc(t.title)}<br><small>${t.date}</small></span><button onclick="moveTask('${t.id}')">移到今天</button></div>`).join(''):'<p>没有往日未完成任务。</p>'}`)}
function moveTask(id){db.tasks.find(t=>t.id===id).date=today();save();closeModal();render()}
function knowledgeView(){return `<h1>把“看过”变成“能做”</h1><p class="muted">这是复习导航，不替代当年官方大纲。掌握程度由你闭卷做题后自评。</p>${chapters.map(([s,cs])=>{const n=cs.filter(c=>(db.mastery[s+'|'+c]||0)===3).length;return `<section class="card"><h2>${s} <small>${n} / ${cs.length}</small></h2><div class="bar"><i style="width:${n/cs.length*100}%"></i></div>${cs.map(c=>`<div class="row"><span>${c}</span><select aria-label="${c}掌握程度" onchange="setMastery('${s}|${c}',this.value)">${['未开始','学过但不稳','能做基础题','已掌握'].map((v,i)=>`<option value="${i}" ${+(db.mastery[s+'|'+c]||0)===i?'selected':''}>${v}</option>`).join('')}</select></div>`).join('')}</section>`}).join('')}`}
function setMastery(k,v){db.mastery[k]=+v;save();render()}
function errorsView(){const list=db.errors.filter(e=>(filter==='全部'||(filter==='到期'?e.due<=today():e.subject===filter)));return `<h1>错过的题，下次拿回来。</h1><p class="muted">先遮住答案重做，再评价记忆。重复失败会重新从 1 天开始。</p><div class="actions"><button class="primary" onclick="errorForm()">＋ 记错题 / 记忆卡</button><span class="tag">${due().length} 条到期 · ${db.errors.length} 条记录</span></div><div class="tabs">${['全部','到期',...subjects].map(s=>`<button class="${filter===s?'primary':''}" onclick="filter='${s}';render()">${esc(subjectLabel(s))}</button>`).join('')}</div>${list.length?list.sort((a,b)=>a.due.localeCompare(b.due)).map(e=>`<article class="card"><div class="actions"><span class="tag">${esc(subjectLabel(e.subject))}</span><small>${esc(e.chapter)} · 下次 ${e.due}</small></div><h3 style="margin-top:16px">${esc(e.title)}</h3><p style="white-space:pre-wrap">${esc(e.prompt)}</p><small>题目位置：${esc(e.source||'未填写')}</small><details><summary>已闭卷作答，查看纠错与答案</summary><p style="white-space:pre-wrap">${esc(e.answer)}</p><p>错因：${esc(e.reason)}</p><div class="actions"><button onclick="reviewError('${e.id}',false)">仍不会 · 明天再做</button><button class="primary" onclick="reviewError('${e.id}',true)">独立做对 · 安排下次</button></div></details><div class="actions"><button onclick="errorForm('${e.id}')">编辑</button><button onclick="deleteError('${e.id}')">删除</button></div></article>`).join(''):'<div class="card empty">这里还没有记录。做题遇到卡点时再添加，不需要先整理旧笔记。</div>'}`}
function errorForm(id){const e=db.errors.find(x=>x.id===id)||{};show(`<h2>${id?'编辑':'记录'}错题 / 记忆卡</h2><form id="errorForm"><div class="formgrid"><label>科目<select name="subject">${opts(subjects,e.subject)}</select></label><label>章节<input name="chapter" value="${esc(e.chapter)}"></label></div><label>卡点标题<input name="title" required maxlength="180" value="${esc(e.title)}" placeholder="例：Cache地址拆分漏算块内偏移"></label><label>题目 / 自问（支持直接粘贴文字）<textarea name="prompt" required>${esc(e.prompt)}</textarea></label><label>答案与下次判断步骤<textarea name="answer" required>${esc(e.answer)}</textarea></label><label>错因<select name="reason">${opts(['概念不清','计算失误','方法不会','审题遗漏','记忆遗忘'],e.reason)}</select></label><label>出处 / 页码 / 题号<input name="source" value="${esc(e.source)}" placeholder="例：手中习题册第32页第8题"></label><button class="primary">保存并安排复习</button></form>`);$('#errorForm').onsubmit=ev=>{ev.preventDefault();const d=Object.fromEntries(new FormData(ev.target));if(id)Object.assign(e,d);else db.errors.push({...d,id:uid(),due:plusDay(1),level:0});save();closeModal();render();toast('已保存；新错题明天开始复习。')}}
function reviewError(id,pass){const e=db.errors.find(x=>x.id===id);e.level=pass?Math.min((e.level||0)+1,5):0;e.due=plusDay([1,3,7,14,30,60][e.level]);e.last=today();save();render();toast('下次复习：'+e.due)}
function deleteError(id){if(confirm('删除这条错题？建议先导出备份。')){db.errors=db.errors.filter(x=>x.id!==id);save();render()}}
const resources=[['报考核对','南京理工大学研究生招生网','https://gs.njust.edu.cn/zsw/','确认学院、专业代码、考试科目、招生与复试通知；换学校后更新目标，不迁移学习记录。','学校官方入口'],['报考核对','2027 年南理工招生简章与目录','https://gs.njust.edu.cn/zsw/ae/8b/c4587a372363/page.htm','用于核对目标专业当年要求；该年份不等于你的考试年份。不能假定所有计算机专业都考22408。','学校官方 · 2027招生'],['报考核对','2026 年南理工复试基本要求（历史）','https://gs.njust.edu.cn/_upload/article/files/bd/8d/81e74c9e48e9937e9b3a738dbab2/c6d44c10-0348-4edb-b5c3-145b798874f4.pdf','只用于理解往年学院与专业差异；复试线不是录取线，不外推今年。','学校官方 · 历史资料'],['数据结构','浙江大学《数据结构》','https://www.icourse163.org/course/ZJU-93001','只补当前不懂的知识点，例如树、图、排序；已能独立做题的部分可跳过视频。','中国大学MOOC · 课程方页面'],['报考核对','中国研究生招生信息网','https://yz.chsi.com.cn/','查看当年统考报名与考试通知、招生信息。以官方最新公告为准。','教育部指定研招平台']];
function resourcesView(){return `<h1>资料够用就好。</h1><p class="muted">核验日期：2026-11-09。已搜集的入口按用途筛选；外链需要联网，学习记录可离线使用。</p><div class="note">主线建议：每科一套主资料＋合法取得的历年真题。基础缺口再查教材或课程，不同时追多套课。本站不内置盗版教材或未授权真题。</div><div class="card"><h2>官方信息与补缺入口</h2>${resources.map(r=>`<div class="resource"><span class="tag">${r[0]}</span> <small>${r[4]}</small><h3 style="margin-top:8px"><a href="${r[2]}" target="_blank" rel="noopener noreferrer">${r[1]} ↗</a></h3><p>${r[3]}</p></div>`).join('')}</div><div class="card"><h2>四科补缺路线</h2><p><b>数据结构：</b>先会手推过程，再写核心算法；重点检查复杂度与边界条件。</p><p><b>组成原理：</b>数据表示 → 存储系统 → 指令与CPU → I/O；计算题先写单位、位数与公式。</p><p><b>操作系统：</b>进程同步、内存与文件系统；画状态、资源与地址转换过程。</p><p><b>计算机网络：</b>按层理解协议；子网、窗口与时延题先画图再计算。</p><small>以上为学习路线建议，知识范围与分值请核对报考年份正式大纲。本版未取得当年官方408大纲全文，不将第三方解读当作官方原文。</small></div><div class="card"><h2>公共课保持最小闭环</h2><p>数学二：做题与错题复算；英语二：真题阅读与错误选项分析；政治：按你的备考阶段安排。都可在每日任务、错题和模考里记录。</p><small>“22408”暂按你提供的信息设置，不代表已核验目标专业的考试科目。</small></div>`}
function settingsView(){return `<h1>你的节奏，保存在本地。</h1><p class="muted">更换学校不会清空408进度。不要为了填满数据占用学习时间。</p><div class="two"><div class="card"><h2>目标与时间预算</h2><form id="settingsForm"><label>目标学校<input name="school" value="${esc(db.settings.school)}" required maxlength="100"></label><label>专业与考试组合<input name="major" value="${esc(db.settings.major)}" required maxlength="100"></label><label>自定考试日期（确认官方日期后填写）<input type="date" name="date" value="${db.settings.date}"></label><label>每日可用于本网站计划的分钟<input type="number" min="20" max="720" name="budget" value="${db.settings.budget}" required></label><label>每段专注分钟<input type="number" min="1" max="180" name="focus" value="${db.settings.focus}" required></label><button class="primary">保存设置</button></form></div><div><div class="card"><h2>备份与恢复</h2><p>数据在当前浏览器内，不上传服务器。更换浏览器、清理网站数据或使用无痕模式可能丢失记录。</p><div class="actions"><button class="primary" onclick="exportData()">导出完整备份</button><button onclick="document.querySelector('#importFile').click()">从备份恢复</button><input id="importFile" type="file" accept="application/json,.json" hidden onchange="importData(this.files[0]);this.value='' "></div><small>恢复会替换当前数据；导入前会提示先备份。兼容旧版学习记录；新版完整备份包含附件。</small></div><div class="card"><h2>功能取舍</h2><p>保留：任务、专注、知识自评、间隔复习、资料入口、备份。</p><p>不增加：社交、积分、排行榜、信息流。没有接入AI服务，也不会把固定回复伪装成AI答疑。</p><button onclick="window.print()">打印 / 保存当前页为PDF</button></div></div></div>`}
function show(html){$('#modal').innerHTML=`<button style="float:right" aria-label="关闭" onclick="closeModal()">×</button>${html}`;if(!$('#modal').open)$('#modal').showModal()}
function closeModal(){if(timer){toast('专注计时仍在继续，可点击“继续专注”查看。')}$('#modal').close()}
function startFocus(id){if(timer){drawTimer();return}focusTask=id||null;remaining=(id?db.tasks.find(t=>t.id===id).minutes:db.settings.focus)*60;endAt=Date.now()+remaining*1000;timer=setInterval(tick,500);drawTimer()}
function drawTimer(){show(`<h2>${focusTask?esc(db.tasks.find(t=>t.id===focusTask)?.title||'专注学习'):'专注计时'}</h2><div class="timer" id="clock"></div><p class="muted">计时结束后记录实际分钟。</p><div class="actions"><button class="primary" onclick="finishFocus()">结束并记录</button><button onclick="stopFocus()">放弃本次</button></div>`);tick()}
function tick(){remaining=Math.max(0,Math.ceil((endAt-Date.now())/1000));if($('#clock'))$('#clock').textContent=String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0');if(remaining===0){clearInterval(timer);timer=null;show('<h2>这一段结束了。</h2><p>请记录实际学习时间，完成后再决定是否继续。</p><button class="primary" onclick="finishFocus()">确认并记录</button>')}}
function stopFocus(){clearInterval(timer);timer=null;document.querySelector('#resumeFocus')?.remove();closeModal();render()}
function finishFocus(){clearInterval(timer);timer=null;document.querySelector('#resumeFocus')?.remove();const t=db.tasks.find(x=>x.id===focusTask);logTime(t)}
function logTime(task){show(`<h2>记录实际学习</h2><form id="timeForm"><label>科目<select name="subject">${opts(subjects,task?.subject)}</select></label><label>实际学习分钟<input name="minutes" type="number" min="1" max="720" value="${task?.minutes||db.settings.focus}" required></label>${task?'<label class="check"><input name="done" type="checkbox" style="width:auto">同时标记任务已完成</label>':''}<button class="primary">保存记录</button></form>`);$('#timeForm').onsubmit=e=>{e.preventDefault();const d=new FormData(e.target);db.sessions.push({date:today(),subject:d.get('subject'),minutes:+d.get('minutes')});if(task&&d.get('done'))task.done=true;save();closeModal();render()}}
function exportData(){const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='Louie学习站备份-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function validData(d){const str=x=>typeof x==='string',num=x=>typeof x==='number'&&Number.isFinite(x),record=x=>x&&typeof x==='object'&&!Array.isArray(x),date=x=>str(x)&&/^\d{4}-\d{2}-\d{2}$/.test(x);return record(d)&&d.version===1&&record(d.settings)&&str(d.settings.school)&&str(d.settings.major)&&(d.settings.date===''||date(d.settings.date))&&num(d.settings.budget)&&d.settings.budget>=20&&d.settings.budget<=720&&num(d.settings.focus)&&d.settings.focus>=1&&d.settings.focus<=180&&record(d.mastery)&&Object.values(d.mastery).every(x=>Number.isInteger(x)&&x>=0&&x<=3)&&['tasks','errors','sessions','mocks','attempts'].every(k=>Array.isArray(d[k])&&d[k].length<50000)&&d.tasks.every(t=>record(t)&&/^[a-zA-Z0-9-]{1,100}$/.test(t.id)&&str(t.title)&&str(t.subject)&&date(t.date)&&num(t.minutes)&&t.minutes>0&&t.minutes<=480&&typeof t.done==='boolean')&&d.errors.every(e=>record(e)&&/^[a-zA-Z0-9-]{1,100}$/.test(e.id)&&str(e.title)&&str(e.prompt)&&str(e.answer)&&str(e.subject)&&str(e.chapter)&&str(e.reason)&&date(e.due)&&Number.isInteger(e.level)&&e.level>=0&&e.level<=5)&&d.sessions.every(s=>record(s)&&date(s.date)&&str(s.subject)&&num(s.minutes)&&s.minutes>0&&s.minutes<=720)&&d.mocks.every(m=>record(m)&&/^[a-zA-Z0-9-]{1,100}$/.test(m.id)&&str(m.title)&&str(m.subject)&&date(m.date)&&str(m.review)&&Number.isFinite(+m.score)&&+m.score>=0&&+m.total>0&&+m.total>=+m.score&&+m.total<=500&&+m.minutes>0&&+m.minutes<=600)&&d.attempts.every(a=>record(a)&&date(a.date)&&typeof a.correct==='boolean'&&Number.isInteger(a.qid)&&a.qid>=0&&a.qid<27)}
async function importData(file){if(!file)return;if(file.size>10000000)return toast('文件超过10MB，未导入。');try{const d=JSON.parse(await file.text());if(!validData(d))throw Error('invalid');if(!confirm('恢复将替换当前全部学习记录。请确认已导出当前备份，继续恢复？'))return;db=d;save();render();toast('恢复完成。')}catch(e){toast('备份格式不完整或版本不匹配，未修改现有数据。')}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-page]');if(b)go(b.dataset.page)});
function openFocusSettings(){
  show(`<h2>调整专注时长</h2><form id="focusSettingsForm">
    <label>默认专注时长（分钟）<input type="number" min="1" max="180" name="focus" value="${db.settings.focus}" required></label>
    <button class="primary">保存时长</button>
  </form>`);
}

document.addEventListener('submit', async event => {
  const form = event.target;
  if (!['focusSettingsForm', 'examSettingsForm'].includes(form.id)) return;
  event.preventDefault();
  const fields = new FormData(form);
  const previous = db.settings;
  const updated = { ...db.settings };
  if (form.id === 'examSettingsForm') {
    updated.school = String(fields.get('school') || '').trim();
    updated.major = String(fields.get('major') || '').trim();
    updated.college = String(fields.get('college') || '').trim().slice(0,100);
    updated.admissionYear = fields.get('admissionYear') ? Number(fields.get('admissionYear')) : '';
    if(updated.admissionYear && (!Number.isInteger(updated.admissionYear)||updated.admissionYear<2020||updated.admissionYear>2100)){toast('请填写有效的招生年份。');return}
    updated.date = String(fields.get('date') || '');
    updated.budget = Number(fields.get('budget'));
    if (!updated.school || !updated.major || !Number.isInteger(updated.budget) || updated.budget < 20 || updated.budget > 720) {
      toast('请填写学校、考试组合和有效的计划预算。');
      return;
    }
  } else {
    updated.focus = Number(fields.get('focus'));
    if (!Number.isInteger(updated.focus) || updated.focus < 1 || updated.focus > 180) {
      toast('请输入 1 至 180 分钟的专注时长。');
      return;
    }
  }
  db.settings = updated;
  if (await save()) {
    if (form.id === 'focusSettingsForm' && form.isConnected) $('#modal').close();
    render();
    toast('设置已保存。');
  } else if (db.settings === updated) {
    db.settings = previous;
  }
});
$('#modal').addEventListener('close',()=>{if(timer&&!document.querySelector('#resumeFocus')){const b=document.createElement('button');b.id='resumeFocus';b.textContent='继续专注';b.style='position:fixed;right:24px;bottom:24px';b.onclick=drawTimer;document.body.appendChild(b)}else if(!timer)document.querySelector('#resumeFocus')?.remove()});
// Personal library and learning log. File bodies live in IndexedDB, not localStorage.
db.materials??=[];db.progress??=[];
Object.assign(labels,{library:'电子资料',tracking:'时间与进度'});
let librarySubject='全部',librarySearch='',libraryStatus='全部';
const previousTodayView=todayView;
todayView=function(){const html=previousTodayView();const start=html.indexOf('<div class="grid">');const active=db.materials.filter(m=>m.status==='学习中');return html.slice(0,start)+`<div class="quicklinks"><button onclick="go('library')">▤ 电子资料 <small>${db.materials.length} 份</small></button><button onclick="go('tracking')">◷ 时间与进度 <small>${active.length} 份学习中</small></button><button onclick="sessionForm()">＋ 记录刚完成的学习</button></div>`+html.slice(start)};
const originalRender=render;
render=function(){if(page==='library'||page==='tracking'){const p=page;page='today';originalRender();page=p;$('#crumb').textContent=labels[p];$('#nav').innerHTML=Object.entries(labels).map(([k,v])=>`<button data-page="${k}" class="${page===k?'active':''}">${v}</button>`).join('');$('#view').innerHTML=p==='library'?libraryView():trackingView()}else originalRender();$('#nav').innerHTML=['today','library','tracking','knowledge','math','errors','resources','settings'].map(k=>`<button data-page="${k}" class="${page===k?'active':''}"><span class="navdot"></span>${labels[k]}</button>`).join('')};
let vaultPromise;
function vault(){if(!vaultPromise)vaultPromise=new Promise((resolve,reject)=>{if(!window.indexedDB)return reject(Error('浏览器不支持本地附件存储'));const req=indexedDB.open(KEY+':files',1);req.onupgradeneeded=()=>req.result.createObjectStore('files');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)}).catch(e=>{vaultPromise=null;throw e});return vaultPromise}
async function fileOp(mode,key,value){const v=await vault();return new Promise((resolve,reject)=>{const tx=v.transaction('files',mode==='get'?'readonly':'readwrite'),store=tx.objectStore('files');const req=mode==='get'?store.get(key):mode==='put'?store.put(value,key):store.delete(key);let result;req.onsuccess=()=>result=req.result;tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('文件存储中断'))})}
const materialSubjects=['数学二','英语二','政治','数据结构','计算机组成原理','操作系统','计算机网络','408综合','其他'];
const percent=m=>m.total>0?Math.min(100,Math.round(m.current/m.total*100)):0;
function libraryView(){const list=db.materials.filter(m=>(!window.LouiePersonal||window.LouiePersonal.matches(m))&&(librarySubject==='全部'||m.subject===librarySubject)&&(libraryStatus==='全部'||m.status===libraryStatus)&&[m.title,m.tags,m.note].some(x=>String(x||'').toLowerCase().includes(librarySearch.toLowerCase())));return `<div class="pagehead"><div><span class="eyebrow">YOUR KNOWLEDGE, ORGANIZED</span><h1>电子资料</h1><p class="muted">资料各归其位，学习随时继续。</p></div><button class="primary" onclick="materialForm()">＋ 收纳资料</button></div><div class="library-layout"><section class="card categories"><h3>按科目整理</h3>${['全部',...(window.LouiePersonal?.subjects()||materialSubjects)].map(s=>`<button class="category ${librarySubject===s?'selected':''}" data-library-subject="${esc(s)}">${esc(subjectLabel(s))}<small>${db.materials.filter(m=>(!window.LouiePersonal||window.LouiePersonal.matches(m))&&(s==='全部'||m.subject===s)).length}</small></button>`).join('')}</section><section><div class="card library-toolbar"><input aria-label="搜索资料" placeholder="搜索标题、标签、笔记…" value="${esc(librarySearch)}" id="librarySearch"><select aria-label="筛选资料状态" onchange="libraryStatus=this.value;render()">${opts(['全部','待学习','学习中','已完成'],libraryStatus)}</select></div><div class="materials">${list.length?list.slice().reverse().map(m=>`<article class="card material"><div class="actions" style="justify-content:space-between"><span class="filebadge">${m.fileId?'FILE':'LINK'}</span><span class="tag">${esc(subjectLabel(m.subject))}</span></div><h2>${esc(m.title)}</h2><small>${esc(m.tags||'未添加标签')} · ${esc(m.status)}</small><div class="bar"><i style="width:${percent(m)}%"></i></div><div class="actions" style="justify-content:space-between"><small>${m.current} / ${m.total||'未设'} ${esc(m.unit)} </small><b>${percent(m)}%</b></div>${m.note?`<p class="material-note">${esc(m.note)}</p>`:''}<div class="actions"><button class="primary" onclick="openMaterial('${m.id}')">${m.fileId?'打开文件':'打开链接'} ↗</button><button onclick="progressForm('${m.id}')">更新进度</button><button onclick="materialForm('${m.id}')" aria-label="编辑${esc(m.title)}">编辑</button></div><small class="filemeta">${esc(m.fileName||'外部网址')} ${m.size?' · '+(m.size/1024/1024).toFixed(1)+' MB':''}</small></article>`).join(''):'<div class="card empty"><div class="empty-icon">↥</div><h2>给你的学习资料安一个家</h2><p>上传本地 PDF、文档、图片，或收藏课程和网盘链接。<br>先放正在使用的资料，不必一次整理全部。</p><button class="primary" onclick="materialForm()">添加第一份资料</button></div>'}</div><p class="muted" style="font-size:12px">附件保存在当前浏览器，未上传网络。PDF与图片可用浏览器打开，其他格式可下载后打开。请通过“目标与备份”定期导出含附件备份。</p></section></div>`}
function materialForm(id){const m=db.materials.find(x=>x.id===id)||{};show(`<h2>${id?'编辑资料':'收纳一份资料'}</h2><form id="materialForm"><label>资料标题<input name="title" required maxlength="160" value="${esc(m.title)}" placeholder="输入资料名称"></label><div class="formgrid"><label>科目<select name="subject">${opts(materialSubjects,m.subject)}</select></label><label>标签<input name="tags" maxlength="180" value="${esc(m.tags)}" placeholder="按用途添加标签"></label></div>${id?'<p class="muted">保留原附件或链接。更换来源请另建资料。</p>':'<label>上传文件（单份最多20 GiB）<input name="file" type="file"></label><p class="muted">或填写外部链接，二选一即可。</p><label>外部链接<input name="url" type="url" placeholder="https://…"></label>'}<div class="formgrid"><label>总进度量<input name="total" type="number" min="0" max="1000000" value="${m.total||0}" required></label><label>单位<select name="unit">${opts(['页','节','题','章','小节','首','次','组','分钟'],m.unit)}</select></label></div><small>总量暂不清楚可填0，之后再设置。</small><label>备注<textarea name="note" maxlength="3000" placeholder="例如：只补不熟的章节，不必从头看">${esc(m.note)}</textarea></label><div class="actions"><button class="primary" id="materialSave">保存资料</button>${id?`<button type="button" onclick="deleteMaterial('${id}')">删除资料</button>`:''}</div><p id="fileError" role="status"></p></form>`);$('#materialForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),button=$('#materialSave');button.disabled=true;let fileId;try{const file=f.get('file'),url=String(f.get('url')||'').trim();const data={trackId:f.get('trackId')||'exam',title:String(f.get('title')).trim(),subject:f.get('subject'),tags:f.get('tags'),total:+f.get('total'),unit:f.get('unit'),note:f.get('note')};if(!data.title)throw Error('请填写资料标题');if(id){if(data.total>0&&data.total<m.current)throw Error('总量不能小于已完成量');Object.assign(m,data);m.status=m.total>0&&m.current>=m.total?'已完成':m.current>0?'学习中':'待学习'}else{if(!(file&&file.size)&&!url)throw Error('请选择文件或填写链接');if(file&&file.size&&url)throw Error('文件和链接只需选一种');const item={...data,id:uid(),current:0,status:'待学习',created:today()};if(file&&file.size){if(file.size>20*1024*1024*1024)throw Error('单份文件不能超过20 GiB');fileId=uid();await fileOp('put',fileId,file);Object.assign(item,{fileId,fileName:file.name,size:file.size,mime:file.type})}else{const u=new URL(url);if(!['https:','http:'].includes(u.protocol))throw Error('只支持http或https链接');item.url=u.href}db.materials.push(item)}save();closeModal();render();toast('资料已收纳')}catch(error){if(fileId)await fileOp('delete',fileId).catch(()=>{});$('#fileError').textContent=error.message}finally{button.disabled=false}}}
async function openMaterial(id){const m=db.materials.find(x=>x.id===id);if(m.url){window.open(m.url,'_blank','noopener,noreferrer');return}try{const blob=await fileOp('get',m.fileId);if(!blob)throw Error('附件未找到，请从含附件备份恢复，或重新添加资料');const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';if(!['application/pdf','image/png','image/jpeg','image/gif','image/webp','text/plain'].includes(blob.type)&&!/^audio\/|^video\//.test(blob.type))a.download=m.fileName;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)}catch(e){toast(e.message)}}
async function deleteMaterial(id){if(!confirm('删除这份资料及本地附件？进度历史保留。建议先导出备份。'))return;const m=db.materials.find(x=>x.id===id);try{if(m.fileId)await fileOp('delete',m.fileId);db.materials=db.materials.filter(x=>x.id!==id);save();closeModal();render()}catch(e){toast('删除失败，记录已保留。')}}
function progressForm(id){const m=db.materials.find(x=>x.id===id);show(`<h2>更新学习进度</h2><p>${esc(m.title)}</p><form id="progressForm"><label>已完成到（${esc(m.unit)}）<input name="current" type="number" min="0" max="${m.total||1000000}" value="${m.current}" required></label><label>本次学到了什么 / 下次从哪里继续<textarea name="note" maxlength="2000" placeholder="一句话就够"></textarea></label><button class="primary">保存进度</button></form>`);$('#progressForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),current=+f.get('current');db.progress.push({id:uid(),trackId:m.trackId||'exam',materialId:id,title:m.title,subject:m.subject,date:today(),previous:m.current,current,unit:m.unit,note:f.get('note')});m.current=current;m.status=m.total>0&&current>=m.total?'已完成':current>0?'学习中':'待学习';save();closeModal();render();toast('进度已更新')}}
function trackingView(){const scoped=window.LouieProjectScope?.sessions()||db.sessions,days=Array.from({length:7},(_,i)=>plusDay(i-6)),week=scoped.filter(s=>days.includes(s.date)),sum=ss=>ss.reduce((a,s)=>a+s.minutes,0),daily=days.map(d=>sum(scoped.filter(s=>s.date===d))),max=Math.max(60,...daily),total=sum(scoped);return `<div class="pagehead"><div><span class="eyebrow">STEADY STEPS, REAL PROGRESS</span><h1>时间与进度</h1><p class="muted">看见投入，也记住下一步。</p></div><button class="primary" onclick="sessionForm()">＋ 记录学习</button></div><div class="grid"><div class="card"><small>今日学习</small><div class="stat">${sum(scoped.filter(s=>s.date===today()))}<small> 分钟</small></div></div><div class="card"><small>最近7天</small><div class="stat">${(sum(week)/60).toFixed(1)}<small> 小时</small></div></div><div class="card"><small>累计学习</small><div class="stat">${(total/60).toFixed(1)}<small> 小时</small></div></div></div><div class="two"><section class="card"><h2>近7天学习节奏</h2><div class="weekchart">${days.map((d,i)=>`<div class="daycolumn"><span>${daily[i]}m</span><div class="columntrack"><i style="height:${daily[i]/max*100}%"></i></div><small>${d.slice(5)}</small></div>`).join('')}</div><small>仅统计已记录的实际分钟，不含未确认的计时。</small></section><section class="card"><h2>这周时间花在哪里</h2>${[...new Set(week.map(s=>s.subject))].map(s=>{const mins=sum(week.filter(x=>x.subject===s));return `<div class="row"><span>${esc(subjectLabel(s))}</span><b>${mins} 分钟</b></div>`}).join('')||'<p class="empty">记录第一段学习后，这里会显示科目分布。</p>'}</section></div><section class="card"><h2>正在学习的资料</h2>${db.materials.filter(m=>m.status!=='已完成').map(m=>`<div class="row"><div><b>${esc(m.title)}</b><br><small>${esc(subjectLabel(m.subject))} · ${m.current}/${m.total||'未设总量'} ${esc(m.unit)}</small></div><button onclick="progressForm('${m.id}')">更新进度</button></div>`).join('')||'<p class="empty">到电子资料区添加正在使用的资料，记录页数或课程节数。</p>'}</section><section class="card"><h2>学习记录</h2>${scoped.length?db.sessions.map((s,i)=>({s,i})).filter(x=>window.LouieProjectScope?.matches(x.s)??true).sort((a,b)=>b.s.date.localeCompare(a.s.date)||b.i-a.i).slice(0,60).map(({s,i})=>`<div class="row"><div><b>${esc(subjectLabel(s.subject))} · ${s.minutes} 分钟</b><br><small>${s.date} ${esc(s.note||'')}</small></div><div class="actions"><button onclick="sessionForm(${i})">编辑</button><button onclick="deleteSession(${i})">删除</button></div></div>`).join(''):'<p class="empty">没有虚拟示例记录。你的第一段真实学习会从这里开始。</p>'}<small>显示最近60条；完整记录包含在备份里。</small></section><section class="card"><h2>进度足迹</h2>${db.progress.filter(p=>window.LouieProjectScope?.matches(p)??true).slice(-30).reverse().map(p=>`<div class="row"><div><b>${esc(p.title)}</b><br><small>${p.date} · ${p.previous} → ${p.current} ${esc(p.unit)}</small><p>${esc(p.note)}</p></div></div>`).join('')||'<p class="empty">更新资料进度时会自动留下一条记录。</p>'}</section>`}
function sessionForm(index){const s=index===undefined?{date:today(),subject:'数学二',minutes:30,note:''}:db.sessions[index];show(`<h2>${index===undefined?'记录一段学习':'修改学习记录'}</h2><form id="sessionForm"><div class="formgrid"><label>日期<input name="date" type="date" max="${today()}" value="${s.date}" required></label><label>科目<select name="subject">${opts([...new Set([...subjects,'408综合','408复习',s.subject])],s.subject)}</select></label></div><label>实际分钟<input name="minutes" type="number" min="1" max="720" value="${s.minutes}" required></label><label>学习内容 / 完成进度<textarea name="note" maxlength="2000" placeholder="例如：高数第三讲，完成例题1～8">${esc(s.note||'')}</textarea></label><button class="primary">保存记录</button></form>`);$('#sessionForm').onsubmit=e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));data.minutes=+data.minutes;if(index===undefined)db.sessions.push(data);else db.sessions[index]=data;save();closeModal();render();toast('学习记录已保存')}}
function deleteSession(i){if(confirm('删除这条学习时间记录？')){db.sessions.splice(i,1);save();render()}}
const oldValidData=validData;
validData=function(d){if(!oldValidData(d))return false;const id=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(x),str=x=>typeof x==='string',n=x=>Number.isInteger(x)&&x>=0&&x<=1000000;return (d.materials===undefined||(Array.isArray(d.materials)&&d.materials.length<=10000&&d.materials.every(m=>id(m.id)&&str(m.title)&&str(m.subject)&&str(m.unit)&&n(m.total)&&n(m.current)&&(!m.total||m.current<=m.total)&&['待学习','学习中','已完成'].includes(m.status)&&(m.fileId?id(m.fileId)&&str(m.fileName):str(m.url)&&/^https?:\/\//i.test(m.url)))))&&(d.progress===undefined||(Array.isArray(d.progress)&&d.progress.length<=50000&&d.progress.every(p=>id(p.id)&&str(p.title)&&str(p.subject)&&str(p.unit)&&n(p.previous)&&n(p.current)&&str(p.date)&&str(p.note))))};
const downloadJSON=(data,name)=>{const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
exportData=async function(){try{toast('正在打包记录与本地附件…');const files=[];for(const m of db.materials){if(m.fileId){const blob=await fileOp('get',m.fileId);if(!blob)throw Error('资料“'+m.title+'”附件缺失，无法生成完整备份');const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(blob)});files.push({id:m.fileId,data,name:m.fileName,type:blob.type})}}const teacher=window.LouieAccessRole==='edit'?await diskRequest('/api/teacher/export').then(r=>r.json()):undefined;downloadJSON({format:'louie-study-backup',version:2,db,files,teacher},'Louie学习站完整备份-'+today()+'.json');toast('完整备份已生成，包含'+files.length+'个附件')}catch(e){toast('备份失败：'+e.message)}};
importData=async function(file){if(!file)return;try{if(file.size>350*1024*1024)throw Error('备份超过350MB');const raw=JSON.parse(await file.text()),data=raw.format==='louie-study-backup'?raw.db:raw;if(!validData(data))throw Error('记录结构不完整或版本不匹配');data.materials??=[];data.progress??=[];data.infoChecks??={};const files=raw.files||[],decoded=[];for(const m of data.materials.filter(x=>x.fileId)){const f=files.find(x=>x.id===m.fileId);if(!f||typeof f.data!=='string'||!/^data:[^,]*;base64,/.test(f.data))throw Error('备份缺少附件：'+m.title);const b64=f.data.slice(f.data.indexOf(',')+1),bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));if(bytes.length>20*1024*1024*1024)throw Error('附件过大');decoded.push({material:m,blob:new Blob([bytes],{type:f.type||'application/octet-stream'})})}if(raw.teacher&&localDisk)await diskRequest('/api/teacher/import',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({snapshot:raw.teacher,validateOnly:true})});if(!confirm('恢复将替换当前学习记录和资料列表。请先导出当前完整备份，确认继续？'))return;const staged=[];try{for(const f of decoded){const next=uid();await fileOp('put',next,f.blob);staged.push(next);f.material.fileId=next}await persistCandidate(data)}catch(e){for(const id of staged)await fileOp('delete',id).catch(()=>{});throw e}db=data;if(raw.teacher&&localDisk){try{await diskRequest('/api/teacher/import',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({snapshot:raw.teacher})});if(window.reloadTeacherAfterImport)await window.reloadTeacherAfterImport()}catch(error){render();toast('学习记录已恢复，老师记录未恢复：'+error.message);return}}render();toast('恢复完成，资料和学习记录已就位')}catch(e){toast('未恢复：'+e.message)}};
document.addEventListener('input',e=>{if(e.target.id==='librarySearch'){librarySearch=e.target.value;const pos=e.target.selectionStart;render();$('#librarySearch').focus();$('#librarySearch').setSelectionRange(pos,pos)}});

const mathChapters=[['高等数学',['函数、极限与连续','导数与微分','中值定理与导数应用','不定积分','定积分及其应用','反常积分','多元函数微分学','二重积分','常微分方程']],['线性代数',['行列式','矩阵及其运算','向量与向量组','线性方程组','特征值与特征向量','二次型']]];
labels.math='数学';labels.resources='考研信息';
function mapSection(s,cs,subject){return `<section class="card"><h2>${esc(subjectLabel(s))}<small> · ${cs.filter(c=>+(db.mastery[subject+'|'+c]||0)===3).length}/${cs.length}</small></h2>${cs.map(c=>`<div class="row"><span>${c}</span><div class="actions"><select aria-label="${c}掌握程度" onchange="setMastery('${subject}|${c}',this.value)">${['未开始','学过但不稳','能做基础题','已掌握'].map((v,i)=>`<option value="${i}" ${+(db.mastery[subject+'|'+c]||0)===i?'selected':''}>${v}</option>`).join('')}</select></div></div>`).join('')}</section>`}
let infoCategory='全部',infoYear='全部';
db.infoChecks??={};
let examInfoStatus='';
function loadExamInfo(){
  if(window.LouieExamInfo||examInfoStatus==='loading')return;
  examInfoStatus='loading';
  const script=document.createElement('script');
  script.src='exam-info.js';
  function finish(){
    examInfoStatus=window.LouieExamInfo?'':'error';
    script.remove();
    if(page==='resources')render();
  }
  script.onload=finish;
  script.onerror=finish;
  document.body.appendChild(script);
}
function examInfoLoadingView(){
  if(!examInfoStatus)loadExamInfo();
  return '<div class="pagehead"><h1>考研信息</h1></div><section class="card">'+(examInfoStatus==='error'
    ? '<p>考研信息加载失败。</p><button onclick="loadExamInfo();render()">重试</button>'
    : '<p role="status">正在加载考研信息…</p>')+'</section>';
}
function checkInfo(id,checked){(db.infoChecks??={})[id]=checked;save()}
const infoLink=(url,text='查看官方原文 ↗')=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${text}</a>`;
function dateStatus(start,end){const now=Date.now();if(now<new Date(start+'T00:00:00+08:00').getTime())return '未开始';if(now>new Date(end+'T23:59:59+08:00').getTime())return '已结束';return '进行中'}
resourcesView=function(){if(!window.LouieExamInfo)return examInfoLoadingView();const d=window.LouieExamInfo,stale=!d.checkedAt||Date.now()-new Date(d.checkedAt+'T23:59:59+08:00')>7*86400000;const notices=d.notices.filter(n=>(infoCategory==='全部'||n.category===infoCategory)&&(infoYear==='全部'||String(n.year)===infoYear));const years=[...new Set([...d.notices.map(n=>String(n.year)),...d.scores.map(n=>String(n.year))])].sort().reverse();return `<div class="pagehead"><div><span class="eyebrow">ADMISSIONS / VERIFIED SOURCES</span><h1>考研信息</h1><p class="muted">只保留会影响报名、考试和择校的重要信息。</p></div><button onclick="location.reload()">重新载入已更新内容</button></div><div class="note ${stale?'warn':''}"><b>${d.schedule.active?'每日 09:00 查询官方来源':'定期查询待启用'}</b> · 最近成功核验：${esc(d.checkedAt||'尚无')}（北京时间）${stale?' · 已超过7天，使用前请查原文':''}<br><small>定期查询由本机Codex执行，需电脑开机、联网并保持应用运行；网页自身不会在关闭后抓取信息。刷新仅载入已核验内容，不代表已重新联网核验。</small></div><div class="note">当前资料范围：<b>南京理工大学 · 计算机科学与工程学院相关专硕</b>，以及全国统考。你的当前目标：${esc(db.settings.school)}。更换目标后这些校级历史信息仍保留，不会自动视为新学校的要求。报考年份尚未确认，以下每条均标明招生年份。</div><div class="tabs">${['全部','公告','报名与考试','报考要求','复试与录取','分数线'].map(s=>`<button class="${infoCategory===s?'primary':''}" onclick="infoCategory='${s}';render()">${esc(subjectLabel(s))}</button>`).join('')}<select aria-label="招生年份" onchange="infoYear=this.value;render()">${opts(['全部',...years],infoYear)}</select></div>${infoCategory==='全部'||infoCategory==='报名与考试'?`<section class="card"><h2>报名与考试时间轴</h2><p class="muted">招生年份 ≠ 日历年份。例如2027年招生的初试安排在2026年；报考点要求只适用于对应报考点。</p>${d.timeline.filter(x=>infoYear==='全部'||String(x.year)===infoYear).map(t=>`<div class="row"><div><span class="tag">${t.year}招生 · ${dateStatus(t.start,t.end)}</span><h3 style="margin:9px 0">${esc(t.title)}</h3><small>${esc(t.start)}${t.start!==t.end?' ～ '+esc(t.end):''} · ${esc(t.scope)}</small><p>${esc(t.note)}</p>${infoLink(t.url)}</div></div>`).join('')||'<p class="empty">这一年份尚无已核验时间安排。</p>'}</section>`:''}${infoCategory==='全部'||infoCategory==='分数线'?scoreSection(d,infoYear):''}${infoCategory==='全部'||infoCategory==='报考要求'?`<section class="card"><h2>报考核对清单</h2><p class="muted">勾选仅表示你已核对，不代表系统判定你具备报考资格。</p>${d.requirements.filter(x=>infoYear==='全部'||String(x.year)===infoYear).map(r=>`<div class="row"><div><label class="check"><input type="checkbox" ${db.infoChecks?.[r.id]?'checked':''} onchange="checkInfo('${r.id}',this.checked)"><span>${esc(r.title)}</span></label><p>${esc(r.note)}</p><small>${r.year}招生 · ${esc(r.scope)} · </small>${infoLink(r.url)}</div></div>`).join('')||'<p class="empty">这一年份暂无已整理核对项。</p>'}</section>`:''}<section class="card"><h2>官方公告与入口 <small>${notices.length} 条</small></h2>${notices.map(n=>`<article class="resource"><div class="actions"><span class="tag">${esc(n.category)}</span><small>${n.year}招生 · ${esc(n.published||'发布日期未单独核验')} · ${esc(n.scope)}</small></div><h3 style="margin-top:12px">${infoLink(n.url,esc(n.title)+' ↗')}</h3><p>${esc(n.summary)}</p><small>来源：${esc(n.source)} · 核验：${esc(n.checkedAt||d.checkedAt)}</small></article>`).join('')||'<p class="empty">当前条件没有公告。</p>'}</section><section class="card"><h2>最近核验记录</h2>${d.updates.slice(0,6).map(u=>`<div class="row"><small>${esc(u.date)}</small><span>${esc(u.text)}</span></div>`).join('')}<small>不能访问原文或不能确认统计口径的信息标为待核实，不用搜索摘要填造录取分数。</small></section>`};
function scoreSection(d,year){const scores=d.scores.filter(s=>year==='全部'||String(s.year)===year);return `<section class="card"><h2>历年分数 · 分清统计口径</h2><p class="muted">国家线、学校/学院复试线、拟录取最低初试分是三种不同指标；达到复试线不等于录取。</p><div class="scorecards">${scores.map(s=>`<article class="scorecard"><span class="eyebrow">${s.year} 年招生</span><div class="stat">${s.retest}<small> 分</small></div><b>复试总分线 · 非专项</b><p>${esc(s.school)}<br>${esc(s.college)}<br>${esc(s.program)}</p><small>原文口径：${esc(s.code)}<br>单科：${esc(s.single)}<br>拟录取最低分：${s.admittedMin==null?'待核实完整名单':s.admittedMin+'分'}<br>核验：${esc(s.checkedAt||d.checkedAt)}</small><p>${infoLink(s.url)}</p></article>`).join('')||'<p class="empty">该年份暂无已核验分数。</p>'}</div><details><summary>为什么没有直接显示“录取分数线”？</summary><p>拟录取最低初试分只能对完整公示名单按学院、专业、全/非全、统考/推免、专项/普通、一志愿/调剂分别筛选后统计。最低分也不是下一年的录取承诺。当前完整名单原文未核验通过，暂不填写。</p></details><div class="actions">${infoLink('https://gs.njust.edu.cn/zsw/4585/list.htm','南理工历年复试线入口 ↗')}${infoLink('https://yz.chsi.com.cn/zsgs/','研招信息公开平台 ↗')}</div><small>没有将学硕、人工智能专硕或其他学院的分数混入本组比较；历年考试科目变化也会影响可比性。</small></section>`}
const oldInfoValid=validData;
validData=function(d){return oldInfoValid(d)&&(d.infoChecks===undefined||(d.infoChecks&&typeof d.infoChecks==='object'&&!Array.isArray(d.infoChecks)&&Object.values(d.infoChecks).every(v=>typeof v==='boolean')))};
const oldInfoImport=importData;
importData=async function(file){await oldInfoImport(file);db.infoChecks??={}};

// Local file saving. UI callers can keep using save(); writes are serialized.
labels.settings='设置';
const localDisk=window.LouieLocal;
let diskQueue=Promise.resolve(),diskPending=0,diskError='';
function paintSaveStatus(){let status=document.querySelector('#saveStatus');if(!diskError){status?.remove?.();return}if(!status){status=document.createElement('span');status.id='saveStatus';document.querySelector('header').appendChild(status)}status.textContent='未保存 · '+diskError;status.className='save-error'}
async function diskRequest(url,options={}){if(window.LouiePrivatePage&&/^\/api\/(?:state|files|uploads)(?:\/|$)/.test(url))url=url.replace('/api/','/api/private/');if(window.LouiePrivatePage&&window.LouieVault)options=await window.LouieVault.wrapWrite(url,options);let response;try{response=await fetch(url,{...options,headers:{'X-Louie-Token':localDisk.token,...options.headers}})}catch(error){if(!window.LouieGateway)throw error;throw Object.assign(Error('网络连接中断，改动尚未保存到云端；请保留页面后重试。'),{code:'CLOUD_CONNECTION_FAILED'})}if(!response.ok){const result=await response.json().catch(()=>({}));if(window.LouieGateway){const message=response.status===401?'登录已过期，改动尚未保存；请保留页面并重新验证。':response.status===423?'私密空间已锁定或授权过期，改动尚未保存；请保留页面并重新解锁。':response.status===403?'当前权限不能保存，请检查个人模式登录状态。':response.status>=500?'云端服务暂时未响应（HTTP '+response.status+'），改动尚未保存；请保留页面后重试。':result.error||'云端保存失败（HTTP '+response.status+'），请保留页面。';throw Object.assign(Error(message),{status:response.status,code:result.code||'CLOUD_SAVE_FAILED'})}throw Error(result.error||'本地保存服务未连接')}return response}
function persistCandidate(data){
 if(window.LouieAccessRole==='read')return Promise.resolve();
 if(!localDisk){localStorage.setItem(KEY,JSON.stringify(data));return Promise.resolve()}
 const snapshot=JSON.stringify(data);
 // Only identical adjacent writes may share an acknowledgement. Never skip A → B → A.
 if((compactState||window.LouiePrivatePage)&&lastQueuedState?.snapshot===snapshot)return lastQueuedState.write;
 diskPending++;
 paintSaveStatus();
 const write=diskQueue.catch(()=>{}).then(async()=>{
  const revision=localDisk.revision;
  const result=await writeSnapshot(revision,snapshot);
  if(!Number.isSafeInteger(result.revision))throw Error('未收到云端版本确认，请重试。');
  localDisk.revision=result.revision;
  if(compactState)syncBase={revision:result.revision,text:snapshot};
  window.LouieVault?.noteSaved?.(snapshot);
  diskError='';
 });
 diskQueue=write;
 if(compactState||window.LouiePrivatePage)lastQueuedState={snapshot,write};
 function finish(){
  if(lastQueuedState?.write===write)lastQueuedState=null;
  diskPending--;
  paintSaveStatus();
 }
 write.then(finish,error=>{diskError=error.message;finish()});
 return write;
}
async function stateChange(revision,snapshot){
 if(!syncBase||syncBase.revision!==revision||snapshot.length<2048||!globalThis.crypto?.subtle)return null;
 const before=syncBase.text;
 const n=before.length,m=snapshot.length;
 let start=0,tail=0;
 while(start<n&&start<m&&before.charCodeAt(start)===snapshot.charCodeAt(start))start++;
 while(tail<n-start&&tail<m-start&&before.charCodeAt(n-tail-1)===snapshot.charCodeAt(m-tail-1))tail++;
 if(m-start-tail>m*.7)return null;
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(snapshot));
 const digest=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
 return JSON.stringify({revision,change:{start,end:n-tail,insert:snapshot.slice(start,m-tail),digest}});
}
async function writeSnapshot(revision,snapshot){
 const change=compactState?await stateChange(revision,snapshot).catch(()=>null):null;
 async function send(raw){
  let body=raw,type='application/json';
  if(compactState&&raw.length>=16384&&typeof CompressionStream==='function'){
   try{
    const source=new Blob([raw]);
    const compressed=await new Response(source.stream().pipeThrough(new CompressionStream('gzip'))).blob();
    if(compressed.size<source.size*.9){body=compressed;type='application/vnd.louie.state+gzip'}
   }catch{ /* Plain JSON remains supported on older browsers. */ }
  }
  const response=await diskRequest('/api/state',{method:'PUT',headers:{'Content-Type':type},body});
  return response.json();
 }
 if(change){
  try{return await send(change)}
  catch(error){
   // A rejected reconstruction did not write anything. A revision conflict must propagate.
   if(error.status!==412||error.code!=='STATE_BASE_MISMATCH')throw error;
  }
 }
 return send('{"revision":'+revision+',"data":'+snapshot+'}');
}
save=function(){if(!localDisk){try{localStorage.setItem(KEY,JSON.stringify(db));storageOK=true;return Promise.resolve(true)}catch(e){storageOK=false;toast('浏览器记录未保存，请先导出。');return Promise.resolve(false)}}return persistCandidate(db).then(()=>true,error=>{toast((window.LouieGateway?'云端未保存：':'未写入本地：')+error.message);return false})};
const browserFileOp=fileOp;
fileOp=async function(mode,key,value){
if(window.LouiePublicSite&&mode==='get'&&window.LouiePublished?.files?.[key]){
  return readPublishedFile(window.LouiePublished.files[key]);
}
if(!localDisk)return browserFileOp(mode,key,value);if(mode==='put'){await diskRequest('/api/files/'+encodeURIComponent(key),{method:'PUT',body:value});return key}if(mode==='delete'){await diskRequest('/api/files/'+encodeURIComponent(key),{method:'DELETE'});return}const response=await diskRequest('/api/files/'+encodeURIComponent(key));const raw=await response.blob(),metadata=db.materials.find(m=>m.fileId===key);return new Blob([raw],{type:metadata?.mime||'application/octet-stream'})};
window.addEventListener('beforeunload',event=>{if(diskPending||diskError){event.preventDefault();event.returnValue=''}});
// Reassemble verified large-file chunks while keeping old single-file URLs readable.
async function readPublishedFile(file){
  const max=20*1024*1024*1024;
  const validUrl=url=>typeof url==='string'&&/^site-files\/[a-f0-9]{40}\.[a-z0-9]{1,8}$/.test(url);
  if(Array.isArray(file.parts)){
    if(!Number.isInteger(file.size)||file.size<=0||file.size>max||!file.parts.length||file.parts.length>200||
      file.parts.some(part=>!validUrl(part.url)||!Number.isInteger(part.size)||part.size<=0||part.size>32*1024*1024||
        !/^[a-f0-9]{64}$/.test(part.sha256))||file.parts.reduce((sum,part)=>sum+part.size,0)!==file.size)
      throw Error('附件分片信息无效。');
    const chunks=[];
    for(const part of file.parts){
      const response=await fetch(part.url);
      if(!response.ok)throw Error('附件暂时无法读取，请重试。');
      const raw=await response.arrayBuffer();
      if(raw.byteLength!==part.size)throw Error('附件分片不完整，请重试。');
      const digest=await crypto.subtle.digest('SHA-256',raw);
      const sha=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
      if(sha!==part.sha256)throw Error('附件分片校验失败，请重试。');
      chunks.push(raw);
    }
    return new Blob(chunks,{type:file.mime||'application/octet-stream'});
  }
  if(!validUrl(file.url))throw Error('附件链接无效。');
  const response=await fetch(file.url);
  if(!response.ok)throw Error('附件暂时无法读取。');
  const raw=await response.arrayBuffer();
  if(raw.byteLength>max)throw Error('附件超过20 GiB。');
  return new Blob([raw],{type:file.mime||'application/octet-stream'});
}
const baseLocalRender=render;
render=function(){baseLocalRender();applyTheme();paintSaveStatus();if(page==='settings'&&localDisk)void refreshPublishStatus()};
async function refreshPublishStatus(){
  const node=$('#autoPublishStatus');
  if(window.LouieGateway){if(node){node.hidden=true;node.textContent=''}return}
  if(!node)return;
  try{
    const response=await diskRequest('/api/publish/status');
    const status=await response.json();
    node.textContent=status.error?'自动发布待重试 · '+status.error:'';
    node.hidden=!status.error;
  }catch(_){node.hidden=false;node.textContent='自动发布服务暂时无法连接。'}
}

todayView=function(){const tasks=db.tasks.filter(t=>t.date===today()&&(window.LouieProjectScope?.matches(t)??true)),sessions=db.sessions.map((s,i)=>({s,i})).filter(x=>x.s.date===today()&&(window.LouieProjectScope?.matches(x.s)??true)).reverse(),minutes=sessions.reduce((a,x)=>a+x.s.minutes,0),done=tasks.filter(t=>t.done).length;return `<div class="pagehead"><div><h1>今日学习</h1><p class="muted">${today()} <span class="day-summary">${done}/${tasks.length} 项完成 · ${minutes} 分钟</span></p></div><div class="actions"><button onclick="plan()">安排今日任务</button><button class="primary" onclick="taskForm()">＋ 添加任务</button></div></div><div class="today-layout"><section class="card today-tasks"><h2>今日任务</h2>${tasks.length?tasks.map(t=>`<div class="row"><div><label class="check"><input type="checkbox" ${t.done?'checked':''} onchange="toggleTask('${t.id}')"><span class="${t.done?'done':''}">${esc(t.title)}</span></label><small>${esc(subjectLabel(t.subject))} · ${t.minutes} 分钟</small></div><div class="actions"><button onclick="startFocus('${t.id}')" ${t.done?'disabled':''}>开始</button><button onclick="removeTask('${t.id}')" aria-label="删除任务">×</button></div></div>`).join(''):'<p class="empty">今天还没有任务。</p>'}</section><section class="card today-focus"><h2>专注计时</h2><div class="focus-number">${timer?'进行中':db.settings.focus}<small>${timer?'':'分钟'}</small></div><div class="actions"><button class="primary" onclick="startFocus()">${timer?'继续计时':'开始专注'}</button><button onclick="openFocusSettings()">调整时长</button><button onclick="sessionForm()">记录学习</button></div></section></div><section class="card"><h2>今日记录</h2>${sessions.length?sessions.map(({s,i})=>`<div class="row"><div><b>${esc(subjectLabel(s.subject))}</b><span class="muted"> · ${s.minutes} 分钟</span>${s.note?`<p class="session-note">${esc(s.note)}</p>`:''}</div><div class="actions"><button onclick="sessionForm(${i})">编辑</button><button onclick="deleteSession(${i})">删除</button></div></div>`).join(''):'<p class="empty">完成一段学习后，记录在这里。</p>'}</section>`};
knowledgeView=function(){return `<div class="pagehead"><div><h1>专业课</h1></div></div>${chapters.map(([s,cs])=>mapSection(s,cs,s)).join('')}`};
function mathView(){return `<div class="pagehead"><div><h1>数学</h1></div></div>${mathChapters.map(([s,cs])=>mapSection(s,cs,'数学二')).join('')}`};
const fullLibraryView=libraryView;
libraryView=function(){return fullLibraryView().replace('<span class="eyebrow">YOUR KNOWLEDGE, ORGANIZED</span>','').replace('<p class="muted">资料各归其位，学习随时继续。</p>','').replace(/<p class="muted" style="font-size:12px">附件保存在当前浏览器[\s\S]*?<\/p>/,'').replace('<div class="empty-icon">↥</div><h2>给你的学习资料安一个家</h2><p>上传本地 PDF、文档、图片，或收藏课程和网盘链接。<br>先放正在使用的资料，不必一次整理全部。</p>','<p>还没有资料。</p>')};
const fullTrackingView=trackingView;
trackingView=function(){return fullTrackingView().replace('<span class="eyebrow">STEADY STEPS, REAL PROGRESS</span>','').replace('<p class="muted">看见投入，也记住下一步。</p>','').replace(/<small>仅统计已记录的实际分钟，不含未确认的计时。<\/small>/,'').replace(/<section class="card"><h2>正在学习的资料<\/h2>[\s\S]*?<\/section>/,'').replace('<p class="empty">没有虚拟示例记录。你的第一段真实学习会从这里开始。</p>','<p class="empty">暂无学习记录。</p>').replace('<small>显示最近60条；完整记录包含在备份里。</small>','')};
const fullErrorsView=errorsView;
errorsView=function(){return fullErrorsView().replace('<h1>错过的题，下次拿回来。</h1>','<h1>错题与复习</h1>').replace('<p class="muted">先遮住答案重做，再评价记忆。重复失败会重新从 1 天开始。</p>','').replace('这里还没有记录。做题遇到卡点时再添加，不需要先整理旧笔记。','暂无错题。')};
infoCategory='公告';
const fullInfoView=resourcesView;
resourcesView=function(){return fullInfoView().replace('<span class="eyebrow">ADMISSIONS / VERIFIED SOURCES</span>','').replace('<p class="muted">只保留会影响报名、考试和择校的重要信息。</p>','').replace('<br><small>定期查询由本机Codex执行，需电脑开机、联网并保持应用运行；网页自身不会在关闭后抓取信息。刷新仅载入已核验内容，不代表已重新联网核验。</small>','').replace(/<div class="note">当前资料范围：[\s\S]*?<\/div>/,`<p class="muted">资料范围：南理工计算机学院相关专硕 / 全国统考</p>`).replace('<section class="card"><h2>最近核验记录</h2>','<section class="card"><details><summary>核验记录</summary>').replace('<small>不能访问原文或不能确认统计口径的信息标为待核实，不用搜索摘要填造录取分数。</small></section>','</details></section>')};
settingsView=function(){return `<div class="pagehead"><h1>设置</h1></div>${themePicker()}<section class="card"><h2>数据管理</h2>${localDisk?`<p id="autoPublishStatus" role="status" hidden></p>`:''}${localDisk&&!window.LouieGateway?`<details><summary>文件位置</summary><label>学习记录<span class="local-path">${esc(localDisk.dataPath)}</span></label><label>资料附件<span class="local-path">${esc(localDisk.filesPath)}</span></label></details>`:'<p>学习记录与附件保存在私人云端。</p>'}<details><summary>导入与备份</summary><div class="actions" style="margin-top:18px"><button onclick="exportData()">导出完整备份</button><button onclick="document.querySelector('#importFile').click()">导入旧记录 / 备份</button><input id="importFile" type="file" accept="application/json,.json" hidden onchange="importData(this.files[0]);this.value=''"></div><p class="muted">导入会替换当前学习记录。</p></details></section>`};
const previousDiskDelete=deleteMaterial;
deleteMaterial=async function(id){if(!localDisk)return previousDiskDelete(id);if(!confirm('删除这份资料？'))return;const original=db.materials,m=original.find(x=>x.id===id);db.materials=original.filter(x=>x.id!==id);try{await persistCandidate(db)}catch(e){db.materials=original;toast('资料未删除：'+e.message);render();return}closeModal();render();if(m.fileId)fileOp('delete',m.fileId).catch(()=>toast('资料已移出列表，原附件仍保留在本地。'))};
const themes=[
{id:'blue',name:'雾蓝',bg:'#eff3f7',tint:'#dfeaf2',accent:'#456783',hover:'#37566f',soft:'#e6eef5',line:'#e0e6ed'},
{id:'green',name:'苔绿',bg:'#f0f4f0',tint:'#e0ecdf',accent:'#476b59',hover:'#365744',soft:'#e6efe8',line:'#e0e7df'},
{id:'yellow',name:'奶油黄',bg:'#f8f5ec',tint:'#f0e7c9',accent:'#806b3b',hover:'#69562d',soft:'#f4eedc',line:'#eae5d9'},
{id:'pink',name:'烟粉',bg:'#f7f1f3',tint:'#eedee5',accent:'#935f76',hover:'#794b61',soft:'#f3e6ec',line:'#eadfe5'},
{id:'purple',name:'暮紫',bg:'#f3f1f7',tint:'#e8e0f1',accent:'#79638d',hover:'#645075',soft:'#ece7f3',line:'#e5e0ed'},
{id:'stone',name:'暖石',bg:'#f4f3f0',tint:'#e9e6de',accent:'#68695f',hover:'#515348',soft:'#eaece5',line:'#e5e4df'}
];
function selectedTheme(){return themes.find(t=>t.id===db.appearance?.theme)||themes[0]}
function applyTheme(){const t=selectedTheme();const style=document.documentElement.style;for(const [key,value] of Object.entries({'--bg':t.bg,'--tint':t.tint,'--green':t.accent,'--accent-hover':t.hover,'--accent-soft':t.soft,'--line':t.line}))style.setProperty(key,value);document.querySelectorAll?.('[data-theme-choice]').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.themeChoice===t.id)))}
function setTheme(id){if(!themes.some(t=>t.id===id))return;db.appearance={...(db.appearance||{}),theme:id};applyTheme();save()}
function themePicker(){const current=selectedTheme().id;return `<section class="card appearance-card"><h2>配色</h2><div class="theme-options" role="radiogroup" aria-label="网站配色">${themes.map(t=>`<button class="theme-choice" type="button" role="radio" aria-checked="${t.id===current}" aria-label="${t.name}" data-theme-choice="${t.id}" style="--sample-bg:${t.bg};--sample-accent:${t.accent};--sample-soft:${t.soft}" onclick="setTheme('${t.id}')"><span class="theme-sample" aria-hidden="true"><i></i><span class="sample-paper"><b></b><em></em></span></span><span class="theme-name">${t.name}<span class="theme-tick" aria-hidden="true">✓</span></span></button>`).join('')}</div></section>`}
const appearanceDataValid=validData;
validData=function(d){return appearanceDataValid(d)&&(d.appearance===undefined||(d.appearance&&typeof d.appearance==='object'&&themes.some(t=>t.id===d.appearance.theme)))};

if(localDisk&&localDisk.data===null)save();

render();

window.LouieAppReady=true;

// Shared dismissal behavior for menus, drawers and dialog backdrops.
function dismissSiteOverlays(target){
  document.querySelectorAll('details[open]').forEach(panel=>{if(panel.matches('.work-comm-clean,.work-mail-fold,.work-mail-quote,.work-bg-fold,.work-sub-mail,.work-inquiry-reminders,.work-note,.work-editor-settings,.work-editor-followup'))return;if(!target||!panel.contains(target))panel.open=false});
  const panel=document.querySelector('#tripDaysPanel'),toggle=document.querySelector('#tripDaysToggle');
  if(panel&&!panel.hidden&&(!target||!panel.contains(target)&&!toggle?.contains(target)))window.toggleTripDays?.(false);
}
document.addEventListener('pointerdown',event=>{dismissSiteOverlays(event.target);if(window.LouieTravelReady&&typeof sendTravel==='function')sendTravel({kind:'dismiss-overlays'})});
document.addEventListener('keydown',event=>{if(event.key==='Escape')dismissSiteOverlays(null)});
for(const name of ['input','change'])document.addEventListener(name,event=>{const form=event.target.closest?.('dialog form');if(form)form.dataset.louieDirty='true'});
let siteBackdropPress=false;
document.addEventListener('pointerdown',event=>{const dialog=document.querySelector('#modal');if(!dialog?.open)return;const r=dialog.getBoundingClientRect();siteBackdropPress=event.target===dialog&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)});
document.addEventListener('click',event=>{
  const dialog=document.querySelector('#modal');if(!dialog?.open||!siteBackdropPress)return;siteBackdropPress=false;
  const r=dialog.getBoundingClientRect();if(event.target!==dialog||event.clientX>=r.left&&event.clientX<=r.right&&event.clientY>=r.top&&event.clientY<=r.bottom)return;
  if(dialog.querySelector('form[data-louie-dirty="true"]')&&!confirm('内容尚未保存，确定关闭？'))return;
  closeModal();
});
