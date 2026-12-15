// Quiz Parts Pro — search adapters for Openverse, Wikimedia Commons and TMDB.
// Every adapter returns { items, next } where next is a cursor for "Load more" (or null).

(function () {
  const stripHtml = (s) => {
    if (!s) return '';
    // DOMParser doesn't load images or run anything, unlike innerHTML.
    const doc = new DOMParser().parseFromString(String(s), 'text/html');
    return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
  };

  async function getJson(url, headers) {
    const r = await window.qp.fetchJson(url, headers);
    if (!r.ok) throw new Error(r.error || `Request failed (${r.status})`);
    return r.data;
  }

  const licenseLabel = (lic, ver) => {
    if (!lic) return 'Unknown';
    const l = String(lic).toLowerCase();
    if (l === 'cc0') return 'CC0 (public domain)';
    if (l === 'pdm') return 'Public domain';
    return `CC ${l.toUpperCase()}${ver ? ' ' + ver : ''}`;
  };

  const extFromName = (s) => {
    const m = String(s || '').match(/\.([a-z0-9]{2,5})(?:$|\?)/i);
    return m ? '.' + m[1].toLowerCase() : '';
  };

  // ---------------- Openverse ----------------
  function ovLicenseParams(p, license) {
    if (license === 'commercial') p.set('license_type', 'commercial');
    if (license === 'pd') p.set('license', 'cc0,pdm');
  }

  async function openverseImages(query, { page = 1, license = 'any' } = {}) {
    const p = new URLSearchParams({ q: query, page: String(page), page_size: '20', mature: 'false' });
    ovLicenseParams(p, license);
    const data = await getJson(`https://api.openverse.org/v1/images/?${p}`);
    const items = (data.results || []).filter((r) => r.url).map((r) => ({
      key: `ov-img-${r.id}`,
      kind: 'picture',
      title: r.title || 'Untitled',
      creator: r.creator || '',
      license: licenseLabel(r.license, r.license_version),
      licenseCode: r.license || '',
      sourceName: `Openverse / ${r.source || r.provider || 'web'}`,
      sourceId: 'openverse',
      landing: r.foreign_landing_url || '',
      thumb: r.thumbnail || r.url,
      preview: r.url,
      url: r.url,
      extHint: r.filetype ? '.' + r.filetype : extFromName(r.url),
      width: r.width, height: r.height
    }));
    const more = page < (data.page_count || 0);
    return { items, next: more ? page + 1 : null };
  }

  async function openverseAudio(query, { page = 1, license = 'any', category = '', provider = 'all' } = {}) {
    const p = new URLSearchParams({ q: query, page: String(page), page_size: '20', mature: 'false' });
    ovLicenseParams(p, license);
    if (category) p.set('category', category);
    if (provider && provider !== 'all') p.set('source', provider);
    const data = await getJson(`https://api.openverse.org/v1/audio/?${p}`);
    const items = (data.results || []).filter((r) => r.url).map((r) => ({
      key: `ov-aud-${r.id}`,
      kind: 'sound',
      title: r.title || 'Untitled',
      creator: r.creator || '',
      license: licenseLabel(r.license, r.license_version),
      licenseCode: r.license || '',
      sourceName: `Openverse / ${r.source || r.provider || 'web'}`,
      sourceId: 'openverse',
      landing: r.foreign_landing_url || '',
      thumb: r.thumbnail || '',
      preview: r.url,
      url: r.url,
      duration: typeof r.duration === 'number' ? r.duration : null,
      genres: Array.isArray(r.genres) ? r.genres.slice(0, 3) : [],
      extHint: r.filetype ? '.' + r.filetype : extFromName(r.url)
    }));
    const more = page < (data.page_count || 0);
    return { items, next: more ? page + 1 : null };
  }

  // ---------------- Wikimedia Commons ----------------
  function wikiLicenseOk(lic, license) {
    const l = String(lic || '').toLowerCase();
    if (license === 'pd') return /public domain|cc0|pd\b|pd-/.test(l);
    if (license === 'commercial') return !/\bnc\b|non-?commercial/.test(l) && !!l;
    return true;
  }

  async function wikimedia(query, { offset = 0, license = 'any', filetype = 'bitmap', size = 'large' } = {}) {
    const p = new URLSearchParams({
      action: 'query', format: 'json', formatversion: '2',
      generator: 'search', gsrnamespace: '6', gsrlimit: '24', gsroffset: String(offset),
      gsrsearch: `${query} filetype:${filetype}`,
      prop: 'imageinfo', iiprop: 'url|mime|extmetadata', iiurlwidth: '1280',
      iiextmetadatafilter: 'Artist|LicenseShortName|ObjectName'
    });
    const data = await getJson(`https://commons.wikimedia.org/w/api.php?${p}`);
    const pages = ((data.query && data.query.pages) || []).slice().sort((a, b) => (a.index || 0) - (b.index || 0));
    const items = [];
    for (const pg of pages) {
      const ii = pg.imageinfo && pg.imageinfo[0];
      if (!ii || !/^image\//.test(ii.mime || '')) continue;
      const meta = ii.extmetadata || {};
      const lic = meta.LicenseShortName ? meta.LicenseShortName.value : '';
      if (!wikiLicenseOk(lic, license)) continue;
      const rawTitle = String(pg.title || '').replace(/^File:/, '').replace(/\.[a-z0-9]+$/i, '');
      const objName = meta.ObjectName ? stripHtml(meta.ObjectName.value) : '';
      const big = ii.thumburl || ii.url;
      const thumb = ii.thumburl && /\/1280px-/.test(ii.thumburl) ? ii.thumburl.replace('/1280px-', '/330px-') : big;
      items.push({
        key: `wm-${pg.pageid}`,
        kind: 'picture',
        title: objName || rawTitle,
        creator: meta.Artist ? stripHtml(meta.Artist.value).slice(0, 120) : '',
        license: lic || 'See source page',
        licenseCode: lic,
        sourceName: 'Wikimedia Commons',
        sourceId: 'wikimedia',
        landing: ii.descriptionurl || '',
        thumb,
        preview: big,
        url: size === 'original' ? ii.url : big,
        extHint: extFromName(size === 'original' ? ii.url : big),
        width: ii.width, height: ii.height
      });
    }
    const next = data.continue && data.continue.gsroffset != null ? data.continue.gsroffset : null;
    return { items, next };
  }

  // ---------------- TMDB ----------------
  function tmdbAuth(key, params) {
    const k = String(key || '').trim();
    if (!k) throw new Error('Add your free TMDB key in Settings to search movies and TV.');
    if (k.startsWith('eyJ')) return { Authorization: `Bearer ${k}` };
    params.set('api_key', k);
    return {};
  }

  // opts: { key, type: 'movie'|'tv', text, genre: {movie, tv}|null, decade: {from,to}|null, image: 'poster'|'backdrop', page }
  async function tmdb(opts) {
    const type = opts.type === 'tv' ? 'tv' : 'movie';
    const page = opts.page || 1;
    const p = new URLSearchParams({ include_adult: 'false', language: 'en-US', page: String(page) });
    const headers = tmdbAuth(opts.key, p);
    const genreId = opts.genre ? opts.genre[type] : null;
    const dateField = type === 'movie' ? 'primary_release_date' : 'first_air_date';

    let url;
    if (opts.text) {
      p.set('query', opts.text);
      url = `https://api.themoviedb.org/3/search/${type}?${p}`;
    } else {
      p.set('sort_by', 'popularity.desc');
      p.set('vote_count.gte', '150');
      if (genreId) p.set('with_genres', String(genreId));
      if (opts.decade) {
        p.set(`${dateField}.gte`, `${opts.decade.from}-01-01`);
        p.set(`${dateField}.lte`, `${opts.decade.to}-12-31`);
      }
      url = `https://api.themoviedb.org/3/discover/${type}?${p}`;
    }

    const data = await getJson(url, headers);
    const useBackdrop = opts.image === 'backdrop';
    let results = data.results || [];
    // When searching by text, apply the other filters on our side.
    if (opts.text) {
      if (genreId) results = results.filter((r) => (r.genre_ids || []).includes(genreId));
      if (opts.decade) {
        results = results.filter((r) => {
          const y = parseInt(String(r.release_date || r.first_air_date || '').slice(0, 4), 10);
          return y >= opts.decade.from && y <= opts.decade.to;
        });
      }
    }
    const items = [];
    for (const r of results) {
      const imgPath = useBackdrop ? r.backdrop_path : r.poster_path;
      if (!imgPath) continue;
      const name = r.title || r.name || 'Untitled';
      const year = String(r.release_date || r.first_air_date || '').slice(0, 4);
      items.push({
        key: `tmdb-${type}-${r.id}-${useBackdrop ? 'b' : 'p'}`,
        kind: 'picture',
        title: year ? `${name} (${year})` : name,
        fileBase: `${name}${year ? ' ' + year : ''} ${useBackdrop ? 'scene' : 'poster'}`,
        creator: 'Studio / rights holder',
        license: 'Copyrighted (personal use)',
        licenseCode: 'copyright',
        sourceName: 'TMDB',
        sourceId: 'tmdb',
        landing: `https://www.themoviedb.org/${type}/${r.id}`,
        thumb: `https://image.tmdb.org/t/p/${useBackdrop ? 'w300' : 'w342'}${imgPath}`,
        preview: `https://image.tmdb.org/t/p/${useBackdrop ? 'w1280' : 'w780'}${imgPath}`,
        url: `https://image.tmdb.org/t/p/original${imgPath}`,
        extHint: extFromName(imgPath) || '.jpg',
        wide: useBackdrop
      });
    }
    const more = page < Math.min(data.total_pages || 0, 500);
    return { items, next: more ? page + 1 : null };
  }

  // ---------------- GIPHY ----------------
  const cleanGifTitle = (t) => String(t || '').replace(/\s+GIF(\s+by\s+.*)?$/i, '').replace(/\s+Sticker(\s+by\s+.*)?$/i, '').trim();

  async function giphy(query, { offset = 0, rating = 'pg-13', key = '', format = 'gif' } = {}) {
    const k = String(key || '').trim();
    if (!k) throw new Error('Add your free GIPHY key in Settings to search GIFs.');
    const p = new URLSearchParams({ api_key: k, q: query, limit: '30', offset: String(offset), rating, lang: 'en' });
    const r = await window.qp.fetchJson(`https://api.giphy.com/v1/gifs/search?${p}`);
    if (r.status === 429) throw new Error("GIPHY's free limit of 100 searches an hour has been reached. Try again a bit later.");
    if (r.status === 401 || r.status === 403) throw new Error("GIPHY didn't accept your key. Check it in Settings.");
    if (!r.ok || !r.data) throw new Error(r.error || 'GIPHY did not answer.');
    const data = r.data;
    const items = [];
    for (const r of data.data || []) {
      const im = r.images || {};
      const orig = im.original || {};
      if (!orig.url) continue;
      const fw = im.fixed_width || {};
      const thumb = fw.webp || fw.url || (im.downsized && im.downsized.url) || orig.url;
      const mp4 = orig.mp4 || (im.original_mp4 && im.original_mp4.mp4) || '';
      const useMp4 = format === 'mp4' && mp4;
      const title = cleanGifTitle(r.title) || 'GIF';
      items.push({
        key: `giphy-${r.id}`,
        kind: 'gif',
        title,
        creator: (r.user && r.user.display_name) || r.username || '',
        license: 'GIPHY clip (copyrighted)',
        licenseCode: 'copyright',
        sourceName: 'GIPHY',
        sourceId: 'giphy',
        landing: r.url || '',
        thumb,
        preview: orig.url,
        url: useMp4 ? mp4 : orig.url,
        extHint: useMp4 ? '.mp4' : '.gif',
        width: Number(orig.width) || 0,
        height: Number(orig.height) || 0
      });
    }
    const pg = data.pagination || {};
    const nextOffset = (Number(pg.offset) || offset) + (Number(pg.count) || 0);
    const cap = Math.min(Number(pg.total_count) || 0, 499);
    return { items, next: pg.count && nextOffset < cap ? nextOffset : null };
  }

  window.Sources = { openverseImages, openverseAudio, wikimedia, tmdb, giphy };
})();
