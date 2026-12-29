/* Visual 3D AI Company Control Console (AI 总部 · Muse 统筹中心). Owner-only. */
(() => {
  const owner = () => window.LouieAccessRole === 'edit' && !window.LouiePrivatePage;
  const uid = prefix => prefix + '-' + Math.random().toString(36).slice(2, 9);
  const nowIso = () => new Date().toISOString();
  const fmtTime = iso => {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: false
      }).format(new Date(iso));
    } catch { return String(iso).slice(0, 16); }
  };

  const DEFAULT_EMPLOYEES = [
    {
      id: 'muse',
      name: 'Muse',
      role: '首席统筹官 · 全局总管',
      shortRole: '统筹总管',
      platform: 'Meta Muse · 指挥中枢',
      launchUrl: 'https://muse.meta.ai/',
      accent: '#f0c46c',
      status: 'orchestrating',
      isCoordinator: true,
      builtin: true,
      specialty: '统筹全局、拆解总裁目标、精准派单给各 AI 员工、跟进协同节奏与汇总决策报告'
    },
    {
      id: 'codex',
      name: 'Codex',
      role: '首席研发工程师',
      shortRole: '研发工程',
      platform: 'OpenAI Codex',
      launchUrl: 'https://chatgpt.com/codex',
      accent: '#32d48f',
      status: 'working',
      isCoordinator: false,
      builtin: true,
      specialty: '复杂代码架构、后端/脚本实现、代码审查排错、性能优化与自动化测试'
    },
    {
      id: 'antigravity',
      name: 'Antigravity',
      role: '全栈本地执行官',
      shortRole: '全栈特工',
      platform: 'Google Antigravity',
      launchUrl: '',
      accent: '#7b8cff',
      status: 'working',
      isCoordinator: false,
      builtin: true,
      specialty: '本机全栈开发、Blender 3D 建模、邮件/文件自动化、网站构建部署与端到端实测'
    },
    {
      id: 'trae',
      name: 'Trae',
      role: '前端与 IDE 工程师',
      shortRole: 'IDE 前端',
      platform: 'Trae IDE',
      launchUrl: 'https://www.trae.cn/',
      accent: '#3be0b8',
      status: 'idle',
      isCoordinator: false,
      builtin: true,
      specialty: '前端页面搭建、UI 交互精修、组件重构与 IDE 内快速工程迭代'
    },
    {
      id: 'gemini',
      name: 'Gemini 网页版',
      role: '首席研究与知识官',
      shortRole: '深度研究',
      platform: 'Google Gemini Web',
      launchUrl: 'https://gemini.google.com/',
      accent: '#58a6ff',
      status: 'idle',
      isCoordinator: false,
      builtin: true,
      specialty: '深度资料调研、长文档/PDF 分析、竞品与行业拆解、多语言润色与方案构思'
    },
    {
      id: 'workbuddy',
      name: 'WorkBuddy',
      role: '商务协同与效率管家',
      shortRole: '办公协同',
      platform: 'WorkBuddy AI',
      launchUrl: '',
      accent: '#f5a542',
      status: 'idle',
      isCoordinator: false,
      builtin: true,
      specialty: '办公协同、跟单与商务表格整理、日程排期、周报与日常行政效率支持'
    },
    {
      id: 'google_media',
      name: 'Google 影像官',
      role: '视频与图片创意总监',
      shortRole: '视觉影像',
      platform: 'Google Flow · Veo · Whisk · Imagen',
      launchUrl: 'https://labs.google/fx/tools/flow',
      extraLinks: [
        { label: 'Flow 视频', url: 'https://labs.google/fx/tools/flow' },
        { label: 'Whisk 创意生图', url: 'https://labs.google/fx/tools/whisk' },
        { label: 'ImageFX', url: 'https://labs.google/fx/tools/image-fx' }
      ],
      accent: '#ff5e9c',
      status: 'idle',
      isCoordinator: false,
      builtin: true,
      specialty: 'AI 视频生成（Flow / Veo）、商业海报与产品视觉生成（Imagen / Whisk）、分镜脚本与电影级提示词'
    }
  ];

  const STATUS_OPTIONS = [
    { id: 'working', label: '执行中', color: '#3ce6a5' },
    { id: 'idle', label: '待命', color: '#9aa3b2' },
    { id: 'reporting', label: '待汇报', color: '#f5c869' },
    { id: 'paused', label: '休整中', color: '#6b7280' }
  ];
  const MUSE_STATUS_OPTIONS = [
    { id: 'orchestrating', label: '统筹全局', color: '#f5c869' },
    { id: 'working', label: '深度分析', color: '#3ce6a5' },
    { id: 'reporting', label: '汇报就绪', color: '#f5c869' },
    { id: 'idle', label: '待命值守', color: '#9aa3b2' }
  ];

  const LOCAL_PROVIDER_KEY = 'louie-aihq-custom-provider-v1';
  let stageCtrl = null;
  let threeLoadPromise = null;
  let selectedEmpId = 'muse';
  let activeTab = 'employee'; // 'employee' | 'muse' | 'roster'
  let activeDirectiveId = '';
  let cameraMode = 'overview';
  let isOrchestrating = false;
  let isSummarizing = false;
  let chattingEmpId = '';
  let isFullscreen = false;

  function loadCustomProvider() {
    try {
      const raw = localStorage.getItem(LOCAL_PROVIDER_KEY);
      if (!raw) return { enabled: false, baseUrl: '', model: '', apiKey: '' };
      const parsed = JSON.parse(raw);
      return {
        enabled: !!parsed?.enabled,
        baseUrl: String(parsed?.baseUrl || ''),
        model: String(parsed?.model || ''),
        apiKey: String(parsed?.apiKey || '')
      };
    } catch { return { enabled: false, baseUrl: '', model: '', apiKey: '' }; }
  }

  function saveCustomProvider(cfg) {
    try { localStorage.setItem(LOCAL_PROVIDER_KEY, JSON.stringify(cfg)); } catch {}
  }

  function activeCustomProviderPayload() {
    const cfg = loadCustomProvider();
    if (!cfg.enabled || !cfg.baseUrl.trim() || !cfg.model.trim() || !cfg.apiKey.trim()) return undefined;
    return { baseUrl: cfg.baseUrl.trim(), model: cfg.model.trim(), apiKey: cfg.apiKey.trim() };
  }

  function ensureCompanyData() {
    db.personal ??= {};
    if (!db.personal.aiCompany || typeof db.personal.aiCompany !== 'object') {
      db.personal.aiCompany = {
        companyName: 'Louie AI Corp',
        companyNote: '个人全栈与业务 AI 公司：支持 ODM 国际业务、网站与 3D 工程、深度调研及视觉视频内容创作。',
        employees: structuredClone(DEFAULT_EMPLOYEES),
        directives: [],
        chats: {}
      };
    }
    const co = db.personal.aiCompany;
    if (!Array.isArray(co.employees) || !co.employees.length) {
      co.employees = structuredClone(DEFAULT_EMPLOYEES);
    }
    if (!co.employees.some(e => e.id === 'muse')) {
      co.employees.unshift(structuredClone(DEFAULT_EMPLOYEES[0]));
    }
    if (!Array.isArray(co.directives)) co.directives = [];
    if (!co.chats || typeof co.chats !== 'object') co.chats = {};
    if (!co.employees.some(e => e.id === selectedEmpId)) selectedEmpId = 'muse';
    if (!activeDirectiveId && co.directives.length) activeDirectiveId = co.directives[0].id;
    return co;
  }

  function persistCompany() {
    try { save(); } catch (err) { console.warn('aiHq save failed', err); }
    sync3D();
  }

  function assetUrl(path) {
    const tag = window.LouieAssetCommit;
    return tag ? path + '?v=' + encodeURIComponent(tag) : path;
  }

  function loadThreeEngine() {
    if (window.LouieAiHq3DReady && window.LouieAiHq3D) return Promise.resolve(window.LouieAiHq3D);
    if (threeLoadPromise) return threeLoadPromise;
    threeLoadPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = assetUrl('ai-hq-3d.js');
      s.async = true;
      s.onload = () => window.LouieAiHq3D ? resolve(window.LouieAiHq3D) : reject(Error('3D 引擎初始化失败'));
      s.onerror = () => reject(Error('3D 引擎文件加载失败'));
      document.head.appendChild(s);
    }).catch(err => { threeLoadPromise = null; throw err; });
    return threeLoadPromise;
  }

  function getEmployeeActiveTask(co, empId) {
    for (const d of co.directives) {
      if (d.status === 'done') continue;
      const found = (d.tasks || []).find(t => t.employeeId === empId && t.status !== 'done');
      if (found) return found.title;
    }
    return '';
  }

  function build3DEmployeePayload(co) {
    return co.employees.map(e => ({
      ...e,
      currentTask: e.id === 'muse'
        ? (isOrchestrating ? '正在拆解总裁指令…' : (co.directives.find(d => d.status !== 'done')?.title || ''))
        : getEmployeeActiveTask(co, e.id)
    }));
  }

  function sync3D() {
    if (!stageCtrl) return;
    const co = ensureCompanyData();
    stageCtrl.setEmployees(build3DEmployeePayload(co));
    stageCtrl.selectEmployee(selectedEmpId, false);
  }

  function destroyStage() {
    if (stageCtrl) {
      stageCtrl.destroy();
      stageCtrl = null;
    }
    isFullscreen = false;
  }

  function safeHref(url) {
    if (!url || typeof url !== 'string') return '';
    try {
      const u = new URL(url.trim());
      return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : '';
    } catch { return ''; }
  }

  function copyText(str, okMsg = '已复制到剪贴板') {
    if (!str) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(str).then(() => window.toast?.(okMsg)).catch(() => fallbackCopy(str, okMsg));
    } else {
      fallbackCopy(str, okMsg);
    }
  }

  function fallbackCopy(str, okMsg) {
    const ta = document.createElement('textarea');
    ta.value = str;
    ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); window.toast?.(okMsg); } catch {}
    ta.remove();
  }

  function statusLabel(emp) {
    const list = emp.isCoordinator ? MUSE_STATUS_OPTIONS : STATUS_OPTIONS;
    return (list.find(x => x.id === emp.status) || list[0]).label;
  }

  function statusColor(emp) {
    const list = emp.isCoordinator ? MUSE_STATUS_OPTIONS : STATUS_OPTIONS;
    return (list.find(x => x.id === emp.status) || list[0]).color;
  }

  function empTasks(co, empId) {
    const list = [];
    for (const d of co.directives) {
      for (const t of (d.tasks || [])) {
        if (t.employeeId === empId) list.push({ directive: d, task: t });
      }
    }
    return list;
  }

  function renderInspector() {
    const panel = document.getElementById('aihqInspectorBody');
    const hud = document.getElementById('aihqHudStats');
    const co = ensureCompanyData();
    if (hud) {
      const workingCount = co.employees.filter(e => e.status === 'working' || e.status === 'orchestrating').length;
      const openTasks = co.directives.reduce((n, d) => n + (d.tasks || []).filter(t => t.status !== 'done').length, 0);
      hud.textContent = `${co.employees.length} 位 AI 员工 · ${workingCount} 位在岗执行 · ${openTasks} 项待完成派单`;
    }
    document.querySelectorAll('.aihq-tabs button[data-aihq-tab]').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.aihqTab === activeTab);
    });
    if (!panel) return;

    if (activeTab === 'employee') panel.innerHTML = renderEmployeeTab(co);
    else if (activeTab === 'muse') panel.innerHTML = renderMuseTab(co);
    else panel.innerHTML = renderRosterTab(co);
  }

  function renderEmployeeTab(co) {
    const emp = co.employees.find(e => e.id === selectedEmpId) || co.employees[0];
    const stOpts = emp.isCoordinator ? MUSE_STATUS_OPTIONS : STATUS_OPTIONS;
    const assigned = empTasks(co, emp.id);
    const openAssigned = assigned.filter(x => x.task.status !== 'done');
    const doneAssigned = assigned.filter(x => x.task.status === 'done').slice(0, 6);
    const chats = (co.chats[emp.id] || []).slice(-14);
    const links = [];
    if (safeHref(emp.launchUrl)) links.push({ label: `打开 ${emp.name} ↗`, url: safeHref(emp.launchUrl) });
    if (Array.isArray(emp.extraLinks)) {
      for (const l of emp.extraLinks) {
        const href = safeHref(l?.url);
        if (href && !links.some(x => x.url === href)) links.push({ label: l.label + ' ↗', url: href });
      }
    }

    return `
      <div class="aihq-emp-strip" role="tablist" aria-label="切换 AI 员工">
        ${co.employees.map(e => `
          <button type="button" class="aihq-chip ${e.id === emp.id ? 'is-selected' : ''}" data-select-emp="${esc(e.id)}">
            <span class="aihq-dot" style="background:${esc(statusColor(e))}"></span>
            <span>${esc(e.name)}</span>
          </button>
        `).join('')}
      </div>

      <div class="aihq-hero" style="--emp-accent:${esc(emp.accent || '#f0c46c')}">
        <div class="aihq-hero-top">
          <div class="aihq-avatar-badge" style="border-color:${esc(emp.accent || '#f0c46c')};color:${esc(emp.accent || '#f0c46c')}">
            ${esc(emp.name.slice(0, 2).toUpperCase())}
          </div>
          <div class="aihq-hero-meta">
            <h3>${esc(emp.name)} ${emp.isCoordinator ? '<span class="aihq-crown">统筹总管</span>' : ''}</h3>
            <p class="aihq-hero-role">${esc(emp.role)}</p>
            <p class="aihq-hero-plat">${esc(emp.platform || 'AI 员工')}</p>
          </div>
          <button type="button" class="aihq-ghost-btn" data-edit-emp="${esc(emp.id)}" title="编辑员工档案">编辑</button>
        </div>
        <p class="aihq-spec">${esc(emp.specialty || '暂未填写专长描述。')}</p>

        <div class="aihq-status-row" aria-label="工位状态">
          ${stOpts.map(opt => `
            <button type="button" class="aihq-st-btn ${emp.status === opt.id ? 'is-on' : ''}" data-set-status="${esc(opt.id)}" data-emp-id="${esc(emp.id)}">
              <i style="background:${opt.color}"></i>${esc(opt.label)}
            </button>
          `).join('')}
        </div>

        ${links.length ? `
          <div class="aihq-link-row">
            ${links.map(l => `<a class="aihq-launch-link" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}</a>`).join('')}
          </div>
        ` : ''}
      </div>

      <section class="aihq-block">
        <div class="aihq-block-head">
          <h4>工位在手任务 (${openAssigned.length})</h4>
          <button type="button" class="aihq-mini-btn" data-quick-assign="${esc(emp.id)}">＋ 手动派单</button>
        </div>
        ${openAssigned.length ? openAssigned.map(({ directive, task }) => renderTaskCard(directive, task, emp)).join('')
          : `<p class="aihq-empty">目前没有未完成派单。可以在下方给 Muse 下达总裁指令，或直接点击「手动派单」。</p>`}
        ${doneAssigned.length ? `
          <details class="aihq-done-fold">
            <summary>近期已完成 (${doneAssigned.length})</summary>
            ${doneAssigned.map(({ directive, task }) => renderTaskCard(directive, task, emp)).join('')}
          </details>
        ` : ''}
      </section>

      <section class="aihq-block aihq-chat-block">
        <div class="aihq-block-head">
          <h4>与 ${esc(emp.name)} 1v1 沟通</h4>
          ${chats.length ? `<button type="button" class="aihq-mini-btn" data-clear-chat="${esc(emp.id)}">清空记录</button>` : ''}
        </div>
        <div class="aihq-chat-log" id="aihqChatLog">
          ${chats.length ? chats.map((m, idx) => `
            <div class="aihq-msg is-${m.role === 'user' ? 'boss' : 'emp'}">
              <div class="aihq-msg-meta">${m.role === 'user' ? '老板 Louie' : esc(emp.name)} · ${esc(fmtTime(m.at))}</div>
              <div class="aihq-msg-body">${esc(m.content).replace(/\n/g, '<br>')}</div>
              ${m.readyPrompt ? `
                <div class="aihq-prompt-box">
                  <div class="aihq-prompt-head">
                    <span>可直接发给 ${esc(emp.platform || emp.name)} 的指令</span>
                    <button type="button" class="aihq-copy-btn" data-copy-chat-prompt="${esc(emp.id)}:${idx}">复制 Prompt</button>
                  </div>
                  <pre>${esc(m.readyPrompt)}</pre>
                </div>
              ` : ''}
            </div>
          `).join('') : `<p class="aihq-empty">直接向 ${esc(emp.name)} 提问、细化方案或让 TA 帮你打磨要发给 ${esc(emp.platform || '对应工具')} 的精准提示词。</p>`}
        </div>
        <form class="aihq-chat-form" data-emp-chat-form="${esc(emp.id)}">
          <input name="message" type="text" placeholder="给 ${esc(emp.name)} 发消息…" maxlength="2000" autocomplete="off" ${chattingEmpId === emp.id ? 'disabled' : ''}>
          <button type="submit" class="aihq-gold-btn" ${chattingEmpId === emp.id ? 'disabled' : ''}>${chattingEmpId === emp.id ? '回复中…' : '发送'}</button>
        </form>
      </section>
    `;
  }

  function renderTaskCard(directive, task, emp) {
    const done = task.status === 'done';
    const nextStatus = task.status === 'todo' ? 'working' : (task.status === 'working' ? 'done' : 'todo');
    const stText = task.status === 'done' ? '已完成' : (task.status === 'working' ? '执行中' : '待开始');
    return `
      <article class="aihq-task-card ${done ? 'is-done' : ''}">
        <div class="aihq-task-top">
          <span class="aihq-prio is-${esc((task.priority || 'P1').toLowerCase())}">${esc(task.priority || 'P1')}</span>
          <strong class="aihq-task-title">${esc(task.title)}</strong>
          <button type="button" class="aihq-task-st is-${esc(task.status)}" data-cycle-task="${esc(directive.id)}:${esc(task.id)}:${nextStatus}">${stText}</button>
        </div>
        ${task.reason ? `<p class="aihq-task-reason">Muse 派单理由：${esc(task.reason)}</p>` : ''}
        ${task.brief ? `<p class="aihq-task-brief">${esc(task.brief)}</p>` : ''}
        ${task.expectedOutput ? `<p class="aihq-task-exp">预期产出：${esc(task.expectedOutput)}</p>` : ''}
        ${task.readyPrompt ? `
          <div class="aihq-prompt-box">
            <div class="aihq-prompt-head">
              <span>专属执行 Prompt</span>
              <button type="button" class="aihq-copy-btn" data-copy-task-prompt="${esc(directive.id)}:${esc(task.id)}">一键复制</button>
            </div>
            <pre>${esc(task.readyPrompt)}</pre>
          </div>
        ` : ''}
        <details class="aihq-output-fold" ${task.output ? 'open' : ''}>
          <summary>${task.output ? '已回填产出成果（点击编辑）' : '回填员工产出（供 Muse 全局汇总）'}</summary>
          <textarea class="aihq-output-input" rows="3" placeholder="把 ${esc(emp?.name || '该员工')} 的真实产出、链接或结论贴在这里…" data-task-output="${esc(directive.id)}:${esc(task.id)}">${esc(task.output || '')}</textarea>
        </details>
      </article>
    `;
  }

  function renderMuseTab(co) {
    const d = co.directives.find(x => x.id === activeDirectiveId) || co.directives[0];
    const empById = new Map(co.employees.map(e => [e.id, e]));
    if (!d) {
      return `
        <div class="aihq-muse-empty">
          <h3>Muse 全局指挥台就绪</h3>
          <p>在左侧 3D 办公室底部的<strong>「总裁指令台」</strong>输入一个目标，Muse 会自动评估 Codex、Gemini 网页版、Antigravity、Trae、WorkBuddy、Google 影像官等员工的特长，完成拆解派单并点亮 3D 办公室中的流光连线。</p>
          <div class="aihq-sample-pills">
            <button type="button" data-fill-directive="帮我策划一个 Cudy 新款 5G 路由器的海外宣传短视频，同时做一版产品介绍落地页并整理客户邮件话术">示例：新品短视频 + 落地页 + 邮件</button>
            <button type="button" data-fill-directive="帮我把个人网站再升级一轮：调研优秀个人数字花园设计，输出前端重构方案和视觉素材提示词">示例：个人网站升级全流程</button>
          </div>
        </div>
      `;
    }
    const tasks = d.tasks || [];
    const doneCount = tasks.filter(t => t.status === 'done').length;
    const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

    return `
      <div class="aihq-dir-bar">
        <select class="aihq-dir-select" id="aihqDirectiveSelect" aria-label="选择历史总裁指令">
          ${co.directives.map(item => `<option value="${esc(item.id)}" ${item.id === d.id ? 'selected' : ''}>${esc(item.title)} (${esc(fmtTime(item.createdAt))})</option>`).join('')}
        </select>
        <button type="button" class="aihq-mini-btn" data-replay-beams="${esc(d.id)}" title="重放 3D 派单光束">重放光束</button>
        <button type="button" class="aihq-mini-btn is-danger" data-del-directive="${esc(d.id)}">删除</button>
      </div>

      <div class="aihq-muse-card">
        <div class="aihq-muse-card-head">
          <span class="aihq-crown">Muse 统筹总览</span>
          <span class="aihq-muted">${esc(fmtTime(d.createdAt))} · ${esc(d.provider || 'DeepSeek')}</span>
        </div>
        <h3>${esc(d.title)}</h3>
        <p class="aihq-dir-orig">总裁原话：${esc(d.directive)}</p>
        <div class="aihq-muse-strategy">${esc(d.museSummary || '').replace(/\n/g, '<br>')}</div>

        <div class="aihq-progress-row">
          <div class="aihq-progress-track"><span style="width:${pct}%"></span></div>
          <span>${doneCount}/${tasks.length} 完成 (${pct}%)</span>
        </div>

        <div class="aihq-muse-actions">
          <button type="button" class="aihq-gold-btn" data-muse-summarize="${esc(d.id)}" ${isSummarizing ? 'disabled' : ''}>
            ${isSummarizing ? 'Muse 汇总中…' : '✦ 让 Muse 全局汇总汇报'}
          </button>
          <button type="button" class="aihq-ghost-btn" data-toggle-dir-done="${esc(d.id)}">
            ${d.status === 'done' ? '重新激活任务' : '标记总任务结案'}
          </button>
        </div>
      </div>

      ${d.summaryReport ? `
        <section class="aihq-block aihq-summary-box">
          <h4>Muse 全局决策汇报 ${Number.isFinite(d.summaryReport.completionScore) ? `· 完成度 ${d.summaryReport.completionScore}%` : ''}</h4>
          <div class="aihq-muse-strategy">${esc(d.summaryReport.answer).replace(/\n/g, '<br>')}</div>
          ${Array.isArray(d.summaryReport.nextActions) && d.summaryReport.nextActions.length ? `
            <ul class="aihq-next-list">
              ${d.summaryReport.nextActions.map(a => `<li>${esc(a)}</li>`).join('')}
            </ul>
          ` : ''}
        </section>
      ` : ''}

      ${Array.isArray(d.workflow) && d.workflow.length ? `
        <section class="aihq-block">
          <h4>协同流转路线</h4>
          <ol class="aihq-flow-list">
            ${d.workflow.map(w => {
              const fromN = empById.get(w.fromId)?.name || w.fromId;
              const toN = empById.get(w.toId)?.name || w.toId;
              return `<li><span class="aihq-flow-arrow">${esc(fromN)} → ${esc(toN)}</span><span>${esc(w.note)}</span></li>`;
            }).join('')}
          </ol>
        </section>
      ` : ''}

      <section class="aihq-block">
        <h4>各员工派单清单 (${tasks.length})</h4>
        ${tasks.map(t => {
          const e = empById.get(t.employeeId);
          return `
            <div class="aihq-dispatch-wrap">
              <div class="aihq-dispatch-owner">
                <button type="button" class="aihq-emp-jump" data-select-emp="${esc(t.employeeId)}">
                  <i style="background:${esc(e?.accent || '#f0c46c')}"></i>
                  <strong>${esc(e?.name || t.employeeId)}</strong>
                  <span>${esc(e?.role || '')}</span>
                </button>
                ${safeHref(e?.launchUrl) ? `<a class="aihq-mini-link" href="${esc(safeHref(e.launchUrl))}" target="_blank" rel="noopener noreferrer">打开工具 ↗</a>` : ''}
              </div>
              ${renderTaskCard(d, t, e)}
            </div>
          `;
        }).join('')}
      </section>
    `;
  }

  function renderRosterTab(co) {
    const customCfg = loadCustomProvider();
    return `
      <section class="aihq-block">
        <div class="aihq-block-head">
          <h4>公司设定（供 Muse 统筹参考）</h4>
        </div>
        <label class="aihq-field">
          <span>公司名称</span>
          <input type="text" id="aihqCompanyName" value="${esc(co.companyName || 'Louie AI Corp')}" maxlength="60">
        </label>
        <label class="aihq-field">
          <span>公司主营业务与上下文</span>
          <textarea id="aihqCompanyNote" rows="3" maxlength="800">${esc(co.companyNote || '')}</textarea>
        </label>
        <button type="button" class="aihq-ghost-btn" data-save-company-meta>保存公司背景</button>
      </section>

      <section class="aihq-block">
        <div class="aihq-block-head">
          <h4>在编 AI 员工 (${co.employees.length}/16)</h4>
          <button type="button" class="aihq-gold-btn" data-open-hire>＋ 招募新员工</button>
        </div>
        <div class="aihq-roster-list">
          ${co.employees.map(e => `
            <div class="aihq-roster-item">
              <button type="button" class="aihq-roster-main" data-select-emp="${esc(e.id)}">
                <span class="aihq-dot" style="background:${esc(e.accent || '#f0c46c')}"></span>
                <div>
                  <strong>${esc(e.name)}</strong>
                  <small>${esc(e.role)} · ${esc(statusLabel(e))}</small>
                </div>
              </button>
              <button type="button" class="aihq-mini-btn" data-edit-emp="${esc(e.id)}">编辑</button>
              ${e.isCoordinator ? '' : `<button type="button" class="aihq-mini-btn is-danger" data-fire-emp="${esc(e.id)}">解雇</button>`}
            </div>
          `).join('')}
        </div>
      </section>

      <section class="aihq-block">
        <details class="aihq-engine-fold" ${customCfg.enabled ? 'open' : ''}>
          <summary>Muse 统筹引擎设置（默认：本站云端 DeepSeek）</summary>
          <p class="aihq-muted">默认直接复用个人站「智能问答」里已加密保存的 DeepSeek 密钥，开箱即用。若想改用 OpenAI / Gemini / OpenRouter 等 OpenAI 兼容接口，可在此填写（仅存本机浏览器，不上传云端）。</p>
          <label class="aihq-check">
            <input type="checkbox" id="aihqCustomEnable" ${customCfg.enabled ? 'checked' : ''}>
            <span>启用自定义 OpenAI 兼容接口</span>
          </label>
          <label class="aihq-field">
            <span>API Base URL（HTTPS）</span>
            <input type="url" id="aihqCustomUrl" placeholder="https://openrouter.ai/api/v1" value="${esc(customCfg.baseUrl)}">
          </label>
          <label class="aihq-field">
            <span>模型名称</span>
            <input type="text" id="aihqCustomModel" placeholder="gpt-4.1 / gemini-2.5-pro" value="${esc(customCfg.model)}">
          </label>
          <label class="aihq-field">
            <span>API Key</span>
            <input type="password" id="aihqCustomKey" placeholder="sk-..." value="${esc(customCfg.apiKey)}">
          </label>
          <button type="button" class="aihq-ghost-btn" data-save-provider>保存本机引擎设置</button>
        </details>
      </section>
    `;
  }

  function openEmployeeModal(empId = '') {
    const co = ensureCompanyData();
    const editing = empId ? co.employees.find(e => e.id === empId) : null;
    if (!editing && co.employees.length >= 16) {
      window.toast?.('公司工位上限为 16 位员工');
      return;
    }
    const colors = ['#f0c46c', '#32d48f', '#7b8cff', '#3be0b8', '#58a6ff', '#f5a542', '#ff5e9c', '#c084fc', '#f87171', '#38bdf8'];
    show(`
      <h2>${editing ? '编辑 AI 员工档案' : '招募新 AI 员工入驻 3D 总部'}</h2>
      <form id="aihqEmpForm" class="aihq-modal-form">
        <label>员工名称<input name="name" required maxlength="40" placeholder="例如：Claude / DeepSeek / OpenClaw" value="${esc(editing?.name || '')}"></label>
        <label>岗位头衔<input name="role" required maxlength="60" placeholder="例如：首席架构顾问 / 视觉设计师" value="${esc(editing?.role || '')}"></label>
        <label>短称标签（显示在 3D 头顶名牌，4–6 字）<input name="shortRole" maxlength="16" placeholder="例如：架构顾问" value="${esc(editing?.shortRole || '')}"></label>
        <label>对应 AI 平台 / 工具<input name="platform" maxlength="80" placeholder="例如：Claude Web / ChatGPT / Midjourney" value="${esc(editing?.platform || '')}"></label>
        <label>网页直达链接（选填，HTTPS）<input name="launchUrl" type="url" maxlength="300" placeholder="https://..." value="${esc(editing?.launchUrl || '')}"></label>
        <label>擅长领域（Muse 统筹派单依据）<textarea name="specialty" rows="3" maxlength="300" placeholder="描述这位 AI 员工最擅长做什么…">${esc(editing?.specialty || '')}</textarea></label>
        <label>专属工位光环配色
          <div class="aihq-color-row">
            ${colors.map(c => `<label class="aihq-swatch"><input type="radio" name="accent" value="${c}" ${(editing?.accent || '#c084fc') === c ? 'checked' : ''}><span style="background:${c}"></span></label>`).join('')}
          </div>
        </label>
        <div class="actions" style="margin-top:14px">
          <button type="submit" class="primary">${editing ? '保存修改' : '确认入职并分配 3D 工位'}</button>
        </div>
      </form>
    `);
    document.getElementById('aihqEmpForm').onsubmit = e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const name = String(fd.get('name') || '').trim();
      const role = String(fd.get('role') || '').trim();
      if (!name || !role) return;
      const fields = {
        name,
        role,
        shortRole: String(fd.get('shortRole') || '').trim() || role.slice(0, 6),
        platform: String(fd.get('platform') || '').trim() || name,
        launchUrl: safeHref(String(fd.get('launchUrl') || '')),
        specialty: String(fd.get('specialty') || '').trim(),
        accent: String(fd.get('accent') || '#c084fc')
      };
      if (editing) {
        Object.assign(editing, fields);
      } else {
        const newId = uid('emp');
        co.employees.push({
          id: newId,
          ...fields,
          status: 'idle',
          isCoordinator: false,
          builtin: false
        });
        selectedEmpId = newId;
        activeTab = 'employee';
      }
      document.querySelector('#modal')?.close?.();
      persistCompany();
      renderInspector();
      if (!editing) stageCtrl?.selectEmployee(selectedEmpId, true);
      window.toast?.(editing ? '员工档案已更新' : `${name} 已入驻 AI 总部！`);
    };
  }

  function openQuickAssignModal(empId) {
    const co = ensureCompanyData();
    const emp = co.employees.find(e => e.id === empId);
    if (!emp) return;
    show(`
      <h2>直接给 ${esc(emp.name)} 派单</h2>
      <form id="aihqQuickTaskForm" class="aihq-modal-form">
        <label>任务标题<input name="title" required maxlength="100" placeholder="例如：生成新品 15 秒宣传片分镜"></label>
        <label>执行说明<textarea name="brief" rows="3" maxlength="1000" placeholder="写清楚背景与要求…"></textarea></label>
        <label>专属执行 Prompt（选填，方便一键复制）<textarea name="readyPrompt" rows="3" maxlength="2500" placeholder="可直接发给该 AI 工具的提示词…"></textarea></label>
        <label>优先级
          <select name="priority"><option value="P0">P0 · 紧急</option><option value="P1" selected>P1 · 常规</option><option value="P2">P2 · 备选</option></select>
        </label>
        <div class="actions" style="margin-top:14px"><button type="submit" class="primary">下发到 TA 的工位</button></div>
      </form>
    `);
    document.getElementById('aihqQuickTaskForm').onsubmit = e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const title = String(fd.get('title') || '').trim();
      if (!title) return;
      let targetDir = co.directives.find(d => d.id === activeDirectiveId && d.status !== 'done');
      if (!targetDir) {
        targetDir = {
          id: uid('dir'),
          title: '老板直接派单 · ' + title.slice(0, 14),
          directive: title,
          createdAt: nowIso(),
          museSummary: '由总裁 Louie 直接向员工下达的任务单，Muse 已登记入全局看板。',
          workflow: [{ step: 1, fromId: 'muse', toId: emp.id, note: title }],
          provider: 'Direct',
          status: 'active',
          tasks: []
        };
        co.directives.unshift(targetDir);
        activeDirectiveId = targetDir.id;
      }
      targetDir.tasks.unshift({
        id: uid('task'),
        employeeId: emp.id,
        title,
        reason: '老板直接点名指派',
        brief: String(fd.get('brief') || '').trim(),
        readyPrompt: String(fd.get('readyPrompt') || '').trim(),
        expectedOutput: '',
        priority: String(fd.get('priority') || 'P1'),
        status: 'working',
        output: '',
        updatedAt: nowIso()
      });
      emp.status = 'working';
      document.querySelector('#modal')?.close?.();
      persistCompany();
      renderInspector();
      stageCtrl?.fireDispatchBeams([emp.id]);
      window.toast?.(`已派单给 ${emp.name}`);
    };
  }

  async function submitMuseDirective(text) {
    const directive = text.trim();
    if (!directive || isOrchestrating) return;
    const co = ensureCompanyData();
    isOrchestrating = true;
    const muse = co.employees.find(e => e.id === 'muse');
    if (muse) muse.status = 'orchestrating';
    sync3D();
    updateDirectiveBarBusy(true);
    stageCtrl?.focusView('muse');

    try {
      const res = await fetch('/api/ai-hq/orchestrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'dispatch',
          directive,
          companyNote: co.companyNote || '',
          employees: co.employees,
          customProvider: activeCustomProviderPayload()
        })
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error || 'Muse 统筹调度失败');

      const assignedIds = [];
      const tasks = (data.assignments || []).map(a => {
        assignedIds.push(a.employeeId);
        const emp = co.employees.find(e => e.id === a.employeeId);
        if (emp && !emp.isCoordinator) emp.status = 'working';
        return {
          id: uid('task'),
          employeeId: a.employeeId,
          title: a.title,
          reason: a.reason || '',
          brief: a.brief || '',
          readyPrompt: a.readyPrompt || '',
          expectedOutput: a.expectedOutput || '',
          priority: a.priority || 'P1',
          status: 'working',
          output: '',
          updatedAt: nowIso()
        };
      });

      const record = {
        id: uid('dir'),
        title: data.directiveTitle || directive.slice(0, 20),
        directive,
        createdAt: nowIso(),
        museSummary: data.answer || '',
        workflow: data.workflow || [],
        provider: data.provider || 'DeepSeek',
        status: 'active',
        tasks
      };
      co.directives.unshift(record);
      if (co.directives.length > 40) co.directives.length = 40;
      activeDirectiveId = record.id;
      activeTab = 'muse';
      if (muse) muse.status = 'orchestrating';

      const input = document.getElementById('aihqDirectiveInput');
      if (input) input.value = '';
      persistCompany();
      renderInspector();
      stageCtrl?.focusView('overview');
      setTimeout(() => stageCtrl?.fireDispatchBeams(assignedIds), 240);
      window.toast?.(`Muse 已拆解并派单给 ${assignedIds.length} 位 AI 员工！`);
    } catch (err) {
      window.toast?.(err.message || 'Muse 暂时无法调度，请稍后重试');
    } finally {
      isOrchestrating = false;
      updateDirectiveBarBusy(false);
      sync3D();
    }
  }

  async function runMuseSummarize(dirId) {
    const co = ensureCompanyData();
    const d = co.directives.find(x => x.id === dirId);
    if (!d || isSummarizing) return;
    isSummarizing = true;
    renderInspector();
    stageCtrl?.focusView('muse');
    try {
      const empById = new Map(co.employees.map(e => [e.id, e.name]));
      const res = await fetch('/api/ai-hq/orchestrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'summarize',
          directive: d.directive,
          employees: co.employees,
          tasks: (d.tasks || []).map(t => ({ ...t, employeeName: empById.get(t.employeeId) || t.employeeId })),
          customProvider: activeCustomProviderPayload()
        })
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error || 'Muse 汇总失败');
      d.summaryReport = {
        answer: data.answer,
        nextActions: data.nextActions || [],
        completionScore: data.completionScore,
        at: nowIso()
      };
      const muse = co.employees.find(e => e.id === 'muse');
      if (muse) muse.status = 'reporting';
      persistCompany();
      window.toast?.('Muse 已生成全局决策汇报');
    } catch (err) {
      window.toast?.(err.message || '汇总失败，请重试');
    } finally {
      isSummarizing = false;
      renderInspector();
    }
  }

  async function sendEmployeeChat(empId, message) {
    const text = message.trim();
    if (!text || chattingEmpId) return;
    const co = ensureCompanyData();
    const emp = co.employees.find(e => e.id === empId);
    if (!emp) return;
    co.chats[empId] ??= [];
    const prevHistory = co.chats[empId].slice(-10).map(m => ({ role: m.role, content: m.content }));
    co.chats[empId].push({ role: 'user', content: text, at: nowIso() });
    if (co.chats[empId].length > 24) co.chats[empId] = co.chats[empId].slice(-24);
    chattingEmpId = empId;
    emp.status = emp.isCoordinator ? 'orchestrating' : 'working';
    persistCompany();
    renderInspector();
    scrollChatBottom();

    try {
      const myTasks = empTasks(co, empId).filter(x => x.task.status !== 'done').map(x => x.task);
      const res = await fetch('/api/ai-hq/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employee: emp,
          tasks: myTasks,
          history: prevHistory,
          message: text,
          customProvider: activeCustomProviderPayload()
        })
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error || '员工回复失败');
      co.chats[empId].push({
        role: 'assistant',
        content: data.answer,
        readyPrompt: data.readyPrompt || '',
        at: nowIso()
      });
      if (co.chats[empId].length > 24) co.chats[empId] = co.chats[empId].slice(-24);
      if (data.suggestedStatus && !emp.isCoordinator) emp.status = data.suggestedStatus;
      persistCompany();
    } catch (err) {
      co.chats[empId].push({ role: 'assistant', content: '（连接中断：' + (err.message || '请稍后重试') + '）', at: nowIso() });
    } finally {
      chattingEmpId = '';
      renderInspector();
      scrollChatBottom();
    }
  }

  function scrollChatBottom() {
    const log = document.getElementById('aihqChatLog');
    if (log) log.scrollTop = log.scrollHeight;
  }

  function updateDirectiveBarBusy(busy) {
    const btn = document.getElementById('aihqDispatchBtn');
    const inp = document.getElementById('aihqDirectiveInput');
    if (btn) {
      btn.disabled = busy;
      btn.textContent = busy ? 'Muse 统筹中…' : '✦ Muse 统筹派单';
    }
    if (inp) inp.disabled = busy;
  }

  function bindShellEvents(shell) {
    shell.addEventListener('click', event => {
      const btn = event.target.closest('button');
      if (!btn) return;
      const co = ensureCompanyData();

      if (btn.dataset.aihqView) {
        const mode = btn.dataset.aihqView;
        if (mode === 'fullscreen') {
          isFullscreen = !isFullscreen;
          shell.classList.toggle('is-fullscreen', isFullscreen);
          btn.classList.toggle('is-active', isFullscreen);
          setTimeout(() => stageCtrl?.resize(), 60);
          return;
        }
        cameraMode = mode;
        shell.querySelectorAll('[data-aihq-view]').forEach(b => {
          if (b.dataset.aihqView !== 'fullscreen') b.classList.toggle('is-active', b.dataset.aihqView === mode);
        });
        stageCtrl?.focusView(mode);
        return;
      }

      if (btn.dataset.aihqTab) {
        activeTab = btn.dataset.aihqTab;
        renderInspector();
        return;
      }

      if (btn.dataset.selectEmp) {
        selectedEmpId = btn.dataset.selectEmp;
        activeTab = 'employee';
        renderInspector();
        stageCtrl?.selectEmployee(selectedEmpId, true);
        return;
      }

      if (btn.dataset.setStatus && btn.dataset.empId) {
        const emp = co.employees.find(e => e.id === btn.dataset.empId);
        if (emp) {
          emp.status = btn.dataset.setStatus;
          persistCompany();
          renderInspector();
        }
        return;
      }

      if (btn.dataset.editEmp) { openEmployeeModal(btn.dataset.editEmp); return; }
      if (btn.dataset.openHire !== undefined) { openEmployeeModal(''); return; }
      if (btn.dataset.quickAssign) { openQuickAssignModal(btn.dataset.quickAssign); return; }

      if (btn.dataset.fireEmp) {
        const emp = co.employees.find(e => e.id === btn.dataset.fireEmp);
        if (emp && !emp.isCoordinator && confirm(`确认将「${emp.name}」移出 AI 总部花名册？`)) {
          co.employees = co.employees.filter(e => e.id !== emp.id);
          if (selectedEmpId === emp.id) selectedEmpId = 'muse';
          persistCompany();
          renderInspector();
        }
        return;
      }

      if (btn.dataset.cycleTask) {
        const [dirId, taskId, nextSt] = btn.dataset.cycleTask.split(':');
        const d = co.directives.find(x => x.id === dirId);
        const t = d?.tasks?.find(x => x.id === taskId);
        if (t) {
          t.status = nextSt;
          t.updatedAt = nowIso();
          const emp = co.employees.find(e => e.id === t.employeeId);
          if (emp && !emp.isCoordinator) {
            const hasWorking = empTasks(co, emp.id).some(x => x.task.status === 'working');
            emp.status = nextSt === 'done' ? (hasWorking ? 'working' : 'reporting') : (nextSt === 'working' ? 'working' : 'idle');
          }
          persistCompany();
          renderInspector();
        }
        return;
      }

      if (btn.dataset.copyTaskPrompt) {
        const [dirId, taskId] = btn.dataset.copyTaskPrompt.split(':');
        const t = co.directives.find(x => x.id === dirId)?.tasks?.find(x => x.id === taskId);
        if (t?.readyPrompt) copyText(t.readyPrompt, '专属执行 Prompt 已复制，可直接粘贴使用');
        return;
      }

      if (btn.dataset.copyChatPrompt) {
        const [empId, idxStr] = btn.dataset.copyChatPrompt.split(':');
        const list = (co.chats[empId] || []).slice(-14);
        const m = list[Number(idxStr)];
        if (m?.readyPrompt) copyText(m.readyPrompt, '指令已复制');
        return;
      }

      if (btn.dataset.clearChat) {
        co.chats[btn.dataset.clearChat] = [];
        persistCompany();
        renderInspector();
        return;
      }

      if (btn.dataset.fillDirective) {
        const inp = document.getElementById('aihqDirectiveInput');
        if (inp) { inp.value = btn.dataset.fillDirective; inp.focus(); }
        return;
      }

      if (btn.dataset.replayBeams) {
        const d = co.directives.find(x => x.id === btn.dataset.replayBeams);
        if (d) {
          stageCtrl?.focusView('overview');
          setTimeout(() => stageCtrl?.fireDispatchBeams((d.tasks || []).map(t => t.employeeId)), 200);
        }
        return;
      }

      if (btn.dataset.delDirective) {
        if (confirm('删除这条总裁调度记录？')) {
          co.directives = co.directives.filter(x => x.id !== btn.dataset.delDirective);
          activeDirectiveId = co.directives[0]?.id || '';
          persistCompany();
          renderInspector();
        }
        return;
      }

      if (btn.dataset.museSummarize) { runMuseSummarize(btn.dataset.museSummarize); return; }

      if (btn.dataset.toggleDirDone) {
        const d = co.directives.find(x => x.id === btn.dataset.toggleDirDone);
        if (d) {
          d.status = d.status === 'done' ? 'active' : 'done';
          persistCompany();
          renderInspector();
        }
        return;
      }

      if (btn.dataset.saveCompanyMeta !== undefined) {
        const n = document.getElementById('aihqCompanyName')?.value.trim();
        const note = document.getElementById('aihqCompanyNote')?.value.trim();
        if (n) co.companyName = n.slice(0, 60);
        co.companyNote = (note || '').slice(0, 800);
        persistCompany();
        const brandEl = document.getElementById('aihqBrandTitle');
        if (brandEl) brandEl.textContent = co.companyName;
        window.toast?.('公司背景已保存');
        return;
      }

      if (btn.dataset.saveProvider !== undefined) {
        saveCustomProvider({
          enabled: !!document.getElementById('aihqCustomEnable')?.checked,
          baseUrl: document.getElementById('aihqCustomUrl')?.value.trim() || '',
          model: document.getElementById('aihqCustomModel')?.value.trim() || '',
          apiKey: document.getElementById('aihqCustomKey')?.value.trim() || ''
        });
        window.toast?.('本机 AI 引擎设置已保存');
        return;
      }
    });

    shell.addEventListener('change', event => {
      const target = event.target;
      if (target.id === 'aihqDirectiveSelect') {
        activeDirectiveId = target.value;
        renderInspector();
        return;
      }
      if (target.dataset.taskOutput) {
        const [dirId, taskId] = target.dataset.taskOutput.split(':');
        const co = ensureCompanyData();
        const t = co.directives.find(x => x.id === dirId)?.tasks?.find(x => x.id === taskId);
        if (t) {
          t.output = target.value.trim().slice(0, 2500);
          t.updatedAt = nowIso();
          persistCompany();
        }
      }
    });

    shell.addEventListener('submit', event => {
      const form = event.target;
      if (form.id === 'aihqDirectiveForm') {
        event.preventDefault();
        const inp = document.getElementById('aihqDirectiveInput');
        if (inp) submitMuseDirective(inp.value);
        return;
      }
      if (form.dataset.empChatForm) {
        event.preventDefault();
        const inp = form.querySelector('input[name="message"]');
        if (inp && inp.value.trim()) {
          const val = inp.value;
          inp.value = '';
          sendEmployeeChat(form.dataset.empChatForm, val);
        }
      }
    });
  }

  function renderAiHqPage() {
    const view = document.querySelector('#view');
    const co = ensureCompanyData();
    destroyStage();
    document.body.classList.add('aihq-page');
    const crumb = document.querySelector('#crumb');
    if (crumb) crumb.textContent = 'AI 总部 · Muse 统筹控制台';

    view.innerHTML = `
      <div class="aihq-shell" id="aihqShell">
        <div class="aihq-stage-col">
          <div class="aihq-hud-top">
            <div class="aihq-hud-brand">
              <span class="aihq-hud-pill">LIVE 3D HQ</span>
              <strong id="aihqBrandTitle">${esc(co.companyName || 'Louie AI Corp')}</strong>
              <span class="aihq-hud-stats" id="aihqHudStats"></span>
            </div>
            <div class="aihq-cam-bar" role="group" aria-label="视角切换">
              <button type="button" class="${cameraMode === 'overview' ? 'is-active' : ''}" data-aihq-view="overview">全局俯瞰</button>
              <button type="button" class="${cameraMode === 'muse' ? 'is-active' : ''}" data-aihq-view="muse">Muse 中控</button>
              <button type="button" class="${cameraMode === 'patrol' ? 'is-active' : ''}" data-aihq-view="patrol">环绕巡检</button>
              <button type="button" data-aihq-view="fullscreen" title="全屏切换">全屏</button>
            </div>
          </div>

          <div class="aihq-stage-mount" id="aihqStageMount"></div>

          <form class="aihq-directive-bar" id="aihqDirectiveForm">
            <span class="aihq-dir-badge">Muse 统筹</span>
            <input id="aihqDirectiveInput" type="text" maxlength="1200" autocomplete="off"
              placeholder="下达总裁指令给 Muse，由 TA 自动拆解并派单给 Codex / Gemini / Antigravity / Trae / WorkBuddy / Google 影像官…">
            <button type="submit" id="aihqDispatchBtn" class="aihq-gold-btn">✦ Muse 统筹派单</button>
          </form>
        </div>

        <div class="aihq-inspector" role="complementary" aria-label="AI 总部控制台面板">
          <div class="aihq-tabs" role="tablist">
            <button type="button" data-aihq-tab="employee" class="${activeTab === 'employee' ? 'is-active' : ''}">员工工位</button>
            <button type="button" data-aihq-tab="muse" class="${activeTab === 'muse' ? 'is-active' : ''}">Muse 统筹</button>
            <button type="button" data-aihq-tab="roster" class="${activeTab === 'roster' ? 'is-active' : ''}">公司人事</button>
          </div>
          <div class="aihq-inspector-body" id="aihqInspectorBody"></div>
        </div>
      </div>
    `;

    const shell = document.getElementById('aihqShell');
    bindShellEvents(shell);
    renderInspector();

    const mountEl = document.getElementById('aihqStageMount');
    loadThreeEngine().then(engine => {
      if (page !== 'aiHq' || !mountEl?.isConnected) return;
      stageCtrl = engine.mount(mountEl, {
        modelUrl: assetUrl('/ai-hq-assets/hq-office.glb'),
        employees: build3DEmployeePayload(ensureCompanyData()),
        onSelect: empId => {
          selectedEmpId = empId;
          activeTab = 'employee';
          renderInspector();
        },
        onReady: () => {
          stageCtrl?.selectEmployee(selectedEmpId, false);
        }
      });
    }).catch(err => {
      if (mountEl?.isConnected) {
        mountEl.innerHTML = `<div class="aihq-loader"><span>${esc(err.message || '3D 控制台暂未加载')}</span></div>`;
      }
    });
  }

  // Register navigation, homepage entry & clean lifecycle hooks
  labels.aiHq = 'AI 总部';
  navGlyph.aiHq = '⌘';

  function syncNavEntry() {
    const idx = stableNavItems.indexOf('aiHq');
    if (owner()) {
      if (idx < 0) {
        const after = stableNavItems.indexOf('directions');
        stableNavItems.splice(after >= 0 ? after + 1 : stableNavItems.length, 0, 'aiHq');
      }
    } else if (idx >= 0) {
      stableNavItems.splice(idx, 1);
    }
  }
  syncNavEntry();

  window.aiHqHomeEntry = () => owner() ? `
    <button class="home-gateway aihq-home-gateway" type="button" data-page="aiHq">
      <span class="home-gateway-icon" aria-hidden="true">⌘</span>
      <span class="home-gateway-copy"><strong>AI 总部 · Muse 控制台</strong><span>3D 可视化 AI 公司，Muse 统筹派单给全体 AI 员工。</span></span>
      <span class="home-gateway-arrow" aria-hidden="true">↗</span>
    </button>
  ` : '';

  const prevHome = personalHome;
  personalHome = function () {
    const html = prevHome();
    if (!owner() || html.includes('data-page="aiHq"')) return html;
    const marker = '<div class="home-gateways">';
    const pos = html.indexOf(marker);
    if (pos < 0) return html;
    const card = window.aiHqHomeEntry();
    // Insert cleanly right after the opening home-gateways tag or before closing </div></div>
    const closeIdx = html.lastIndexOf('</div></div>');
    if (closeIdx > pos) {
      return html.slice(0, closeIdx) + card + html.slice(closeIdx);
    }
    return html;
  };

  const prevNav = renderPersonalNav;
  renderPersonalNav = function () {
    syncNavEntry();
    prevNav();
    const btn = document.querySelector('#nav [data-page="aiHq"] .nav-glyph');
    if (btn) btn.textContent = '⌘';
  };

  const prevGo = go;
  go = function (target) {
    if (target === 'aiHq') {
      if (!owner()) { window.toast?.('请先进入个人模式查看 AI 总部'); return; }
      if (typeof navigationProject !== 'undefined') navigationProject = null;
      page = 'aiHq';
      render();
      return;
    }
    if (page === 'aiHq') {
      destroyStage();
      document.body.classList.remove('aihq-page');
    }
    prevGo(target);
  };

  const prevRender = render;
  render = function () {
    if (page !== 'aiHq') {
      destroyStage();
      document.body.classList.remove('aihq-page');
      return prevRender();
    }
    if (!owner()) {
      page = 'home';
      destroyStage();
      document.body.classList.remove('aihq-page');
      return prevRender();
    }
    renderPersonalNav();
    document.querySelectorAll('#nav [data-page]').forEach(el => {
      el.classList.toggle('active', el.dataset.page === 'aiHq');
    });
    renderAiHqPage();
  };

  // Dedicated Obsidian & Champagne-Gold Executive Console Styling
  const style = document.createElement('style');
  style.id = 'louie-aihq-style';
  style.textContent = `
    body.aihq-page main{padding:12px 16px 16px;display:flex;flex-direction:column;height:var(--app-height,100dvh);min-height:0;overflow:hidden}
    body.aihq-page main>header{margin-bottom:8px;flex:none}
    body.aihq-page #view{flex:1;min-height:0;display:flex;flex-direction:column}
    .aihq-shell{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1.65fr) minmax(350px,420px);gap:14px;background:#0e0f13;color:#ece7dc;border:1px solid #d6b26a30;border-radius:18px;padding:12px;box-shadow:0 18px 48px #00000038;overflow:hidden;box-sizing:border-box}
    .aihq-shell *,.aihq-shell *::before,.aihq-shell *::after{box-sizing:border-box}
    .aihq-shell button{margin:0;width:auto;box-shadow:none}
    .aihq-shell input[type=text],.aihq-shell input[type=url],.aihq-shell input[type=password],.aihq-shell select,.aihq-shell textarea{margin:0;background:#0d0e12 !important;color:#f5efe2 !important;border:1px solid #ffffff22 !important;box-shadow:none !important}
    .aihq-shell input::placeholder,.aihq-shell textarea::placeholder{color:#7f7a70}
    .aihq-shell.is-fullscreen{position:fixed;inset:12px;z-index:1200;border-radius:18px}
    .aihq-stage-col{position:relative;display:flex;flex-direction:column;min-width:0;min-height:0;border-radius:14px;overflow:hidden;border:1px solid #d6b26a26;background:#111216}
    .aihq-stage-mount{flex:1;min-height:360px;position:relative;background:radial-gradient(circle at 50% 45%,#1d1f28 0%,#101116 70%)}
    .aihq-loader{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:#d6b26a;font-size:13px;background:#111216e6;z-index:30}
    .aihq-loader-ring{width:34px;height:34px;border-radius:50%;border:2px solid #d6b26a33;border-top-color:#f0c46c;animation:aihqSpin .9s linear infinite}
    @keyframes aihqSpin{to{transform:rotate(360deg)}}

    .aihq-hud-top{flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;background:#14151b;border-bottom:1px solid #d6b26a22;flex-wrap:wrap}
    .aihq-hud-brand,.aihq-cam-bar{display:flex;align-items:center;gap:8px}
    .aihq-hud-pill{font-size:10px;font-weight:700;letter-spacing:.9px;padding:2px 7px;border-radius:999px;background:#f0c46c22;color:#f3cf80;border:1px solid #f0c46c55}
    .aihq-hud-brand strong{font-size:13.5px;color:#f5efe2}
    .aihq-hud-stats{font-size:11.5px;color:#b8b1a3}
    .aihq-cam-bar{padding:3px;gap:3px;border-radius:10px;background:#0d0e12;border:1px solid #ffffff14}
    .aihq-cam-bar button{min-height:30px;padding:4px 10px;border-radius:8px;border:1px solid transparent;background:transparent;color:#c9c3b6;font-size:12px;cursor:pointer}
    .aihq-cam-bar button:hover{color:#fff;background:#ffffff10}
    .aihq-cam-bar button.is-active{background:#f0c46c24;border-color:#f0c46c55;color:#f5d58c;font-weight:600}

    .aihq-tag{position:absolute;top:0;left:0;display:flex;align-items:center;gap:6px;padding:4px 9px;border-radius:999px;background:#13151cd9;backdrop-filter:blur(8px);border:1px solid #ffffff22;color:#f2ede2;font-size:11.5px;line-height:1.2;white-space:nowrap;cursor:pointer;box-shadow:0 6px 18px #00000055;transition:border-color .18s,background .18s,box-shadow .18s}
    .aihq-tag:hover{border-color:#f0c46c99;background:#1c1d24f0}
    .aihq-tag.is-muse{border-color:#f0c46c88;background:#221c12e6}
    .aihq-tag.is-selected{border-color:#f5cf7a;box-shadow:0 0 0 2px #f5cf7a44,0 8px 22px #00000077;background:#241e15f5}
    .aihq-tag-dot{width:7px;height:7px;border-radius:50%;flex:none}
    .aihq-tag.is-active .aihq-tag-dot{box-shadow:0 0 8px currentColor}
    .aihq-tag-role{color:#a8a296;font-size:10.5px}
    .aihq-tag-task{max-width:128px;overflow:hidden;text-overflow:ellipsis;padding:1px 6px;border-radius:6px;background:#f0c46c1c;color:#f4d38a;font-size:10px}

    .aihq-directive-bar{display:flex;align-items:center;gap:8px;padding:10px 12px;background:#15161c;border-top:1px solid #d6b26a26}
    .aihq-dir-badge{flex:none;font-size:11px;font-weight:650;padding:5px 9px;border-radius:8px;background:#f0c46c20;color:#f3cf80;border:1px solid #f0c46c44}
    .aihq-directive-bar input{flex:1;min-width:0;height:38px;padding:0 12px;border-radius:10px;border:1px solid #ffffff1c;background:#0d0e12;color:#f5efe2;font-size:13px}
    .aihq-directive-bar input:focus{outline:none;border-color:#f0c46c88}

    .aihq-gold-btn{flex:none;min-height:36px;padding:0 14px;border-radius:10px;border:1px solid #d9b264;background:linear-gradient(135deg,#e2be72,#bd9242);color:#17130d;font-size:13px;font-weight:650;cursor:pointer;white-space:nowrap}
    .aihq-gold-btn:hover:not(:disabled){filter:brightness(1.07)}
    .aihq-gold-btn:disabled{opacity:.55;cursor:wait}
    .aihq-ghost-btn{min-height:32px;padding:4px 11px;border-radius:9px;border:1px solid #ffffff20;background:#ffffff08;color:#e4dfd2;font-size:12px;cursor:pointer}
    .aihq-ghost-btn:hover{border-color:#f0c46c66;color:#f5d58c}
    .aihq-mini-btn{min-height:26px;padding:2px 9px;border-radius:7px;border:1px solid #ffffff1c;background:#ffffff08;color:#d6d0c4;font-size:11.5px;cursor:pointer}
    .aihq-mini-btn:hover{border-color:#f0c46c66;color:#f5d58c}
    .aihq-mini-btn.is-danger:hover{border-color:#ef444488;color:#fca5a5}

    .aihq-inspector{position:static;width:auto;display:flex;flex-direction:column;min-width:0;min-height:0;background:#14151b;border:1px solid #d6b26a22;border-radius:14px;overflow:hidden}
    .aihq-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:6px;background:#101116;border-bottom:1px solid #ffffff12;flex:none}
    .aihq-tabs button{min-height:34px;border:1px solid transparent;border-radius:9px;background:transparent;color:#a9a295;font-size:12.5px;font-weight:550;cursor:pointer}
    .aihq-tabs button.is-active{background:#f0c46c20;border-color:#f0c46c4a;color:#f6d68e}
    .aihq-inspector-body{flex:1;min-height:0;overflow-y:auto;padding:12px 12px 68px;display:flex;flex-direction:column;gap:12px;scrollbar-width:thin}

    .aihq-emp-strip{display:flex;gap:6px;flex-wrap:wrap}
    .aihq-chip{display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:999px;border:1px solid #ffffff18;background:#1a1c24;color:#cfc9bc;font-size:11.5px;cursor:pointer}
    .aihq-chip.is-selected{border-color:#f0c46c;background:#2a2318;color:#fae0a3}
    .aihq-dot{width:7px;height:7px;border-radius:50%;flex:none;display:inline-block}

    .aihq-hero{padding:12px;border-radius:12px;background:linear-gradient(160deg,#1c1d24,#14151b);border:1px solid color-mix(in srgb,var(--emp-accent,#f0c46c) 38%,transparent)}
    .aihq-hero-top{display:flex;align-items:flex-start;gap:10px}
    .aihq-avatar-badge{width:42px;height:42px;border-radius:12px;border:1.5px solid;display:flex;align-items:center;justify-content:center;font-weight:750;font-size:14px;background:#0e0f13;flex:none}
    .aihq-hero-meta{flex:1;min-width:0}
    .aihq-hero-meta h3{margin:0;font-size:16px;color:#faf5ea;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
    .aihq-hero-role{margin:2px 0 0;font-size:12.5px;color:#d8d1c2}
    .aihq-hero-plat{margin:2px 0 0;font-size:11.5px;color:#999286}
    .aihq-crown{font-size:10.5px;font-weight:650;padding:2px 7px;border-radius:999px;background:#f0c46c24;color:#f5d58c;border:1px solid #f0c46c55}
    .aihq-spec{margin:9px 0;font-size:12px;line-height:1.6;color:#beb7a9}
    .aihq-status-row{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-top:8px}
    .aihq-st-btn{display:flex;align-items:center;justify-content:center;gap:4px;min-height:29px;border-radius:8px;border:1px solid #ffffff16;background:#101116;color:#b8b2a6;font-size:11px;cursor:pointer;padding:0 4px}
    .aihq-st-btn i{width:6px;height:6px;border-radius:50%}
    .aihq-st-btn.is-on{border-color:#f0c46c88;background:#262015;color:#fae0a3;font-weight:600}
    .aihq-link-row{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}
    .aihq-launch-link{display:inline-flex;align-items:center;padding:5px 10px;border-radius:8px;background:#f0c46c1a;border:1px solid #f0c46c44;color:#f5d58c;font-size:11.5px;text-decoration:none}
    .aihq-launch-link:hover{background:#f0c46c30}

    .aihq-block{padding:11px;border-radius:12px;background:#181a21;border:1px solid #ffffff10;display:flex;flex-direction:column;gap:8px}
    .aihq-block-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .aihq-block h4{margin:0;font-size:13px;color:#f2eadc}
    .aihq-empty,.aihq-muted{margin:0;font-size:12px;line-height:1.6;color:#9b9588}

    .aihq-task-card{padding:9px 10px;border-radius:10px;background:#111218;border:1px solid #ffffff12;display:flex;flex-direction:column;gap:6px}
    .aihq-task-card.is-done{opacity:.66}
    .aihq-task-top{display:flex;align-items:center;gap:6px}
    .aihq-prio{font-size:10px;font-weight:700;padding:1px 6px;border-radius:5px;flex:none}
    .aihq-prio.is-p0{background:#ef44442b;color:#fca5a5}
    .aihq-prio.is-p1{background:#f0c46c26;color:#f5d58c}
    .aihq-prio.is-p2{background:#64748b2e;color:#cbd5e1}
    .aihq-task-title{flex:1;min-width:0;font-size:12.5px;color:#f5efe2}
    .aihq-task-st{flex:none;border-radius:6px;border:1px solid #ffffff20;background:#1c1e26;color:#d6d0c4;font-size:11px;padding:2px 8px;cursor:pointer}
    .aihq-task-st.is-working{border-color:#3ce6a566;color:#5ef2ba;background:#102b22}
    .aihq-task-st.is-done{border-color:#f0c46c55;color:#f5d58c;background:#262014}
    .aihq-task-reason,.aihq-task-brief,.aihq-task-exp{margin:0;font-size:11.5px;line-height:1.55;color:#c2bbb0}
    .aihq-task-reason{color:#e5c886}
    .aihq-prompt-box{margin-top:2px;border-radius:8px;background:#0b0c10;border:1px solid #d6b26a2c;overflow:hidden}
    .aihq-prompt-head{display:flex;align-items:center;justify-content:space-between;padding:5px 8px;background:#161513;border-bottom:1px solid #d6b26a22;font-size:11px;color:#d9be83}
    .aihq-copy-btn{border:1px solid #d6b26a55;background:#f0c46c1f;color:#fae0a3;border-radius:6px;padding:2px 8px;font-size:11px;cursor:pointer}
    .aihq-copy-btn:hover{background:#f0c46c38}
    .aihq-prompt-box pre{margin:0;padding:8px;font:11.5px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;color:#dcd6c8;white-space:pre-wrap;word-break:break-word;max-height:150px;overflow-y:auto}
    .aihq-output-fold summary,.aihq-done-fold summary,.aihq-engine-fold summary{font-size:11.5px;color:#b8b1a3;cursor:pointer}
    .aihq-output-input{width:100%;box-sizing:border-box;margin-top:6px;padding:8px;border-radius:8px;border:1px solid #ffffff1a;background:#0c0d11;color:#f2ede2;font:12px/1.5 inherit;resize:vertical}

    .aihq-chat-log{max-height:240px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:2px}
    .aihq-msg{padding:8px 10px;border-radius:10px;font-size:12px;line-height:1.6}
    .aihq-msg.is-boss{background:#241f16;border:1px solid #d6b26a33;color:#f7efdf}
    .aihq-msg.is-emp{background:#11131a;border:1px solid #ffffff14;color:#e5dfd2}
    .aihq-msg-meta{font-size:10.5px;color:#9b9486;margin-bottom:4px}
    .aihq-chat-form{display:flex;gap:6px}
    .aihq-chat-form input{flex:1;min-width:0;height:36px;padding:0 10px;border-radius:9px;border:1px solid #ffffff1c;background:#0d0e12;color:#f5efe2;font-size:12.5px}

    .aihq-muse-empty{padding:16px 12px;border-radius:12px;background:#181a21;border:1px solid #d6b26a2c}
    .aihq-muse-empty h3{margin:0 0 8px;color:#f5d58c;font-size:16px}
    .aihq-muse-empty p{margin:0 0 12px;font-size:12.5px;line-height:1.65;color:#ccc5b8}
    .aihq-sample-pills{display:flex;flex-direction:column;gap:7px}
    .aihq-sample-pills button{text-align:left;padding:8px 10px;border-radius:9px;border:1px solid #d6b26a33;background:#121319;color:#ead49f;font-size:12px;cursor:pointer}
    .aihq-sample-pills button:hover{border-color:#f0c46c}

    .aihq-dir-bar{display:flex;gap:6px;align-items:center}
    .aihq-dir-select{flex:1;min-width:0;height:32px;border-radius:8px;border:1px solid #ffffff1e;background:#101116;color:#f2eadc;font-size:12px;padding:0 8px}
    .aihq-muse-card{padding:12px;border-radius:12px;background:linear-gradient(155deg,#211c14,#16171e);border:1px solid #f0c46c44;display:flex;flex-direction:column;gap:8px}
    .aihq-muse-card-head{display:flex;justify-content:space-between;align-items:center;gap:8px}
    .aihq-muse-card h3{margin:0;font-size:15.5px;color:#faf3e3}
    .aihq-dir-orig{margin:0;font-size:11.5px;color:#b8b1a3;padding:6px 8px;border-radius:8px;background:#0d0e1280}
    .aihq-muse-strategy{font-size:12.5px;line-height:1.65;color:#e7e0d2}
    .aihq-progress-row{display:flex;align-items:center;gap:8px;font-size:11.5px;color:#d9be83}
    .aihq-progress-track{flex:1;height:6px;border-radius:999px;background:#ffffff14;overflow:hidden}
    .aihq-progress-track span{display:block;height:100%;background:linear-gradient(90deg,#e0b965,#3ce6a5)}
    .aihq-muse-actions{display:flex;gap:8px;flex-wrap:wrap}
    .aihq-summary-box{border-color:#f0c46c55;background:#1c1913}
    .aihq-next-list{margin:4px 0 0;padding-left:18px;font-size:12px;line-height:1.6;color:#f2dfae}
    .aihq-flow-list{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px;font-size:12px;color:#d6d0c4}
    .aihq-flow-arrow{display:inline-block;margin-right:6px;padding:1px 6px;border-radius:5px;background:#f0c46c20;color:#f5d58c;font-weight:600;font-size:11px}

    .aihq-dispatch-wrap{display:flex;flex-direction:column;gap:6px;margin-top:4px}
    .aihq-dispatch-owner{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .aihq-emp-jump{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent;color:#f5efe2;padding:0;cursor:pointer;font-size:12.5px}
    .aihq-emp-jump i{width:8px;height:8px;border-radius:50%}
    .aihq-emp-jump span{font-size:11px;color:#9f988b}
    .aihq-mini-link{font-size:11.5px;color:#f0c46c;text-decoration:none}

    .aihq-roster-list{display:flex;flex-direction:column;gap:6px}
    .aihq-roster-item{display:flex;align-items:center;gap:6px;padding:7px 8px;border-radius:10px;background:#111218;border:1px solid #ffffff10}
    .aihq-roster-main{flex:1;min-width:0;display:flex;align-items:center;gap:8px;border:0;background:transparent;color:inherit;text-align:left;cursor:pointer;padding:0}
    .aihq-roster-main strong{display:block;font-size:12.5px;color:#f5efe2}
    .aihq-roster-main small{display:block;font-size:11px;color:#9c9588}

    .aihq-field{display:flex;flex-direction:column;gap:4px;font-size:12px;color:#d0c9bc}
    .aihq-field input,.aihq-field textarea{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid #ffffff1c;background:#0d0e12;color:#f5efe2;font:12.5px/1.5 inherit}
    .aihq-check{display:flex;align-items:center;gap:8px;font-size:12.5px;color:#eae3d5;margin:4px 0}
    .aihq-modal-form{display:flex;flex-direction:column;gap:10px}
    .aihq-modal-form label{display:flex;flex-direction:column;gap:4px;font-size:13px}
    .aihq-color-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:4px}
    .aihq-swatch{position:relative;cursor:pointer}
    .aihq-swatch input{position:absolute;opacity:0;width:0;height:0}
    .aihq-swatch span{display:block;width:24px;height:24px;border-radius:50%;border:2px solid transparent}
    .aihq-swatch input:checked+span{border-color:#fff;box-shadow:0 0 0 2px #000}

    @media(max-width:1040px){
      body.aihq-page main{height:auto;overflow:visible}
      .aihq-shell{grid-template-columns:1fr;height:auto;overflow:visible}
      .aihq-stage-mount{height:52vh;min-height:320px}
      .aihq-inspector{max-height:none}
      .aihq-inspector-body{overflow:visible}
    }
    @media(max-width:640px){
      body.aihq-page main{padding:8px}
      .aihq-hud-stats,.aihq-dir-badge{display:none}
      .aihq-directive-bar{flex-wrap:wrap}
      .aihq-directive-bar input{flex-basis:100%}
      .aihq-gold-btn{width:100%}
    }
  `;
  const prevValidData = typeof validData === 'function' ? validData : null;
  if (prevValidData) {
    validData = function (d) {
      if (!prevValidData(d)) return false;
      const co = d.personal?.aiCompany;
      if (co === undefined) return true;
      return !!(co && typeof co === 'object' && !Array.isArray(co)
        && Array.isArray(co.employees) && co.employees.length <= 20
        && Array.isArray(co.directives) && co.directives.length <= 60
        && JSON.stringify(co).length <= 2_000_000);
    };
  }

  document.head.appendChild(style);
  window.LouieAiHqReady = true;
})();
