// Quiz Parts Pro — renderer app logic.
(function () {
  const { PICTURES, SOUNDS, LICENSES, SOURCE_NAMES, SOUND_PROVIDERS } = window.CATALOG;
  const $ = (id) => document.getElementById(id);

  const CATS = { pictures: PICTURES, sounds: SOUNDS, questions: QGen.STYLES };

  const state = {
    folder: '',
    config: {},
    tab: 'pictures',
    tabs: {},
    tray: new Map(),
    saving: false
  };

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
    const cat = CATS[tab][0];
    const container = el('div', tab === 'pictures' ? 'grid' : tab === 'sounds' ? 'list' : 'qwrap');
    container.hidden = tab !== state.tab;
    $('results').append(container);
    return {
      sel: { cat: cat.id, filters: defaultFilters(cat), source: 'all', license: 'any', text: '' },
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
        ts.sel = { cat: id, filters: defaultFilters(next), source: 'all', license: ts.sel.license, text: '' };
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

    $('searchBtn').textContent = isQ ? '✨ Generate' : 'Search';
    if (isQ) {
      $('searchText').placeholder = 'Round name (optional)';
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
      for (const s of sources) {
        ts.cursors[s] = s === 'wikimedia' ? 0 : 1;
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
        const firstPage = s === 'wikimedia' ? ts.cursors[s] === 0 : ts.cursors[s] === 1;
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
    if (errors.length) notices.push(`Some sources had trouble — ${errors.join(' · ')}`);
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
      box.append(el('div', 'tray-empty muted', 'Click pictures, sounds or question rounds to add them here.'));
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
      } else if (it.kind === 'picture') {
        const img = document.createElement('img');
        img.src = it.thumb;
        img.alt = '';
        img.referrerPolicy = 'no-referrer';
        chip.append(img);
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
      key, kind: it.kind, url: it.url, title: it.title, fileBase: fileBase || it.fileBase || '',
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
      }
    }
    renderTray();

    const total = plainResults.length;
    let msg = total ? `Saved ${ok.length} of ${total} file${total === 1 ? '' : 's'}.` : 'Saved.';
    if (bad.length) msg += ` ${bad.length} failed and are still in the tray (hover to see why).`;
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
      default: return st.name;
    }
  }

  async function generateRound() {
    const ts = state.tabs.questions;
    if (ts.loading) return;
    const st = QGen.styleById(ts.sel.cat);
    const o = { ...ts.sel.filters };
    let questions = null;

    if (st.id === 'picture' || st.id === 'sound') {
      const kind = st.id === 'picture' ? 'picture' : 'sound';
      const items = [...state.tray.values()].filter((i) => i.kind === kind);
      if (!items.length) {
        toast(`Add some ${kind === 'picture' ? 'pictures' : 'sounds'} to the tray first, then come back and press Generate.`);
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
      style: st.id,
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
    if (d.style === 'picture' && q.media) {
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
    autoRows(ta);
    ta.addEventListener('input', () => { q.q = ta.value; autoRows(ta); });
    main.append(ta);

    if (d.style === 'trivia') {
      const ch = el('div', 'choices');
      const name = 'c-' + q.id;
      q.choices.forEach((c, ci) => {
        const row = el('label', 'choice' + (c === q.answer ? ' is-correct' : ''));
        const r = document.createElement('input');
        r.type = 'radio';
        r.name = name;
        r.checked = c === q.answer;
        r.title = 'Mark as the correct answer';
        r.addEventListener('change', () => { q.answer = q.choices[ci]; renderDraft(); });
        row.append(r);
        if (q.type === 'tf') row.append(el('span', null, c));
        else {
          row.append(textInput(c, 'qinput', (v) => {
            const wasAnswer = q.choices[ci] === q.answer;
            q.choices[ci] = v;
            if (wasAnswer) q.answer = v;
          }));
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
        c.append(group);
      }
    } else {
      const list = el('div', 'qlist');
      d.questions.forEach((q, i) => list.append(questionCard(d, q, i)));
      c.append(list);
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
    state.config = await window.qp.setConfig({
      tmdbKey: $('tmdbKey').value.trim(),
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
      else runSearch(true);
    });
    $('searchText').addEventListener('search', () => {
      // Fires when the little "x" clears the box.
      if (state.tab === 'questions') { T().sel.text = ''; return; }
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

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!$('lightbox').hidden) closeLightbox();
      else if (!$('settings').hidden) $('settings').hidden = true;
    });

    $('updateNowBtn').addEventListener('click', installUpdate);
    $('updatePageBtn').addEventListener('click', () => window.qp.openUpdatePage());
    $('updateLaterBtn').addEventListener('click', () => { $('updateBar').hidden = true; });
    $('checkUpdateBtn').addEventListener('click', () => checkForUpdates(true));

    renderTray();
    if (state.config.autoUpdate !== false) setTimeout(() => checkForUpdates(false), 2500);
  }

  init();
})();
