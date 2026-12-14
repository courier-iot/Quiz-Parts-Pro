// Quiz Parts Pro — main process
const { app, BrowserWindow, ipcMain, dialog, shell, net, Menu, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const { spawn } = require('child_process');
const pkg = require('./package.json');

// Filled in by the GitHub Actions build (owner/repo). Empty when running from source.
const UPDATE_REPO = typeof pkg.updateRepo === 'string' ? pkg.updateRepo.trim() : '';

const UA = `QuizPartsPro/${app.getVersion()} (Windows desktop app; trivia media finder)`;
const API_HOSTS = new Set(['api.openverse.org', 'commons.wikimedia.org', 'api.themoviedb.org', 'opentdb.com']);
const MAX_DOWNLOAD_BYTES = 250 * 1024 * 1024;

let win = null;

// ---------- config ----------
// The installed app keeps settings in AppData. The portable exe keeps them in a file
// next to itself, so they travel with it, unless that folder can't be written to.
const DEFAULT_CONFIG = {
  lastFolder: '',
  tmdbKey: '',
  wikiSize: 'large',      // 'large' (1280px) or 'original'
  writeCredits: true,
  subfolders: false,
  autoUpdate: true
};
const appDataConfig = () => path.join(app.getPath('userData'), 'config.json');
let portableChecked = false;
let portableFile = null;

function portableConfigPath() {
  if (portableChecked) return portableFile;
  portableChecked = true;
  const dir = process.env.PORTABLE_EXECUTABLE_DIR;
  if (!dir) return null;
  // Really try writing: on Windows, access() can say yes for folders like Program Files.
  const probe = path.join(dir, `.qpp-write-test-${process.pid}`);
  try {
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    portableFile = path.join(dir, 'Quiz Parts Pro settings.json');
  } catch {
    portableFile = null;
  }
  return portableFile;
}

function readConfig() {
  const pf = portableConfigPath();
  const tryRead = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };
  // A new portable copy starts from this PC's settings if it has no file of its own yet.
  const data = (pf && tryRead(pf)) || tryRead(appDataConfig()) || {};
  return { ...DEFAULT_CONFIG, ...data };
}

function writeConfig(cfg) {
  const json = JSON.stringify(cfg, null, 2);
  const pf = portableConfigPath();
  if (pf) {
    try { fs.writeFileSync(pf, json); return; }
    catch { portableFile = null; } // folder became read-only; fall back to AppData
  }
  fs.mkdirSync(path.dirname(appDataConfig()), { recursive: true });
  fs.writeFileSync(appDataConfig(), json);
}

// ---------- window ----------
function createWindow() {
  win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 680,
    backgroundColor: '#0b0f1a',
    title: 'Quiz Parts Pro',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());

  // Right-click menu for text boxes and selected text.
  win.webContents.on('context-menu', (_e, params) => {
    const items = [];
    if (params.isEditable) {
      items.push(
        { role: 'cut', enabled: params.editFlags.canCut },
        { role: 'copy', enabled: params.editFlags.canCopy },
        { role: 'paste', enabled: params.editFlags.canPaste },
        { type: 'separator' },
        { role: 'selectAll' }
      );
    } else if (params.selectionText && params.selectionText.trim()) {
      items.push({ role: 'copy' }, { type: 'separator' }, { role: 'selectAll' });
    }
    if (items.length) Menu.buildFromTemplate(items).popup({ window: win });
  });
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

// ---------- helpers ----------
function sanitizeName(name) {
  let s = String(name || 'untitled')
    .replace(/[\u0000-\u001f<>:"/\\|?*]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/g, '');
  if (!s) s = 'untitled';
  if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(s)) s = '_' + s;
  return s.slice(0, 90).trim();
}

const MIME_EXT = {
  'image/jpeg': '.jpg', 'image/jpg': '.jpg', 'image/png': '.png', 'image/gif': '.gif',
  'image/webp': '.webp', 'image/svg+xml': '.svg', 'image/tiff': '.tif', 'image/bmp': '.bmp',
  'audio/mpeg': '.mp3', 'audio/mp3': '.mp3', 'audio/ogg': '.ogg', 'audio/wav': '.wav',
  'audio/x-wav': '.wav', 'audio/wave': '.wav', 'audio/flac': '.flac', 'audio/x-flac': '.flac',
  'audio/mp4': '.m4a', 'audio/aac': '.aac', 'audio/webm': '.webm', 'application/ogg': '.ogg'
};
const KNOWN_EXT = /\.(jpe?g|png|gif|webp|svg|tiff?|bmp|mp3|ogg|oga|wav|flac|m4a|aac|webm|opus)$/i;

function pickExt(url, contentType, hint) {
  const ct = String(contentType || '').split(';')[0].trim().toLowerCase();
  if (MIME_EXT[ct]) return MIME_EXT[ct];
  try {
    const p = decodeURIComponent(new URL(url).pathname);
    const m = p.match(KNOWN_EXT);
    if (m) return m[0].toLowerCase().replace('.jpeg', '.jpg');
  } catch { /* ignore */ }
  if (hint) return hint.startsWith('.') ? hint : '.' + hint;
  return '.bin';
}

async function uniquePath(dir, base, ext) {
  let candidate = path.join(dir, base + ext);
  let n = 2;
  while (true) {
    try { await fsp.access(candidate); }
    catch { return candidate; }
    candidate = path.join(dir, `${base}-${n}${ext}`);
    n++;
  }
}

async function isWritableDir(p) {
  try {
    const st = await fsp.stat(p);
    if (!st.isDirectory()) return false;
    await fsp.access(p, fs.constants.W_OK);
    return true;
  } catch { return false; }
}

// ---------- IPC ----------
ipcMain.handle('app:version', () => app.getVersion());
ipcMain.handle('clipboard:write', (_e, text) => { clipboard.writeText(String(text ?? '')); return true; });
ipcMain.handle('app:info', () => {
  const pf = portableConfigPath();
  return {
    version: app.getVersion(),
    portable: !!process.env.PORTABLE_EXECUTABLE_DIR,
    settingsTravel: !!pf,
    settingsFile: pf || appDataConfig()
  };
});

ipcMain.handle('config:get', () => readConfig());
ipcMain.handle('config:set', (_e, partial) => {
  const cfg = { ...readConfig(), ...(partial || {}) };
  writeConfig(cfg);
  return cfg;
});

ipcMain.handle('folder:choose', async () => {
  const res = await dialog.showOpenDialog(win, {
    title: 'Choose where to save your quiz parts',
    properties: ['openDirectory', 'createDirectory', 'promptToCreate']
  });
  if (res.canceled || !res.filePaths.length) return null;
  return res.filePaths[0];
});

ipcMain.handle('folder:check', async (_e, p) => (p ? isWritableDir(p) : false));

ipcMain.handle('folder:open', async (_e, p) => {
  if (p) await shell.openPath(p);
});

ipcMain.handle('link:open', async (_e, url) => {
  if (/^https?:\/\//i.test(String(url))) await shell.openExternal(url);
});

// JSON API requests go through the main process so we can set a proper
// User-Agent (Wikimedia asks for one) and avoid CORS issues.
ipcMain.handle('http:json', async (_e, { url, headers }) => {
  let u;
  try { u = new URL(url); } catch { return { ok: false, status: 0, error: 'Bad URL' }; }
  if (u.protocol !== 'https:' || !API_HOSTS.has(u.hostname)) {
    return { ok: false, status: 0, error: 'Host not allowed' };
  }
  try {
    const res = await net.fetch(u.toString(), {
      headers: { 'User-Agent': UA, Accept: 'application/json', ...(headers || {}) }
    });
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch { /* not json */ }
    return { ok: res.ok, status: res.status, data, error: res.ok ? null : (data && (data.status_message || data.detail || data.error)) || `HTTP ${res.status}` };
  } catch (err) {
    return { ok: false, status: 0, error: err.message || String(err) };
  }
});

// Download every tray item into the chosen folder.
ipcMain.handle('save:items', async (e, { folder, items, options }) => {
  const opts = { writeCredits: true, subfolders: false, ...(options || {}) };
  if (!(await isWritableDir(folder))) {
    return { ok: false, error: 'The save folder is missing or not writable.', results: [] };
  }
  const results = [];
  const credits = [];
  const send = (payload) => { if (!e.sender.isDestroyed()) e.sender.send('save:progress', payload); };

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    send({ key: it.key, status: 'saving' });
    try {
      const u = new URL(it.url);
      if (!/^https?:$/.test(u.protocol)) throw new Error('Unsupported link');

      let dir = folder;
      if (opts.subfolders) {
        dir = path.join(folder, it.kind === 'sound' ? 'Sounds' : 'Pictures');
        await fsp.mkdir(dir, { recursive: true });
      }

      const res = await net.fetch(u.toString(), { headers: { 'User-Agent': UA } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const len = Number(res.headers.get('content-length') || 0);
      if (len && len > MAX_DOWNLOAD_BYTES) throw new Error('File is too large');
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > MAX_DOWNLOAD_BYTES) throw new Error('File is too large');
      if (buf.length === 0) throw new Error('Empty file');

      const ext = pickExt(res.url || it.url, res.headers.get('content-type'), it.extHint);
      const target = await uniquePath(dir, sanitizeName(it.fileBase || it.title), ext);
      await fsp.writeFile(target, buf);

      const rel = path.relative(folder, target);
      results.push({ key: it.key, ok: true, file: rel });
      credits.push(
        `${rel}\n  Title: ${it.title || 'Untitled'}\n  By: ${it.creator || 'Unknown'}\n  License: ${it.license || 'Unknown'}\n  Source: ${it.sourceName || ''}${it.landing ? ' - ' + it.landing : ''}\n`
      );
      send({ key: it.key, status: 'done', file: rel });
    } catch (err) {
      const msg = err.message || String(err);
      results.push({ key: it.key, ok: false, error: msg });
      send({ key: it.key, status: 'error', error: msg });
    }
  }

  if (opts.writeCredits && credits.length) {
    const stamp = new Date().toLocaleString();
    const block = `==== Saved ${stamp} ====\n\n${credits.join('\n')}\n`;
    try {
      const creditsFile = path.join(folder, 'Quiz Parts Pro credits.txt');
      let header = '';
      try { await fsp.access(creditsFile); }
      catch {
        header = 'Quiz Parts Pro - where each file came from and its license.\n' +
          'Creative Commons "BY" licenses ask you to credit the creator if you show the file publicly.\n' +
          'Movie and TV images from TMDB are copyrighted by their owners.\n\n';
      }
      await fsp.appendFile(creditsFile, header + block, 'utf8');
    } catch { /* credits are best-effort */ }
  }

  return { ok: true, results };
});

// Turn the host sheet HTML into a PDF in the save folder.
ipcMain.handle('save:sheet', async (_e, { folder, html, name }) => {
  if (!(await isWritableDir(folder))) return { ok: false, error: 'The save folder is missing or not writable.' };
  const tmp = path.join(app.getPath('temp'), `qpp-sheet-${Date.now()}.html`);
  let w = null;
  try {
    await fsp.writeFile(tmp, html, 'utf8');
    w = new BrowserWindow({
      show: false,
      webPreferences: { sandbox: true, javascript: false, contextIsolation: true, nodeIntegration: false }
    });
    await w.loadFile(tmp);
    const pdf = await w.webContents.printToPDF({
      printBackground: true,
      pageSize: 'Letter',
      margins: { top: 0.5, bottom: 0.5, left: 0.6, right: 0.6 }
    });
    const target = await uniquePath(folder, sanitizeName(name || 'Host Sheet'), '.pdf');
    await fsp.writeFile(target, pdf);
    return { ok: true, file: path.relative(folder, target) };
  } catch (err) {
    return { ok: false, error: err.message || String(err) };
  } finally {
    if (w && !w.isDestroyed()) w.destroy();
    fsp.unlink(tmp).catch(() => {});
  }
});

// ---------- self-update (GitHub releases) ----------
function cmpVersion(a, b) {
  const pa = String(a).replace(/^v/i, '').split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  const pb = String(b).replace(/^v/i, '').split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

let lastUpdate = null;
let installing = false;

ipcMain.handle('update:check', async () => {
  const current = app.getVersion();
  if (!UPDATE_REPO || !/^[\w.-]+\/[\w.-]+$/.test(UPDATE_REPO)) {
    return { ok: false, current, error: 'Update checks only work in builds made by GitHub Actions.' };
  }
  try {
    const res = await net.fetch(`https://api.github.com/repos/${UPDATE_REPO}/releases/latest`, {
      headers: { 'User-Agent': UA, Accept: 'application/vnd.github+json' }
    });
    if (res.status === 404) return { ok: true, available: false, current, latest: current };
    if (!res.ok) return { ok: false, current, error: `GitHub answered ${res.status}. Try again later.` };
    const rel = await res.json();
    const latest = String(rel.tag_name || '').replace(/^v/i, '');
    const portable = !!process.env.PORTABLE_EXECUTABLE_FILE;
    const pattern = portable ? /portable.*\.exe$/i : /setup.*\.exe$/i;
    const asset = (rel.assets || []).find((a) => pattern.test(a.name));
    const available = !!latest && cmpVersion(latest, current) > 0;
    lastUpdate = {
      available,
      latest,
      portable,
      page: rel.html_url || `https://github.com/${UPDATE_REPO}/releases/latest`,
      assetUrl: asset ? asset.browser_download_url : '',
      assetName: asset ? asset.name : '',
      size: asset ? asset.size : 0
    };
    return { ok: true, current, latest, available, portable, hasAsset: !!asset, page: lastUpdate.page };
  } catch (err) {
    return { ok: false, current, error: 'Could not reach GitHub. Check your internet connection.' };
  }
});

ipcMain.handle('update:page', async () => {
  const url = (lastUpdate && lastUpdate.page) || (UPDATE_REPO ? `https://github.com/${UPDATE_REPO}/releases/latest` : '');
  if (url) await shell.openExternal(url);
});

async function downloadWithProgress(url, dest, total, sender) {
  const res = await net.fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok || !res.body) throw new Error(`Download failed (HTTP ${res.status}).`);
  const size = Number(res.headers.get('content-length')) || total || 0;
  const reader = res.body.getReader();
  const fh = await fsp.open(dest, 'w');
  let got = 0;
  let lastPct = -1;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      await fh.write(Buffer.from(value));
      got += value.length;
      const pct = size ? Math.floor((got / size) * 100) : -1;
      if (pct !== lastPct && !sender.isDestroyed()) { lastPct = pct; sender.send('update:progress', { pct }); }
    }
  } finally {
    await fh.close();
  }
  if (size && got < size) throw new Error('The download was cut off. Try again.');
}

ipcMain.handle('update:install', async (e) => {
  const u = lastUpdate;
  if (installing) return { ok: false, error: 'Already updating.' };
  if (!u || !u.available) return { ok: false, error: 'No update is waiting. Check for updates first.' };
  if (!u.assetUrl) return { ok: false, error: 'This release has no file for your version of the app.', page: u.page };
  let host = '';
  try { host = new URL(u.assetUrl).hostname; } catch { /* ignore */ }
  if (host !== 'github.com') return { ok: false, error: 'Unexpected download location.', page: u.page };

  installing = true;
  try {
    if (u.portable) {
      // Download next to the portable exe, then a small script swaps it in after we close.
      const target = process.env.PORTABLE_EXECUTABLE_FILE;
      const fresh = target + '.new';
      try {
        await downloadWithProgress(u.assetUrl, fresh, u.size, e.sender);
      } catch (err) {
        await fsp.unlink(fresh).catch(() => {});
        throw new Error(/EACCES|EPERM/.test(String(err && err.code)) || /EACCES|EPERM/.test(String(err && err.message))
          ? "Can't write next to the app. Move it to a folder you own, or download the update from the release page."
          : (err.message || String(err)));
      }
      const script = path.join(os.tmpdir(), `qpp-update-${Date.now()}.cmd`);
      const q = (p) => p.replace(/%/g, '%%');
      await fsp.writeFile(script, [
        '@echo off',
        'set tries=0',
        ':retry',
        'ping -n 2 127.0.0.1 >nul',
        `move /y "${q(fresh)}" "${q(target)}" >nul 2>&1`,
        'if errorlevel 1 (',
        '  set /a tries+=1',
        '  if %tries% lss 90 goto retry',
        '  exit /b 1',
        ')',
        `start "" "${q(target)}"`,
        'del "%~f0"'
      ].join('\r\n'), 'utf8');
      spawn('cmd.exe', ['/c', script], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    } else {
      // Installed copy: run the new installer silently; it reopens the app when done.
      const dest = path.join(app.getPath('temp'), u.assetName || 'Quiz-Parts-Pro-Setup.exe');
      await downloadWithProgress(u.assetUrl, dest, u.size, e.sender);
      spawn(dest, ['/S', '--updated', '--force-run'], { detached: true, stdio: 'ignore' }).unref();
    }
    setTimeout(() => app.quit(), 400);
    return { ok: true };
  } catch (err) {
    installing = false;
    return { ok: false, error: err.message || String(err), page: u.page };
  }
});
