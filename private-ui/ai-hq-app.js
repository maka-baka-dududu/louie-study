/* Standalone immersive 3D AI HQ PWA App for ai.louiehub.win */
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = p => p + '-' + Math.random().toString(36).slice(2, 9);
  const nowIso = () => new Date().toISOString();
  const fmtTime = iso => {
    if (!iso) return '待查';
    try {
      return new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: false
      }).format(new Date(iso));
    } catch { return String(iso).slice(0, 16); }
  };
  const safeHref = u => {
    if (!u || typeof u !== 'string') return '';
    try { const x = new URL(u.trim()); return (x.protocol === 'https:' || x.protocol === 'http:') ? x.href : ''; } catch { return ''; }
  };

  const DEFAULT_EMPLOYEES = [
    { id: 'muse', name: 'Muse', role: '首席统筹官 · 全局总管', shortRole: '统筹总管', platform: 'Meta Muse · 指挥中枢', launchUrl: 'https://muse.meta.ai/', accent: '#f0c46c', status: 'orchestrating', isCoordinator: true, specialty: '统筹全局、维护额度台账、简单任务优先免费额度、复杂任务调用付费/积分' },
    { id: 'codex', name: 'Codex', role: '首席研发工程师', shortRole: '研发工程', platform: 'OpenAI Codex', launchUrl: 'https://chatgpt.com/codex', accent: '#32d48f', status: 'idle', isCoordinator: false, specialty: '复杂代码架构、后端/脚本实现、代码审查与自动化测试' },
    { id: 'antigravity', name: 'Antigravity', role: '全栈本地执行官', shortRole: '全栈特工', platform: 'Google Antigravity', launchUrl: '', accent: '#7b8cff', status: 'working', isCoordinator: false, specialty: '本机全栈开发、Blender 3D 建模、邮件/文件自动化与线上部署' },
    { id: 'trae', name: 'Trae', role: '前端与 IDE 工程师', shortRole: 'IDE 前端', platform: 'Trae IDE', launchUrl: 'https://www.trae.cn/', accent: '#3be0b8', status: 'idle', isCoordinator: false, specialty: '前端界面搭建、交互精修与轻量迭代（免费积分优先）' },
    { id: 'gemini', name: 'Gemini 网页版', role: '首席研究与知识官', shortRole: '深度研究', platform: 'Google AI Pro', launchUrl: 'https://gemini.google.com/', accent: '#58a6ff', status: 'idle', isCoordinator: false, specialty: '深度资料调研、长文档分析、竞品拆解与方案构思' },
    { id: 'workbuddy', name: 'WorkBuddy', role: '商务协同与效率管家', shortRole: '办公协同', platform: 'WorkBuddy AI', launchUrl: '', accent: '#f5a542', status: 'unknown', isCoordinator: false, specialty: '日常办公协同、商务跟单资料整理、日程排期与表格汇总' },
    {
      id: 'google_media', name: 'Google 影像官', role: '视频与图片创意总监', shortRole: '视觉影像',
      platform: 'Google Flow · Veo · Whisk · Imagen', launchUrl: 'https://labs.google/fx/tools/flow',
      extraLinks: [
        { label: 'Flow 视频', url: 'https://labs.google/fx/tools/flow' },
        { label: 'Whisk 生图', url: 'https://labs.google/fx/tools/whisk' }
      ],
      accent: '#ff5e9c', status: 'idle', isCoordinator: false, specialty: 'AI 视频生成（Flow / Veo）、商业视觉与分镜提示词创作'
    }
  ];

  const QUOTA_TYPE_LABELS = {
    points: '积分', weekly: '每周额度', '5h_window': '5小时窗口',
    daily_requests: '每日请求', generation_credits: '生成积分',
    fast_requests: '快速请求', pro_credits: 'Pro 积分', video_credits: '视频积分', requests: '请求'
  };

  let bootDoc = null;
  let bootRevision = 0;
  let company = { companyName: 'Louie AI Corp', companyNote: '', employees: structuredClone(DEFAULT_EMPLOYEES), directives: [], chats: {} };
  let quotasDoc = { is_sample: true, maintained_by: 'Muse (eggy)', updated_at: '', routing_policy: { summary: '简单任务优先免费额度，复杂任务才用付费/积分；耗尽自动避让。' }, quotas: [] };
  let dailyDoc = { is_sample: true, date: '', run_time: '10:36', updated_at: '', summary: '', boundaries: [], checkins: [], freebies: [], expiring_alerts: [], tasks: [] };

  let stageCtrl = null;
  let selectedEmpId = '';
  let cardPinned = false;
  let currentMode = 'patrol';
  let busyOrchestrate = false;
  let busyChat = false;
  let deferredInstall = null;
  let toastTimer = null;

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
  function refreshStatusText() {
    if (quotaRefresh.status === 'posting') return '正在提交刷新请求…';
    if (quotaRefresh.status === 'pending') return '刷新中：已通知 Muse (eggy) 拉取最新额度，等待上报…';
    if (quotaRefresh.status === 'done') return `已更新 · ${fmtTime(quotaRefresh.completedAt || nowIso())}`;
    if (quotaRefresh.status === 'timeout') return '已登记刷新请求，等待 Muse (eggy) 上报；本次等待超时，保留上次数据与时间。';
    if (quotaRefresh.status === 'error') return `刷新失败：${quotaRefresh.message || '网络异常'}；已保留上次数据与时间。`;
    return '';
  }
  function renderQuotaRefreshUI() {
    const busy = refreshBusy();
    const label = refreshButtonLabel();
    const btn = document.getElementById('hqRefreshState');
    if (btn) {
      btn.disabled = busy;
      btn.textContent = label;
      btn.classList.toggle('is-busy', busy);
    }
    const st = document.getElementById('hqRefreshStatus');
    if (st) {
      st.textContent = refreshStatusText();
      st.className = `hq-refresh-status is-${quotaRefresh.status}`;
    }
  }

  function toast(msg) {
    const el = document.getElementById('hqToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-show'), 2600);
  }

  function copyText(str, okMsg = '已复制') {
    if (!str) return;
    navigator.clipboard?.writeText(str).then(() => toast(okMsg)).catch(() => {
      const ta = document.createElement('textarea');
      ta.value = str; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast(okMsg); } catch {}
      ta.remove();
    });
  }

  function assetUrl(p) {
    const tag = window.LouieAssetCommit;
    return tag ? p + '?v=' + encodeURIComponent(tag) : p;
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
    }
    const state = exhausted ? 'exhausted' : (low ? 'low' : (expiringSoon ? 'expiring' : (unknown ? 'unknown' : 'ok')));
    const stateLabel = exhausted ? '额度耗尽' : (low ? '低余量预警' : (expiringSoon ? '7天内过期' : (unknown ? '待查（不编数字）' : (q.status === 'idle' ? '空闲待命' : '额度健康'))));
    return { total, remaining, pct, exhausted, unknown, low, expiringSoon, paid, countdown, state, stateLabel, stale: isQuotaStale(q) };
  }

  function findQuota(emp) {
    if (quotasDoc.is_sample) return null;
    const idL = String(emp.id || '').toLowerCase();
    const nL = String(emp.name || '').toLowerCase().replace(/\s+/g, '');
    return (quotasDoc.quotas || []).find(q =>
      String(q.employee_id || '').toLowerCase().replace(/^eggy$/, 'muse') === idL ||
      String(q.name || '').toLowerCase().replace(/\s+/g, '') === nL
    ) || null;
  }

  function findDailyTask(emp, doc = dailyDoc) {
    if (doc.is_sample || !Array.isArray(doc.tasks)) return null;
    const idL = String(emp.id || '').toLowerCase();
    const nL = String(emp.name || '').toLowerCase().replace(/\s+/g, '');
    return doc.tasks.find(t =>
      String(t.employee_id || '').toLowerCase().replace(/^eggy$/, 'muse') === idL ||
      String(t.name || '').toLowerCase().replace(/\s+/g, '') === nL
    ) || null;
  }

  function recentReports(emp) {
    if (dailyDoc.is_sample || !Array.isArray(dailyDoc.history)) return '';
    const records = [];
    for (const day of dailyDoc.history) {
      if (!day) continue;
      const task = findDailyTask(emp, day);
      if (!task) continue;
      const label = statusInfo(task.status).label;
      records.push(`
        <div class="hq-section">
          <div class="hq-label"><span>${esc(day.date || fmtTime(task.updated_at))}</span>
            <span>${esc(label)}${task.progress != null ? ' · ' + esc(task.progress) + '%' : ''}</span></div>
          <p class="hq-doing">${esc(task.current_task || '暂无任务描述')}</p>
          ${task.output ? `<p class="hq-doing">产出 · ${esc(task.output)}</p>` : ''}
        </div>`);
      if (records.length === 7) break;
    }
    return records.length ? `<details class="hq-history"><summary>往期上报（最近 ${records.length} 条）</summary>${records.join('')}</details>` : '';
  }

  function empDirectiveTasks(empId) {
    const list = [];
    for (const d of (company.directives || [])) {
      for (const t of (d.tasks || [])) {
        if (t.employeeId === empId) list.push({ directive: d, task: t });
      }
    }
    return list;
  }

  const TASK_STALE_MS = 2 * 60 * 60 * 1000;
  let syncFailed = false;
  const board = document.getElementById('watchBoard');
  const watchGrid = document.getElementById('watchGrid');
  const isActive = status => status === 'working' || status === 'orchestrating';

  function effectiveStatus(emp) {
    if (syncFailed) return 'offline';
    const qa = analyzeQuota(findQuota(emp));
    if (qa?.exhausted && !qa.stale) return 'exhausted';
    const dt = findDailyTask(emp);
    if (dt?.status && dt.status !== 'unknown') {
      const timestamp = Date.parse(dt.updated_at || dailyDoc.updated_at);
      const age = Date.now() - timestamp;
      if (!Number.isFinite(age) || age < -60000) return 'unknown';
      if (age > TASK_STALE_MS) return 'stale';
      if (['working','orchestrating','idle','reporting','paused','exhausted','done'].includes(dt.status)) return dt.status;
    }
    if (empDirectiveTasks(emp.id).some(x => x.task.status !== 'done')) return 'assigned';
    return 'unknown';
  }

  function statusInfo(st) {
    return ({
      orchestrating: { label: '统筹中', color: '#f5c869' },
      working: { label: '干活中', color: '#3ce6a5' },
      assigned: { label: '已派单', color: '#f5c869' },
      reporting: { label: '待汇报', color: '#f5c869' },
      idle: { label: '待命', color: '#9aa3b2' },
      unknown: { label: '待同步', color: '#b4c7cf' },
      stale: { label: '上报过期', color: '#efc584' },
      offline: { label: '同步中断', color: '#efc584' },
      done: { label: '已完成', color: '#94d4ef' },
      paused: { label: '已暂停', color: '#c5d0db' },
      exhausted: { label: '额度耗尽', color: '#ffbba8' }
    })[st] || { label: '待命', color: '#9aa3b2' };
  }

  function reportSummary() {
    const statuses = company.employees.map(effectiveStatus);
    if (syncFailed) return '同步中断 · 状态未知';
    const missing = statuses.filter(st => ['unknown','stale','assigned','exhausted'].includes(st)).length;
    if (missing === statuses.length) return statuses.every(st => st === 'unknown') ? '等待任务同步' : '暂无有效工作状态';
    return [statuses.filter(isActive).length + ' 人上报工作中', missing ? missing + ' 人待确认' : ''].filter(Boolean).join(' · ');
  }

  function updateBoard() {
    document.getElementById('watchSummary').textContent = reportSummary();
    const rows = [null, ...company.employees];
    if (watchGrid.childElementCount !== rows.length) {
      watchGrid.innerHTML = rows.map((emp, i) => `
        <button type="button" class="watch-tile">
          <span class="watch-view"><canvas width="560" height="315" aria-hidden="true"></canvas><small>3D · ${i ? '工位 ' + String(i).padStart(2,'0') : '全景'}</small></span>
          <span class="watch-data"></span>
        </button>`).join('');
      stageCtrl?.watch?.(rows.map((emp,i) => ({id: emp?.id, target: watchGrid.children[i].querySelector('canvas')})));
    }
    rows.forEach((emp, i) => {
      const tile = watchGrid.children[i];
      const data = tile.querySelector('.watch-data');
      if (!emp) {
        data.innerHTML = `<span class="watch-name"><b>开放办公区</b><em>进入监控墙</em></span>
          <span class="watch-line">${company.employees.length} 个工位 · 查看任务屏幕</span>
          <span class="watch-foot">任务上报 · 每 30 秒检查更新</span>`;
        tile.onclick = () => { closeBoard(); document.getElementById('hqWall').click(); };
        return;
      }
      const st = effectiveStatus(emp), info = statusInfo(st), dt = findDailyTask(emp);
      const stamp = dt?.updated_at || (dt && dailyDoc.updated_at);
      const pending = empDirectiveTasks(emp.id).find(x => x.task.status !== 'done');
      const task = dt?.current_task || (pending ? '派单 · ' + pending.task.title : '暂无任务上报');
      const history = ['offline','stale','unknown'].includes(st) && dt?.current_task;
      data.innerHTML = `<span class="watch-name"><b>${esc(emp.name)}</b><em style="color:color-mix(in srgb, ${info.color} 46%, #142c41)">● ${info.label}${dt?.progress != null && isActive(st) ? ' · ' + esc(dt.progress) + '%' : ''}</em></span>
        <span class="watch-line">${history ? '上次 · ' : ''}${esc(task)}</span>
        <span class="watch-foot"><span>${esc(emp.shortRole || emp.role)}</span><time>${stamp ? esc(fmtTime(stamp)) : '未上报时间'}</time></span>`;
      tile.onclick = () => {
        closeBoard();
        flyToEmployee(emp.id);
        cardPinned = true;
        renderEmpCard();
        document.getElementById('hqCardClose')?.focus();
      };
    });
  }

  function closeBoard() {
    stageCtrl?.watch?.([]);
    watchGrid.replaceChildren();
    board.close();
  }
  board.addEventListener('cancel', e => { e.preventDefault(); closeBoard(); });
  document.getElementById('watchClose').onclick = closeBoard;
  document.getElementById('hqWatch').onclick = () => {
    board.showModal();
    board.scrollTop = 0;
    updateBoard();
    void refreshState();
  };
  document.getElementById('watchRefresh').onclick = async e => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = '刷新中…';
    await refreshState();
    btn.textContent = '刷新状态';
    btn.disabled = false;
  };

  function build3DPayload() {
    return company.employees.map(emp => {
      const st = effectiveStatus(emp);
      const assigned = empDirectiveTasks(emp.id).map(x => x.task);
      const open = assigned.find(t => t.status !== 'done');
      const dt = findDailyTask(emp);
      return {
        ...emp,
        status: st,
        quota: findQuota(emp),
        currentTask: dt?.current_task || (!dt && open ? '已派单 · ' + open.title : ''),
        progress: dt?.progress,
        completion: !dt && assigned.length ? '派单完成 ' + assigned.filter(t => t.status === 'done').length + '/' + assigned.length : '',
        output: dt?.output || assigned.find(t => t.output)?.output,
        stamp: dt ? fmtTime(dt.updated_at || dailyDoc.updated_at) : '',
        quotaStamp: findQuota(emp) ? fmtTime(findQuota(emp)?.updated_at || quotasDoc.updated_at) : ''
      };
    });
  }

  async function saveCompanyState(retried = false) {
    if (!bootDoc || !bootRevision) return;
    bootDoc.personal ??= {};
    bootDoc.personal.aiCompany = company;
    try {
      const r = await fetch('/api/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(30000),
        body: JSON.stringify({ revision: bootRevision, data: bootDoc })
      });
      const v = await r.json().catch(() => ({}));
      if (r.ok && Number.isInteger(v.revision)) {
        bootRevision = v.revision;
      } else if (r.status === 409 && !retried) {
        const fresh = await fetch('/api/bootstrap', { cache: 'no-store', signal: AbortSignal.timeout(20000) }).then(x => x.ok ? x.json() : null).catch(() => null);
        if (fresh?.data && Number.isInteger(fresh.revision)) {
          bootDoc = fresh.data;
          bootRevision = fresh.revision;
          return saveCompanyState(true);
        }
      }
    } catch {}
  }

  const hideUI = document.getElementById('hqHide');
  function setImmersion(on) {
    document.getElementById('hqApp').classList.toggle('no-ui', on);
    hideUI.setAttribute('aria-pressed', String(on));
    hideUI.querySelector('span').textContent = on ? '显示菜单' : '沉浸巡视';
  }
  document.getElementById('hqRestore').onclick = () => setImmersion(false);
  hideUI.addEventListener('click', () => setImmersion(hideUI.getAttribute('aria-pressed') !== 'true'));
  window.addEventListener('keydown', e => {
    if (board.open || currentMode !== 'patrol' || e.repeat || e.ctrlKey || e.metaKey || e.altKey ||
        e.target?.closest?.('input,textarea,[contenteditable]') || document.querySelector('#hqDrawer.is-open')) return;
    if (e.code === 'KeyH') { togglePanel(teamButton, false); togglePanel(moreButton, false); togglePanel(dispatchButton, false); hideUI.click(); }
    if (e.key === 'Escape') setImmersion(false);
  });

  const roomButtons = document.querySelectorAll('[data-room]');
  let currentRoom = 'office';
  const deskButton = document.getElementById('hqDesk');
  deskButton.onclick = () => stageCtrl?.goToRoom('desk');
  function showRoom(room) {
    currentRoom = room;
    roomButtons.forEach(button => {
      if (currentMode === 'patrol' && button.dataset.room === currentRoom) button.setAttribute('aria-current','location');
      else button.removeAttribute('aria-current');
    });
  }
  roomButtons.forEach(button => button.addEventListener('click', () => {
    if (!stageCtrl?.goToRoom) return toast('办公室正在载入，请稍候');
    stageCtrl.goToRoom(button.dataset.room);
  }));

  // Keep drafts intact when users switch rooms or dismiss a tool.
  const teamButton = document.getElementById('hqTeam');
  const moreButton = document.getElementById('hqMore');
  const morePanel = document.getElementById('hqMorePanel');
  morePanel.addEventListener('click', e => {
    if (!e.target.closest('button')) return;
    togglePanel(moreButton, false);
    moreButton.focus({preventScroll:true});
  }, true);
  const dispatchButton = document.getElementById('hqDispatch');
  function togglePanel(button, open) {
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open && button === moreButton) {
      deskButton.hidden = currentMode !== 'patrol' || currentRoom !== 'ceo' ||
        !!document.querySelector('#hqStage[data-seated], .hq-scene-actions [data-sit]');
    }
    if (open) panel.querySelector('input:not([hidden]),button:not([hidden])')?.focus({preventScroll:true});
  }
  for (const button of [teamButton, moreButton, dispatchButton]) {
    button.onclick = () => togglePanel(button, button.getAttribute('aria-expanded') !== 'true');
    document.addEventListener('click', e => {
      if (!button.contains(e.target) && !document.getElementById(button.getAttribute('aria-controls')).contains(e.target)) {
        togglePanel(button, false);
      }
    }, true);
    window.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || button.getAttribute('aria-expanded') !== 'true') return;
      e.stopImmediatePropagation();
      togglePanel(button, false);
      (button === dispatchButton ? moreButton : button).focus();
    }, true);
  }
  document.getElementById('hqCancel').onclick = () => { togglePanel(dispatchButton, false); moreButton.focus(); };
  function renderTopBar() {
    hideUI.hidden = currentMode !== 'patrol';
    if (hideUI.hidden) setImmersion(false);
    if (board.open) updateBoard();
    document.getElementById('hqStats').textContent = reportSummary();

    const strip = document.getElementById('hqJumpStrip');
    if (strip) {
      const focused = strip.contains(document.activeElement) && document.activeElement.dataset.flyEmp;
      strip.innerHTML = company.employees.map(emp => {
        const st = effectiveStatus(emp);
        const info = statusInfo(st);
        const qa = analyzeQuota(findQuota(emp));
        const dotColor = qa?.low ? '#ef4444' : info.color;
        return `
          <button type="button" title="${esc(emp.name)} · ${info.label}" class="hq-jump-btn ${emp.id === selectedEmpId ? 'is-active' : ''} ${qa?.exhausted ? 'is-exhausted' : ''}" data-fly-emp="${esc(emp.id)}">
            <span class="hq-dot" style="background:${dotColor}"></span>
            <span>${esc(emp.id === 'muse' ? 'eggy · Muse' : emp.name)}</span><small>${esc(info.label)}</small>
          </button>
        `;
      }).join('');
      if (focused) Array.from(strip.children).find(b => b.dataset.flyEmp === focused)?.focus({preventScroll:true});
    }
    document.getElementById('hqBtnOverview')?.classList.toggle('is-on', currentMode === 'overview');
    showRoom(currentRoom);
    document.getElementById('hqPatrolHint')?.classList.toggle('is-show', currentMode === 'patrol');
    document.getElementById('hqDpad')?.classList.toggle('is-show', currentMode === 'patrol');
  }

  function renderEmpCard() {
    const card = document.getElementById('hqEmpCard');
    const body = document.getElementById('hqEmpCardBody');
    if (!card || !body) return;
    const emp = company.employees.find(e => e.id === selectedEmpId);
    if (!emp || !cardPinned) {
      card.classList.remove('is-open');
      return;
    }
    const st = effectiveStatus(emp);
    const stInfo = statusInfo(st);
    const q = findQuota(emp);
    const qa = analyzeQuota(q);
    const dt = findDailyTask(emp);
    const tasks = empDirectiveTasks(emp.id);
    const openTasks = tasks.filter(x => x.task.status !== 'done');
    const doneTasks = tasks.filter(x => x.task.status === 'done');
    const totalTasks = tasks.length;
    const progPct = totalTasks ? Math.round((doneTasks.length / totalTasks) * 100) : null;
    const doingText = dt?.current_task || (!dt && openTasks[0]?.task?.title) || (st === 'exhausted' ? '额度已耗尽，暂不承接新派单。' : '暂无任务上报。');
    const chats = (company.chats?.[emp.id] || []).slice(-10);

    const links = [];
    if (safeHref(emp.launchUrl)) links.push({ label: `打开 ${emp.name} ↗`, url: safeHref(emp.launchUrl) });
    if (Array.isArray(emp.extraLinks)) {
      for (const l of emp.extraLinks) {
        const href = safeHref(l?.url);
        if (href && !links.some(x => x.url === href)) links.push({ label: l.label + ' ↗', url: href });
      }
    }

    const keepHistory = body.dataset.employee === emp.id && body.querySelector('.hq-history[open]');
    if (body.dataset.employee !== emp.id) body.scrollTop = 0;
    body.dataset.employee = emp.id;
    body.innerHTML = `
      <div class="hq-card-head">
        <div class="hq-avatar" style="border-color:${esc(qa?.exhausted ? '#6b7280' : (emp.accent || '#f0c46c'))};color:${esc(qa?.exhausted ? '#9ca3af' : (emp.accent || '#f0c46c'))}">
          ${esc(emp.name.slice(0, 2).toUpperCase())}
        </div>
        <div class="hq-card-title">
          <h2>
            ${esc(emp.name)}
            <span class="hq-badge is-${esc(st)}">${esc(stInfo.label)}</span>
            ${qa ? `<span class="hq-badge ${qa.paid ? 'is-paid' : 'is-free'}">${qa.paid ? '付费/积分' : '免费优先'}</span>` : ''}
          </h2>
          <p>${esc(emp.role)} · ${esc(emp.platform || '')}</p>
          ${emp.specialty ? `<p>${esc(emp.specialty)}</p>` : ''}
        </div>
      </div>

      <div class="hq-section">
        <div class="hq-label">
          <span>任务记录${dt ? ' · ' + esc(fmtTime(dt.updated_at || dailyDoc.updated_at)) : ''}</span>
          <span>${totalTasks ? `派单已完成 ${doneTasks.length}/${totalTasks} (${progPct}%)` : ''}</span>
        </div>
        <p class="hq-doing">${esc(doingText)}</p>
        ${st === 'stale' ? '<p>超过 2 小时未上报，当前状态未知。</p>' : ''}
        ${st === 'assigned' ? '<p>已派单，尚未收到执行确认。</p>' : ''}
        ${dt?.progress != null ? '<p>任务进度 ' + esc(dt.progress) + '%</p>' : ''}
        ${dt?.output ? '<p class="hq-doing">最近产出 · ' + esc(dt.output) + '</p>' : ''}
        ${totalTasks ? `<div class="hq-bar-track"><span class="hq-bar-fill is-gold" style="width:${progPct}%"></span></div>` : ''}
        ${openTasks.slice(0, 3).map(({ directive, task }) => `
          <div class="hq-task-row">
            <div>
              <strong>${esc(task.title)}</strong>
              ${task.quotaNote ? `<small>${esc(task.quotaNote)}</small>` : ''}
            </div>
            <div style="display:flex;gap:4px">
              ${task.readyPrompt ? `<button type="button" class="hq-mini-btn" data-copy-prompt="${esc(directive.id)}:${esc(task.id)}">复制 Prompt</button>` : ''}
              <button type="button" class="hq-mini-btn" data-done-task="${esc(directive.id)}:${esc(task.id)}">完成</button>
            </div>
          </div>
        `).join('')}
      </div>

      ${recentReports(emp)}

      <div class="hq-section ${qa ? 'is-' + qa.state : ''} ${qa?.stale ? 'is-stale' : ''}">
        <div class="hq-label">
          <span>剩余额度${q?.plan ? ' · ' + esc(q.plan) : ''}${q?.quota_type ? ' (' + esc(QUOTA_TYPE_LABELS[q.quota_type] || q.quota_type) + ')' : ''}</span>
          <span>${qa ? esc(qa.stateLabel) : ''}</span>
        </div>
        ${qa ? `
          <div class="hq-qnum">
            <strong class="is-${qa.state}">${qa.remaining === null ? '待查' : esc(String(qa.remaining))} <small>/ ${qa.total === null ? '待查' : esc(String(qa.total))}</small></strong>
            <small>${qa.pct === null ? '不编数字' : qa.pct + '%'}</small>
          </div>
          <div class="hq-bar-track"><span class="hq-bar-fill is-${qa.state}" style="width:${qa.pct === null ? 100 : qa.pct}%"></span></div>
          ${qa.low ? '<span class="hq-badge is-low">⚠ 低余量（≤20%）· 建议节省或改用免费员工</span>' : ''}
          ${qa.expiringSoon ? `<span class="hq-badge is-expiring">⏳ ${esc(qa.countdown)}</span>` : ''}
          ${qa.exhausted ? '<span class="hq-badge is-exhausted">⛔ 额度耗尽 · Muse 自动避让</span>' : ''}
          ${qa.stale ? `<span class="hq-stale-tag">⏱ 可能过期 · ${Number.isFinite(quotaUpdatedMs(q)) ? '超2小时未更新' : '时间未知'}</span>` : ''}
          <div class="hq-meta-row">
            ${q.reset_at ? `<span>重置：${esc(fmtTime(q.reset_at))}</span>` : ''}
            <span>更新：${esc(quotaUpdatedText(q))}</span>
          </div>
        ` : '<p class="hq-doing" style="color:#5d6b7b">暂无实测数据，等待 Muse (eggy) 同步。</p>'}
      </div>

      <div class="hq-actions-row">
        ${links.map(l => `<a class="hq-link" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}</a>`).join('')}
      </div>

      <details class="hq-chat-fold">
        <summary>与 ${esc(emp.name)} 1v1 沟通 (${chats.length})</summary>
        <div class="hq-chat-box">
          <div class="hq-chat-msgs" id="hqCardChats">
            ${chats.length ? chats.map(m => `<div class="hq-chat-msg ${m.role === 'user' ? 'is-user' : 'is-ai'}">${esc(m.content).replace(/\n/g, '<br>')}</div>`).join('') : '<small style="color:#938d81">直接发消息与 TA 细化方案或打磨 Prompt。</small>'}
          </div>
          <form class="hq-chat-input-row" data-chat-emp="${esc(emp.id)}">
            <input name="msg" type="text" placeholder="给 ${esc(emp.name)} 发消息…" autocomplete="off" ${busyChat ? 'disabled' : ''}>
            <button type="submit" class="hq-btn is-gold" style="min-height:33px" ${busyChat ? 'disabled' : ''}>${busyChat ? '…' : '发'}</button>
          </form>
        </div>
      </details>
    `;
    if (keepHistory) body.querySelector('.hq-history')?.setAttribute('open', '');
    card.classList.add('is-open');
  }

  function renderDrawer() {
    const body = document.getElementById('hqDrawerBody');
    if (!body) return;
    const rows = company.employees.map(emp => ({ emp, q: findQuota(emp) }));
    body.innerHTML = `
      <div class="hq-section">
        <div class="hq-label">
          <span>⚖ 调度规则</span>
          <span>${quotasDoc.is_sample ? '初始占位' : 'Muse 实测'} · ${esc(fmtTime(quotasDoc.updated_at))}</span>
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap">
          <span class="hq-badge is-free">简单任务 → 免费额度优先</span>
          <span class="hq-badge is-paid">复杂任务 → 付费/积分</span>
        </div>
        <p class="hq-doing" style="font-size:12px;color:#485d71">${esc(quotasDoc.routing_policy?.summary || '')}</p>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          <button type="button" class="hq-btn is-gold" id="hqRefreshState" ${refreshBusy() ? 'disabled' : ''} title="请求 Muse (eggy) 更新最新额度">${esc(refreshButtonLabel())}</button>
          <a class="hq-link" href="https://me.louiehub.win/" target="_blank" rel="noopener noreferrer">回到完整个人站 ↗</a>
        </div>
        <div class="hq-refresh-status is-${quotaRefresh.status}" id="hqRefreshStatus">${esc(refreshStatusText())}</div>
      </div>

      <div class="hq-section">
        <div class="hq-label"><span>全员剩余额度 (${rows.length})</span><span>点击直达工位</span></div>
        ${rows.map(({ emp, q }) => {
          const qa = analyzeQuota(q);
          return `
            <div class="hq-task-row ${qa?.stale ? 'is-stale' : ''}" style="cursor:pointer;${qa?.exhausted ? 'opacity:.58;filter:grayscale(.9)' : ''}" data-drawer-fly="${esc(emp.id)}">
              <div style="flex:1;min-width:0">
                <div style="display:flex;justify-content:space-between;gap:6px">
                  <strong>${esc(emp.name)} <small style="font-weight:400;color:#5d6b7b">${esc(q?.plan || '待查')}</small></strong>
                  <span style="font-size:11px;color:${qa?.low ? '#b72c37' : (qa?.expiringSoon ? '#925105' : '#334c65')}">${qa ? (qa.remaining === null ? '待查' : `${qa.remaining}/${qa.total}`) : '待查'}</span>
                </div>
                <div class="hq-bar-track" style="margin-top:5px"><span class="hq-bar-fill is-${qa?.state || 'unknown'}" style="width:${qa ? (qa.pct === null ? 100 : qa.pct) : 100}%"></span></div>
                ${qa?.expiringSoon ? `<small style="color:#925105">⏳ ${esc(qa.countdown)}</small>` : ''}
                <span class="hq-qtime">更新：${esc(q ? quotaUpdatedText(q) : '待查')}${qa?.stale ? ' · ⏱ 可能过期' : ''}</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      ${dailyDoc.is_sample ? '<div class="hq-section">每日战报待同步</div>' : `
      <div class="hq-section">
        <div class="hq-label"><span>Muse (eggy) 每日战报 · ${esc(dailyDoc.date || '')}</span><span>${esc(dailyDoc.run_time || '10:36')}</span></div>
        ${dailyDoc.summary ? `<p class="hq-doing" style="font-size:12px">${esc(dailyDoc.summary)}</p>` : ''}
        <div style="display:flex;gap:5px;flex-wrap:wrap">
          ${(dailyDoc.boundaries || []).map(b => `<span class="hq-badge is-free">🛡 ${esc(b)}</span>`).join('')}
        </div>
        ${(dailyDoc.checkins || []).map(c => `
          <div class="hq-task-row">
            <div>
              <strong>${esc(c.platform)} · ${esc(c.action)}</strong>
              <small>${esc(c.reward || '')}${c.time ? ' · ' + esc(fmtTime(c.time)) : ' · 时间待补'}</small>
            </div>
            <span class="hq-badge ${c.status === 'done' ? 'is-working' : 'is-idle'}">${c.status === 'done' ? '已领' : '待办'}</span>
          </div>
        `).join('')}
        ${(dailyDoc.freebies || []).map(f => `
          <div class="hq-task-row">
            <div><strong>🎁 ${esc(f.platform)} · ${esc(f.title)}</strong><small>${esc(f.benefit || '')}</small></div>
            ${safeHref(f.url) ? `<a class="hq-link" href="${esc(safeHref(f.url))}" target="_blank" rel="noopener noreferrer">↗</a>` : ''}
          </div>
        `).join('')}
      </div>`}

      <button type="button" class="hq-mini-btn" id="hqLogoutBtn" style="align-self:flex-start">退出登录</button>
    `;
  }

  function showDispatchSummary(record) {
    const el = document.getElementById('hqDispatchToast');
    if (!el) return;
    const empById = new Map(company.employees.map(e => [e.id, e]));
    el.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <strong style="color:#fae0a2;font-size:13px">✦ Muse 已派单：${esc(record.title)}</strong>
        <button type="button" class="hq-close" id="hqCloseDispatch">×</button>
      </div>
      <p style="margin:0;font-size:12px;color:#e5dfd2;line-height:1.5">${esc(record.museSummary)}</p>
      <div style="display:flex;flex-direction:column;gap:5px">
        ${(record.tasks || []).map(t => {
          const emp = empById.get(t.employeeId);
          return `
            <div class="hq-task-row">
              <div>
                <strong>${esc(emp?.name || t.employeeId)} · ${esc(t.title)}
                  <span class="hq-badge ${t.costTier === 'paid_complex' ? 'is-paid' : 'is-free'}" style="margin-left:4px">${t.costTier === 'paid_complex' ? '复杂·付费' : '简单·免费'}</span>
                </strong>
                ${t.quotaNote ? `<small>${esc(t.quotaNote)}</small>` : ''}
              </div>
              <div style="display:flex;gap:4px">
                <button type="button" class="hq-mini-btn" data-fly-emp="${esc(t.employeeId)}">飞去工位</button>
                ${t.readyPrompt ? `<button type="button" class="hq-mini-btn" data-copy-prompt="${esc(record.id)}:${esc(t.id)}">复制 Prompt</button>` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    el.classList.add('is-open');
  }

  function applyState(data) {
    syncFailed = !Array.isArray(data?.daily?.tasks);
    if (data?.quotas && Array.isArray(data.quotas.quotas)) quotasDoc = data.quotas;
    if (!syncFailed) dailyDoc = data.daily;
    stageCtrl?.setEmployees(build3DPayload());
    renderTopBar();
    if (selectedEmpId) {
      const chat = document.querySelector('.hq-chat-fold[open]');
      if (chat) {
        const active = document.activeElement;
        chat.remove();
        renderEmpCard();
        document.querySelector('.hq-chat-fold')?.replaceWith(chat);
        if (chat.contains(active)) active.focus({preventScroll: true});
      } else renderEmpCard();
    }
    if (document.querySelector('#hqDrawer.is-open')) renderDrawer();
    renderQuotaRefreshUI();
  }

  async function refreshState() {
    try {
      const r = await fetch('/api/ai-hq/state', { cache: 'no-store', signal: AbortSignal.timeout(15000) });
      if (r.status === 401) { location.reload(); return; }
      if (!r.ok) throw new Error('state');
      applyState(await r.json());
    } catch { applyState(null); }
  }

  async function triggerQuotaRefresh() {
    if (refreshBusy()) return;
    clearTimeout(quotaRefresh.timer);
    quotaRefresh = { ...quotaRefresh, status: 'posting', id: '', requestedAt: '', completedAt: '', message: '', baselineUpdatedAt: quotasDoc?.updated_at || '' };
    renderQuotaRefreshUI();
    toast('正在请求更新额度…');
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
      renderQuotaRefreshUI();
      scheduleQuotaPoll(1500);
    } catch (err) {
      quotaRefresh.status = 'error';
      quotaRefresh.message = err?.name === 'TimeoutError' ? '请求超时' : (err?.message || '网络异常');
      renderQuotaRefreshUI();
      toast('刷新请求失败，已保留上次数据与时间');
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
      renderQuotaRefreshUI();
      toast('已登记刷新请求，等待 Muse (eggy) 上报');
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
        applyState(sv);
        quotaRefresh.status = 'done';
        quotaRefresh.completedAt = (doneByFlag ? (rf.completed_at || rf.updated_at) : newUpdated) || nowIso();
        renderQuotaRefreshUI();
        toast('额度已更新 · ' + fmtTime(quotaRefresh.completedAt));
        return;
      }
    } catch {}
    scheduleQuotaPoll(3000);
  }

  async function submitDirective(text) {
    const directive = text.trim();
    if (!directive || busyOrchestrate) return;
    busyOrchestrate = true;
    const btn = document.getElementById('hqCmdBtn');
    const inp = document.getElementById('hqCmdInput');
    if (btn) { btn.disabled = true; btn.textContent = 'Muse 统筹中…'; }
    if (inp) inp.disabled = true;
    try {
      const r = await fetch('/api/ai-hq/orchestrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(100000),
        body: JSON.stringify({ mode: 'dispatch', directive, companyNote: company.companyNote || '', employees: company.employees })
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error || 'Muse 调度失败');
      const assignedIds = [];
      const tasks = (data.assignments || []).map(a => {
        assignedIds.push(a.employeeId);
        const emp = company.employees.find(e => e.id === a.employeeId);
        if (emp && !emp.isCoordinator) emp.status = 'working';
        return {
          id: uid('task'), employeeId: a.employeeId, title: a.title, reason: a.reason || '',
          brief: a.brief || '', readyPrompt: a.readyPrompt || '', expectedOutput: a.expectedOutput || '',
          priority: a.priority || 'P1', complexity: a.complexity || 'simple', costTier: a.costTier || 'free_first',
          quotaNote: a.quotaNote || '', status: 'working', output: '', updatedAt: nowIso()
        };
      });
      const record = {
        id: uid('dir'), title: data.directiveTitle || directive.slice(0, 20), directive,
        createdAt: nowIso(), museSummary: data.answer || '', workflow: data.workflow || [],
        provider: data.provider || 'DeepSeek', status: 'active', tasks
      };
      company.directives.unshift(record);
      if (company.directives.length > 40) company.directives.length = 40;
      if (inp) inp.value = '';
      stageCtrl?.setEmployees(build3DPayload());
      setTimeout(() => stageCtrl?.fireDispatchBeams(assignedIds), 220);
      showDispatchSummary(record);
      renderTopBar();
      if (selectedEmpId) renderEmpCard();
      void saveCompanyState();
      toast(`Muse 已按额度规则派单给 ${assignedIds.length} 位员工`);
    } catch (err) {
      toast(err.message || '调度失败，请稍后重试');
    } finally {
      busyOrchestrate = false;
      if (btn) { btn.disabled = false; btn.textContent = '✦ 派单'; }
      if (inp) inp.disabled = false;
    }
  }

  async function sendChat(empId, msg) {
    const text = msg.trim();
    if (!text || busyChat) return;
    const emp = company.employees.find(e => e.id === empId);
    if (!emp) return;
    company.chats ??= {};
    company.chats[empId] ??= [];
    const history = company.chats[empId].slice(-8).map(m => ({ role: m.role, content: m.content }));
    company.chats[empId].push({ role: 'user', content: text, at: nowIso() });
    busyChat = true;
    renderEmpCard();
    try {
      const r = await fetch('/api/ai-hq/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(90000),
        body: JSON.stringify({ employee: emp, history, tasks: empDirectiveTasks(empId).map(x => x.task), message: text })
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error || '回复失败');
      company.chats[empId].push({ role: 'assistant', content: data.answer, readyPrompt: data.readyPrompt || '', at: nowIso() });
      if (company.chats[empId].length > 24) company.chats[empId] = company.chats[empId].slice(-24);
      void saveCompanyState();
    } catch (err) {
      company.chats[empId].push({ role: 'assistant', content: '（' + (err.message || '请求失败') + '）', at: nowIso() });
    } finally {
      busyChat = false;
      renderEmpCard();
      const box = document.getElementById('hqCardChats');
      if (box) box.scrollTop = box.scrollHeight;
    }
  }

  function flyToEmployee(empId) {
    selectedEmpId = empId;
    cardPinned = false;
    stageCtrl?.selectEmployee(empId, true);
    renderTopBar();
    renderEmpCard();
  }

  // Global event delegation
  document.addEventListener('click', e => {
    const fly = e.target.closest('[data-fly-emp]');
    if (fly) {
      togglePanel(teamButton, false);
      flyToEmployee(fly.dataset.flyEmp);
      teamButton.focus({preventScroll:true});
      return;
    }

    const dfly = e.target.closest('[data-drawer-fly]');
    if (dfly) {
      document.getElementById('hqDrawer')?.classList.remove('is-open');
      flyToEmployee(dfly.dataset.drawerFly);
      return;
    }

    const modeBtn = e.target.closest('[data-mode]');
    if (modeBtn) {
      const next = modeBtn.dataset.mode;
      currentMode = next;
      stageCtrl?.setMode(next);
      renderTopBar();
      return;
    }

    if (e.target.id === 'hqCardClose') {
      selectedEmpId = '';
      cardPinned = false;
      stageCtrl?.selectEmployee('', false);
      renderTopBar();
      renderEmpCard();
      return;
    }

    if (e.target.id === 'hqCloseDispatch') {
      document.getElementById('hqDispatchToast')?.classList.remove('is-open');
      return;
    }

    if (e.target.closest('#hqBtnDrawer')) {
      renderDrawer();
      document.getElementById('hqDrawer')?.classList.add('is-open');
      document.getElementById('hqDrawerClose')?.focus();
      return;
    }
    if (e.target.id === 'hqDrawerClose' || e.target.id === 'hqDrawer') {
      moreButton.focus();
      document.getElementById('hqDrawer')?.classList.remove('is-open');
      return;
    }

    if (e.target.id === 'hqRefreshState') {
      void triggerQuotaRefresh();
      return;
    }

    if (e.target.id === 'hqLogoutBtn') {
      fetch('/auth/logout', { method: 'POST', signal: AbortSignal.timeout(15000) }).finally(() => location.replace('/?logged_out=1'));
      return;
    }

    if (e.target.closest('#hqBtnInstall')) {
      if (deferredInstall) {
        deferredInstall.prompt();
        deferredInstall.userChoice.finally(() => {
          deferredInstall = null;
          document.getElementById('hqBtnInstall').hidden = true;
        });
      } else {
        toast('Safari：点「共享 → 添加到主屏幕 / 添加到程序坞」；Chrome：点地址栏右侧安装图标');
      }
      return;
    }

    const cp = e.target.closest('[data-copy-prompt]');
    if (cp) {
      const [did, tid] = cp.dataset.copyPrompt.split(':');
      const task = (company.directives || []).find(d => d.id === did)?.tasks?.find(t => t.id === tid);
      if (task?.readyPrompt) copyText(task.readyPrompt, '专属执行 Prompt 已复制');
      return;
    }

    const dt = e.target.closest('[data-done-task]');
    if (dt) {
      const [did, tid] = dt.dataset.doneTask.split(':');
      const task = (company.directives || []).find(d => d.id === did)?.tasks?.find(t => t.id === tid);
      if (task) {
        task.status = 'done'; task.updatedAt = nowIso();
        stageCtrl?.setEmployees(build3DPayload());
        renderTopBar(); renderEmpCard();
        void saveCompanyState();
        toast('任务已标记完成');
      }
      return;
    }

  });

  document.addEventListener('submit', e => {
    if (e.target.id === 'hqCmdForm') {
      e.preventDefault();
      const inp = document.getElementById('hqCmdInput');
      if (inp) submitDirective(inp.value);
      return;
    }
    if (e.target.dataset.chatEmp) {
      e.preventDefault();
      const inp = e.target.querySelector('input[name="msg"]');
      if (inp?.value.trim()) {
        const val = inp.value; inp.value = '';
        sendChat(e.target.dataset.chatEmp, val);
      }
    }
  });

  window.addEventListener('keydown', e => {
    if (!board.open && e.key === 'Escape') {
      document.getElementById('hqDrawer')?.classList.remove('is-open');
      if (selectedEmpId) {
        selectedEmpId = ''; cardPinned = false;
        stageCtrl?.selectEmployee('', false);
        renderTopBar(); renderEmpCard();
      }
    }
  });

  // The modal above the floor owns the keyboard until dismissed.
  window.addEventListener('keydown', e => {
    const drawer = document.querySelector('#hqDrawer.is-open');
    if (!drawer) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') document.getElementById('hqDrawerClose').click();
    if (e.key === 'Tab') {
      const controls = drawer.querySelectorAll('a[href],button:not(:disabled)');
      const start = controls[0], end = controls[controls.length - 1];
      if (document.activeElement === (e.shiftKey ? start : end)) {
        e.preventDefault();
        (e.shiftKey ? end : start).focus();
      }
    }
  }, true);

  // Mobile touch D-pad bindings (dispatches synthetic key events to 3D engine)
  document.querySelectorAll('#hqDpad button[data-key]').forEach(btn => {
    const code = btn.dataset.key;
    const press = () => window.dispatchEvent(new KeyboardEvent('keydown', { code }));
    const rel = () => window.dispatchEvent(new KeyboardEvent('keyup', { code }));
    btn.addEventListener('pointerdown', e => { e.preventDefault(); press(); });
    btn.addEventListener('pointerup', rel);
    btn.addEventListener('pointercancel', rel);
    btn.addEventListener('pointerleave', rel);
  });

  // PWA install prompt + Service Worker registration
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredInstall = e;
    const b = document.getElementById('hqBtnInstall');
    if (b) b.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    deferredInstall = null;
    const b = document.getElementById('hqBtnInstall');
    if (b) b.hidden = true;
    toast('已安装「AI 总部」桌面/主屏应用！');
  });
  if ('serviceWorker' in navigator && location.host !== '127.0.0.1:41738') {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  }

  // Bootstrap data + mount 3D office
  async function init() {
    try {
      const [bootRes, stateRes] = await Promise.all([
        fetch('/api/bootstrap', { cache: 'no-store', signal: AbortSignal.timeout(20000) }).then(r => r.ok ? r.json() : null).catch(() => null),
        fetch('/api/ai-hq/state', { cache: 'no-store', signal: AbortSignal.timeout(15000) }).then(r => r.ok ? r.json() : null).catch(() => null)
      ]);
      if (bootRes?.data) {
        bootDoc = bootRes.data;
        bootRevision = bootRes.revision || 0;
        const saved = bootDoc.personal?.aiCompany;
        if (saved && Array.isArray(saved.employees) && saved.employees.length) {
          company = {
            companyName: saved.companyName || 'Louie AI Corp',
            companyNote: saved.companyNote || '',
            employees: saved.employees,
            directives: Array.isArray(saved.directives) ? saved.directives : [],
            chats: saved.chats || {}
          };
        }
      }
      if (stateRes?.quotas) quotasDoc = stateRes.quotas;
      syncFailed = !Array.isArray(stateRes?.daily?.tasks);
      if (!syncFailed) dailyDoc = stateRes.daily;
    } catch {}

    renderTopBar();
    renderQuotaRefreshUI();
    const mountEl = document.getElementById('hqStage');
    if (!window.LouieAiHq3D) {
      mountEl.innerHTML = '<div class="aihq-loader"><span>3D 引擎未加载，请刷新重试。</span></div>';
      return;
    }
    stageCtrl = window.LouieAiHq3D.mount(mountEl, {
      modelUrl: assetUrl('/ai-hq-assets/hq-office.glb'),
      employees: build3DPayload(),
      initialMode: 'patrol',
      onRoomChange: showRoom,
      onWatch: () => document.getElementById('hqWatch').click(),
      onSelect: empId => {
        selectedEmpId = empId;
        cardPinned = false;
        renderTopBar();
        renderEmpCard();
      },
      onDetails: empId => {
        selectedEmpId = empId;
        cardPinned = true;
        renderTopBar();
        renderEmpCard();
      },
      onModeChange: m => {
        currentMode = m;
        cardPinned = false;
        selectedEmpId = '';
        renderEmpCard();
        document.getElementById('hqWall')?.classList.toggle('is-on', m === 'wall');
        renderTopBar();
      }
    });

    if (board.open) {
      watchGrid.replaceChildren();
      updateBoard();
    }
    // Periodic silent refresh every 30s so eggy's 10:36 push reflects automatically
    setInterval(() => { if (!document.hidden) void refreshState(); }, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void refreshState(); });
  }

  void init();
})();
