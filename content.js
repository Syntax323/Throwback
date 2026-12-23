// Throwback: runs on youtube.com. The sidebar is drawn by this file, so YouTube
// redesigning its own sidebar does not change it.
(() => {
  const DEFAULTS = {
    font: true, search: true, sidebar: true, meta: true, ai: true, customfeed: true, shorts: true,
    gaps: true, mic: true, create: true, red: true, center: true, homefeed: false, shelves: false, comments: false, chat: false,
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
  const ASK = /^(ask|ask ai|ask youtube|ask about this video|ask gemini)$/i;
  const label = (n) => (n.getAttribute('aria-label') || n.textContent || '').trim();
  // Runs on every page change, before the browser draws it, so none of this flashes on screen.
  // Marks are attributes, not classes, so they survive YouTube rewriting a class list.
  const instant = () => {
    if (cfg.search) {
      document.querySelectorAll('yt-searchbox :is(input:not([type=file]), textarea), ytd-searchbox input').forEach((i) => {
        if (i.placeholder && i.placeholder !== 'Search') i.placeholder = 'Search';
      });
    }
    document.querySelectorAll('yt-chip-cloud-chip-renderer, chip-view-model').forEach((c) =>
      c.toggleAttribute(HIDE, (cfg.customfeed && /^\+?\s*(custom feed|your custom feed)$/i.test(c.textContent.trim()))
        || (cfg.ai && ASK.test(c.textContent.trim()))));
    document.querySelectorAll('yt-searchbox button, ytd-masthead button').forEach((b) =>
      (b.closest('yt-button-view-model, button-view-model') ?? b).toggleAttribute(HIDE, cfg.ai && ASK.test(label(b))));
    document.querySelectorAll('.ytSearchboxComponentInputBoxUnified button').forEach((b) =>
      b.toggleAttribute('tb-searchbtn', /^search$/i.test(label(b))));
    document.querySelectorAll('ytd-masthead #end button').forEach((b) =>
      b.toggleAttribute('tb-createbtn', /^create$/i.test(label(b))));
    document.querySelectorAll('ytd-watch-metadata #actions button').forEach((b) =>
      (b.closest('yt-button-view-model, button-view-model') ?? b).toggleAttribute(HIDE, cfg.ai && ASK.test(label(b))));
  };
  const sweep = () => {
    // Turn YouTube's own autoplay switch off once per video page.
    const auto = document.querySelector('.ytp-autonav-toggle-button[aria-checked="true"]');
    if (cfg.autoplay && auto && autoFor !== location.href) { autoFor = location.href; auto.click(); }
    // Close the blank space on Home when the browser has already blocked an ad there.
    document.querySelectorAll('ytd-rich-item-renderer').forEach((r) => {
      const ad = r.querySelector('ytd-ad-slot-renderer');
      r.toggleAttribute(HIDE, !!(cfg.gaps && ad && getComputedStyle(ad).display === 'none'));
    });
  };

  // ---------- classic red ----------
  // Copies any YouTube rule that uses its new red (#F03) with #F00 instead. The rules are
  // found by colour, not name, because YouTube scrambles many of its names. Specificity is
  // kept, so things like the yellow ad progress bar still win.
  const swapRed = (v) => {
    const o = v.replace(/#ff0033(?![0-9a-f])|#f03(?![0-9a-f])|rgb\(\s*255\s*,\s*0\s*,\s*51\s*\)/gi, '#f00')
      .replace(/rgba\(\s*255\s*,\s*0\s*,\s*51\s*,/gi, 'rgba(255, 0, 0,');
    // Its red bars fade into pink at the end; make those solid.
    return o === v ? v : o.replace(/#ff2791(?![0-9a-f])|rgb\(\s*255\s*,\s*39\s*,\s*145\s*\)/gi, '#f00');
  };
  const redRules = (rules) => {
    let out = '';
    for (const r of rules) {
      if (r.selectorText && r.style) {
        let d = '';
        // A shorthand holding var() lists its parts as empty, so read the shorthand itself.
        const names = new Set([...r.style].map((p) => (r.style.getPropertyValue(p) ? p : p.split('-')[0])));
        for (const p of names) {
          const v = r.style.getPropertyValue(p), x = swapRed(v);
          if (x !== v) d += `${p}:${x}${r.style.getPropertyPriority(p) ? '!important' : ''};`;
        }
        if (d) out += `${r.selectorText}{${d}}\n`;
      } else if (r instanceof CSSMediaRule) {
        const inner = redRules(r.cssRules);
        if (inner) out += `@media ${r.conditionText}{${inner}}\n`;
      }
    }
    return out;
  };
  const redStyle = el('style', { id: 'tb-red' });
  const seen = new WeakMap(); // stylesheet -> how many rules it had when last read
  let redCss = 'svg :is([fill="#FF0033" i], [fill="#f03" i]){fill:#f00}\n';
  const paintRed = () => {
    if (!document.head) return;
    let more = '';
    if (cfg.red) {
      for (const s of document.styleSheets) {
        if (s.ownerNode === redStyle) continue;
        try {
          if (seen.get(s) === s.cssRules.length) continue;
          seen.set(s, s.cssRules.length);
          more += redRules(s.cssRules);
        } catch { /* fonts from another site: not readable, no red in them */ }
      }
    }
    if (more || !redStyle.isConnected) {
      redCss += more;
      redStyle.textContent = redCss;
      document.head.append(redStyle); // last, so it wins ties with YouTube's own rules
    }
    redStyle.disabled = !cfg.red;
  };

  // The tab icon is an image, so its pixels are recoloured instead. #F03 is pure red plus some
  // blue; lowering blue to match green turns it into #F00 and leaves the white triangle alone.
  const icons = new Map(); // YouTube's icon address -> recoloured copy
  const redIcon = async (href) => {
    const bmp = await createImageBitmap(await (await fetch(href)).blob());
    const c = el('canvas', { width: bmp.width, height: bmp.height });
    const ctx = c.getContext('2d');
    ctx.drawImage(bmp, 0, 0);
    const img = ctx.getImageData(0, 0, c.width, c.height), d = img.data;
    for (let i = 0; i < d.length; i += 4) if (d[i] > d[i + 1] && d[i + 2] > d[i + 1]) d[i + 2] = d[i + 1];
    ctx.putImageData(img, 0, 0);
    return c.toDataURL();
  };
  const paintIcon = () => document.querySelectorAll('link[rel~="icon"]').forEach(async (l) => {
    if (!cfg.red) {
      if (l.dataset.tbIcon) { l.href = l.dataset.tbIcon; delete l.dataset.tbIcon; }
      return;
    }
    const href = l.href;
    if (!href || href.startsWith('data:')) return;
    if (!icons.has(href)) icons.set(href, redIcon(href).catch(() => null)); // on failure keep YouTube's icon
    const red = await icons.get(href);
    if (red && cfg.red && l.href === href) { l.dataset.tbIcon = href; l.href = red; }
  });

  // ---------- centre the video when the column beside it is empty ----------
  // That column also holds playlists, live chat and transcripts, so check that nothing is showing.
  // content.css keeps it in the page (invisible) so its height can still be measured.
  let side = null;
  const centre = () => {
    const inner = document.querySelector('ytd-watch-flexy #secondary-inner');
    if (inner !== side) {
      sideWatch.disconnect();
      side = inner;
      if (side) sideWatch.observe(side);
    }
    const solo = !!(cfg.center && side && side.offsetHeight === 0);
    if (root.hasAttribute('tb-solo') === solo) return;
    root.toggleAttribute('tb-solo', solo);
    requestAnimationFrame(() => dispatchEvent(new Event('resize'))); // YouTube resizes the player on this
  };
  const sideWatch = new ResizeObserver(centre);

  let autoFor = '';
  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; mount(); instant(); sweep(); paintRed(); paintIcon(); centre(); }, 120);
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
  new MutationObserver(() => { instant(); schedule(); }).observe(root, {
    childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'aria-label'],
  });
  document.addEventListener('yt-navigate-finish', () => { markActive(); schedule(); });
})();
