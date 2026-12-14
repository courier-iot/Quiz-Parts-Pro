// Quiz Parts Pro — renderer app logic.
(function () {
  const { PICTURES, SOUNDS, GIFS, GIF_RATINGS, LICENSES, SOURCE_NAMES, SOUND_PROVIDERS } = window.CATALOG;
  const $ = (id) => document.getElementById(id);

  const CATS = { pictures: PICTURES, sounds: SOUNDS, gifs: GIFS, questions: QGen.STYLES.filter((st) => !st.hidden) };
  const VISUAL_KINDS = new Set(['picture', 'gif', 'clip']);

  const state = {
    folder: '',
    config: {},
    tab: 'pictures',
    tabs: {},
    tray: new Map(),
    saving: false
  };

  // ---------- error catching ----------
  function currentContext() {
    const ts = state.tabs[state.tab];
    return ts ? `${state.tab} / ${ts.sel.cat}` : state.tab;
  }
  function logProblem(level, message, details) {
    try { window.qp.log({ level, message, details: details || '', context: currentContext() }); } catch { /* ignore */ }
  }
  let lastErrorToast = 0;
  function problemToast() {
    if (Date.now() - lastErrorToast < 6000) return;
    lastErrorToast = Date.now();
    toast('Something went wrong. It was saved to the error log.', { label: 'Report bug', run: () => openBugModal() });
  }
  window.addEventListener('error', (e) => {
    logProblem('ERROR', e.message || 'Script error', (e.error && e.error.stack) || `${e.filename || ''}:${e.lineno || ''}`);
    problemToast();
  });
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason;
    logProblem('ERROR', `Unhandled: ${(r && r.message) || String(r)}`, r && r.stack);
    problemToast();
  });

  // ---------- small helpers ----------
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function fmtDuration(ms) {
    if (ms == null) return '';
    const s = Math.round(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function shortPath(p) {
    if (!p) return '';
    const parts = p.split(/[\\/]/).filter(Boolean);
    return parts.length > 2 ? '…\\' + parts.slice(-2).join('\\') : p;
  }

  let toastTimer = null;
  function toast(message, action) {
    const t = $('toast');
    t.innerHTML = '';
    t.append(el('span', null, message));
    if (action) {
      const b = el('button', 'btn small-btn', action.label);
      b.addEventListener('click', () => { action.run(); t.hidden = true; });
      t.append(b);
    }
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, action ? 9000 : 4000);
  }

  // ---------- tab state ----------
  function defaultFilters(cat) {
    const f = {};
    for (const flt of cat.filters) f[flt.id] = flt.noAny ? (flt.default || flt.options[0].id) : null;
    return f;
  }

  function makeTabState(tab) {
    const cat = CATS[tab].find((c) => !c.clipMaker) || CATS[tab][0];
    const container = el('div', tab === 'sounds' ? 'list' : tab === 'questions' ? 'qwrap' : 'grid');
    container.hidden = tab !== state.tab;
    $('results').append(container);
    return {
      sel: { cat: cat.id, filters: defaultFilters(cat), source: 'all', license: 'any', rating: 'pg-13', text: '' },
      clip: null,
      container,
      seen: new Set(),
      count: 0,
      cursors: {},
      queries: {},
      searchId: 0,
      loading: false,
      searched: false,
      notice: '',
      draft: null
    };
  }

  const T = () => state.tabs[state.tab];
  const currentCat = () => CATS[state.tab].find((c) => c.id === T().sel.cat);

  // ---------- filter bar ----------
  function buildFilterBar() {
    const ts = T();
    const cat = currentCat();
    const row = $('filterRow');
    row.innerHTML = '';

    const isQ = state.tab === 'questions';
    const catDd = new SearchDropdown({
      label: isQ ? 'Style' : 'Category',
      options: CATS[state.tab].map((c) => ({ id: c.id, name: c.name })),
      value: cat.id,
      noAny: true,
      placeholder: isQ ? 'Search styles…' : 'Search categories…',
      onChange: (id) => {
        const next = CATS[state.tab].find((c) => c.id === id);
        ts.sel = { cat: id, filters: defaultFilters(next), source: 'all', license: ts.sel.license, rating: ts.sel.rating, text: '' };
        $('searchText').value = '';
        buildFilterBar();
        runSearch(true);
      }
    });
    catDd.el.classList.add('dd-category');
    row.append(catDd.el);

    for (const flt of cat.filters) {
      const dd = new SearchDropdown({
        label: flt.name,
        options: flt.options,
        value: ts.sel.filters[flt.id],
        noAny: !!flt.noAny,
        anyLabel: 'Any',
        onChange: (id) => { ts.sel.filters[flt.id] = id; runSearch(true); }
      });
      row.append(dd.el);
    }

    $('searchBtn').textContent = isQ ? '✨ Generate' : cat.clipMaker ? '🎬 Make clip' : 'Search';
    if (isQ || cat.clipMaker) {
      $('searchText').placeholder = isQ ? 'Round name (optional)' : 'Clip name (optional)';
      $('searchText').value = ts.sel.text;
      return;
    }

    if (state.tab === 'gifs') {
      row.append(el('div', 'filter-sep'));
      const rateDd = new SearchDropdown({
        label: 'Rating', options: GIF_RATINGS, value: ts.sel.rating, noAny: true,
        onChange: (id) => { ts.sel.rating = id; runSearch(true); }
      });
      row.append(rateDd.el);
      row.append(el('span', 'giphy-attrib', 'Powered by GIPHY'));
      $('searchText').placeholder = `Search ${cat.name} GIFs…`;
      $('searchText').value = ts.sel.text;
      return;
    }

    row.append(el('div', 'filter-sep'));

    if (state.tab === 'pictures') {
      const srcOpts = cat.sources.map((s) => ({ id: s, name: SOURCE_NAMES[s] }));
      const srcDd = new SearchDropdown({
        label: 'Source', options: srcOpts, value: ts.sel.source === 'all' ? null : ts.sel.source,
        anyLabel: 'All sources',
        onChange: (id) => { ts.sel.source = id || 'all'; runSearch(true); }
      });
      row.append(srcDd.el);
    } else {
      const srcDd = new SearchDropdown({
        label: 'Source', options: SOUND_PROVIDERS.filter((p) => p.id !== 'all'),
        value: ts.sel.source === 'all' ? null : ts.sel.source, anyLabel: 'All Openverse',
        onChange: (id) => { ts.sel.source = id || 'all'; runSearch(true); }
      });
      row.append(srcDd.el);
    }

    const licDd = new SearchDropdown({
      label: 'License', options: LICENSES, value: ts.sel.license, noAny: true,
      onChange: (id) => { ts.sel.license = id; runSearch(true); }
    });
    row.append(licDd.el);

    $('searchText').placeholder = `Search ${cat.name}…`;
    $('searchText').value = ts.sel.text;
  }

  // ---------- query building ----------
  function optionFor(cat, filterId, sel) {
    const flt = cat.filters.find((f) => f.id === filterId);
    if (!flt) return null;
    return flt.options.find((o) => o.id === sel.filters[filterId]) || null;
  }

  function buildQuery(cat, sel) {
    const optQs = [];
    for (const flt of cat.filters) {
      if (flt.id === 'length' || flt.id === 'decade') continue;
      const o = optionFor(cat, flt.id, sel);
      if (o && o.q) optQs.push(o.q);
    }
    const text = sel.text.trim();
    if (text) return { q: [text, ...optQs].join(' '), fallback: optQs.length ? text : null };
    const q = [...optQs, cat.q].filter(Boolean).join(' ');
    return { q: q || cat.name.toLowerCase(), fallback: null };
  }

  function activeSources(cat, sel) {
    if (state.tab === 'sounds') return ['openverse'];
    if (state.tab === 'gifs') return ['giphy'];
    let list = sel.source === 'all' ? cat.sources.slice() : [sel.source];
    return list;
  }

  // ---------- searching ----------
  async function fetchFrom(src, cursor, query, cat, sel) {
    const license = sel.license;
    if (state.tab === 'sounds') {
      return Sources.openverseAudio(query, {
        page: cursor, license, category: cat.ovCategory || '', provider: sel.source
      });
    }
    if (src === 'openverse') return Sources.openverseImages(query, { page: cursor, license });
    if (src === 'wikimedia') {
      return Sources.wikimedia(query, {
        offset: cursor, license, filetype: cat.wikiFiletype || 'bitmap', size: state.config.wikiSize || 'large'
      });
    }
    if (src === 'giphy') {
      return Sources.giphy(query, {
        offset: cursor, rating: sel.rating || 'pg-13', key: state.config.giphyKey, format: state.config.gifFormat || 'gif'
      });
    }
    if (src === 'tmdb') {
      return Sources.tmdb({
        key: state.config.tmdbKey,
        type: sel.filters.type || 'movie',
        text: sel.text.trim(),
        genre: optionFor(cat, 'genre', sel),
        decade: optionFor(cat, 'decade', sel),
        image: sel.filters.image || 'poster',
        page: cursor
      });
    }
    return { items: [], next: null };
  }

  function passesClientFilters(item, cat, sel) {
    if (item.kind === 'sound') {
      const len = optionFor(cat, 'length', sel);
      if (len && item.duration != null && !(item.duration >= len.min && item.duration < len.max)) return false;
      if (len && item.duration == null) return false;
    }
    return true;
  }

  function setNotice(text, action) {
    const n = $('notice');
    n.innerHTML = '';
    if (!text) { n.hidden = true; return; }
    n.append(el('span', null, text));
    if (action) {
      const b = el('button', 'btn small-btn', action.label);
      b.addEventListener('click', action.run);
      n.append(b);
    }
    n.hidden = false;
  }

  function setLoadingText(t) { $('loadingText').textContent = t; }

  function updateLoadUi() {
    const ts = T();
    $('loading').hidden = !ts.loading;
    const hasMore = Object.values(ts.cursors).some((c) => c !== null && c !== undefined);
    $('loadMoreBtn').hidden = ts.loading || !hasMore || ts.count === 0;
  }

  function showEmpty(ts, message) {
    ts.container.innerHTML = '';
    const box = el('div', 'empty-state');
    box.append(el('div', 'empty-icon', state.tab === 'pictures' ? '🖼️' : '🎵'), el('div', null, message));
    ts.container.append(box);
  }

  async function runSearch(reset) {
    if (state.tab === 'questions') { renderDraft(); return; }
    if (state.tab === 'gifs' && currentCat().clipMaker) { if (reset) renderClipMaker(); return; }
    if (state.tab === 'gifs') T().container.className = 'grid';
    const tab = state.tab;
    const ts = state.tabs[tab];
    const cat = currentCat();
    const sel = ts.sel;
    const myId = ++ts.searchId;
    const notices = [];

    if (reset) {
      ts.container.innerHTML = '';
      ts.seen = new Set();
      ts.count = 0;
      ts.cursors = {};
      ts.queries = {};
      ts.searched = true;
      stopAudio();
      const { q, fallback } = buildQuery(cat, sel);
      let sources = activeSources(cat, sel);
      if (sources.includes('tmdb') && !String(state.config.tmdbKey || '').trim()) {
        sources = sources.filter((s) => s !== 'tmdb');
        notices.push('Movie posters and scenes come from TMDB — add your free key in Settings.');
      }
      if (sources.includes('giphy') && !String(state.config.giphyKey || '').trim()) {
        sources = [];
        notices.push('GIFs come from GIPHY — add your free key in Settings.');
      }
      for (const s of sources) {
        ts.cursors[s] = (s === 'wikimedia' || s === 'giphy') ? 0 : 1;
        ts.queries[s] = { q, fallback };
      }
    }

    ts.loading = true;
    setLoadingText('Searching…');
    updateLoadUi();

    let added = 0;
    let rounds = 0;
    const errors = [];

    while (rounds < 3) {
      rounds++;
      const live = Object.keys(ts.cursors).filter((s) => ts.cursors[s] !== null && ts.cursors[s] !== undefined);
      if (!live.length) break;

      const settled = await Promise.allSettled(live.map(async (s) => {
        const qinfo = ts.queries[s];
        let res = await fetchFrom(s, ts.cursors[s], qinfo.q, cat, sel);
        const firstPage = (s === 'wikimedia' || s === 'giphy') ? ts.cursors[s] === 0 : ts.cursors[s] === 1;
        if (!res.items.length && firstPage && qinfo.fallback) {
          qinfo.q = qinfo.fallback;
          qinfo.fallback = null;
          res = await fetchFrom(s, ts.cursors[s], qinfo.q, cat, sel);
        }
        return res;
      }));
      if (myId !== ts.searchId) return; // a newer search started

      const lists = [];
      settled.forEach((r, i) => {
        const s = live[i];
        if (r.status === 'fulfilled') {
          ts.cursors[s] = r.value.next;
          lists.push(r.value.items);
        } else {
          ts.cursors[s] = null;
          errors.push(`${SOURCE_NAMES[s] || s}: ${r.reason && r.reason.message ? r.reason.message : 'failed'}`);
        }
      });

      // Interleave so every source gets a turn near the top.
      const merged = [];
      const maxLen = Math.max(0, ...lists.map((l) => l.length));
      for (let i = 0; i < maxLen; i++) for (const l of lists) if (l[i]) merged.push(l[i]);

      const fresh = merged.filter((it) => !ts.seen.has(it.key) && passesClientFilters(it, cat, sel));
      fresh.forEach((it) => ts.seen.add(it.key));
      if (fresh.length) {
        if (ts.count === 0) ts.container.innerHTML = '';
        renderItems(ts, fresh);
        ts.count += fresh.length;
        added += fresh.length;
      }
      if (added >= 8) break;
    }

    ts.loading = false;
    if (errors.length) {
      notices.push(`Some sources had trouble — ${errors.join(' · ')}`);
      logProblem('WARN', 'Search problem', errors.join('\n'));
    }
    ts.notice = notices.join('  ');
    if (tab === state.tab) {
      setNotice(ts.notice, notices.some((n) => n.includes('Settings')) ? { label: 'Open Settings', run: openSettings } : null);
      updateLoadUi();
    }
    if (ts.count === 0) showEmpty(ts, 'Nothing found. Try another filter, a different source, or simpler search words.');
  }

  // ---------- rendering results ----------
  function renderItems(ts, items) {
    const frag = document.createDocumentFragment();
    for (const it of items) frag.append(it.kind === 'sound' ? soundRow(it) : pictureCard(it));
    ts.container.append(frag);
  }

  const itemIndex = new Map(); // key -> item

  function pictureCard(it) {
    itemIndex.set(it.key, it);
    const card = el('div', 'card' + (it.wide ? ' wide' : ''));
    card.dataset.key = it.key;
    if (state.tray.has(it.key)) card.classList.add('is-selected');

    const th = el('div', 'thumb');
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.alt = it.title;
    img.referrerPolicy = 'no-referrer';
    img.src = it.thumb;
    img.addEventListener('error', () => card.classList.add('is-broken'));
    th.append(img);

    const check = el('div', 'check', '✓');
    const zoom = el('button', 'zoom', '🔍');
    zoom.title = 'Preview';
    zoom.addEventListener('click', (e) => { e.stopPropagation(); openLightbox(it); });

    const meta = el('div', 'meta');
    meta.append(
      el('div', 'title', it.title),
      el('div', 'sub', [it.creator, it.sourceName].filter(Boolean).join(' · ')),
      el('span', 'lic' + (it.licenseCode === 'copyright' ? ' lic-warn' : ''), it.license)
    );

    card.append(th, check, zoom, meta);
    card.addEventListener('click', () => toggleTray(it));
    return card;
  }

  // Single shared audio player for previews.
  const player = new Audio();
  let playingKey = null;
  player.addEventListener('ended', () => setPlaying(null));
  player.addEventListener('error', () => {
    if (playingKey) toast('That sound could not be previewed. It may still download fine.');
    setPlaying(null);
  });

  function setPlaying(key) {
    playingKey = key;
    document.querySelectorAll('.play-btn').forEach((b) => {
      const on = b.dataset.key === key;
      b.textContent = on ? '❚❚' : '▶';
      b.classList.toggle('is-playing', on);
    });
  }

  function stopAudio() {
    player.pause();
    setPlaying(null);
  }

  function togglePlay(it) {
    if (playingKey === it.key) { stopAudio(); return; }
    player.src = it.preview;
    player.play().then(() => setPlaying(it.key)).catch(() => {
      toast('That sound could not be previewed. It may still download fine.');
      setPlaying(null);
    });
    setPlaying(it.key);
  }

  function soundRow(it) {
    itemIndex.set(it.key, it);
    const row = el('div', 'srow');
    row.dataset.key = it.key;
    if (state.tray.has(it.key)) row.classList.add('is-selected');

    const play = el('button', 'play-btn', '▶');
    play.dataset.key = it.key;
    play.title = 'Preview';
    play.addEventListener('click', (e) => { e.stopPropagation(); togglePlay(it); });

    const info = el('div', 'sinfo');
    info.append(
      el('div', 'title', it.title),
      el('div', 'sub', [it.creator, it.sourceName, (it.genres || []).join(', ')].filter(Boolean).join(' · '))
    );

    const dur = el('div', 'dur', fmtDuration(it.duration));
    const lic = el('span', 'lic', it.license);

    const src = el('button', 'link-btn', 'Source ↗');
    src.addEventListener('click', (e) => { e.stopPropagation(); if (it.landing) window.qp.openExternal(it.landing); });

    const add = el('button', 'btn add-btn', state.tray.has(it.key) ? '✓ Added' : '＋ Add');
    add.addEventListener('click', (e) => { e.stopPropagation(); toggleTray(it); });

    row.append(play, info, dur, lic, src, add);
    row.addEventListener('click', () => toggleTray(it));
    return row;
  }

  function syncSelected(key) {
    const sel = state.tray.has(key);
    document.querySelectorAll(`[data-key="${CSS.escape(key)}"]`).forEach((n) => {
      if (n.classList.contains('card') || n.classList.contains('srow')) {
        n.classList.toggle('is-selected', sel);
        const add = n.querySelector('.add-btn');
        if (add) add.textContent = sel ? '✓ Added' : '＋ Add';
      }
    });
    if (lightboxItem && lightboxItem.key === key) $('lightboxToggle').textContent = sel ? 'Remove' : 'Add';
  }

  // ---------- tray ----------
  function toggleTray(it) {
    if (state.saving) return;
    if (state.tray.has(it.key)) state.tray.delete(it.key);
    else state.tray.set(it.key, { ...it, status: '' });
    syncSelected(it.key);
    renderTray();
  }

  function renderTray() {
    const box = $('trayItems');
    box.innerHTML = '';
    $('trayCount').textContent = String(state.tray.size);
    $('saveBtn').disabled = state.tray.size === 0 || state.saving;
    $('saveBtn').textContent = state.saving ? 'Saving…' : `💾 Save${state.tray.size ? ' ' + state.tray.size : ''}`;

    if (!state.tray.size) {
      box.append(el('div', 'tray-empty muted', 'Click pictures, sounds, GIFs or question rounds to add them here.'));
      return;
    }
    for (const it of state.tray.values()) {
      const chip = el('div', 'tchip');
      chip.dataset.trayKey = it.key;
      if (it.status) chip.classList.add('st-' + it.status);
      if (it.error) chip.title = it.error;

      if (it.kind === 'round') {
        const st = QGen.styleById(it.style);
        chip.classList.add('is-round');
        chip.title = 'Click to edit this round';
        chip.append(el('div', 'tnote tround', st.icon));
        chip.addEventListener('click', (e) => { if (!e.target.closest('.tremove')) editRoundFromTray(it.key); });
        chip.append(el('div', 'tname', `${it.title} (${it.questions.length})`));
      } else if (VISUAL_KINDS.has(it.kind) && it.thumb) {
        const img = document.createElement('img');
        img.src = it.thumb;
        img.alt = '';
        img.referrerPolicy = 'no-referrer';
        chip.append(img);
      } else if (it.kind === 'clip') {
        chip.append(el('div', 'tnote tclip', '🎬'));
      } else {
        chip.append(el('div', 'tnote', '♪'));
      }
      if (it.kind !== 'round') chip.append(el('div', 'tname', it.title));
      const badge = el('div', 'tstatus', it.status === 'saving' ? '…' : it.status === 'done' ? '✓' : it.status === 'error' ? '!' : '');
      chip.append(badge);
      const x = el('button', 'tremove', '×');
      x.title = 'Remove';
      x.addEventListener('click', () => {
        if (state.saving) return;
        state.tray.delete(it.key);
        syncSelected(it.key);
        renderTray();
      });
      chip.append(x);
      box.append(chip);
    }
  }

  async function saveTray() {
    if (!state.tray.size || state.saving) return;
    if (!(await window.qp.checkFolder(state.folder))) {
      toast('The save folder is missing. Pick it again.');
      await pickFolder(false);
      if (!state.folder) return;
    }
    state.saving = true;
    for (const it of state.tray.values()) { it.status = 'queued'; it.error = ''; }
    renderTray();

    const plain = [...state.tray.values()].filter((it) => it.kind !== 'round');
    const rounds = [...state.tray.values()].filter((it) => it.kind === 'round');
    const pad = (i) => String(i + 1).padStart(2, '0');

    const toPayload = (it, key, fileBase) => ({
      key, kind: it.kind, url: it.url || '', localPath: it.localPath || '', title: it.title, fileBase: fileBase || it.fileBase || '',
      creator: it.creator, license: it.license, sourceName: it.sourceName, landing: it.landing, extHint: it.extHint || ''
    });
    const media = plain.map((it) => toPayload(it, it.key));
    for (const r of rounds) {
      if (r.style !== 'picture' && r.style !== 'sound') continue;
      r.questions.forEach((q, i) => {
        if (q.media) media.push(toPayload(q.media, `${r.key}::${i}`, `${r.title || 'Round'} ${pad(i)}`));
      });
    }

    const setChip = (key, status, error) => {
      const chip = document.querySelector(`[data-tray-key="${CSS.escape(key)}"]`);
      if (!chip) return;
      chip.className = 'tchip st-' + status + (chip.classList.contains('is-round') ? ' is-round' : '');
      chip.title = error || '';
      chip.querySelector('.tstatus').textContent = status === 'saving' ? '…' : status === 'done' ? '✓' : status === 'error' ? '!' : '';
    };
    rounds.forEach((r) => { r.status = 'saving'; setChip(r.key, 'saving'); });

    const off = window.qp.onSaveProgress(({ key, status, error }) => {
      const it = state.tray.get(key);
      if (!it) return;
      it.status = status;
      it.error = error || '';
      setChip(key, status, error);
    });

    let res = { ok: true, results: [] };
    let sheet = null;
    try {
      if (media.length) {
        res = await window.qp.saveItems({
          folder: state.folder,
          items: media,
          options: { writeCredits: state.config.writeCredits !== false, subfolders: !!state.config.subfolders }
        });
      }
      if (res && res.ok && rounds.length) {
        const byKey = new Map(res.results.map((r) => [r.key, r]));
        const sheetRounds = rounds.map((r) => ({
          ...r,
          questions: r.questions.map((q, i) => {
            const m = byKey.get(`${r.key}::${i}`);
            return m ? { ...q, fileName: m.ok ? m.file : 'download failed' } : q;
          })
        }));
        sheet = await window.qp.saveSheet({
          folder: state.folder,
          html: QGen.buildSheet(sheetRounds),
          name: `Host Sheet ${new Date().toISOString().slice(0, 10)}`
        });
      }
    } finally {
      off();
      state.saving = false;
    }

    if (!res || !res.ok) {
      for (const it of state.tray.values()) it.status = '';
      toast((res && res.error) || 'Saving failed.');
      logProblem('ERROR', 'Saving failed', (res && res.error) || '');
      renderTray();
      return;
    }

    const plainResults = res.results.filter((r) => !r.key.includes('::'));
    const roundMediaFails = res.results.filter((r) => r.key.includes('::') && !r.ok).length;
    const ok = plainResults.filter((r) => r.ok);
    const bad = plainResults.filter((r) => !r.ok);
    for (const r of ok) { state.tray.delete(r.key); syncSelected(r.key); }
    for (const r of bad) { const it = state.tray.get(r.key); if (it) { it.status = 'error'; it.error = r.error; } }

    let sheetMsg = '';
    if (rounds.length) {
      if (sheet && sheet.ok) {
        rounds.forEach((r) => state.tray.delete(r.key));
        sheetMsg = ` Host sheet saved as ${sheet.file}.`;
      } else {
        rounds.forEach((r) => { r.status = 'error'; r.error = (sheet && sheet.error) || 'Host sheet failed'; });
        sheetMsg = ` The host sheet failed${sheet && sheet.error ? ': ' + sheet.error : ''}.`;
        logProblem('ERROR', 'Host sheet failed', (sheet && sheet.error) || '');
      }
    }
    renderTray();

    const total = plainResults.length;
    let msg = total ? `Saved ${ok.length} of ${total} file${total === 1 ? '' : 's'}.` : 'Saved.';
    if (bad.length) {
      msg += ` ${bad.length} failed and are still in the tray (hover to see why).`;
      logProblem('WARN', `${bad.length} file(s) failed to save`, bad.map((b) => `${(state.tray.get(b.key) || {}).title || b.key}: ${b.error}`).join('\n'));
    }
    if (roundMediaFails) msg += ` ${roundMediaFails} round file${roundMediaFails === 1 ? '' : 's'} could not download.`;
    toast(msg + sheetMsg, { label: 'Open folder', run: () => window.qp.openFolder(state.folder) });
  }

  // ---------- questions ----------
  async function copyText(text, msg) {
    try {
      await window.qp.copyText(text);
      toast(msg);
    } catch {
      toast('Could not copy. Select the text and press Ctrl+C instead.');
    }
  }

  function defaultRoundTitle(st, o) {
    const pick = (fid) => {
      const f = st.filters.find((x) => x.id === fid);
      const opt = f && f.options.find((x) => x.id === o[fid]);
      return opt ? opt.name : '';
    };
    switch (st.id) {
      case 'trivia': return `${pick('category') || 'Mixed'} Trivia`;
      case 'feud': return `Family Feud${pick('category') ? ': ' + pick('category') : ''}`;
      case 'jeopardy': return 'Jeopardy Board';
      case 'blank': return `Fill in the Blank${pick('category') ? ': ' + pick('category') : ''}`;
      case 'picture': return 'Picture Round';
      case 'sound': return 'Sound Round';
      case 'custom': return ({ qa: 'My Questions', mc: 'My Multiple Choice', tf: 'My True or False', feud: 'My Family Feud', jeopardy: 'My Jeopardy Board' })[o.format] || 'My Questions';
      default: return st.name;
    }
  }

  async function generateRound() {
    const ts = state.tabs.questions;
    if (ts.loading) return;
    const st = QGen.styleById(ts.sel.cat);
    const o = { ...ts.sel.filters };
    let questions = null;

    let style = st.id;
    if (st.id === 'custom') {
      const made = QGen.custom(o);
      style = made.style;
      questions = made.questions;
    } else if (st.id === 'picture' || st.id === 'sound') {
      const items = [...state.tray.values()].filter((i) => (st.id === 'picture' ? VISUAL_KINDS.has(i.kind) : i.kind === 'sound'));
      if (!items.length) {
        toast(`Add some ${st.id === 'picture' ? 'pictures, GIFs or clips' : 'sounds'} to the tray first, then come back and press Generate.`);
        return;
      }
      questions = QGen.mediaRound(items, o.prompt, st.id === 'picture' ? 'Picture' : 'Sound');
    } else {
      ts.loading = true;
      setLoadingText(st.id === 'jeopardy' ? 'Building board…' : 'Generating…');
      updateLoadUi();
      try {
        if (st.id === 'trivia') questions = await QGen.trivia(o);
        else if (st.id === 'feud') questions = QGen.feud(o);
        else if (st.id === 'jeopardy') questions = await QGen.jeopardy(o, setLoadingText);
        else if (st.id === 'blank') questions = QGen.blank(o);
      } catch (e) {
        toast(e.message || 'Could not generate questions.');
        logProblem('WARN', `Generating ${st.name} failed: ${e.message || e}`, e && e.stack);
      } finally {
        ts.loading = false;
        updateLoadUi();
      }
      if (!questions) return;
      if (!questions.length) { toast('No questions matched. Try other options.'); return; }
    }

    ts.draft = {
      key: 'round-' + QGen.uid(),
      kind: 'round',
      style,
      title: (ts.sel.text || '').trim() || defaultRoundTitle(st, o),
      questions
    };
    renderDraft();
    $('results').scrollTop = 0;
  }

  function autoRows(ta) {
    ta.rows = Math.max(1, Math.min(6, Math.ceil(ta.value.length / 90)));
  }

  function textInput(value, cls, onInput, placeholder) {
    const i = document.createElement('input');
    i.type = 'text';
    i.className = cls || 'qinput';
    i.value = value ?? '';
    if (placeholder) i.placeholder = placeholder;
    i.addEventListener('input', () => onInput(i.value));
    return i;
  }

  function questionCard(d, q, idx) {
    const card = el('div', 'qcard');
    const head = el('div', 'qhead');
    if (d.style === 'jeopardy') head.append(el('span', 'qnum jv', `$${q.value}`));
    else head.append(el('span', 'qnum', String(idx + 1)));
    if (q.category && d.style !== 'jeopardy') head.append(el('span', 'qtag', q.category + (q.difficulty ? ` · ${q.difficulty}` : '')));
    const cp = el('button', 'qcopy', '📋');
    cp.title = 'Copy this question and answer';
    cp.addEventListener('click', () => copyText(QGen.questionText(d.style, q, idx, true), 'Question copied.'));
    head.append(cp);
    const del = el('button', 'qdel', '×');
    del.title = 'Remove question';
    del.addEventListener('click', () => { d.questions.splice(idx, 1); renderDraft(); });
    head.append(del);
    card.append(head);

    const body = el('div', 'qbody');
    if (d.style === 'picture' && q.media && !q.media.thumb) {
      body.append(el('div', 'qthumb qclip', '🎬'));
    } else if (d.style === 'picture' && q.media) {
      const img = document.createElement('img');
      img.className = 'qthumb';
      img.src = q.media.thumb;
      img.referrerPolicy = 'no-referrer';
      img.alt = '';
      body.append(img);
    }
    if (d.style === 'sound' && q.media) {
      const play = el('button', 'play-btn', '▶');
      play.dataset.key = q.media.key;
      play.addEventListener('click', () => togglePlay(q.media));
      body.append(play);
    }

    const main = el('div', 'qmain');
    const ta = document.createElement('textarea');
    ta.className = 'qtext';
    ta.value = q.q;
    ta.placeholder = d.style === 'jeopardy' ? 'Type the clue…' : d.style === 'feud' ? 'Type the survey question…' : 'Type the question…';
    autoRows(ta);
    ta.addEventListener('input', () => { q.q = ta.value; autoRows(ta); });
    main.append(ta);

    if (d.style === 'trivia') {
      const ch = el('div', 'choices');
      const name = 'c-' + q.id;
      const isCorrect = (ci) => (q.correctIdx != null ? ci === q.correctIdx : q.choices[ci] === q.answer);
      q.choices.forEach((c, ci) => {
        const row = el('label', 'choice' + (isCorrect(ci) ? ' is-correct' : ''));
        const r = document.createElement('input');
        r.type = 'radio';
        r.name = name;
        r.checked = isCorrect(ci);
        r.title = 'Mark as the correct answer';
        r.addEventListener('change', () => { q.correctIdx = ci; q.answer = q.choices[ci]; renderDraft(); });
        row.append(r);
        if (q.type === 'tf') row.append(el('span', null, c));
        else {
          row.append(textInput(c, 'qinput', (v) => {
            const wasAnswer = isCorrect(ci);
            q.choices[ci] = v;
            if (wasAnswer) q.answer = v;
          }, `Choice ${'ABCD'[ci] || ci + 1}`));
        }
        ch.append(row);
      });
      main.append(ch);
    } else if (d.style === 'feud') {
      const tbl = el('div', 'feud-rows');
      q.answers.forEach((a, ai) => {
        const row = el('div', 'feud-row');
        row.append(el('span', 'fnum', String(ai + 1)));
        row.append(textInput(a.text, 'qinput', (v) => { a.text = v; }, 'Answer'));
        const pts = document.createElement('input');
        pts.type = 'number';
        pts.min = '0';
        pts.max = '100';
        pts.className = 'qpts';
        pts.value = a.pts;
        pts.addEventListener('input', () => { a.pts = Number(pts.value) || 0; updateTotal(); });
        row.append(pts);
        const x = el('button', 'qdel small', '×');
        x.title = 'Remove answer';
        x.addEventListener('click', () => { q.answers.splice(ai, 1); renderDraft(); });
        row.append(x);
        tbl.append(row);
      });
      const foot = el('div', 'feud-foot');
      const total = el('span', 'muted small');
      const updateTotal = () => { total.textContent = `${q.answers.length} answers · ${q.answers.reduce((s, a) => s + (Number(a.pts) || 0), 0)} points total`; };
      updateTotal();
      const addA = el('button', 'btn small-btn', '＋ Answer');
      addA.disabled = q.answers.length >= 10;
      addA.addEventListener('click', () => { q.answers.push({ text: '', pts: 2 }); renderDraft(); });
      const reroll = el('button', 'btn small-btn', '🎲 Re-roll points');
      reroll.addEventListener('click', () => {
        const pts = QGen.randomPoints(q.answers.length);
        q.answers.forEach((a, i) => { a.pts = pts[i]; });
        renderDraft();
      });
      foot.append(total, addA, reroll);
      main.append(tbl, foot);
    } else if (d.style === 'jeopardy') {
      const row = el('div', 'arow');
      row.append(el('span', 'alabel', 'Response: What is'));
      row.append(textInput(q.answer, 'qinput', (v) => { q.answer = v; }));
      main.append(row);
    } else {
      const row = el('div', 'arow');
      row.append(el('span', 'alabel', 'Answer'));
      row.append(textInput(q.answer, 'qinput', (v) => { q.answer = v; }));
      main.append(row);
    }

    body.append(main);
    card.append(body);
    return card;
  }

  function renderDraft() {
    const ts = state.tabs.questions;
    if (!ts) return;
    const c = ts.container;
    c.innerHTML = '';
    const st = QGen.styleById(ts.sel.cat);
    if (state.tab === 'questions') setNotice(st.hint);
    const d = ts.draft;

    if (!d) {
      const box = el('div', 'empty-state');
      box.append(el('div', 'empty-icon', st.icon), el('div', null, 'Pick a style and options above, then press Generate.'));
      c.append(box);
      return;
    }

    const dst = QGen.styleById(d.style);
    const head = el('div', 'draft-head');
    head.append(el('span', 'draft-icon', dst.icon));
    head.append(textInput(d.title, 'draft-title', (v) => { d.title = v; }, 'Round name'));
    head.append(el('span', 'muted', `${d.questions.length} ${d.style === 'jeopardy' ? 'clues' : 'questions'}`));
    if (d.style !== 'jeopardy') {
      const sh = el('button', 'btn', '🔀 Shuffle');
      sh.addEventListener('click', () => { d.questions = QGen.shuffle(d.questions); renderDraft(); });
      head.append(sh);
    }
    const copyAll = el('button', 'btn', '📋 Copy');
    copyAll.title = 'Copy every question with answers';
    copyAll.addEventListener('click', () => copyText(QGen.roundText(d, true), 'Round copied with answers.'));
    const copyPlayers = el('button', 'btn', '📋 No answers');
    copyPlayers.title = 'Copy the questions without answers';
    copyPlayers.addEventListener('click', () => copyText(QGen.roundText(d, false), 'Round copied without answers.'));
    head.append(copyAll, copyPlayers);
    const discard = el('button', 'btn', 'Discard');
    discard.addEventListener('click', () => { ts.draft = null; renderDraft(); });
    const add = el('button', 'btn primary', '＋ Add round to tray');
    add.addEventListener('click', addDraftToTray);
    head.append(discard, add);
    c.append(head);

    if (d.style === 'jeopardy') {
      const cats = [];
      for (const q of d.questions) if (!cats.includes(q.category)) cats.push(q.category);
      for (const cat of cats) {
        const group = el('div', 'jgroup');
        const gh = el('div', 'jhead');
        gh.append(el('span', 'alabel', 'Category'));
        gh.append(textInput(cat, 'qinput jcat', (v) => {
          d.questions.forEach((q) => { if (q.category === cat || q._catRef === cat) { q.category = v; q._catRef = cat; } });
        }));
        group.append(gh);
        d.questions.forEach((q, i) => { if (q.category === cat) group.append(questionCard(d, q, i)); });
        const addClue = el('button', 'btn add-q', '＋ Add clue');
        addClue.addEventListener('click', () => {
          const vals = d.questions.filter((q) => q.category === cat).map((q) => Number(q.value) || 0);
          const value = (vals.length ? Math.max(...vals) : 0) + 200;
          const lastIdx = d.questions.map((q) => q.category).lastIndexOf(cat);
          d.questions.splice(lastIdx + 1, 0, { id: QGen.uid(), category: cat, value, q: '', answer: '' });
          renderDraft();
        });
        group.append(addClue);
        c.append(group);
      }
      const addCat = el('button', 'btn add-q', '＋ Add category');
      addCat.addEventListener('click', () => {
        d.questions.push(...QGen.emptyJeopardyCategory(`Category ${cats.length + 1}`));
        renderDraft();
      });
      c.append(addCat);
    } else {
      const list = el('div', 'qlist');
      d.questions.forEach((q, i) => list.append(questionCard(d, q, i)));
      c.append(list);
      if (d.style !== 'picture' && d.style !== 'sound') {
        const adds = el('div', 'add-row');
        const addOne = (label, kind) => {
          const b = el('button', 'btn add-q', label);
          b.addEventListener('click', () => {
            d.questions.push(QGen.emptyQuestion(d.style, kind));
            renderDraft();
            const last = c.querySelector('.qlist .qcard:last-child .qtext');
            if (last) { last.focus(); last.scrollIntoView({ block: 'center' }); }
          });
          adds.append(b);
        };
        if (d.style === 'trivia') { addOne('＋ Multiple choice question', 'mc'); addOne('＋ True or false question', 'tf'); }
        else if (d.style === 'feud') addOne('＋ Add survey question');
        else addOne('＋ Add question');
        c.append(adds);
      }
    }
  }

  function addDraftToTray() {
    const ts = state.tabs.questions;
    const d = ts.draft;
    if (!d) return;
    if (!d.questions.length) { toast('This round has no questions.'); return; }
    d.questions.forEach((q) => { delete q._catRef; });
    if (d.style === 'picture' || d.style === 'sound') {
      for (const q of d.questions) {
        if (q.media && state.tray.has(q.media.key)) { state.tray.delete(q.media.key); syncSelected(q.media.key); }
      }
    }
    state.tray.set(d.key, { ...d, status: '', error: '' });
    ts.draft = null;
    renderDraft();
    renderTray();
    toast(`"${d.title}" added to the tray. Press Save to make the host sheet.`);
  }

  function editRoundFromTray(key) {
    if (state.saving) return;
    const r = state.tray.get(key);
    if (!r) return;
    const ts = state.tabs.questions;
    let moved = false;
    if (ts.draft && ts.draft.questions.length) {
      state.tray.set(ts.draft.key, { ...ts.draft, status: '', error: '' });
      moved = true;
    }
    state.tray.delete(key);
    ts.draft = { ...r, status: '', error: '' };
    renderTray();
    if (state.tab !== 'questions') switchTab('questions');
    else renderDraft();
    if (moved) toast('Your previous draft was moved to the tray.');
  }


  // ---------- lightbox ----------
  let lightboxItem = null;
  function openLightbox(it) {
    lightboxItem = it;
    $('lightboxImg').src = it.preview || it.thumb;
    $('lightboxTitle').textContent = it.title;
    $('lightboxMeta').textContent = [it.creator, it.sourceName, it.license].filter(Boolean).join(' · ');
    $('lightboxToggle').textContent = state.tray.has(it.key) ? 'Remove' : 'Add';
    $('lightbox').hidden = false;
  }
  function closeLightbox() {
    $('lightbox').hidden = true;
    $('lightboxImg').removeAttribute('src');
    lightboxItem = null;
  }

  // ---------- settings ----------
  function openSettings() {
    const c = state.config;
    $('tmdbKey').value = c.tmdbKey || '';
    $('tmdbKey').type = 'password';
    $('tmdbShow').textContent = 'Show';
    $('wikiSize').value = c.wikiSize || 'large';
    $('giphyKey').value = c.giphyKey || '';
    $('giphyKey').type = 'password';
    $('giphyShow').textContent = 'Show';
    $('gifFormat').value = c.gifFormat || 'gif';
    $('writeCredits').checked = c.writeCredits !== false;
    $('subfolders').checked = !!c.subfolders;
    $('autoUpdate').checked = c.autoUpdate !== false;
    $('updateStatus').textContent = '';
    window.qp.appInfo().then((info) => {
      $('settingsWhere').textContent = info.settingsTravel
        ? 'Portable mode: settings are saved next to the app, so they go with it to other PCs.'
        : info.portable
          ? "Portable mode, but this folder can't be written to, so settings are saved on this PC."
          : 'Settings are saved in your Windows user folder.';
    }).catch(() => {});
    $('settings').hidden = false;
  }

  async function saveSettings() {
    const before = state.config.tmdbKey || '';
    const beforeGif = `${state.config.giphyKey || ''}|${state.config.gifFormat || 'gif'}`;
    state.config = await window.qp.setConfig({
      tmdbKey: $('tmdbKey').value.trim(),
      giphyKey: $('giphyKey').value.trim(),
      gifFormat: $('gifFormat').value,
      wikiSize: $('wikiSize').value,
      writeCredits: $('writeCredits').checked,
      subfolders: $('subfolders').checked,
      autoUpdate: $('autoUpdate').checked
    });
    $('settings').hidden = true;
    toast('Settings saved.');
    if (before !== (state.config.tmdbKey || '') && state.tab === 'pictures' && currentCat().sources.includes('tmdb')) {
      runSearch(true);
    }
    if (beforeGif !== `${state.config.giphyKey || ''}|${state.config.gifFormat || 'gif'}` && state.tabs.gifs) {
      state.tabs.gifs.searched = false;
      if (state.tab === 'gifs') runSearch(true);
    }
  }

  // ---------- folder ----------
  function setFolder(p) {
    state.folder = p;
    $('folderChipText').textContent = shortPath(p);
    $('folderChip').title = `Saving to ${p} — click to change`;
    window.qp.setConfig({ lastFolder: p }).then((c) => { state.config = c; });
  }

  async function pickFolder(fromStart) {
    const p = await window.qp.chooseFolder();
    if (!p) return;
    if (!(await window.qp.checkFolder(p))) {
      const msg = "Can't save to that folder. Pick another one.";
      if (fromStart) { $('folderError').textContent = msg; $('folderError').hidden = false; }
      else toast(msg);
      return;
    }
    setFolder(p);
    if (fromStart) enterMain();
  }

  function enterMain() {
    $('folderScreen').hidden = true;
    $('mainScreen').hidden = false;
    if (!state.tabs.pictures) {
      state.tabs.pictures = makeTabState('pictures');
      state.tabs.sounds = makeTabState('sounds');
      state.tabs.gifs = makeTabState('gifs');
      state.tabs.questions = makeTabState('questions');
      buildFilterBar();
      runSearch(true);
    }
  }

  function switchTab(tab) {
    if (tab === state.tab) return;
    stopAudio();
    state.tab = tab;
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === tab));
    for (const [k, ts] of Object.entries(state.tabs)) ts.container.hidden = k !== tab;
    buildFilterBar();
    const ts = T();
    setNotice(ts.notice, ts.notice.includes('Settings') ? { label: 'Open Settings', run: openSettings } : null);
    if (tab === 'questions') { renderDraft(); updateLoadUi(); }
    else if (!ts.searched) runSearch(true);
    else updateLoadUi();
    $('results').scrollTop = 0;
  }

  // ---------- clip maker ----------
  function parseTime(v) {
    const str = String(v || '').trim();
    if (!str) return NaN;
    const parts = str.split(':').map((x) => x.trim());
    if (parts.some((x) => x === '' || isNaN(Number(x)))) return NaN;
    return parts.reduce((acc, x) => acc * 60 + Number(x), 0);
  }
  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = (sec % 60).toFixed(1).padStart(4, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
  }
  function fmtSize(bytes) {
    if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + ' MB';
    return Math.max(1, Math.round(bytes / 1024)) + ' KB';
  }

  function clipState() {
    const ts = state.tabs.gifs;
    if (!ts.clip) {
      ts.clip = { path: '', url: '', name: '', start: 0, end: 5, duration: 0, made: [], busy: false, videoEl: null, available: null };
    }
    return ts.clip;
  }

  function clipVideoEl(cs) {
    if (cs.videoEl) return cs.videoEl;
    const v = document.createElement('video');
    v.className = 'clip-video';
    v.controls = true;
    v.preload = 'metadata';
    v.addEventListener('loadedmetadata', () => {
      cs.duration = v.duration || 0;
      if (cs.end > cs.duration || cs.end <= cs.start) cs.end = Math.min(cs.duration, cs.start + 5);
      updateClipFields();
      const err = document.querySelector('.clip-preview-error');
      if (err) err.hidden = true;
    });
    v.addEventListener('error', () => {
      const err = document.querySelector('.clip-preview-error');
      if (err) err.hidden = false;
    });
    v.addEventListener('timeupdate', () => {
      if (cs.stopAt != null && v.currentTime >= cs.stopAt) { v.pause(); cs.stopAt = null; }
      const cur = document.querySelector('.clip-current');
      if (cur) cur.textContent = `Now: ${fmtTime(v.currentTime)}`;
    });
    cs.videoEl = v;
    return v;
  }

  function updateClipFields() {
    const cs = clipState();
    const s = document.getElementById('clipStart');
    const e = document.getElementById('clipEnd');
    const len = document.getElementById('clipLen');
    if (s && document.activeElement !== s) s.value = fmtTime(cs.start);
    if (e && document.activeElement !== e) e.value = fmtTime(cs.end);
    if (len) {
      const d = cs.end - cs.start;
      len.textContent = d > 0 ? `Length: ${d.toFixed(1)} s` : 'End must be after start';
      len.classList.toggle('bad', !(d > 0));
    }
  }

  function clipCard(item) {
    const card = el('div', 'card clipcard');
    card.dataset.key = item.key;
    if (state.tray.has(item.key)) card.classList.add('is-selected');
    const th = el('div', 'thumb');
    if (item.format === 'gif') {
      const img = document.createElement('img');
      img.src = item.fileUrl;
      img.alt = item.title;
      th.append(img);
    } else {
      const v = document.createElement('video');
      v.src = item.fileUrl;
      v.muted = true;
      v.loop = true;
      v.autoplay = true;
      v.playsInline = true;
      th.append(v);
    }
    const meta = el('div', 'meta');
    meta.append(
      el('div', 'title', item.title),
      el('div', 'sub', `${item.format.toUpperCase()} · ${item.lengthText} · ${fmtSize(item.size)}`),
      el('span', 'lic', 'Your clip')
    );
    card.append(th, el('div', 'check', '✓'), meta);
    card.addEventListener('click', () => toggleTray(item));
    return card;
  }

  async function renderClipMaker() {
    const ts = state.tabs.gifs;
    const cs = clipState();
    const c = ts.container;
    c.className = 'clipwrap';
    c.innerHTML = '';
    $('loadMoreBtn').hidden = true;
    if (cs.available === null) {
      try { cs.available = await window.qp.clipAvailable(); } catch { cs.available = false; }
      if (state.tab !== 'gifs' || !currentCat().clipMaker) return;
    }
    setNotice(cs.available
      ? 'Pick a video you have, set the start and end, then press Make clip. Clips are added to the tray automatically.'
      : "The clip maker needs FFmpeg, which comes with the installed app. It isn't available in this copy.");

    const panel = el('div', 'clip-panel');
    const top = el('div', 'clip-top');
    const choose = el('button', 'btn', cs.path ? '📂 Choose a different video…' : '📂 Choose a video…');
    choose.addEventListener('click', async () => {
      const v = await window.qp.chooseVideo();
      if (!v) return;
      cs.path = v.path;
      cs.url = v.url;
      cs.name = v.name;
      cs.start = 0;
      cs.end = 5;
      cs.duration = 0;
      const vid = clipVideoEl(cs);
      vid.src = v.url;
      renderClipMaker();
    });
    top.append(choose, el('span', 'clip-file', cs.name || 'No video chosen'));
    panel.append(top);

    if (cs.path) {
      const vid = clipVideoEl(cs);
      const vwrap = el('div', 'clip-vwrap');
      vwrap.append(vid);
      const perr = el('div', 'clip-preview-error', "This video can't be previewed here, but you can still type the start and end times and make the clip.");
      perr.hidden = true;
      vwrap.append(perr);
      panel.append(vwrap);

      const times = el('div', 'clip-times');
      const timeBox = (id, label, prop) => {
        const box = el('div', 'clip-time');
        box.append(el('span', 'alabel', label));
        const inp = document.createElement('input');
        inp.id = id;
        inp.className = 'qinput';
        inp.placeholder = 'm:ss.s';
        inp.value = fmtTime(cs[prop]);
        inp.addEventListener('change', () => {
          const t = parseTime(inp.value);
          if (!isNaN(t)) cs[prop] = Math.max(0, t);
          updateClipFields();
        });
        const set = el('button', 'btn small-btn', '⏱ Use current time');
        set.type = 'button';
        set.addEventListener('click', () => { cs[prop] = vid.currentTime || 0; updateClipFields(); });
        const go = el('button', 'btn small-btn', 'Go to');
        go.type = 'button';
        go.addEventListener('click', () => { vid.currentTime = cs[prop]; });
        box.append(inp, set, go);
        return box;
      };
      times.append(timeBox('clipStart', 'Start', 'start'), timeBox('clipEnd', 'End', 'end'));
      const info = el('div', 'clip-info');
      const playSel = el('button', 'btn small-btn', '▶ Play selection');
      playSel.type = 'button';
      playSel.addEventListener('click', () => {
        if (!(cs.end > cs.start)) return;
        vid.currentTime = cs.start;
        cs.stopAt = cs.end;
        vid.play().catch(() => {});
      });
      info.append(el('span', 'clip-len', ''), playSel, el('span', 'muted small clip-current', 'Now: 0:00.0'));
      info.querySelector('.clip-len').id = 'clipLen';
      times.append(info);
      panel.append(times);

      const prog = el('div', 'clip-progress');
      prog.id = 'clipProgress';
      prog.hidden = !cs.busy;
      const bar = el('div', 'update-progress');
      const fill = el('div', 'clip-fill');
      fill.id = 'clipFill';
      bar.append(fill);
      const cancel = el('button', 'btn small-btn', 'Cancel');
      cancel.type = 'button';
      cancel.addEventListener('click', () => window.qp.cancelClip());
      prog.append(el('span', null, 'Making clip…'), bar, cancel);
      panel.append(prog);
    }
    c.append(panel);

    if (cs.made.length) {
      c.append(el('div', 'clip-made-title', 'Your clips. Click one to add it to or remove it from the tray.'));
      const grid = el('div', 'grid');
      cs.made.forEach((m) => grid.append(clipCard(m)));
      c.append(grid);
    }
    updateClipFields();
  }

  async function makeClip() {
    const cs = clipState();
    if (cs.busy) return;
    if (!cs.available) { toast("The clip maker isn't available in this copy of the app."); return; }
    if (!cs.path) { toast('Choose a video first.'); return; }
    const s = document.getElementById('clipStart');
    const e = document.getElementById('clipEnd');
    if (s) { const t = parseTime(s.value); if (!isNaN(t)) cs.start = t; }
    if (e) { const t = parseTime(e.value); if (!isNaN(t)) cs.end = t; }
    if (!(cs.end > cs.start)) { toast('The end time has to be after the start time.'); updateClipFields(); return; }

    const f = state.tabs.gifs.sel.filters;
    const name = (state.tabs.gifs.sel.text || '').trim() || `${cs.name.replace(/\.[^.]+$/, '')} ${fmtTime(cs.start).replace(/:/g, '.')}`;
    cs.busy = true;
    if (cs.videoEl) cs.videoEl.pause();
    const prog = document.getElementById('clipProgress');
    if (prog) prog.hidden = false;
    const off = window.qp.onClipProgress(({ pct }) => {
      const fill = document.getElementById('clipFill');
      if (fill) fill.style.width = pct + '%';
    });
    let res;
    try {
      res = await window.qp.makeClip({
        input: cs.path, start: cs.start, end: cs.end,
        format: f.format, width: f.size, fps: f.fps, sound: f.sound
      });
    } catch (err) {
      res = { ok: false, error: err.message || 'Making the clip failed.' };
    } finally {
      off();
      cs.busy = false;
    }
    const p2 = document.getElementById('clipProgress');
    if (p2) p2.hidden = true;
    const fill = document.getElementById('clipFill');
    if (fill) fill.style.width = '0%';

    if (!res || !res.ok) {
      toast((res && res.error) || 'Making the clip failed.');
      if (!res || res.error !== 'Cancelled.') logProblem('WARN', 'Clip maker failed', `${(res && res.error) || ''}\nFile: ${cs.name}\nFormat: ${f.format}, width ${f.size}, ${f.fps} fps`);
      return;
    }
    const item = {
      key: 'clip-' + QGen.uid(),
      kind: 'clip',
      format: res.format,
      title: name,
      fileBase: name,
      creator: 'You',
      license: 'Your own clip',
      licenseCode: 'own',
      sourceName: `Your video (${cs.name}, ${fmtTime(cs.start)} to ${fmtTime(cs.end)})`,
      landing: '',
      localPath: res.path,
      fileUrl: res.url,
      thumb: res.format === 'gif' ? res.url : '',
      size: res.size,
      lengthText: `${(cs.end - cs.start).toFixed(1)} s`,
      extHint: '.' + res.format
    };
    cs.made.unshift(item);
    state.tray.set(item.key, { ...item, status: '' });
    renderTray();
    state.tabs.gifs.sel.text = '';
    $('searchText').value = '';
    if (state.tab === 'gifs' && currentCat().clipMaker) renderClipMaker();
    toast(`Clip made (${fmtSize(res.size)}) and added to the tray.`);
  }

  // ---------- bug reports & error log ----------
  function bugData() {
    return { description: $('bugDesc').value, steps: $('bugSteps').value };
  }

  async function updateBugPreview() {
    try {
      const r = await window.qp.previewBug(bugData());
      $('bugPreview').textContent = `Title: ${r.title}\n\n${r.body}`;
      $('bugSend').textContent = r.canOpen ? 'Open on GitHub' : 'Copy report';
    } catch { /* ignore */ }
  }

  function openBugModal() {
    $('bugModal').hidden = false;
    updateBugPreview();
    setTimeout(() => $('bugDesc').focus(), 50);
  }

  async function sendBug() {
    if (!$('bugDesc').value.trim()) {
      toast('Add a short description of what happened first.');
      $('bugDesc').focus();
      return;
    }
    let r;
    try { r = await window.qp.openBug(bugData()); } catch { r = { ok: false }; }
    if (r.ok) {
      $('bugModal').hidden = true;
      $('bugDesc').value = '';
      $('bugSteps').value = '';
      toast('Bug report opened in your browser. Check it and press Submit new issue.');
    } else if (r.copied) {
      $('bugModal').hidden = true;
      toast("This copy of the app isn't linked to a GitHub repo, so the report was copied. Paste it wherever you track bugs.");
    } else {
      toast('Could not open the bug report.');
    }
  }

  async function openLogModal() {
    $('settings').hidden = true;
    $('logText').textContent = 'Loading…';
    $('logModal').hidden = false;
    try {
      const text = await window.qp.readLog(300);
      $('logText').textContent = text || 'The log is empty. No problems have been recorded.';
      $('logText').scrollTop = $('logText').scrollHeight;
    } catch {
      $('logText').textContent = 'Could not read the log.';
    }
  }

  // ---------- updates ----------
  function showUpdateBar(info) {
    $('updateText').textContent = `✨ Quiz Parts Pro v${info.latest} is available (you have v${info.current}).`;
    $('updateNowBtn').hidden = !info.hasAsset;
    $('updatePageBtn').hidden = info.hasAsset;
    $('updateLaterBtn').hidden = false;
    document.querySelector('.update-progress').hidden = true;
    $('updateBar').hidden = false;
  }

  async function checkForUpdates(manual) {
    if (manual) $('updateStatus').textContent = 'Checking…';
    let info;
    try { info = await window.qp.checkUpdate(); } catch { info = { ok: false, error: 'Update check failed.' }; }
    if (!info.ok) {
      if (manual) $('updateStatus').textContent = info.error || 'Update check failed.';
      return;
    }
    if (info.available) {
      if (manual) $('updateStatus').textContent = `v${info.latest} is available.`;
      showUpdateBar(info);
    } else if (manual) {
      $('updateStatus').textContent = `You're up to date (v${info.current}).`;
    }
  }

  async function installUpdate() {
    if (state.saving) { toast('Wait for the current save to finish first.'); return; }
    const bar = document.querySelector('.update-progress');
    $('updateNowBtn').hidden = true;
    $('updateLaterBtn').hidden = true;
    $('updateText').textContent = 'Downloading update…';
    bar.hidden = false;
    $('updateFill').style.width = '0%';
    const off = window.qp.onUpdateProgress(({ pct }) => {
      if (pct >= 0) {
        $('updateFill').style.width = pct + '%';
        $('updateText').textContent = `Downloading update… ${pct}%`;
      }
    });
    let res;
    try { res = await window.qp.installUpdate(); } finally { off(); }
    if (res && res.ok) {
      $('updateText').textContent = 'Installing. Quiz Parts Pro will reopen in a moment…';
      bar.hidden = true;
      return;
    }
    bar.hidden = true;
    $('updateText').textContent = (res && res.error) || 'The update failed.';
    logProblem('WARN', 'Update failed', (res && res.error) || '');
    $('updateNowBtn').textContent = 'Try again';
    $('updateNowBtn').hidden = false;
    $('updatePageBtn').hidden = false;
    $('updateLaterBtn').hidden = false;
  }

  // ---------- wiring ----------
  async function init() {
    state.config = await window.qp.getConfig();
    $('versionText').textContent = `Quiz Parts Pro v${await window.qp.version()}`;

    const last = state.config.lastFolder;
    if (last && (await window.qp.checkFolder(last))) {
      $('lastFolderPath').textContent = last;
      $('lastFolderBox').hidden = false;
    }

    $('useLastBtn').addEventListener('click', () => { setFolder(last); enterMain(); });
    $('chooseFolderBtn').addEventListener('click', () => pickFolder(true));
    $('folderChip').addEventListener('click', () => pickFolder(false));

    document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));

    $('searchForm').addEventListener('submit', (e) => {
      e.preventDefault();
      T().sel.text = $('searchText').value;
      if (state.tab === 'questions') generateRound();
      else if (state.tab === 'gifs' && currentCat().clipMaker) makeClip();
      else runSearch(true);
    });
    $('searchText').addEventListener('search', () => {
      // Fires when the little "x" clears the box.
      if (state.tab === 'questions' || (state.tab === 'gifs' && currentCat().clipMaker)) { T().sel.text = ''; return; }
      if (!$('searchText').value && T().sel.text) { T().sel.text = ''; runSearch(true); }
    });

    $('loadMoreBtn').addEventListener('click', () => runSearch(false));
    $('results').addEventListener('scroll', () => {
      const r = $('results');
      const ts = T();
      if (!ts || ts.loading) return;
      if (r.scrollTop + r.clientHeight > r.scrollHeight - 300 && !$('loadMoreBtn').hidden) runSearch(false);
    });

    $('clearTrayBtn').addEventListener('click', () => {
      if (state.saving) return;
      const keys = [...state.tray.keys()];
      state.tray.clear();
      keys.forEach(syncSelected);
      renderTray();
    });
    $('saveBtn').addEventListener('click', saveTray);

    $('lightboxClose').addEventListener('click', closeLightbox);
    $('lightbox').addEventListener('click', (e) => { if (e.target === $('lightbox')) closeLightbox(); });
    $('lightboxToggle').addEventListener('click', () => { if (lightboxItem) toggleTray(lightboxItem); });
    $('lightboxSource').addEventListener('click', () => { if (lightboxItem && lightboxItem.landing) window.qp.openExternal(lightboxItem.landing); });

    $('settingsBtn').addEventListener('click', openSettings);
    $('settingsCancel').addEventListener('click', () => { $('settings').hidden = true; });
    $('settingsSave').addEventListener('click', saveSettings);
    $('tmdbShow').addEventListener('click', () => {
      const i = $('tmdbKey');
      i.type = i.type === 'password' ? 'text' : 'password';
      $('tmdbShow').textContent = i.type === 'password' ? 'Show' : 'Hide';
    });
    $('tmdbLink').addEventListener('click', (e) => { e.preventDefault(); window.qp.openExternal('https://www.themoviedb.org/settings/api'); });
    $('giphyShow').addEventListener('click', () => {
      const i = $('giphyKey');
      i.type = i.type === 'password' ? 'text' : 'password';
      $('giphyShow').textContent = i.type === 'password' ? 'Show' : 'Hide';
    });
    $('giphyLink').addEventListener('click', (e) => { e.preventDefault(); window.qp.openExternal('https://developers.giphy.com/dashboard/'); });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!$('lightbox').hidden) closeLightbox();
      else if (!$('bugModal').hidden) $('bugModal').hidden = true;
      else if (!$('logModal').hidden) $('logModal').hidden = true;
      else if (!$('settings').hidden) $('settings').hidden = true;
    });

    $('updateNowBtn').addEventListener('click', installUpdate);
    $('updatePageBtn').addEventListener('click', () => window.qp.openUpdatePage());
    $('updateLaterBtn').addEventListener('click', () => { $('updateBar').hidden = true; });
    $('checkUpdateBtn').addEventListener('click', () => checkForUpdates(true));

    $('bugBtn').addEventListener('click', openBugModal);
    $('reportBugBtn').addEventListener('click', () => { $('settings').hidden = true; openBugModal(); });
    $('bugCancel').addEventListener('click', () => { $('bugModal').hidden = true; });
    $('bugSend').addEventListener('click', sendBug);
    $('bugCopy').addEventListener('click', async () => {
      const r = await window.qp.previewBug(bugData());
      copyText(`${r.title}\n\n${r.body}`, 'Bug report copied.');
    });
    let bugTimer = null;
    const refreshBug = () => { clearTimeout(bugTimer); bugTimer = setTimeout(updateBugPreview, 300); };
    $('bugDesc').addEventListener('input', refreshBug);
    $('bugSteps').addEventListener('input', refreshBug);
    $('viewLogBtn').addEventListener('click', openLogModal);
    $('openLogBtn').addEventListener('click', () => window.qp.openLogFolder());
    $('logOpenFolder').addEventListener('click', () => window.qp.openLogFolder());
    $('clearLogBtn').addEventListener('click', async () => { await window.qp.clearLog(); toast('Error log cleared.'); });
    $('logClose').addEventListener('click', () => { $('logModal').hidden = true; });
    $('logCopy').addEventListener('click', () => copyText($('logText').textContent, 'Log copied.'));

    renderTray();
    if (state.config.autoUpdate !== false) setTimeout(() => checkForUpdates(false), 2500);
  }

  init();
})();
