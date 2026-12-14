(() => {
  const S = window.__SITE__;
  const pages = S.pages;
  const byId = new Map(pages.map((p) => [p.id, p]));

  const $ = (id) => document.getElementById(id);
  const content = $('content');
  const crumb = $('crumb');
  const tocEl = $('toc');
  const treeEl = $('tree');
  const qEl = $('q');
  const resultsEl = $('results');
  const notionLink = $('notionLink');

  // ---------- 展开状态 ----------
  const openSet = new Set(JSON.parse(localStorage.getItem('nb-open') || '[]'));
  const saveOpen = () => localStorage.setItem('nb-open', JSON.stringify([...openSet]));

  // ---------- 主题 ----------
  const savedTheme = localStorage.getItem('nb-theme');
  if (savedTheme) document.documentElement.dataset.theme = savedTheme;
  $('themeBtn').onclick = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('nb-theme', next);
  };

  // ---------- 侧边栏 ----------
  function countLeaves(node) {
    if (!node.children || !node.children.length) return 1;
    return node.children.reduce((a, c) => a + countLeaves(c), 0);
  }

  function renderTree() {
    const frag = document.createDocumentFragment();
    S.tree.forEach((root) => frag.appendChild(nodeEl(root, 0)));
    treeEl.innerHTML = '';
    treeEl.appendChild(frag);
  }

  function nodeEl(node, depth) {
    const wrap = document.createElement('div');
    wrap.className = 'grp' + (depth === 0 ? ' top' : '');

    const hasKids = node.children && node.children.length > 0;
    const isOpen = openSet.has(node.id) || depth === 0;

    const row = document.createElement('div');
    row.className = 'row';
    row.dataset.id = node.id || '';
    if (node.kind === 'page') {
      row.onclick = (e) => {
        if (hasKids && e.offsetX < 22) { toggle(); return; }
        if (hasKids) toggle();
        location.hash = '#/p/' + node.id;
      };
    } else {
      row.onclick = toggle;
    }

    const car = document.createElement('span');
    car.className = 'car' + (hasKids && isOpen ? ' open' : '');
    car.textContent = hasKids ? '▶' : '';
    row.appendChild(car);

    if (node.kind !== 'page') {
      const badge = document.createElement('span');
      badge.className = 'car';
      badge.textContent = '▤';
      badge.style.fontSize = '10px';
      row.appendChild(badge);
    }

    const lbl = document.createElement('span');
    lbl.className = 'lbl';
    lbl.textContent = node.title;
    lbl.title = node.title;
    row.appendChild(lbl);

    if (hasKids) {
      const cnt = document.createElement('span');
      cnt.className = 'cnt';
      cnt.textContent = countLeaves(node);
      row.appendChild(cnt);
    }

    wrap.appendChild(row);
    if (hasKids) {
      const kids = document.createElement('div');
      kids.className = 'kids' + (isOpen ? ' open' : '');
      node.children.forEach((c) => kids.appendChild(nodeEl(c, depth + 1)));
      wrap.appendChild(kids);
      wrap._kids = kids;
      wrap._car = car;
    }

    function toggle() {
      const kids = wrap._kids;
      if (!kids) return;
      const opening = !kids.classList.contains('open');
      kids.classList.toggle('open', opening);
      car.classList.toggle('open', opening);
      opening ? openSet.add(node.id) : openSet.delete(node.id);
      saveOpen();
    }

    return wrap;
  }

  function markActive(id) {
    treeEl.querySelectorAll('.row.active').forEach((r) => r.classList.remove('active'));
    if (!id) return;
    const row = treeEl.querySelector(`.row[data-id="${id}"]`);
    if (!row) return;
    row.classList.add('active');
    // 展开所有祖先，便于看见当前位置
    let el = row.parentElement.parentElement;
    while (el && el !== treeEl) {
      if (el.classList.contains('grp') && el._kids) {
        el._kids.classList.add('open');
        if (el._car) el._car.classList.add('open');
        const pid = el.querySelector('.row')?.dataset.id;
        if (pid) openSet.add(pid);
      }
      el = el.parentElement;
    }
    saveOpen();
  }

  // ---------- 面包屑 / 目录 ----------
  function setCrumb(p) {
    if (!p) { crumb.textContent = ''; return; }
    const parts = (p.path || []).slice(0, -1).map(escapeHtml);
    crumb.innerHTML = parts.length ? parts.join(' / ') + ' / ' : '';
  }

  function buildToc() {
    const hs = [...content.querySelectorAll('h2, h3')];
    tocEl.innerHTML = '';
    if (hs.length < 2) { tocEl.style.display = 'none'; return; }
    tocEl.style.display = '';
    const t = document.createElement('div');
    t.className = 't';
    t.textContent = '本页目录';
    tocEl.appendChild(t);
    hs.forEach((h, i) => {
      h.id = 'sec-' + i;
      const a = document.createElement('a');
      a.href = '#' + h.id;
      a.textContent = h.textContent;
      a.className = h.tagName === 'H3' ? 'lv3' : '';
      a.onclick = (e) => {
        e.preventDefault();
        h.scrollIntoView({ behavior: 'smooth', block: 'start' });
        history.replaceState(null, '', '#/p/' + currentId);
      };
      tocEl.appendChild(a);
    });
  }

  // ---------- 页面渲染 ----------
  let currentId = null;
  let flat = [];
  (function flatten(nodes) {
    nodes.forEach((n) => {
      if (n.kind === 'page') flat.push(n.id);
      if (n.children) flatten(n.children);
    });
  })(S.tree);

  function renderPage(p) {
    currentId = p.id;
    document.title = p.title + ' · 我的笔记';
    content.className = 'content';
    content.innerHTML =
      `<h1>${escapeHtml(p.title)}</h1>` +
      `<div class="meta">${(p.path || []).slice(0, -1).map(escapeHtml).join(' / ')}` +
      `${(p.path || []).length > 1 ? ' · ' : ''}${p.chars || 0} 字</div>` +
      p.html;
    notionLink.href = p.notionUrl || '#';
    setCrumb(p);
    buildToc();
    markActive(p.id);
    content.parentElement.parentElement.scrollTop = 0;
  }

  function renderHome() {
    currentId = null;
    document.title = '我的笔记';
    notionLink.href = '#';
    notionLink.style.visibility = 'hidden';
    setCrumb(null);
    tocEl.style.display = 'none';

    const groups = S.tree.map((g) => ({
      title: g.title,
      n: countLeaves(g),
      id: g.id,
      sub: (g.children || []).map((c) => c.title).slice(0, 5).join(' · '),
    }));

    const recent = pages.slice(0, 10);

    content.className = 'content home';
    content.innerHTML = `
      <h1>我的笔记</h1>
      <p class="lede">共 ${pages.length} 篇，${S.totalChars ? Math.round(S.totalChars / 10000) + ' 万字' : ''}，来自 Notion。左侧点选，或按 <b>/</b> 直接搜。</p>
      <div class="cards">
        ${groups.map((g) => `<div class="card" data-id="${g.id}">
          <div class="c-t">${escapeHtml(g.title)}</div>
          <div class="c-s">${g.n} 篇${g.sub ? ' · ' + escapeHtml(g.sub) : ''}</div></div>`).join('')}
      </div>
      <h2>最近更新</h2>
      <ul class="recent">
        ${pages.slice(0, 12).map((p) => `<li><a href="#/p/${p.id}">${escapeHtml(p.title)}</a>
          <span class="p">${escapeHtml((p.path || []).slice(0, -1).join(' / '))}</span></li>`).join('')}
      </ul>`;
    content.querySelectorAll('.card').forEach((c) => {
      c.onclick = () => { location.hash = '#/p/' + c.dataset.id; };
    });
  }

  // ---------- 路由 ----------
  function route() {
    const m = location.hash.match(/^#\/p\/(.+)$/);
    if (m) {
      const p = byId.get(decodeURIComponent(m[1]));
      if (p) { renderPage(p); return; }
    }
    renderHome();
  }
  window.addEventListener('hashchange', route);

  // 页内 h2 锚点（点击目录时 hash 会被替换，这里单独处理文章内 [](#)
  content.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
  });

  // ---------- 搜索 ----------
  let sel = 0;
  let hits = [];

  function search(q) {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    const out = [];
    for (const p of pages) {
      const t = (p.title || '').toLowerCase();
      const body = p.text || '';
      let ok = true, score = 0, firstPos = -1;
      for (const term of terms) {
        const inTitle = t.includes(term);
        const pos = body.toLowerCase().indexOf(term);
        if (!inTitle && pos === -1) { ok = false; break; }
        if (inTitle) score += 12;
        if (pos !== -1) {
          score += 3;
          if (firstPos === -1) firstPos = pos;
        }
      }
      if (!ok) continue;
      const snippet = firstPos >= 0 ? body.slice(Math.max(0, firstPos - 40), firstPos + 90) : body.slice(0, 90);
      out.push({ p, score, snippet });
    }
    out.sort((a, b) => b.score - a.score);
    return out.slice(0, 20);
  }

  function showResults(list, q) {
    hits = list;
    sel = 0;
    if (!q.trim()) { resultsEl.hidden = true; resultsEl.innerHTML = ''; return; }
    resultsEl.hidden = false;
    if (!list.length) {
      resultsEl.innerHTML = `<div class="empty">没找到「${escapeHtml(q)}」</div>`;
      return;
    }
    resultsEl.innerHTML = list.map((h, i) => `
      <div class="r${i === 0 ? ' sel' : ''}" data-i="${i}">
        <div class="r-t">${hl(h.p.title, q)}</div>
        <div class="r-p">${escapeHtml((h.p.path || []).slice(0, -1).join(' / '))}</div>
        <div class="r-s">${hl(h.snippet, q)}…</div>
      </div>`).join('');
    resultsEl.querySelectorAll('.r').forEach((el) => {
      el.onclick = () => openHit(+el.dataset.i);
    });
  }

  function openHit(i) {
    const h = hits[i];
    if (!h) return;
    resultsEl.hidden = true;
    qEl.blur();
    location.hash = '#/p/' + h.p.id;
  }

  qEl.addEventListener('input', () => showResults(search(qEl.value), qEl.value));
  qEl.addEventListener('focus', () => { if (qEl.value) showResults(search(qEl.value), qEl.value); });
  qEl.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { qEl.value = ''; resultsEl.hidden = true; qEl.blur(); return; }
    if (e.key === 'Enter') {
      if (hits.length) openHit(sel);
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!hits.length) return;
      sel = (sel + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length;
      resultsEl.querySelectorAll('.r').forEach((el, i) => el.classList.toggle('sel', i === sel));
      resultsEl.querySelector('.r.sel')?.scrollIntoView({ block: 'nearest' });
    }
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-wrap')) resultsEl.hidden = true;
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== qEl) {
      e.preventDefault();
      qEl.focus();
      qEl.select();
    }
  });

  // ---------- 移动端菜单 ----------
  $('menuBtn').onclick = () => $('sidebar').classList.toggle('open');
  document.addEventListener('click', (e) => {
    const sb = $('sidebar');
    if (window.innerWidth <= 860 && sb.classList.contains('open') &&
        !e.target.closest('#sidebar') && !e.target.closest('#menuBtn')) {
      sb.classList.remove('open');
    }
  });

  // ---------- 工具 ----------
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function hl(text, q) {
    const safe = escapeHtml(text);
    const terms = q.split(/\s+/).filter(Boolean).map(escapeHtml).filter(Boolean);
    if (!terms.length) return safe;
    const re = new RegExp('(' + terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
    return safe.replace(re, '<mark>$1</mark>');
  }

  // ---------- 启动 ----------
  $('buildInfo').textContent = `${pages.length} 篇 · ${new Date(S.builtAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })} 同步`;
  $('foot').textContent = `由 DSH 从 Notion 生成 · 最后同步 ${new Date(S.builtAt).toLocaleString('zh-CN')} · 重新同步：在 notion-site 目录运行 node refresh.mjs`;
  renderTree();
  route();
})();
