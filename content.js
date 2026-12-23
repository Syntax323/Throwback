// Throwback: runs on youtube.com. The sidebar is drawn by this file, so YouTube
// redesigning its own sidebar does not change it.
(() => {
  const DEFAULTS = {
    font: true, search: true, sidebar: true, meta: true, ai: true, customfeed: true, shorts: true,
    gaps: true, mic: true, create: true, homefeed: false, shelves: false, comments: false, chat: false,
    // from N's Unhook settings
    related: true, fundraiser: true, endscreen: true, endcards: true, mixes: true, merch: true,
    notifications: true, autoplay: true, annotations: true,
  };
  const root = document.documentElement;
  const area = globalThis.chrome?.storage;
  let cfg = { ...DEFAULTS };

  // Each setting is an attribute on <html>; content.css does the rest.
  const apply = () => {
    for (const k in DEFAULTS) root.toggleAttribute('tb-' + k, !!cfg[k]);
    schedule();
  };

  // ---------- small DOM helper (no innerHTML: YouTube enforces Trusted Types) ----------
  const el = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  };
  const icon = (d) => {
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d);
    s.append(p);
    return s;
  };
  const ICONS = {
    home: 'M4 10.5 12 4l8 6.5V20h-5.5v-6h-5v6H4z',
    history: 'M12 4a8 8 0 1 1-7.4 5M4 4v5h5M12 8v4.5l3 2',
    playlists: 'M4 6h16M4 11h16M4 16h8M16 14v6l5-3z',
    later: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4.5l3 2',
    liked: 'M7 10v10H4V10zM7 10l4-6c1.5 0 2.2 1 2 2.5L12.5 10H19l-1.5 10H7',
    list: 'M4 7h16M4 12h16M4 17h10',
    chevron: 'm6 9 6 6 6-6',
  };

  // ---------- sidebar ----------
  const MAIN = [
    ['home', 'Home', '/', 'FEwhat_to_watch'],
    ['history', 'History', '/feed/history', 'FEhistory'],
    ['playlists', 'Playlists', '/feed/playlists', 'FEplaylist_aggregation'],
    ['later', 'Watch later', '/playlist?list=WL', 'VLWL'],
    ['liked', 'Liked videos', '/playlist?list=LL', 'VLLL'],
  ];
  let playlists = [];
  let shut = false; // playlists section minimised

  const link = ([ic, label, href, browseId]) => {
    const a = el('a', { className: 'tb-link', href, title: label }, icon(ICONS[ic]), el('span', { textContent: label }));
    a.addEventListener('click', (e) => {
      if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      // main.js asks YouTube to change page without a full reload.
      document.dispatchEvent(new CustomEvent('tb-go', { detail: JSON.stringify({ href, browseId }) }));
    });
    return a;
  };

  const fill = (box, mini) => {
    box.replaceChildren(...(mini ? MAIN.slice(0, 4) : MAIN).map(link));
    if (!mini && playlists.length) {
      const head = el('button', { className: 'tb-head', type: 'button' }, 'Your playlists', icon(ICONS.chevron));
      const sync = () => { box.classList.toggle('tb-shut', shut); head.setAttribute('aria-expanded', String(!shut)); };
      head.addEventListener('click', () => { shut = !shut; area?.local.set({ shut }); sync(); });
      sync();
      box.append(el('div', { className: 'tb-line' }), head, el('div', { className: 'tb-lists' },
        ...playlists.map((p) => link(['list', p.title, '/playlist?list=' + p.id, 'VL' + p.id]))));
    }
    markActive();
  };

  const markActive = () => {
    const here = location.pathname + (location.pathname === '/playlist' ? location.search.match(/\?list=[^&]+/)?.[0] ?? '' : '');
    document.querySelectorAll('.tb-link').forEach((a) => a.classList.toggle('tb-on', a.getAttribute('href') === here));
  };

  const mount = () => {
    if (!cfg.sidebar) return;
    const full = document.querySelector('#guide-inner-content') ?? document.querySelector('ytd-guide-renderer');
    const mini = document.querySelector('ytd-mini-guide-renderer');
    for (const [host, id] of [[full, 'tb-guide'], [mini, 'tb-mini']]) {
      if (!host || host.querySelector(':scope > #' + id)) continue;
      host.classList.add('tb-host');
      const box = el('nav', { id });
      host.prepend(box);
      fill(box, id === 'tb-mini');
    }
    if (document.querySelector('#avatar-btn')) loadPlaylists();
  };

  // Reads the signed-in user's own playlists page. Nothing leaves youtube.com.
  const parsePlaylists = (html) => {
    const m = html.match(/ytInitialData\s*=\s*(\{.+?\});\s*<\/script>/s);
    const out = new Map();
    const walk = (o) => {
      if (!o || typeof o !== 'object') return;
      const v = o.lockupViewModel, g = o.gridPlaylistRenderer;
      if (v?.contentType === 'LOCKUP_CONTENT_TYPE_PLAYLIST') out.set(v.contentId, v.metadata?.lockupMetadataViewModel?.title?.content);
      else if (g) out.set(g.playlistId, g.title?.simpleText ?? g.title?.runs?.[0]?.text);
      else Object.values(o).forEach(walk);
    };
    if (m) walk(JSON.parse(m[1]));
    return [...out].filter(([id, t]) => t && !/^(WL|LL|RD)/.test(id)).map(([id, title]) => ({ id, title }));
  };
  let loaded = false;
  const loadPlaylists = async () => {
    if (loaded) return;
    loaded = true;
    try {
      const list = parsePlaylists(await (await fetch('/feed/playlists', { credentials: 'same-origin' })).text());
      if (!list.length) return;
      playlists = list;
      area?.local.set({ playlists });
      const box = document.getElementById('tb-guide');
      if (box) fill(box, false);
    } catch (e) { console.warn('[Throwback] could not load playlists', e); }
  };

  // ---------- things CSS cannot match because they depend on text ----------
  const HIDE = 'tb-hide';
  const label = (n) => (n.getAttribute('aria-label') || n.textContent || '').trim();
  const sweep = () => {
    if (cfg.search) {
      document.querySelectorAll('yt-searchbox :is(input:not([type=file]), textarea), ytd-searchbox input').forEach((i) => {
        if (i.placeholder && i.placeholder !== 'Search') i.placeholder = 'Search';
      });
    }
    document.querySelectorAll('yt-chip-cloud-chip-renderer, chip-view-model').forEach((c) =>
      c.classList.toggle(HIDE, cfg.customfeed && /^\+?\s*(custom feed|your custom feed)$/i.test(c.textContent.trim())));
    document.querySelectorAll('.ytSearchboxComponentInputBoxUnified button').forEach((b) =>
      b.classList.toggle('tb-searchbtn', /^search$/i.test(label(b))));
    document.querySelectorAll('ytd-masthead #end button').forEach((b) =>
      b.classList.toggle('tb-createbtn', /^create$/i.test(label(b))));
    // Turn YouTube's own autoplay switch off once per video page.
    const auto = document.querySelector('.ytp-autonav-toggle-button[aria-checked="true"]');
    if (cfg.autoplay && auto && autoFor !== location.href) { autoFor = location.href; auto.click(); }
    document.querySelectorAll('ytd-watch-metadata #actions button').forEach((b) =>
      (b.closest('yt-button-view-model, button-view-model') ?? b).classList.toggle(HIDE, cfg.ai && /^(ask|ask ai|ask about this video|ask gemini)$/i.test(label(b))));
    // Close the blank space on Home when the browser has already blocked an ad there.
    document.querySelectorAll('ytd-rich-item-renderer').forEach((r) => {
      const ad = r.querySelector('ytd-ad-slot-renderer');
      r.classList.toggle(HIDE, !!(cfg.gaps && ad && getComputedStyle(ad).display === 'none'));
    });
  };

  let autoFor = '';
  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; mount(); sweep(); }, 120);
  }

  apply();
  area?.sync.get(DEFAULTS).then((s) => { cfg = s; apply(); });
  area?.local.get(['playlists', 'shut']).then((s) => {
    shut = !!s.shut;
    if (!playlists.length) playlists = s.playlists ?? [];
    const box = document.getElementById('tb-guide');
    if (box) fill(box, false);
  });
  area?.onChanged.addListener((ch, where) => {
    if (where !== 'sync') return;
    for (const k in ch) cfg[k] = ch[k].newValue ?? DEFAULTS[k];
    apply();
  });
  new MutationObserver(schedule).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['placeholder'] });
  document.addEventListener('yt-navigate-finish', () => { markActive(); schedule(); });
})();
