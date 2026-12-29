/* Visual 3D AI Company Control Console (AI 总部 · Muse 统筹中心 + 实时额度监控). Owner-only. */
(() => {
  const owner = () => window.LouieAccessRole === 'edit' && !window.LouiePrivatePage;
  const uid = prefix => prefix + '-' + Math.random().toString(36).slice(2, 9);
  const nowIso = () => new Date().toISOString();
  const fmtTime = iso => {
    if (!iso) return '未记录';
    try {
      return new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: false
      }).format(new Date(iso));
    } catch { return String(iso).slice(0, 16); }
  };
  const fmtDate = iso => {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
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
      specialty: '统筹全局、维护全员剩余额度、按成本规则拆解派单（简单走免费、复杂才动用付费/积分）并汇总决策报告'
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
  const QUOTA_TYPE_LABELS = {
    points: '积分',
    weekly: '每周额度',
    '5h_window': '5小时窗口',
    daily_requests: '每日请求',
    generation_credits: '生成积分',
    daily_orchestrations: '每日统筹次数',
    weekly_tasks: '每周任务额度',
    fast_requests: '快速请求',
    pro_credits: 'Pro 积分',
    video_credits: '视频/生图积分',
    monthly_credits: '月度积分',
    tokens: 'Tokens',
    requests: '请求数'
  };

  const LOCAL_PROVIDER_KEY = 'louie-aihq-custom-provider-v1';
  let stageCtrl = null, floorTimer;
  let threeLoadPromise = null;
  let selectedEmpId = 'muse';
  let activeTab = 'employee'; // 'employee' | 'muse' | 'quotas' | 'roster'
  let activeDirectiveId = '';
  let cameraMode = 'patrol';
  let isOrchestrating = false;
  let isSummarizing = false;
  let chattingEmpId = '';
  let isFullscreen = false;

  // Live quotas & Muse (eggy) daily report loaded dynamically from /api/ai-hq/state
  let quotasState = {
    loading: false,
    loaded: false,
    error: '',
    is_sample: true,
    maintained_by: 'Muse (eggy)',
    updated_at: '',
    routing_policy: {
      summary: '简单任务优先免费额度，复杂任务才用付费/积分；耗尽自动避让，7天内临期积分优先提醒消纳。'
    },
    quotas: []
  };
  let dailyState = {
    loaded: false,
    is_sample: true,
    maintained_by: 'Muse (eggy)',
    date: '',
    run_time: '10:36',
    updated_at: '',
    summary: '',
    boundaries: ['不花钱', '不绑卡', '不改账号安全设置', '不删除已有数据'],
    checkins: [],
    freebies: [],
    expiring_alerts: [],
    tasks: [],
    history: []
  };
  let selectedDailyDate = '';

  const QUOTA_STALE_MS = 2 * 60 * 60 * 1000;
  let quotaRefresh = { status: 'idle', id: '', requestedAt: '', completedAt: '', message: '', timer: null, pollUntil: 0, baselineUpdatedAt: '' };

  function quotaUpdatedMs(q) {
    const t = Date.parse(q?.updated_at || '');
    return Number.isFinite(t) ? t : NaN;
  }
  function isQuotaStale(q) {
    const t = quotaUpdatedMs(q);
    return !Number.isFinite(t) || (Date.now() - t > QUOTA_STALE_MS);
  }
  function quotaUpdatedText(q) {
    return Number.isFinite(quotaUpdatedMs(q)) ? fmtTime(q.updated_at) : '时间未知';
  }
  function refreshBusy() {
    return quotaRefresh.status === 'posting' || quotaRefresh.status === 'pending';
  }
  function refreshButtonLabel() {
    if (refreshBusy()) return '刷新中…';
    if (quotaRefresh.status === 'done' && quotaRefresh.completedAt) return `已更新 ${fmtTime(quotaRefresh.completedAt)}`;
    return '更新额度';
  }
  function quotaRefreshStatusText() {
    if (quotaRefresh.status === 'posting') return '正在提交刷新请求…';
    if (quotaRefresh.status === 'pending') return '刷新中：已通知 Muse (eggy) 拉取最新额度，等待上报…';
    if (quotaRefresh.status === 'done') return `已更新 · ${fmtTime(quotaRefresh.completedAt || nowIso())}`;
    if (quotaRefresh.status === 'timeout') return '已登记刷新请求，等待 Muse (eggy) 上报；本次等待超时，保留上次数据与时间。';
    if (quotaRefresh.status === 'error') return `刷新失败：${quotaRefresh.message || '网络异常'}；已保留上次数据与时间。`;
    return '';
  }

  function isPaidPlan(q) {
    const txt = ((q?.plan || '') + ' ' + (q?.quota_type || '')).toLowerCase();
    if (/free|免费|trial/.test(txt) && !/paid|付费|pro|plus|ultra|max|credit/.test(txt)) return false;
    return /paid|付费|pro|plus|ultra|max|credit|积分|vip|team|enterprise/.test(txt);
  }

  function analyzeQuota(q) {
    if (!q || typeof q !== 'object') return null;
    const hasRem = q.remaining !== null && q.remaining !== undefined && Number.isFinite(Number(q.remaining));
    const hasTot = q.total !== null && q.total !== undefined && Number.isFinite(Number(q.total));
    const total = hasTot ? Number(q.total) : null;
    const remaining = hasRem ? Number(q.remaining) : null;
    const now = Date.now();
    const expMs = q.expires_at ? Date.parse(q.expires_at) : NaN;
    const msLeft = Number.isFinite(expMs) ? expMs - now : Infinity;
    const expired = Number.isFinite(expMs) && msLeft <= 0;
    const exhausted = q.status === 'exhausted' || expired || (hasRem && remaining <= 0);
    const unknown = !exhausted && (!hasRem || !hasTot || q.status === 'unknown');
    const pct = exhausted ? 0 : (unknown ? null : (total > 0 ? Math.max(0, Math.min(100, Math.round((remaining / total) * 100))) : 100));
    const low = !exhausted && !unknown && (q.status === 'low' || (total > 0 && remaining / total <= 0.2));
    const expiringSoon = !exhausted && Number.isFinite(msLeft) && msLeft > 0 && msLeft <= 7 * 86400 * 1000;
    const paid = isPaidPlan(q);
    let countdown = '';
    if (expiringSoon) {
      const days = Math.floor(msLeft / 86400000);
      const hrs = Math.max(1, Math.floor((msLeft % 86400000) / 3600000));
      countdown = days > 0 ? `剩 ${days} 天 ${hrs} 小时过期` : `仅剩 ${hrs} 小时过期`;
    } else if (expired) {
      countdown = '已过期';
    }
    const state = exhausted ? 'exhausted' : (low ? 'low' : (expiringSoon ? 'expiring' : (unknown ? 'unknown' : 'ok')));
    const stateLabel = exhausted ? '已耗尽' : (low ? '低余量预警' : (expiringSoon ? '7天内过期' : (unknown ? '待查（不编数字）' : (q.status === 'idle' ? '空闲待命' : '额度健康'))));
    return { total, remaining, pct, exhausted, unknown, low, expiringSoon, expired, paid, countdown, state, stateLabel, stale: isQuotaStale(q) };
  }

  function findDailyTask(emp) {
    if (!emp || !Array.isArray(dailyState.tasks)) return null;
    const idLow = String(emp.id || '').toLowerCase();
    const nameLow = String(emp.name || '').toLowerCase().replace(/\s+/g, '');
    return dailyState.tasks.find(t => {
      const tid = String(t.employee_id || '').toLowerCase().replace(/^eggy$/, 'muse');
      const tn = String(t.name || '').toLowerCase().replace(/\s+/g, '');
      return (tid && tid === idLow) || (tn && tn === nameLow);
    }) || null;
  }

  function findEmployeeQuota(emp) {
    if (!emp || !Array.isArray(quotasState.quotas)) return null;
    const idLow = String(emp.id || '').toLowerCase();
    const nameLow = String(emp.name || '').toLowerCase().replace(/\s+/g, '');
    return quotasState.quotas.find(q => {
      const qid = String(q.employee_id || '').toLowerCase().replace(/^eggy$/, 'muse');
      const qn = String(q.name || '').toLowerCase().replace(/\s+/g, '');
      return (qid && qid === idLow) || (qn && qn === nameLow);
    }) || null;
  }

  function applyAiHqState(qData, dData) {
    quotasState = {
      loading: false,
      loaded: true,
      error: '',
      is_sample: qData.is_sample === true,
      maintained_by: qData.maintained_by || 'Muse (eggy)',
      updated_at: qData.updated_at || '',
      routing_policy: qData.routing_policy || quotasState.routing_policy,
      quotas: qData.quotas
    };
    if (dData && typeof dData === 'object') {
      dailyState = {
        loaded: true,
        is_sample: dData.is_sample === true,
        maintained_by: dData.maintained_by || 'Muse (eggy)',
        date: dData.date || '',
        run_time: dData.run_time || '10:36',
        updated_at: dData.updated_at || '',
        summary: dData.summary || '',
        boundaries: Array.isArray(dData.boundaries) ? dData.boundaries : dailyState.boundaries,
        checkins: Array.isArray(dData.checkins) ? dData.checkins : [],
        freebies: Array.isArray(dData.freebies) ? dData.freebies : [],
        expiring_alerts: Array.isArray(dData.expiring_alerts) ? dData.expiring_alerts : [],
        tasks: Array.isArray(dData.tasks) ? dData.tasks : [],
        history: Array.isArray(dData.history) ? dData.history : []
      };
      if (!selectedDailyDate) selectedDailyDate = dailyState.date;
    }
  }

  async function fetchQuotas(silent = false, floorOnly = false) {
    if (quotasState.loading) return;
    const hadData = !!(quotasState.loaded && Array.isArray(quotasState.quotas) && quotasState.quotas.length);
    quotasState.loading = true;
    quotasState.error = '';
    if (!silent) renderInspector();
    try {
      let stateRes = await fetch('/api/ai-hq/state', { cache: 'no-store', signal: AbortSignal.timeout(15000) }).catch(() => null);
      let qData = null, dData = null;
      if (stateRes && stateRes.ok) {
        const combo = await stateRes.json();
        qData = combo.quotas;
        dData = combo.daily;
      } else if (!hadData) {
        const [qRes, dRes] = await Promise.all([
          fetch('/api/ai-hq/quotas', { cache: 'no-store', signal: AbortSignal.timeout(12000) })
            .then(r => r.ok ? r : fetch(assetUrl('/ai-hq-assets/quotas.json'), { cache: 'no-store' }))
            .then(r => r.ok ? r.json() : null).catch(() => null),
          fetch('/api/ai-hq/daily', { cache: 'no-store', signal: AbortSignal.timeout(12000) })
            .then(r => r.ok ? r : fetch(assetUrl('/ai-hq-assets/daily.json'), { cache: 'no-store' }))
            .then(r => r.ok ? r.json() : null).catch(() => null)
        ]);
        qData = qRes;
        dData = dRes;
      }
      if (!qData || !Array.isArray(qData.quotas)) throw Error(hadData ? '刷新失败，已保留上次数据与时间' : '额度数据暂未就绪');
      applyAiHqState(qData, dData);
    } catch (err) {
      quotasState.loading = false;
      quotasState.error = hadData ? `${err.message || '刷新失败'}（已保留上次数据）` : (err.message || '额度与日报读取失败');
    }
    sync3D();
    if (!floorOnly) renderInspector();
  }

  async function triggerQuotaRefresh() {
    if (refreshBusy()) return;
    clearTimeout(quotaRefresh.timer);
    quotaRefresh = { ...quotaRefresh, status: 'posting', id: '', requestedAt: '', completedAt: '', message: '', baselineUpdatedAt: quotasState.updated_at || '' };
    renderInspector();
    try {
      const res = await fetch('/api/ai-hq/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
        cache: 'no-store',
        signal: AbortSignal.timeout(15000)
      });
      if (res.status === 401) { location.reload(); return; }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Error(data.error || '刷新请求失败');
      quotaRefresh.status = 'pending';
      quotaRefresh.id = data.refresh?.id || '';
      quotaRefresh.requestedAt = data.refresh?.requested_at || nowIso();
      quotaRefresh.pollUntil = Date.now() + 90000;
      renderInspector();
      scheduleQuotaPoll(1500);
    } catch (err) {
      quotaRefresh.status = 'error';
      quotaRefresh.message = err?.name === 'TimeoutError' ? '请求超时' : (err?.message || '网络异常');
      renderInspector();
      window.toast?.('刷新请求失败，已保留上次数据与时间');
    }
  }

  function scheduleQuotaPoll(delay = 3000) {
    clearTimeout(quotaRefresh.timer);
    if (quotaRefresh.status !== 'pending') return;
    if (document.hidden) { quotaRefresh.timer = setTimeout(() => scheduleQuotaPoll(3000), 3000); return; }
    quotaRefresh.timer = setTimeout(pollQuotaRefresh, delay);
  }

  async function pollQuotaRefresh() {
    if (quotaRefresh.status !== 'pending') return;
    if (Date.now() > quotaRefresh.pollUntil) {
      quotaRefresh.status = 'timeout';
      renderInspector();
      window.toast?.('已登记刷新请求，等待 Muse (eggy) 上报');
      return;
    }
    try {
      const [rRes, sRes] = await Promise.all([
        fetch('/api/ai-hq/refresh', { cache: 'no-store', signal: AbortSignal.timeout(12000) }).catch(() => null),
        fetch('/api/ai-hq/state', { cache: 'no-store', signal: AbortSignal.timeout(12000) }).catch(() => null)
      ]);
      let rf = null;
      if (rRes && rRes.ok) {
        const rv = await rRes.json().catch(() => ({}));
        rf = rv.refresh || null;
      }
      let sv = null;
      if (sRes && sRes.ok) sv = await sRes.json().catch(() => null);
      const doneByFlag = rf && rf.status === 'done' && (!quotaRefresh.id || rf.id === quotaRefresh.id);
      const newUpdated = sv?.quotas?.updated_at || '';
      const doneByData = !!sv && !!newUpdated && newUpdated !== quotaRefresh.baselineUpdatedAt;
      if (sv && (doneByFlag || doneByData) && sv.quotas && Array.isArray(sv.quotas.quotas)) {
        applyAiHqState(sv.quotas, sv.daily);
        sync3D();
        quotaRefresh.status = 'done';
        quotaRefresh.completedAt = (doneByFlag ? (rf.completed_at || rf.updated_at) : newUpdated) || nowIso();
        renderInspector();
        window.toast?.('额度已更新 · ' + fmtTime(quotaRefresh.completedAt));
        return;
      }
    } catch {}
    scheduleQuotaPoll(3000);
  }

  async function saveQuotasToServer(payload, method = 'PATCH') {
    const res = await fetch('/api/ai-hq/quotas', {
      method,
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw Error(data.error || '额度更新失败');
    quotasState = {
      loading: false,
      loaded: true,
      error: '',
      is_sample: data.is_sample === true,
      maintained_by: data.maintained_by || 'Muse',
      updated_at: data.updated_at || nowIso(),
      routing_policy: data.routing_policy || quotasState.routing_policy,
      quotas: data.quotas || []
    };
    sync3D();
    renderInspector();
    return data;
  }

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
    return co.employees.map(e => {
      const dt = dailyState.is_sample ? null : findDailyTask(e);
      const quota = quotasState.is_sample ? null : findEmployeeQuota(e);
      const assigned = co.directives.flatMap(d => d.tasks || []).filter(t => t.employeeId === e.id);
      const active = getEmployeeActiveTask(co, e.id);
      return {
        ...e,
        status: analyzeQuota(quota)?.exhausted ? 'exhausted' : dt?.status || (active ? 'assigned' : 'unknown'),
        quota,
        currentTask: dt?.current_task || (!dt && active ? '已派单 · ' + active : ''),
        progress: dt?.progress,
        output: dt?.output || assigned.find(t => t.output)?.output,
        stamp: dt ? fmtTime(dt.updated_at || dailyState.updated_at) : '',
        quotaStamp: quota ? fmtTime(quota.updated_at || quotasState.updated_at) : ''
      };
    });
  }

  function sync3D() {
    if (!stageCtrl) return;
    const co = ensureCompanyData();
    stageCtrl.setEmployees(build3DEmployeePayload(co));
    stageCtrl.selectEmployee(selectedEmpId, false);
  }

  function destroyStage() {
    clearInterval(floorTimer);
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
    const q = findEmployeeQuota(emp);
    if (analyzeQuota(q)?.exhausted) return '额度耗尽';
    const list = emp.isCoordinator ? MUSE_STATUS_OPTIONS : STATUS_OPTIONS;
    return (list.find(x => x.id === emp.status) || list[0]).label;
  }

  function statusColor(emp) {
    const qa = analyzeQuota(findEmployeeQuota(emp));
    if (qa?.exhausted) return '#6b7280';
    if (qa?.low) return '#ef4444';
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

  function renderRoutingPolicyBanner(compact = false) {
    const summary = quotasState.routing_policy?.summary || '简单任务优先免费额度，复杂任务才用付费/积分；耗尽自动避让。';
    const updatedLabel = quotasState.updated_at ? fmtTime(quotasState.updated_at) : '待同步';
    return `
      <div class="aihq-policy-bar ${compact ? 'is-compact' : ''}">
        <div class="aihq-policy-top">
          <span class="aihq-policy-tag">⚖ 调度规则</span>
          <span class="aihq-tier-pill is-free">简单 → 免费额度优先</span>
          <span class="aihq-tier-pill is-paid">复杂 → 付费/积分</span>
          ${quotasState.is_sample ? '<span class="aihq-sample-pill" title="当前为示例占位数据，可由 Muse 随时推送真实额度覆盖">示例占位</span>' : '<span class="aihq-live-pill">Muse 实测</span>'}
        </div>
        ${compact ? '' : `<p class="aihq-policy-desc">${esc(summary)}</p>`}
        <div class="aihq-policy-foot">
          <span>维护方：${esc(quotasState.maintained_by || 'Muse')} · 更新于 ${esc(updatedLabel)}</span>
          <span class="aihq-policy-btns">
            <button type="button" class="aihq-refresh-main" data-refresh-quotas ${refreshBusy() ? 'disabled' : ''}>${esc(refreshButtonLabel())}</button>
            <button type="button" class="aihq-mini-btn" data-open-quotas-sync>Muse 写入</button>
          </span>
        </div>
        <div class="aihq-refresh-status is-${quotaRefresh.status}" id="aihqRefreshStatus">${esc(quotaRefreshStatusText())}</div>
      </div>
    `;
  }

  function renderQuotaCard(emp, q, showEditBtn = true) {
    const qa = analyzeQuota(q);
    if (!qa) {
      return `
        <div class="aihq-qcard is-missing">
          <div class="aihq-qcard-head">
            <span>剩余额度</span>
            <span class="aihq-muted">暂未由 Muse 录入</span>
            ${showEditBtn ? `<button type="button" class="aihq-mini-btn" data-edit-quota="${esc(emp.id)}">录入额度</button>` : ''}
          </div>
        </div>
      `;
    }
    const typeLabel = QUOTA_TYPE_LABELS[q.quota_type] || q.quota_type || '额度';
    return `
      <div class="aihq-qcard is-${qa.state} ${qa.stale ? 'is-stale' : ''}">
        <div class="aihq-qcard-head">
          <div class="aihq-qcard-badges">
            <span class="aihq-tier-pill ${qa.paid ? 'is-paid' : 'is-free'}">${qa.paid ? '付费/积分' : '免费优先'}</span>
            <span class="aihq-qplan">${esc(q.plan)} · ${esc(typeLabel)}</span>
          </div>
          ${showEditBtn ? `<button type="button" class="aihq-mini-btn" data-edit-quota="${esc(emp.id)}">校准</button>` : ''}
        </div>
        <div class="aihq-qnum-row">
          <strong class="aihq-qnum is-${qa.state}">${qa.remaining === null ? '待查' : esc(String(qa.remaining))} <small>/ ${qa.total === null ? '待查' : esc(String(qa.total))}</small></strong>
          <span class="aihq-qpct is-${qa.state}">${qa.pct === null ? '待查' : qa.pct + '%'} · ${esc(qa.stateLabel)}</span>
        </div>
        <div class="aihq-qbar-track" role="progressbar" aria-valuenow="${qa.pct ?? 0}" aria-valuemin="0" aria-valuemax="100">
          <span class="aihq-qbar-fill is-${qa.state}" style="width:${qa.pct === null ? 100 : qa.pct}%"></span>
        </div>
        <div class="aihq-qalerts">
          ${qa.exhausted ? '<span class="aihq-qbadge is-exhausted">⛔ 额度已耗尽 · 自动置灰并暂停派单</span>' : ''}
          ${qa.low ? '<span class="aihq-qbadge is-low">⚠ 余量不足 20% · 建议节省或改派免费员工</span>' : ''}
          ${qa.expiringSoon ? `<span class="aihq-qbadge is-expiring">⏳ ${esc(qa.countdown)}（${esc(fmtDate(q.expires_at))}）</span>` : ''}
          ${qa.unknown ? '<span class="aihq-qbadge is-unknown">？ 查无实时余量，如实标待查（不编数字）</span>' : ''}
          ${qa.stale ? `<span class="aihq-qbadge is-stale">⏱ 可能过期 · ${Number.isFinite(quotaUpdatedMs(q)) ? '超2小时未更新' : '时间未知'}</span>` : ''}
        </div>
        <div class="aihq-qmeta">
          ${q.reset_at ? `<span>重置：${esc(fmtTime(q.reset_at))}</span>` : ''}
          ${q.expires_at && !qa.expiringSoon ? `<span>到期：${esc(fmtTime(q.expires_at))}</span>` : ''}
          <span class="${qa.stale ? 'is-stale-text' : ''}">更新：${esc(quotaUpdatedText(q))}</span>
        </div>
      </div>
    `;
  }

  function renderInspector() {
    const panel = document.getElementById('aihqInspectorBody');
    const hud = document.getElementById('aihqHudStats');
    const co = ensureCompanyData();
    if (hud) {
      const workingCount = build3DEmployeePayload(co).filter(e => ['working','orchestrating'].includes(e.status)).length;
      const alertCount = co.employees.filter(e => {
        const qa = analyzeQuota(findEmployeeQuota(e));
        return qa && (qa.low || qa.exhausted || qa.expiringSoon);
      }).length;
      hud.textContent = `${co.employees.length} 位员工 · ${workingCount} 位执行中${alertCount ? ` · ${alertCount} 项额度提醒` : ''}`;
    }
    document.querySelectorAll('.aihq-tabs button[data-aihq-tab]').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.aihqTab === activeTab);
    });
    if (!panel) return;

    if (activeTab === 'employee') panel.innerHTML = renderEmployeeTab(co);
    else if (activeTab === 'muse') panel.innerHTML = renderMuseTab(co);
    else if (activeTab === 'quotas') panel.innerHTML = renderQuotasTab(co);
    else panel.innerHTML = renderRosterTab(co);
  }

  function renderEmployeeTab(co) {
    const emp = co.employees.find(e => e.id === selectedEmpId) || co.employees[0];
    const q = findEmployeeQuota(emp);
    const qa = analyzeQuota(q);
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
        ${co.employees.map(e => {
          const eqa = analyzeQuota(findEmployeeQuota(e));
          return `
            <button type="button" class="aihq-chip ${e.id === emp.id ? 'is-selected' : ''} ${eqa?.exhausted ? 'is-exhausted' : ''} ${eqa?.low ? 'is-low' : ''}" data-select-emp="${esc(e.id)}">
              <span class="aihq-dot" style="background:${esc(statusColor(e))}"></span>
              <span>${esc(e.name)}</span>
              ${eqa ? `<small class="aihq-chip-pct is-${eqa.state}">${eqa.pct === null ? '待查' : eqa.pct + '%'}</small>` : ''}
            </button>
          `;
        }).join('')}
      </div>

      <div class="aihq-hero ${qa?.exhausted ? 'is-exhausted' : ''}" style="--emp-accent:${esc(emp.accent || '#f0c46c')}">
        <div class="aihq-hero-top">
          <div class="aihq-avatar-badge" style="border-color:${esc(qa?.exhausted ? '#6b7280' : (emp.accent || '#f0c46c'))};color:${esc(qa?.exhausted ? '#9ca3af' : (emp.accent || '#f0c46c'))}">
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

        ${renderQuotaCard(emp, q, true)}
        ${(() => {
          const dt = findDailyTask(emp);
          return dt?.current_task ? `<div class="aihq-daily-note"><span>eggy 今日记录：</span><strong>${esc(dt.current_task)}</strong></div>` : '';
        })()}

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
          `).join('') : `<p class="aihq-empty">直接向 ${esc(emp.name)} 提问、细化方案或打磨精准提示词。</p>`}
        </div>
        <form class="aihq-chat-form" data-emp-chat-form="${esc(emp.id)}">
          <input name="message" type="text" placeholder="给 ${esc(emp.name)} 发消息…" maxlength="2000" autocomplete="off" ${chattingEmpId === emp.id ? 'disabled' : ''}>
          <button type="submit" class="aihq-gold-btn" ${chattingEmpId === emp.id ? 'disabled' : ''}>${chattingEmpId === emp.id ? '回复中…' : '发送'}</button>
        </form>
      </section>
    `;
  }

  function renderQuotasTab(co) {
    const rows = co.employees.map(emp => ({ emp, q: findEmployeeQuota(emp) }));
    const matchedKeys = new Set(rows.filter(r => r.q).map(r => (r.q.employee_id || r.q.name).toLowerCase()));
    const extras = (quotasState.quotas || []).filter(q => !matchedKeys.has((q.employee_id || q.name).toLowerCase()));

    const freeAvail = rows.filter(r => { const a = analyzeQuota(r.q); return a && !a.paid && !a.exhausted; }).length;
    const paidAvail = rows.filter(r => { const a = analyzeQuota(r.q); return a && a.paid && !a.exhausted; }).length;
    const lowOrExp = rows.filter(r => { const a = analyzeQuota(r.q); return a && (a.low || a.expiringSoon); }).length;
    const exhaustedCount = rows.filter(r => analyzeQuota(r.q)?.exhausted).length;

    const allDays = [
      ...(dailyState.date ? [{ ...dailyState }] : []),
      ...(dailyState.history || [])
    ];
    const activeDay = allDays.find(x => x.date === selectedDailyDate) || allDays[0] || dailyState;
    const checkins = activeDay.checkins || [];
    const freebies = activeDay.freebies || [];
    const expAlerts = activeDay.expiring_alerts || [];
    const agentTasks = activeDay.tasks || [];

    return `
      ${renderRoutingPolicyBanner(false)}
      ${quotasState.error ? `<p class="aihq-qbadge is-low">读取异常：${esc(quotasState.error)}</p>` : ''}

      <div class="aihq-qstats-grid">
        <div class="aihq-qstat"><span>免费可用</span><strong class="is-ok">${freeAvail}</strong></div>
        <div class="aihq-qstat"><span>付费可用</span><strong class="is-gold">${paidAvail}</strong></div>
        <div class="aihq-qstat"><span>低余量/临期</span><strong class="${lowOrExp ? 'is-low' : ''}">${lowOrExp}</strong></div>
        <div class="aihq-qstat"><span>已耗尽</span><strong class="is-exhausted">${exhaustedCount}</strong></div>
      </div>

      <section class="aihq-block">
        <div class="aihq-block-head">
          <h4>全体 AI 员工剩余额度 (${rows.length})</h4>
          <button type="button" class="aihq-mini-btn" data-open-quotas-sync>同步 JSON</button>
        </div>
        <div class="aihq-qlist">
          ${rows.map(({ emp, q }) => {
            const qa = analyzeQuota(q);
            return `
              <div class="aihq-qrow ${qa?.exhausted ? 'is-exhausted' : ''} ${qa?.low ? 'is-low' : ''} ${qa?.expiringSoon ? 'is-expiring' : ''} ${qa?.stale ? 'is-stale' : ''}">
                <div class="aihq-qrow-top">
                  <button type="button" class="aihq-emp-jump" data-select-emp="${esc(emp.id)}">
                    <i style="background:${esc(qa?.exhausted ? '#6b7280' : (emp.accent || '#f0c46c'))}"></i>
                    <strong>${esc(emp.name)}</strong>
                    <span>${esc(q?.plan || '未录入')}</span>
                  </button>
                  <div class="aihq-qrow-right">
                    ${qa ? `<span class="aihq-tier-pill ${qa.paid ? 'is-paid' : 'is-free'}">${qa.paid ? '付费' : '免费'}</span>` : ''}
                    <button type="button" class="aihq-mini-btn" data-edit-quota="${esc(emp.id)}">校准</button>
                  </div>
                </div>
                ${qa ? `
                  <div class="aihq-qnum-row">
                    <strong class="aihq-qnum is-${qa.state}">${qa.remaining === null ? '待查' : esc(String(qa.remaining))} <small>/ ${qa.total === null ? '待查' : esc(String(qa.total))} ${esc(QUOTA_TYPE_LABELS[q.quota_type] || q.quota_type)}</small></strong>
                    <span class="aihq-qpct is-${qa.state}">${qa.pct === null ? '待查' : qa.pct + '%'}</span>
                  </div>
                  <div class="aihq-qbar-track"><span class="aihq-qbar-fill is-${qa.state}" style="width:${qa.pct === null ? 100 : qa.pct}%"></span></div>
                  <div class="aihq-qmeta">
                    ${qa.exhausted ? '<span class="aihq-qinline is-exhausted">⛔ 已耗尽置灰</span>' : ''}
                    ${qa.low ? '<span class="aihq-qinline is-low">⚠ 低余量变红</span>' : ''}
                    ${qa.expiringSoon ? `<span class="aihq-qinline is-expiring">⏳ ${esc(qa.countdown)}</span>` : ''}
                    ${qa.unknown ? '<span class="aihq-qinline is-unknown">？ 待查</span>' : ''}
                    ${qa.stale ? '<span class="aihq-qinline is-stale">⏱ 可能过期</span>' : ''}
                    ${q.reset_at ? `<span>重置 ${esc(fmtTime(q.reset_at))}</span>` : ''}
                    <span class="${qa.stale ? 'is-stale-text' : ''}">更新 ${esc(quotaUpdatedText(q))}</span>
                  </div>
                ` : '<p class="aihq-muted">等待 Muse (eggy) 写入该员工额度。</p>'}
              </div>
            `;
          }).join('')}
          ${extras.map(q => {
            const qa = analyzeQuota(q);
            return `
              <div class="aihq-qrow ${qa?.exhausted ? 'is-exhausted' : ''} ${qa?.stale ? 'is-stale' : ''}">
                <div class="aihq-qrow-top">
                  <strong>${esc(q.name)}</strong>
                  <span class="aihq-tier-pill ${qa?.paid ? 'is-paid' : 'is-free'}">${esc(q.plan)}</span>
                </div>
                <div class="aihq-qnum-row">
                  <strong class="aihq-qnum is-${qa.state}">${qa.remaining === null ? '待查' : qa.remaining} <small>/ ${qa.total === null ? '待查' : qa.total}</small></strong>
                  <span class="aihq-qpct is-${qa.state}">${qa.pct === null ? '待查' : qa.pct + '%'}</span>
                </div>
                <div class="aihq-qbar-track"><span class="aihq-qbar-fill is-${qa.state}" style="width:${qa.pct === null ? 100 : qa.pct}%"></span></div>
                <div class="aihq-qmeta">${qa?.stale ? '<span class="aihq-qinline is-stale">⏱ 可能过期</span>' : ''}<span class="${qa?.stale ? 'is-stale-text' : ''}">更新 ${esc(quotaUpdatedText(q))}</span></div>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <section class="aihq-block aihq-daily-card">
        <div class="aihq-block-head">
          <h4>Muse (eggy) 每日巡检战报 · ${esc(activeDay.run_time || '10:36')}</h4>
          ${allDays.length > 1 ? `
            <select id="aihqDailyDateSelect" class="aihq-mini-select" aria-label="切换日报日期">
              ${allDays.map(d => `<option value="${esc(d.date)}" ${d.date === activeDay.date ? 'selected' : ''}>${esc(d.date)}</option>`).join('')}
            </select>
          ` : `<span class="aihq-muted">${esc(activeDay.date || '')}</span>`}
        </div>
        ${activeDay.summary ? `<p class="aihq-daily-summary">${esc(activeDay.summary)}</p>` : ''}
        <div class="aihq-boundary-row">
          ${(dailyState.boundaries || []).map(b => `<span class="aihq-boundary-pill">🛡 ${esc(b)}</span>`).join('')}
        </div>

        <div class="aihq-daily-sub">
          <h5>今日签到 / 积分领取 (${checkins.length})</h5>
          ${checkins.length ? checkins.map(c => `
            <div class="aihq-daily-item">
              <div class="aihq-daily-item-top">
                <strong>${esc(c.platform)}</strong>
                <span class="aihq-chk-st is-${esc(c.status || 'done')}">${c.status === 'done' ? '已领' : (c.status === 'pending' ? '待领' : (c.status === 'failed' ? '失败' : '跳过'))}</span>
              </div>
              <p>${esc(c.action)}${c.reward ? ' · <b>' + esc(c.reward) + '</b>' : ''}</p>
              <small>${c.time ? esc(fmtTime(c.time)) : '时间待补'}${c.note ? ' · ' + esc(c.note) : ''}</small>
            </div>
          `).join('') : '<p class="aihq-muted">今日暂无签到记录。</p>'}
        </div>

        <div class="aihq-daily-sub">
          <h5>今日新羊毛 / 可信免费额度 (${freebies.length})</h5>
          ${freebies.length ? freebies.map(f => `
            <div class="aihq-daily-item">
              <div class="aihq-daily-item-top">
                <strong>${esc(f.platform)} · ${esc(f.title)}</strong>
                <span class="aihq-chk-st ${f.claimed ? 'is-done' : 'is-pending'}">${f.claimed ? '已领取' : '待领取'}</span>
              </div>
              ${f.benefit ? `<p>${esc(f.benefit)}</p>` : ''}
              <small>${f.note ? esc(f.note) : ''}${safeHref(f.url) ? ` <a class="aihq-mini-link" href="${esc(safeHref(f.url))}" target="_blank" rel="noopener noreferrer">直达 ↗</a>` : ''}</small>
            </div>
          `).join('') : '<p class="aihq-muted">今日未发现新增羊毛。</p>'}
        </div>

        ${expAlerts.length ? `
          <div class="aihq-daily-sub">
            <h5>7 天内临期提醒 (${expAlerts.length})</h5>
            ${expAlerts.map(a => {
              const qa = analyzeQuota({ remaining: a.remaining, total: a.total, expires_at: a.expires_at, status: 'expiring' });
              return `
                <div class="aihq-daily-item is-expiring">
                  <div class="aihq-daily-item-top">
                    <strong>${esc(a.name)}</strong>
                    <span class="aihq-qinline is-expiring">⏳ ${esc(qa?.countdown || fmtDate(a.expires_at))}</span>
                  </div>
                  <p>${esc(a.plan || '')} · 余 ${a.remaining === null ? '待查' : esc(String(a.remaining))}/${a.total === null ? '待查' : esc(String(a.total))}</p>
                  ${a.note ? `<small>${esc(a.note)}</small>` : ''}
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}

        ${agentTasks.length ? `
          <div class="aihq-daily-sub">
            <h5>各 Agent 今日状态快照 (${agentTasks.length})</h5>
            <div class="aihq-agent-snap-list">
              ${agentTasks.map(t => `
                <div class="aihq-agent-snap ${t.status === 'exhausted' ? 'is-exhausted' : ''}">
                  <button type="button" class="aihq-emp-jump" data-select-emp="${esc(t.employee_id)}">
                    <strong>${esc(t.name)}</strong>
                  </button>
                  <span class="aihq-tier-pill ${t.cost_tier === 'paid' ? 'is-paid' : (t.cost_tier === 'free' ? 'is-free' : 'is-unknown-tier')}">${t.cost_tier === 'paid' ? '付费' : (t.cost_tier === 'free' ? '免费' : '待查')}</span>
                  <span class="aihq-snap-task">${esc(t.current_task || t.status)}</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
        <div class="aihq-qmeta"><span>日报更新：${esc(fmtTime(activeDay.updated_at))}</span></div>
      </section>

      <section class="aihq-block">
        <h4>Muse (eggy) 自动同步接口</h4>
        <p class="aihq-muted">10:36 任务跑完直接调用接口即时生效，无需重部署：</p>
        <div class="aihq-api-doc">
          <div><code>PUT /api/ai-hq/sync</code> — 一次提交 <code>quotas + daily + tasks</code></div>
          <div><code>GET/PUT/PATCH /api/ai-hq/quotas</code> — 额度台账接口</div>
          <div><code>GET/PUT/PATCH /api/ai-hq/daily</code> — 每日战报接口</div>
          <div><code>ai-hq-assets/quotas.json</code> &amp; <code>daily.json</code> — 占位模板</div>
        </div>
      </section>
    `;
  }

  function renderTaskCard(directive, task, emp) {
    const done = task.status === 'done';
    const nextStatus = task.status === 'todo' ? 'working' : (task.status === 'working' ? 'done' : 'todo');
    const stText = task.status === 'done' ? '已完成' : (task.status === 'working' ? '执行中' : '待开始');
    const tierBadge = task.costTier === 'paid_complex'
      ? '<span class="aihq-tier-pill is-paid">复杂 · 付费/积分</span>'
      : (task.costTier === 'free_first' ? '<span class="aihq-tier-pill is-free">简单 · 免费优先</span>' : '');
    return `
      <article class="aihq-task-card ${done ? 'is-done' : ''}">
        <div class="aihq-task-top">
          <span class="aihq-prio is-${esc((task.priority || 'P1').toLowerCase())}">${esc(task.priority || 'P1')}</span>
          <strong class="aihq-task-title">${esc(task.title)}</strong>
          <button type="button" class="aihq-task-st is-${esc(task.status)}" data-cycle-task="${esc(directive.id)}:${esc(task.id)}:${nextStatus}">${stText}</button>
        </div>
        ${tierBadge || task.quotaNote ? `<div class="aihq-task-quota">${tierBadge}<span>${esc(task.quotaNote || '')}</span></div>` : ''}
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
    const policyHtml = renderRoutingPolicyBanner(true);
    if (!d) {
      return `
        ${policyHtml}
        <div class="aihq-muse-empty">
          <h3>Muse 全局指挥台就绪</h3>
          <p>在左侧 3D 办公室底部的<strong>「总裁指令台」</strong>输入目标，Muse 会结合<strong>实时剩余额度</strong>按规则拆解派单（简单任务优先免费额度，复杂任务才动用付费/积分，自动避开已耗尽员工）。</p>
          <div class="aihq-sample-pills">
            <button type="button" data-fill-directive="帮我策划一个 Cudy 新款 5G 路由器的海外宣传短视频，同时做一版产品介绍落地页并整理客户邮件话术">示例：新品短视频 + 落地页 + 邮件</button>
            <button type="button" data-fill-directive="先做一版轻量竞品关键词整理（简单任务），再重构核心高并发架构并生成一条 15 秒宣传片（复杂任务）">示例：测试简单免费 vs 复杂付费调度</button>
          </div>
        </div>
      `;
    }
    const tasks = d.tasks || [];
    const doneCount = tasks.filter(t => t.status === 'done').length;
    const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

    return `
      ${policyHtml}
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
          ${co.employees.map(e => {
            const qa = analyzeQuota(findEmployeeQuota(e));
            return `
              <div class="aihq-roster-item ${qa?.exhausted ? 'is-exhausted' : ''}">
                <button type="button" class="aihq-roster-main" data-select-emp="${esc(e.id)}">
                  <span class="aihq-dot" style="background:${esc(statusColor(e))}"></span>
                  <div>
                    <strong>${esc(e.name)}</strong>
                    <small>${esc(e.role)} · ${esc(statusLabel(e))}${qa ? ` · 余 ${qa.pct}%` : ''}</small>
                  </div>
                </button>
                <button type="button" class="aihq-mini-btn" data-edit-quota="${esc(e.id)}">额度</button>
                <button type="button" class="aihq-mini-btn" data-edit-emp="${esc(e.id)}">编辑</button>
                ${e.isCoordinator ? '' : `<button type="button" class="aihq-mini-btn is-danger" data-fire-emp="${esc(e.id)}">解雇</button>`}
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <section class="aihq-block">
        <details class="aihq-engine-fold" ${customCfg.enabled ? 'open' : ''}>
          <summary>Muse 统筹引擎设置（默认：本站云端 DeepSeek）</summary>
          <p class="aihq-muted">默认复用个人站「智能问答」加密保存的 DeepSeek 密钥，开箱即用。若需切换 OpenAI / Gemini / OpenRouter 兼容接口可在此设置（仅存本机浏览器）。</p>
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

  function openQuotaEditModal(empId) {
    const co = ensureCompanyData();
    const emp = co.employees.find(e => e.id === empId);
    if (!emp) return;
    const q = findEmployeeQuota(emp) || {
      employee_id: emp.id, name: emp.name, plan: 'Free', quota_type: 'daily_requests',
      remaining: 50, total: 50, reset_at: '', expires_at: '', status: 'active', updated_at: nowIso()
    };
    show(`
      <h2>校准 ${esc(emp.name)} 剩余额度</h2>
      <p class="muted" style="margin-top:-6px">保存后会写入云端 <code>/api/ai-hq/quotas</code>，3D 工位与 Muse 调度规则立即生效。</p>
      <form id="aihqQuotaEditForm" class="aihq-modal-form">
        <label>套餐 / 档位（plan，含 Free 为免费优先，含 Paid/Pro/Plus/Credits 为付费）
          <input name="plan" required maxlength="60" value="${esc(q.plan || 'Free')}">
        </label>
        <label>额度类型（quota_type）
          <input name="quota_type" required maxlength="60" value="${esc(q.quota_type || 'requests')}">
        </label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <label>剩余额度（remaining，查不到留空=null）<input name="remaining" type="number" step="any" min="0" placeholder="留空表示待查" value="${q.remaining === null || q.remaining === undefined ? '' : esc(String(q.remaining))}"></label>
          <label>总额度（total，查不到留空=null）<input name="total" type="number" step="any" min="0" placeholder="留空表示待查" value="${q.total === null || q.total === undefined ? '' : esc(String(q.total))}"></label>
        </div>
        <label>重置时间 ISO（reset_at，选填，如 2026-12-30T00:00:00+08:00）
          <input name="reset_at" maxlength="64" placeholder="留空表示无定期重置" value="${esc(q.reset_at || '')}">
        </label>
        <label>到期时间 ISO（expires_at，选填，7天内自动倒计时高亮）
          <input name="expires_at" maxlength="64" placeholder="如 2027-01-03T23:59:59+08:00" value="${esc(q.expires_at || '')}">
        </label>
        <label>状态（status，留 active 时按余量/到期自动判定）
          <select name="status">
            ${['active', 'idle', 'low', 'expiring', 'exhausted', 'unknown', 'unlimited'].map(s => `<option value="${s}" ${(q.status || 'active') === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </label>
        <div class="actions" style="margin-top:14px">
          <button type="submit" class="primary">保存到 /api/ai-hq/quotas</button>
        </div>
      </form>
    `);
    document.getElementById('aihqQuotaEditForm').onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const btn = e.target.querySelector('button[type="submit"]');
      btn.disabled = true;
      try {
        const remRaw = String(fd.get('remaining') ?? '').trim();
        const totRaw = String(fd.get('total') ?? '').trim();
        await saveQuotasToServer({
          employee_id: emp.id,
          name: emp.name,
          plan: String(fd.get('plan') || 'Free').trim(),
          quota_type: String(fd.get('quota_type') || 'requests').trim(),
          remaining: remRaw === '' ? null : Number(remRaw),
          total: totRaw === '' ? null : Number(totRaw),
          reset_at: String(fd.get('reset_at') || '').trim() || null,
          expires_at: String(fd.get('expires_at') || '').trim() || null,
          status: String(fd.get('status') || 'active'),
          updated_at: nowIso()
        }, 'PATCH');
        document.querySelector('#modal')?.close?.();
        window.toast?.(`${emp.name} 额度已更新`);
      } catch (err) {
        window.toast?.(err.message || '保存失败');
        btn.disabled = false;
      }
    };
  }

  function openQuotasSyncModal() {
    const pretty = JSON.stringify({
      maintained_by: quotasState.maintained_by || 'Muse (eggy)',
      is_sample: false,
      updated_at: nowIso(),
      quotas: quotasState.quotas || [],
      daily: {
        date: dailyState.date || new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10),
        run_time: dailyState.run_time || '10:36',
        summary: dailyState.summary || '',
        checkins: dailyState.checkins || [],
        freebies: dailyState.freebies || [],
        expiring_alerts: dailyState.expiring_alerts || [],
        tasks: dailyState.tasks || []
      }
    }, null, 2);
    show(`
      <h2>Muse (eggy) 额度与日报同步（JSON）</h2>
      <p class="muted" style="margin-top:-6px">eggy 每日 10:36 可直接调用 <code>PUT /api/ai-hq/sync</code>（Bearer Token 鉴权，即时上线免重部署），也可在此粘贴整份 JSON 写入。</p>
      <form id="aihqQuotasJsonForm" class="aihq-modal-form">
        <label>支持提交 <code>{ quotas, daily }</code> 或单独提交 <code>{ quotas: [...] }</code>
          <textarea name="raw" rows="14" style="font:12px/1.45 ui-monospace,Menlo,monospace">${esc(pretty)}</textarea>
        </label>
        <div class="actions" style="margin-top:12px">
          <button type="submit" class="primary">写入 /api/ai-hq/sync</button>
          <button type="button" id="aihqCopyJsonBtn">复制 JSON 模板</button>
        </div>
      </form>
    `);
    document.getElementById('aihqCopyJsonBtn').onclick = () => copyText(document.querySelector('#aihqQuotasJsonForm textarea')?.value || '', '同步 JSON 已复制');
    document.getElementById('aihqQuotasJsonForm').onsubmit = async e => {
      e.preventDefault();
      const btn = e.target.querySelector('button[type="submit"]');
      btn.disabled = true;
      try {
        const parsed = JSON.parse(String(new FormData(e.target).get('raw') || ''));
        if (parsed?.daily || parsed?.tasks) {
          const res = await fetch('/api/ai-hq/sync', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(15000),
            body: JSON.stringify(parsed)
          });
          const data = await res.json();
          if (!res.ok) throw Error(data.error || '同步写入失败');
          await fetchQuotas(true);
        } else {
          await saveQuotasToServer(parsed, 'PUT');
        }
        document.querySelector('#modal')?.close?.();
        window.toast?.('全员额度与日报已同步更新！');
      } catch (err) {
        window.toast?.('JSON 格式或保存失败：' + (err.message || '请检查'));
        btn.disabled = false;
      }
    };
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
    const qa = analyzeQuota(findEmployeeQuota(emp));
    show(`
      <h2>直接给 ${esc(emp.name)} 派单</h2>
      ${qa?.exhausted ? '<p style="color:#f87171;font-size:13px">⚠ 注意：该员工当前剩余额度已耗尽，建议优先改派其他免费额度员工。</p>' : ''}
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
        costTier: qa?.paid ? 'paid_complex' : 'free_first',
        quotaNote: qa?.paid ? '直接指派付费/积分员工' : '直接指派免费额度员工',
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
    if (cameraMode !== 'patrol') stageCtrl?.focusView('muse');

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
          complexity: a.complexity || 'simple',
          costTier: a.costTier || 'free_first',
          quotaNote: a.quotaNote || '',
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
      if (cameraMode !== 'patrol') stageCtrl?.focusView('overview');
      setTimeout(() => stageCtrl?.fireDispatchBeams(assignedIds), 240);
      window.toast?.(`Muse 已按额度规则派单给 ${assignedIds.length} 位 AI 员工！`);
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
    if (cameraMode !== 'patrol') stageCtrl?.focusView('muse');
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

      if (btn.dataset.refreshQuotas !== undefined) { void triggerQuotaRefresh(); return; }
      if (btn.dataset.openQuotasSync !== undefined) { openQuotasSyncModal(); return; }
      if (btn.dataset.editQuota) { openQuotaEditModal(btn.dataset.editQuota); return; }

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
          if (cameraMode !== 'patrol') stageCtrl?.focusView('overview');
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
      if (target.id === 'aihqDailyDateSelect') {
        selectedDailyDate = target.value;
        renderInspector();
        return;
      }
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
    cameraMode = "patrol";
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
            <div class="aihq-hud-actions">
              <button type="button" class="aihq-refresh-main aihq-refresh-hud" data-refresh-quotas ${refreshBusy() ? 'disabled' : ''} title="请求 Muse (eggy) 更新最新额度">${esc(refreshButtonLabel())}</button>
              <div class="aihq-cam-bar" role="group" aria-label="视角切换">
                <button type="button" class="${cameraMode === 'overview' ? 'is-active' : ''}" data-aihq-view="overview">全局俯瞰</button>
                <button type="button" class="${cameraMode === 'patrol' ? 'is-active' : ''}" data-aihq-view="patrol">老板巡视</button>
                <button type="button" class="${cameraMode === 'muse' ? 'is-active' : ''}" data-aihq-view="muse">Muse 中控</button>
                <button type="button" data-aihq-view="fullscreen" title="全屏切换">全屏</button>
                <a class="aihq-standalone-link" href="https://ai.louiehub.win/" target="_blank" rel="noopener noreferrer" title="打开独立全屏 PWA 应用">独立 App ↗</a>
              </div>
            </div>
          </div>

          <div class="aihq-stage-mount" id="aihqStageMount"></div>

          <form class="aihq-directive-bar" id="aihqDirectiveForm">
            <span class="aihq-dir-badge">Muse 统筹</span>
            <input id="aihqDirectiveInput" type="text" maxlength="1200" autocomplete="off"
              placeholder="下达总裁指令给 Muse（简单任务自动优先免费额度，复杂任务再动用付费/积分）…">
            <button type="submit" id="aihqDispatchBtn" class="aihq-gold-btn">✦ Muse 统筹派单</button>
          </form>
        </div>

        <div class="aihq-inspector" role="complementary" aria-label="AI 总部控制台面板">
          <div class="aihq-tabs" role="tablist">
            <button type="button" data-aihq-tab="employee" class="${activeTab === 'employee' ? 'is-active' : ''}">员工工位</button>
            <button type="button" data-aihq-tab="quotas" class="${activeTab === 'quotas' ? 'is-active' : ''}">额度/日报</button>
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
    void fetchQuotas(true);

    const mountEl = document.getElementById('aihqStageMount');
    loadThreeEngine().then(engine => {
      if (page !== 'aiHq' || !mountEl?.isConnected) return;
      floorTimer = setInterval(() => { if (!document.hidden) void fetchQuotas(true, true); }, 30000);
      stageCtrl = engine.mount(mountEl, {
        initialMode: "patrol",
        modelUrl: assetUrl('/ai-hq-assets/hq-office.glb'),
        employees: build3DEmployeePayload(ensureCompanyData()),
        onSelect: empId => {
          selectedEmpId = empId;
          activeTab = 'employee';
          renderInspector();
        },
        onModeChange: m => {
          cameraMode = m;
          document.querySelectorAll('#aihqShell [data-aihq-view]').forEach(b => {
            if (b.dataset.aihqView !== 'fullscreen') b.classList.toggle('is-active', b.dataset.aihqView === m);
          });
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
      <span class="home-gateway-copy"><strong>AI 总部 · Muse 控制台</strong><span>3D 可视化 AI 公司，实时额度监控与 Muse 统筹派单。</span></span>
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

  const style = document.createElement('style');
  style.id = 'louie-aihq-style';
  style.textContent = `
    body.aihq-page main{padding:12px 16px 16px;display:flex;flex-direction:column;height:var(--app-height,100dvh);min-height:0;overflow:hidden}
    body.aihq-page main>header{margin-bottom:8px;flex:none}
    body.aihq-page #view{flex:1;min-height:0;display:flex;flex-direction:column}
    .aihq-shell{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1.62fr) minmax(360px,436px);gap:14px;background:#0e0f13;color:#ece7dc;border:1px solid #d6b26a30;border-radius:18px;padding:12px;box-shadow:0 18px 48px #00000038;overflow:hidden;box-sizing:border-box}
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

    /* 3D Floating Nameplate with Mini Quota Bar */
    .aihq-tag{position:absolute;top:0;left:0;display:flex;flex-direction:column;align-items:stretch;gap:4px;padding:5px 9px 5px;border-radius:11px;background:#13151ce0;backdrop-filter:blur(8px);border:1px solid #ffffff24;color:#f2ede2;font-size:11.5px;line-height:1.2;white-space:nowrap;cursor:pointer;box-shadow:0 6px 18px #00000055;transition:border-color .18s,background .18s,box-shadow .18s,opacity .18s}
    .aihq-tag-top{display:flex;align-items:center;gap:5px}
    .aihq-tag:hover{border-color:#f0c46c99;background:#1c1d24f2}
    .aihq-tag.is-muse{border-color:#f0c46c88;background:#221c12e8}
    .aihq-tag.is-selected{border-color:#f5cf7a;box-shadow:0 0 0 2px #f5cf7a44,0 8px 22px #00000077;background:#241e15f5}
    .aihq-tag.is-low-quota{border-color:#ef4444aa;box-shadow:0 0 12px #ef444438}
    .aihq-tag.is-expiring-quota{border-color:#f59e0baa;box-shadow:0 0 12px #f59e0b38}
    .aihq-tag.is-exhausted{opacity:.58;filter:grayscale(.88);border-color:#6b728066;background:#17181de0}
    .aihq-tag-dot{width:7px;height:7px;border-radius:50%;flex:none}
    .aihq-tag.is-active .aihq-tag-dot{box-shadow:0 0 8px currentColor}
    .aihq-tag-role{color:#a8a296;font-size:10.5px}
    .aihq-tag-status{font-size:10px;padding:1px 5px;border-radius:5px;background:#ffffff12;color:#c7c0b4}
    .aihq-tag-status.is-working{background:#10b98128;color:#6ee7b7}
    .aihq-tag-status.is-orchestrating{background:#f0c46c2a;color:#f7d991}
    .aihq-tag-status.is-exhausted{background:#6b728030;color:#d1d5db}
    .aihq-standalone-link{display:inline-flex;align-items:center;padding:4px 9px;border-radius:8px;background:#f0c46c22;border:1px solid #f0c46c55;color:#fae0a2;font-size:11.5px;font-weight:600;text-decoration:none;white-space:nowrap}
    .aihq-standalone-link:hover{background:#f0c46c38}
    .aihq-tag-exp{padding:1px 5px;border-radius:5px;background:#f59e0b2e;border:1px solid #f59e0b88;color:#fcd34d;font-size:10px;font-weight:700}
    .aihq-tag-task{max-width:110px;overflow:hidden;text-overflow:ellipsis;padding:1px 5px;border-radius:5px;background:#f0c46c1c;color:#f4d38a;font-size:10px}
    .aihq-tag-qbar{display:block;height:3.5px;border-radius:999px;background:#ffffff1c;overflow:hidden;min-width:86px}
    .aihq-tag-qbar i{display:block;height:100%;border-radius:999px;transition:width .3s}
    .aihq-tag-qbar i.is-ok{background:linear-gradient(90deg,#32d48f,#5ef2ba)}
    .aihq-tag-qbar i.is-low{background:linear-gradient(90deg,#dc2626,#f87171)}
    .aihq-tag-qbar i.is-expiring{background:linear-gradient(90deg,#d97706,#fbbf24)}
    .aihq-tag-qbar i.is-unknown{background:repeating-linear-gradient(90deg,#64748b 0 6px,#334155 6px 12px)}
    .aihq-tag-qbar i.is-exhausted{background:#6b7280}

    .aihq-directive-bar{display:flex;align-items:center;gap:8px;padding:10px 12px;background:#15161c;border-top:1px solid #d6b26a26}
    .aihq-dir-badge{flex:none;font-size:11px;font-weight:650;padding:5px 9px;border-radius:8px;background:#f0c46c20;color:#f3cf80;border:1px solid #f0c46c44}
    .aihq-directive-bar input{flex:1;min-width:0;height:38px;padding:0 12px;border-radius:10px;font-size:13px}
    .aihq-directive-bar input:focus{outline:none;border-color:#f0c46c88 !important}

    .aihq-gold-btn{flex:none;min-height:36px;padding:0 14px;border-radius:10px;border:1px solid #d9b264;background:linear-gradient(135deg,#e2be72,#bd9242);color:#17130d;font-size:13px;font-weight:650;cursor:pointer;white-space:nowrap}
    .aihq-gold-btn:hover:not(:disabled){filter:brightness(1.07)}
    .aihq-gold-btn:disabled{opacity:.55;cursor:wait}
    .aihq-ghost-btn{min-height:32px;padding:4px 11px;border-radius:9px;border:1px solid #ffffff20;background:#ffffff08;color:#e4dfd2;font-size:12px;cursor:pointer}
    .aihq-ghost-btn:hover{border-color:#f0c46c66;color:#f5d58c}
    .aihq-mini-btn{min-height:25px;padding:2px 8px;border-radius:7px;border:1px solid #ffffff1c;background:#ffffff08;color:#d6d0c4;font-size:11px;cursor:pointer;white-space:nowrap}
    .aihq-mini-btn:hover:not(:disabled){border-color:#f0c46c66;color:#f5d58c}
    .aihq-mini-btn.is-danger:hover{border-color:#ef444488;color:#fca5a5}
    .aihq-refresh-main{min-height:34px;padding:0 14px;border-radius:9px;border:1px solid #d9b264;background:linear-gradient(135deg,#e2be72,#bd9242);color:#17130d;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap}
    .aihq-refresh-main:hover:not(:disabled){filter:brightness(1.07)}
    .aihq-refresh-main:disabled{opacity:.6;cursor:wait;filter:grayscale(.25)}
    .aihq-refresh-hud{min-height:32px;padding:0 12px;font-size:12px}
    .aihq-hud-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
    .aihq-refresh-status{font-size:11px;color:#b8b1a3;line-height:1.45}
    .aihq-refresh-status:empty{display:none}
    .aihq-refresh-status.is-done{color:#6ee7b7}
    .aihq-refresh-status.is-error,.aihq-refresh-status.is-timeout{color:#fbbf24}
    .aihq-qcard.is-stale,.aihq-qrow.is-stale{opacity:.55;filter:grayscale(.8)}
    .aihq-qcard.is-stale{border-color:#6b728055}
    .aihq-qbadge.is-stale{background:#64748b2b;border:1px solid #94a3b855;color:#cbd5e1}
    .aihq-qinline.is-stale{color:#94a3b8;font-weight:650}
    .aihq-qmeta .is-stale-text{color:#94a3b8}

    .aihq-inspector{position:static;width:auto;display:flex;flex-direction:column;min-width:0;min-height:0;background:#14151b;border:1px solid #d6b26a22;border-radius:14px;overflow:hidden}
    .aihq-tabs{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:6px;background:#101116;border-bottom:1px solid #ffffff12;flex:none}
    .aihq-tabs button{min-height:34px;border:1px solid transparent;border-radius:9px;background:transparent;color:#a9a295;font-size:12px;font-weight:550;cursor:pointer;padding:0 4px}
    .aihq-tabs button.is-active{background:#f0c46c20;border-color:#f0c46c4a;color:#f6d68e}
    .aihq-inspector-body{flex:1;min-height:0;overflow-y:auto;padding:12px 12px 68px;display:flex;flex-direction:column;gap:11px;scrollbar-width:thin}

    /* Routing Policy & Quota Bars */
    .aihq-policy-bar{padding:10px 11px;border-radius:12px;background:linear-gradient(155deg,#1d1a14,#151720);border:1px solid #f0c46c38;display:flex;flex-direction:column;gap:6px}
    .aihq-policy-bar.is-compact{padding:8px 10px}
    .aihq-policy-top{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
    .aihq-policy-tag{font-size:11px;font-weight:700;color:#f5d58c}
    .aihq-policy-desc{margin:0;font-size:11.5px;line-height:1.55;color:#d6cfc2}
    .aihq-policy-foot{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:10.5px;color:#9b9588;flex-wrap:wrap}
    .aihq-policy-btns{display:flex;gap:5px}
    .aihq-tier-pill{display:inline-flex;align-items:center;padding:1.5px 6px;border-radius:6px;font-size:10.5px;font-weight:650;white-space:nowrap}
    .aihq-tier-pill.is-free{background:#10b98124;border:1px solid #34d39955;color:#6ee7b7}
    .aihq-tier-pill.is-paid{background:#f59e0b22;border:1px solid #f0c46c55;color:#fcd34d}
    .aihq-sample-pill{padding:1.5px 6px;border-radius:6px;font-size:10px;background:#6366f124;border:1px solid #818cf855;color:#c7d2fe}
    .aihq-live-pill{padding:1.5px 6px;border-radius:6px;font-size:10px;background:#10b98126;border:1px solid #34d39966;color:#6ee7b7}

    .aihq-qcard{margin:8px 0 2px;padding:9px 10px;border-radius:10px;background:#101218;border:1px solid #ffffff16;display:flex;flex-direction:column;gap:6px}
    .aihq-qcard.is-low{border-color:#ef444477;background:#1d1114}
    .aihq-qcard.is-expiring{border-color:#f59e0b77;background:#1d1810}
    .aihq-qcard.is-exhausted{border-color:#6b728055;background:#15161a;filter:grayscale(.85);opacity:.78}
    .aihq-qcard-head{display:flex;align-items:center;justify-content:space-between;gap:6px}
    .aihq-qcard-badges{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}
    .aihq-qplan{font-size:11px;color:#b8b1a3}
    .aihq-qnum-row{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
    .aihq-qnum{font-size:14.5px;font-variant-numeric:tabular-nums;color:#f5efe2}
    .aihq-qnum small{font-size:11.5px;font-weight:400;color:#9b9588}
    .aihq-qnum.is-low,.aihq-qpct.is-low{color:#f87171}
    .aihq-qnum.is-expiring,.aihq-qpct.is-expiring{color:#fbbf24}
    .aihq-qnum.is-exhausted,.aihq-qpct.is-exhausted{color:#9ca3af}
    .aihq-qpct{font-size:11.5px;font-weight:650;color:#6ee7b7}
    .aihq-qbar-track{height:7px;border-radius:999px;background:#ffffff14;overflow:hidden}
    .aihq-qbar-fill{display:block;height:100%;border-radius:999px;transition:width .3s}
    .aihq-qbar-fill.is-ok{background:linear-gradient(90deg,#2bb982,#5ef2ba)}
    .aihq-qbar-fill.is-low{background:linear-gradient(90deg,#dc2626,#f87171)}
    .aihq-qbar-fill.is-expiring{background:linear-gradient(90deg,#d97706,#fcd34d)}
    .aihq-qbar-fill.is-unknown{background:repeating-linear-gradient(90deg,#64748b 0 8px,#334155 8px 16px)}
    .aihq-qbar-fill.is-exhausted{background:#6b7280}
    .aihq-qbadge.is-unknown{background:#64748b2b;border:1px solid #94a3b855;color:#cbd5e1}
    .aihq-qinline.is-unknown{color:#94a3b8}
    .aihq-qnum.is-unknown,.aihq-qpct.is-unknown{color:#cbd5e1}
    .aihq-daily-note{margin-top:6px;padding:6px 8px;border-radius:8px;background:#11131a;border:1px solid #ffffff12;font-size:11.5px;color:#d6cfc2}
    .aihq-daily-note span{color:#9b9588}
    .aihq-daily-card{border-color:#f0c46c2e}
    .aihq-daily-summary{margin:0;font-size:12px;line-height:1.6;color:#e6dfd1;padding:7px 9px;border-radius:8px;background:#11131a}
    .aihq-boundary-row{display:flex;flex-wrap:wrap;gap:5px}
    .aihq-boundary-pill{padding:2px 7px;border-radius:6px;background:#10b98118;border:1px solid #34d39940;color:#86efac;font-size:10.5px}
    .aihq-daily-sub{display:flex;flex-direction:column;gap:6px;margin-top:4px}
    .aihq-daily-sub h5{margin:0;font-size:12px;color:#e8c982}
    .aihq-daily-item{padding:7px 9px;border-radius:8px;background:#111218;border:1px solid #ffffff10;display:flex;flex-direction:column;gap:3px}
    .aihq-daily-item.is-expiring{border-color:#f59e0b66;background:#1c1710}
    .aihq-daily-item-top{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:12px;color:#f5efe2}
    .aihq-daily-item p{margin:0;font-size:11.5px;color:#c9c3b6;line-height:1.5}
    .aihq-daily-item small{font-size:10.5px;color:#938d81}
    .aihq-chk-st{padding:1px 6px;border-radius:5px;font-size:10px;font-weight:650}
    .aihq-chk-st.is-done{background:#10b98126;color:#6ee7b7}
    .aihq-chk-st.is-pending{background:#f59e0b26;color:#fcd34d}
    .aihq-chk-st.is-failed{background:#ef444426;color:#fca5a5}
    .aihq-chk-st.is-skipped{background:#64748b26;color:#cbd5e1}
    .aihq-mini-select{height:26px;padding:0 6px;border-radius:6px;font-size:11px}
    .aihq-agent-snap-list{display:flex;flex-direction:column;gap:5px}
    .aihq-agent-snap{display:flex;align-items:center;gap:6px;padding:5px 7px;border-radius:7px;background:#111218;border:1px solid #ffffff10;font-size:11.5px}
    .aihq-agent-snap.is-exhausted{opacity:.6;filter:grayscale(.85)}
    .aihq-snap-task{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#b8b1a3;font-size:11px}
    .aihq-qalerts{display:flex;flex-wrap:wrap;gap:5px}
    .aihq-qalerts:empty{display:none}
    .aihq-qbadge{display:inline-flex;align-items:center;padding:3px 7px;border-radius:7px;font-size:11px;font-weight:600}
    .aihq-qbadge.is-low{background:#ef444426;border:1px solid #ef444466;color:#fca5a5}
    .aihq-qbadge.is-expiring{background:#f59e0b2b;border:1px solid #f59e0b88;color:#fde68a;box-shadow:0 0 10px #f59e0b22}
    .aihq-qbadge.is-exhausted{background:#6b72802b;border:1px solid #6b728066;color:#d1d5db}
    .aihq-qmeta{display:flex;flex-wrap:wrap;gap:8px;font-size:10.5px;color:#938d81}
    .aihq-qinline.is-low{color:#f87171;font-weight:650}
    .aihq-qinline.is-expiring{color:#fbbf24;font-weight:650}
    .aihq-qinline.is-exhausted{color:#9ca3af;font-weight:650}

    .aihq-qstats-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
    .aihq-qstat{padding:8px 6px;border-radius:10px;background:#181a21;border:1px solid #ffffff10;text-align:center}
    .aihq-qstat span{display:block;font-size:10.5px;color:#9b9588}
    .aihq-qstat strong{display:block;margin-top:2px;font-size:17px;color:#f5efe2}
    .aihq-qstat strong.is-ok{color:#5ef2ba}
    .aihq-qstat strong.is-gold{color:#f5d58c}
    .aihq-qstat strong.is-low{color:#f87171}
    .aihq-qstat strong.is-exhausted{color:#9ca3af}

    .aihq-qlist{display:flex;flex-direction:column;gap:8px}
    .aihq-qrow{padding:9px 10px;border-radius:10px;background:#111218;border:1px solid #ffffff12;display:flex;flex-direction:column;gap:5px}
    .aihq-qrow.is-low{border-color:#ef444466;background:#1a1114}
    .aihq-qrow.is-expiring{border-color:#f59e0b66;background:#1b1610}
    .aihq-qrow.is-exhausted{opacity:.64;filter:grayscale(.9);border-color:#6b728044}
    .aihq-qrow-top{display:flex;align-items:center;justify-content:space-between;gap:6px}
    .aihq-qrow-right{display:flex;align-items:center;gap:5px}
    .aihq-api-doc{display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:#cfc9bc}
    .aihq-api-doc code{padding:1px 5px;border-radius:5px;background:#0b0c10;color:#f5d58c;font-size:11px}

    .aihq-emp-strip{display:flex;gap:5px;flex-wrap:wrap}
    .aihq-chip{display:inline-flex;align-items:center;gap:5px;padding:4px 8px;border-radius:999px;border:1px solid #ffffff18;background:#1a1c24;color:#cfc9bc;font-size:11px;cursor:pointer}
    .aihq-chip.is-selected{border-color:#f0c46c;background:#2a2318;color:#fae0a3}
    .aihq-chip.is-low{border-color:#ef444477}
    .aihq-chip.is-exhausted{opacity:.55;filter:grayscale(.9)}
    .aihq-chip-pct{font-size:10px;opacity:.85}
    .aihq-chip-pct.is-low{color:#f87171;font-weight:700}
    .aihq-chip-pct.is-expiring{color:#fbbf24;font-weight:700}
    .aihq-chip-pct.is-exhausted{color:#9ca3af}
    .aihq-dot{width:7px;height:7px;border-radius:50%;flex:none;display:inline-block}

    .aihq-hero{padding:12px;border-radius:12px;background:linear-gradient(160deg,#1c1d24,#14151b);border:1px solid color-mix(in srgb,var(--emp-accent,#f0c46c) 38%,transparent)}
    .aihq-hero.is-exhausted{border-color:#6b728055}
    .aihq-hero-top{display:flex;align-items:flex-start;gap:10px}
    .aihq-avatar-badge{width:42px;height:42px;border-radius:12px;border:1.5px solid;display:flex;align-items:center;justify-content:center;font-weight:750;font-size:14px;background:#0e0f13;flex:none}
    .aihq-hero-meta{flex:1;min-width:0}
    .aihq-hero-meta h3{margin:0;font-size:16px;color:#faf5ea;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
    .aihq-hero-role{margin:2px 0 0;font-size:12.5px;color:#d8d1c2}
    .aihq-hero-plat{margin:2px 0 0;font-size:11.5px;color:#999286}
    .aihq-crown{font-size:10.5px;font-weight:650;padding:2px 7px;border-radius:999px;background:#f0c46c24;color:#f5d58c;border:1px solid #f0c46c55}
    .aihq-spec{margin:8px 0 4px;font-size:12px;line-height:1.58;color:#beb7a9}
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
    .aihq-task-quota{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11px;color:#c9c3b6}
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
    .aihq-output-input{width:100%;box-sizing:border-box;margin-top:6px;padding:8px;border-radius:8px;font:12px/1.5 inherit;resize:vertical}

    .aihq-chat-log{max-height:240px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:2px}
    .aihq-msg{padding:8px 10px;border-radius:10px;font-size:12px;line-height:1.6}
    .aihq-msg.is-boss{background:#241f16;border:1px solid #d6b26a33;color:#f7efdf}
    .aihq-msg.is-emp{background:#11131a;border:1px solid #ffffff14;color:#e5dfd2}
    .aihq-msg-meta{font-size:10.5px;color:#9b9486;margin-bottom:4px}
    .aihq-chat-form{display:flex;gap:6px}
    .aihq-chat-form input{flex:1;min-width:0;height:36px;padding:0 10px;border-radius:9px;font-size:12.5px}

    .aihq-muse-empty{padding:16px 12px;border-radius:12px;background:#181a21;border:1px solid #d6b26a2c}
    .aihq-muse-empty h3{margin:0 0 8px;color:#f5d58c;font-size:16px}
    .aihq-muse-empty p{margin:0 0 12px;font-size:12.5px;line-height:1.65;color:#ccc5b8}
    .aihq-sample-pills{display:flex;flex-direction:column;gap:7px}
    .aihq-sample-pills button{text-align:left;padding:8px 10px;border-radius:9px;border:1px solid #d6b26a33;background:#121319;color:#ead49f;font-size:12px;cursor:pointer}
    .aihq-sample-pills button:hover{border-color:#f0c46c}

    .aihq-dir-bar{display:flex;gap:6px;align-items:center}
    .aihq-dir-select{flex:1;min-width:0;height:32px;border-radius:8px;font-size:12px;padding:0 8px}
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
    .aihq-roster-item.is-exhausted{opacity:.62;filter:grayscale(.85)}
    .aihq-roster-main{flex:1;min-width:0;display:flex;align-items:center;gap:8px;border:0;background:transparent;color:inherit;text-align:left;cursor:pointer;padding:0}
    .aihq-roster-main strong{display:block;font-size:12.5px;color:#f5efe2}
    .aihq-roster-main small{display:block;font-size:11px;color:#9c9588}

    .aihq-field{display:flex;flex-direction:column;gap:4px;font-size:12px;color:#d0c9bc}
    .aihq-field input,.aihq-field textarea{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;font:12.5px/1.5 inherit}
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
