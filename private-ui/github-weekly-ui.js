(() => {
  const owner = () => window.LouieAccessRole === 'edit' && !window.LouiePrivatePage;
  const trending = 'https://github.com/trending?since=weekly';
  const numbers = new Intl.NumberFormat('zh-CN');
  const dates = new Intl.DateTimeFormat('zh-CN', {
    timeZone:'Asia/Shanghai', month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit', hour12:false
  });
  let dialog, result, activeWeek = '', request, loadedAt = 0;
  window.githubWeeklyHomeEntry = () => owner() ? `<button class="home-gateway" type="button" onclick="openGithubWeekly()">
    <span class="home-gateway-icon" aria-hidden="true">☆</span>
    <span class="home-gateway-copy"><strong>GitHub 开源周报</strong><span>本周涨星快的项目与中文速读。</span></span>
    <span class="home-gateway-arrow" aria-hidden="true">↗</span>
  </button>` : '';

  function display() {
    const content = dialog.querySelector('[data-weekly-content]');
    const reports = result?.reports || [];
    const selected = reports.find(report => report.week === activeWeek) || reports[0];
    const notice = !result
      ? '周报暂时无法加载，请稍后重试。'
      : !reports.some(report => report.week === result.week)
        ? '本期正在生成或暂未取回。已有周报仍可查看。'
        : '';
    content.innerHTML = `
      ${notice ? `<p role="status">${esc(notice)} <button type="button" data-weekly-retry>重试</button></p>` : ''}
      ${selected ? `<label class="gh-weekly-pick">周报期数
        <select data-weekly-period>${reports.map(report => `<option value="${esc(report.week)}" ${report === selected ? 'selected' : ''}>${esc(report.week)} 当周</option>`).join('')}</select>
      </label>
      <p class="gh-weekly-muted">采集于 ${esc(dates.format(new Date(selected.collectedAt)))}（北京时间） · 按榜单显示的本周新增星排序</p>
      ${selected.overview ? `<p class="gh-weekly-overview"><strong>本周看点</strong> ${esc(selected.overview)}</p>` : ''}
      <ol class="gh-weekly-list">${selected.projects.map(project => {
        const link = /^[\w.-]+\/[\w.-]+$/.test(project.repo) && !project.repo.includes('..') ? 'https://github.com/' + project.repo : trending;
        return `<li><div class="gh-weekly-row">
          <a href="${esc(link)}" target="_blank" rel="noopener noreferrer">${esc(project.repo)}</a>
          <strong>+${numbers.format(project.newStars)} 星</strong>
        </div><p class="gh-weekly-muted">${esc([project.category, project.language, Number.isFinite(project.stars) ? '总星 ' + numbers.format(project.stars) : ''].filter(Boolean).join(' · '))}</p>
        <p>${esc(project.summary || project.description || '仓库暂无简介。')}</p>
        ${project.use ? `<p class="gh-weekly-muted">适合 ${esc(project.use)}</p>` : ''}</li>`;
      }).join('')}</ol>` : ''}
      <p><a href="${trending}" target="_blank" rel="noopener noreferrer">查看 GitHub 官方周榜 ↗</a></p>`;
  }

  function load(force = false) {
    if (request) return;
    dialog.querySelector('[data-weekly-content]').innerHTML = '<p role="status">正在读取 GitHub 周报…</p>';
    const read = (url, ms) => fetch(url, {cache:'no-store', signal:AbortSignal.timeout(ms)}).then(response => response.ok ? response.json() : null).catch(() => null);
    const backend = read('/api/github-weekly' + (force ? '?force=1' : ''), 45_000);
    request = read('/github-weekly-feed.json', 8_000).then(async seed => {
      const shanghai = new Date(Date.now() + 8 * 3_600_000);
      shanghai.setUTCDate(shanghai.getUTCDate() - ((shanghai.getUTCDay() + 6) % 7));
      const week = shanghai.toISOString().slice(0,10);
      const validSeed = seed?.week && Array.isArray(seed.projects) && seed.projects.length ? seed : null;
      const currentSeed = validSeed?.week === week ? validSeed : null;
      if (currentSeed) {
        result = {week, reports:[currentSeed]};
        if (dialog.open) display();
      }
      const data = await backend;
      if (data?.reports) {
        const merged = [...data.reports];
        if (validSeed && !merged.some(report => report.week === validSeed.week)) merged.push(validSeed);
        merged.sort((a, b) => String(b.week || '').localeCompare(String(a.week || '')));
        result = {...data, reports: merged};
      } else if (validSeed) {
        result = {week, reports:[validSeed]};
      } else {
        result = undefined;
      }
      loadedAt = Date.now();
    }).finally(() => { request = undefined; if (dialog.open) display(); });
  }

  window.openGithubWeekly = function () {
    if (!owner()) return;
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'gh-weekly-dialog';
      dialog.setAttribute('aria-labelledby', 'gh-weekly-title');
      dialog.innerHTML = `<header><h2 id="gh-weekly-title">GitHub 开源周报</h2>
        <form method="dialog"><button aria-label="关闭周报" autofocus>×</button></form></header>
        <div data-weekly-content></div>`;
      dialog.addEventListener('click', event => { if (event.target.closest('[data-weekly-retry]')) load(true); });
      dialog.addEventListener('change', event => {
        if (!event.target.matches('[data-weekly-period]')) return;
        activeWeek = event.target.value;
        display();
        dialog.querySelector('[data-weekly-period]').focus();
      });
      document.body.append(dialog);
    }
    if (dialog.open) return;
    dialog.showModal();
    if (result && Date.now() - loadedAt < 5 * 60_000) display();
    else {
      dialog.querySelector('[data-weekly-content]').innerHTML = '<p role="status">正在读取 GitHub 周报…</p>';
      load();
    }
  };

  const style = document.createElement('style');
  style.textContent = `
    .gh-weekly-row,.gh-weekly-dialog>header{display:flex;justify-content:space-between;align-items:center;gap:12px}
    .gh-weekly-dialog h2{margin:0;font-size:1.1rem}
    dialog.gh-weekly-dialog{box-sizing:border-box;width:min(720px,calc(100% - 24px));max-height:85dvh;overflow:auto;padding:18px;overscroll-behavior:contain}
    .gh-weekly-dialog>header{margin-bottom:14px}
    .gh-weekly-dialog>header form{margin:0}
    .gh-weekly-pick{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
    .gh-weekly-pick select{width:auto;max-width:100%}
    .gh-weekly-muted{font-size:.9rem;color:var(--muted,#626875)}
    .gh-weekly-list{padding-left:1.35em;margin:0}
    .gh-weekly-list li{padding:14px 0;border-top:1px solid var(--line,#ddd)}
    .gh-weekly-list p{margin:5px 0 0;overflow-wrap:anywhere}
    .gh-weekly-row a{overflow-wrap:anywhere}
    .gh-weekly-row strong{white-space:nowrap}
  `;
  document.head.append(style);
  window.LouieGithubWeeklyReady = true;
})();
