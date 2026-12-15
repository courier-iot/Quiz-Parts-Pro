// Quiz Parts Pro — main process
const { app, BrowserWindow, ipcMain, dialog, shell, net, Menu, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');
const pkg = require('./package.json');

// Filled in by the GitHub Actions build (owner/repo). Empty when running from source.
const UPDATE_REPO = typeof pkg.updateRepo === 'string' ? pkg.updateRepo.trim() : '';

const UA = `QuizPartsPro/${app.getVersion()} (Windows desktop app; trivia media finder)`;
const API_HOSTS = new Set(['api.openverse.org', 'commons.wikimedia.org', 'api.themoviedb.org', 'opentdb.com', 'api.giphy.com']);
const MAX_DOWNLOAD_BYTES = 250 * 1024 * 1024;

let win = null;
let allowClose = false;   // set once the window has agreed to close (tray saved or discarded)

// Only one copy of the app at a time: a second copy would clear the first one's clips.
if (!app.requestSingleInstanceLock()) {
  app.exit(0);
}
app.on('second-instance', () => {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
});

// ---------- config ----------
// The installed app keeps settings in AppData. The portable exe keeps them in a file
// next to itself, so they travel with it, unless that folder can't be written to.
const DEFAULT_CONFIG = {
  lastFolder: '',
  tmdbKey: '',
  wikiSize: 'large',      // 'large' (1280px) or 'original'
  writeCredits: true,
  subfolders: false,
  autoUpdate: true,
  giphyKey: '',
  gifFormat: 'gif'       // GIPHY downloads: 'gif' or 'mp4'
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

  // Block reload and developer-tools keys, so a stray F5 or Ctrl+R can't wipe the tray.
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    const key = String(input.key || '').toLowerCase();
    const ctrl = input.control || input.meta;
    if (key === 'f5' || key === 'f12' || (ctrl && key === 'r') || (ctrl && input.shift && (key === 'i' || key === 'j' || key === 'c'))) {
      e.preventDefault();
    }
  });

  // Ask the window first, so it can warn about unsaved items in the tray.
  let closeTimer = null;
  win.on('close', (e) => {
    if (allowClose || win.webContents.isDestroyed() || win.webContents.isCrashed()) return;
    e.preventDefault();
    win.webContents.send('app:close-request');
    // If the window doesn't answer (frozen or broken), close anyway.
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => { allowClose = true; if (win && !win.isDestroyed()) win.close(); }, 2500);
  });
  ipcMain.removeHandler('app:close-ack');
  ipcMain.handle('app:close-ack', () => { clearTimeout(closeTimer); });

  // Crash and freeze handling for the window.
  win.webContents.on('render-process-gone', (_e, details) => {
    if (details.reason === 'clean-exit') return;
    logEntry('ERROR', 'window', `Window stopped working (${details.reason})`, `exit code ${details.exitCode}`);
    crashDialog('Quiz Parts Pro ran into a problem and the window stopped working.', `Reason: ${details.reason}`);
  });
  win.on('unresponsive', async () => {
    logEntry('WARN', 'window', 'Window stopped responding');
    if (!win || win.isDestroyed()) return;
    const r = await dialog.showMessageBox(win, {
      type: 'warning', title: 'Quiz Parts Pro', message: 'Quiz Parts Pro is not responding.',
      detail: 'You can wait for it, or reload the window. Your tray will be cleared if you reload.',
      buttons: ['Wait', 'Reload'], defaultId: 0, cancelId: 0
    });
    if (r.response === 1 && win && !win.isDestroyed()) win.webContents.reload();
  });
  win.on('responsive', () => logEntry('INFO', 'window', 'Window is responding again'));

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

ipcMain.handle('app:close-now', () => {
  allowClose = true;
  if (win && !win.isDestroyed()) win.close();
});

// Quit without asking the window (updates, crash dialog).
function forceQuit() {
  allowClose = true;
  app.quit();
}

app.whenReady().then(() => {
  // No app menu: it carried Reload and developer-tools shortcuts. Copy and paste still work.
  Menu.setApplicationMenu(null);
  // Clips made last time aren't in the tray anymore, so clear them out.
  fsp.rm(clipsDir(), { recursive: true, force: true }).catch(() => {});
  createWindow();
});
app.on('window-all-closed', () => app.quit());
app.on('child-process-gone', (_e, details) => {
  if (details.reason === 'clean-exit' || details.reason === 'killed') return;
  logEntry('ERROR', details.type || 'process', `A helper process stopped (${details.reason})`, details.name || '');
});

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
  const profile = sanitizeProfile(opts.profile);
  const useSubfolders = profile.folders === 'type' ? true : profile.folders === 'none' ? false : !!opts.subfolders;
  const notes = [];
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
      let dir = folder;
      if (useSubfolders) {
        const sub = it.kind === 'sound' ? 'Sounds' : (it.kind === 'gif' || it.kind === 'clip') ? 'GIFs and Clips' : 'Pictures';
        dir = path.join(folder, sub);
        await fsp.mkdir(dir, { recursive: true });
      }

      let buf;
      let ext;
      if (it.localPath) {
        // A clip made by the clip maker: copy it from the app's clip folder.
        const real = path.resolve(it.localPath);
        if (!isOwnFile(real)) throw new Error('File not found');
        buf = await fsp.readFile(real);
        ext = path.extname(real) || it.extHint || '.bin';
      } else {
        const u = new URL(it.url);
        if (!/^https?:$/.test(u.protocol)) throw new Error('Unsupported link');
        const res = await net.fetch(u.toString(), { headers: { 'User-Agent': UA } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const len = Number(res.headers.get('content-length') || 0);
        if (len && len > MAX_DOWNLOAD_BYTES) throw new Error('File is too large');
        buf = Buffer.from(await res.arrayBuffer());
        ext = pickExt(res.url || it.url, res.headers.get('content-type'), it.extHint);
      }
      if (buf.length > MAX_DOWNLOAD_BYTES) throw new Error('File is too large');
      if (buf.length === 0) throw new Error('Empty file');

      // Convert for the folder's program profile, if it asks for changes.
      let note = '';
      const job = conversionFor(it.kind, ext, profile);
      if (job) {
        const conv = await convertBuffer(buf, ext, job);
        if (conv.ok) { buf = conv.buf; ext = conv.ext; }
        else {
          note = `saved without changes (${conv.error})`;
          notes.push(`${it.title || 'file'}: ${conv.error}`);
          logEntry('WARN', 'save', `Couldn't convert ${it.title || 'a file'} for ${profile.name}`, conv.error);
        }
      }

      // JPEG files get the ending the profile asks for (.jpg or .jpeg).
      if (/^\.jpe?g$/i.test(ext)) ext = profile.pictures.jpegExt === 'jpeg' ? '.jpeg' : '.jpg';

      const target = await uniquePath(dir, sanitizeName(it.fileBase || it.title), ext);
      await fsp.writeFile(target, buf);

      const rel = path.relative(folder, target);
      results.push({ key: it.key, ok: true, file: rel, note });
      credits.push(
        `${rel}\n  Title: ${it.title || 'Untitled'}\n  By: ${it.creator || 'Unknown'}\n  License: ${it.license || 'Unknown'}\n  Source: ${it.sourceName || ''}${it.landing ? ' - ' + it.landing : ''}\n`
      );
      send({ key: it.key, status: 'done', file: rel, note });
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

  return { ok: true, results, notes };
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
    setTimeout(forceQuit, 400);
    return { ok: true };
  } catch (err) {
    installing = false;
    return { ok: false, error: err.message || String(err), page: u.page };
  }
});

// ---------- clip maker (FFmpeg) ----------
function clipsDir() { return path.join(app.getPath('userData'), 'clips'); }

function ffmpegPath() {
  try {
    let p = require('ffmpeg-static');
    if (!p) return null;
    p = p.replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep).replace('app.asar/', 'app.asar.unpacked/');
    return fs.existsSync(p) ? p : null;
  } catch {
    return null;
  }
}

const chosenVideos = new Set();
let clipProc = null;

ipcMain.handle('clip:available', () => !!ffmpegPath());

ipcMain.handle('video:choose', async () => {
  const res = await dialog.showOpenDialog(win, {
    title: 'Choose a video',
    properties: ['openFile'],
    filters: [
      { name: 'Videos', extensions: ['mp4', 'mkv', 'mov', 'avi', 'webm', 'm4v', 'wmv', 'flv', 'mpg', 'mpeg', 'ts', 'm2ts'] },
      { name: 'All files', extensions: ['*'] }
    ]
  });
  if (res.canceled || !res.filePaths.length) return null;
  const p = res.filePaths[0];
  chosenVideos.add(p);
  return { path: p, url: pathToFileURL(p).href, name: path.basename(p) };
});

ipcMain.handle('clip:cancel', () => { if (clipProc) { try { clipProc.kill(); } catch { /* ignore */ } } });

ipcMain.handle('clip:make', async (e, o) => {
  const ff = ffmpegPath();
  if (!ff) return { ok: false, error: "The clip maker can't find FFmpeg. Reinstall the app, or use a build from GitHub Actions." };
  if (clipProc) return { ok: false, error: 'Already making a clip.' };
  if (!o || !chosenVideos.has(o.input)) return { ok: false, error: 'Choose the video again.' };

  const start = Math.max(0, Number(o.start) || 0);
  const dur = (Number(o.end) || 0) - start;
  const isGif = o.format !== 'mp4';
  if (!(dur >= 0.2)) return { ok: false, error: 'The end time has to be after the start time.' };
  if (dur > 180) return { ok: false, error: 'Keep clips under 3 minutes.' };
  if (isGif && dur > 30) return { ok: false, error: 'GIFs longer than 30 seconds get huge. Make it shorter, or choose MP4.' };

  await fsp.mkdir(clipsDir(), { recursive: true });
  const out = path.join(clipsDir(), `clip-${Date.now()}${isGif ? '.gif' : '.mp4'}`);
  const width = o.width === 'original' ? 0 : (parseInt(o.width, 10) || 480);
  const fps = [10, 12, 15, 20, 24, 30].includes(Number(o.fps)) ? Number(o.fps) : 15;
  const scale = width ? `scale='min(${width},iw)':-2:flags=lanczos` : 'scale=trunc(iw/2)*2:trunc(ih/2)*2';

  const args = ['-hide_banner', '-y', '-ss', start.toFixed(3), '-t', dur.toFixed(3), '-i', o.input];
  if (isGif) {
    args.push('-vf', `fps=${fps},${scale},split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`, '-loop', '0', out);
  } else {
    args.push('-vf', scale, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-movflags', '+faststart');
    if (o.sound === 'off') args.push('-an');
    else args.push('-c:a', 'aac', '-b:a', '160k');
    args.push(out);
  }

  return new Promise((resolve) => {
    let tail = '';
    clipProc = spawn(ff, args, { windowsHide: true });
    clipProc.stderr.on('data', (chunk) => {
      const text = chunk.toString();
      tail = (tail + text).slice(-2000);
      const m = text.match(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/);
      if (m && !e.sender.isDestroyed()) {
        const t = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
        e.sender.send('clip:progress', { pct: Math.min(99, Math.round((t / dur) * 100)) });
      }
    });
    clipProc.on('error', (err) => {
      clipProc = null;
      resolve({ ok: false, error: err.message || 'FFmpeg could not start.' });
    });
    clipProc.on('close', async (code) => {
      clipProc = null;
      if (code !== 0) {
        fsp.unlink(out).catch(() => {});
        const last = tail.trim().split(/\r?\n/).slice(-2).join(' ');
        resolve({ ok: false, error: code === null ? 'Cancelled.' : `FFmpeg couldn't make the clip. ${last}`.trim() });
        return;
      }
      try {
        const st = await fsp.stat(out);
        resolve({ ok: true, path: out, url: pathToFileURL(out).href, size: st.size, format: isGif ? 'gif' : 'mp4' });
      } catch {
        resolve({ ok: false, error: 'The clip was not created.' });
      }
    });
  });
});

// ---------- error log, crash handling and bug reports ----------
const LOG_MAX = 512 * 1024;   // trim the log when it passes this size
const LOG_KEEP = 256 * 1024;  // ...down to roughly this much
function logFile() { return path.join(app.getPath('userData'), 'logs', 'quiz-parts-pro.log'); }

function redact(text) {
  let t = String(text ?? '');
  try {
    const cfg = readConfig();
    for (const k of [cfg.tmdbKey, cfg.giphyKey]) {
      if (k && String(k).length >= 6) t = t.split(String(k)).join('[hidden key]');
    }
  } catch { /* ignore */ }
  t = t.replace(/(api_key=)(?!\[hidden key\])[^&\s"']+/gi, '$1[hidden key]');
  t = t.replace(/(Bearer\s+)[\w.-]+/g, '$1[hidden key]');
  try {
    const home = os.homedir();
    if (home) t = t.split(home).join('%USERPROFILE%');
    const user = os.userInfo().username;
    if (user && user.length >= 2) t = t.replace(new RegExp(`([\\\\/])${user.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([\\\\/])`, 'gi'), '$1<user>$2');
  } catch { /* ignore */ }
  return t;
}

let logBusy = Promise.resolve();
function logEntry(level, source, message, details) {
  const stamp = new Date().toISOString();
  let line = `${stamp} [${String(level).toUpperCase()}] [${source}] v${app.getVersion()} ${redact(message).replace(/\s*\n\s*/g, ' ')}`;
  if (details) {
    const d = redact(details).split(/\r?\n/).slice(0, 25).map((l) => '    ' + l.slice(0, 400)).join('\n');
    if (d.trim()) line += '\n' + d;
  }
  line += '\n';
  logBusy = logBusy.then(async () => {
    try {
      const f = logFile();
      await fsp.mkdir(path.dirname(f), { recursive: true });
      await fsp.appendFile(f, line, 'utf8');
      const st = await fsp.stat(f);
      if (st.size > LOG_MAX) {
        const all = await fsp.readFile(f, 'utf8');
        let cut = all.slice(-LOG_KEEP);
        const nl = cut.search(/\n\d{4}-\d{2}-\d{2}T/);
        if (nl >= 0) cut = cut.slice(nl + 1);
        await fsp.writeFile(f, cut, 'utf8');
      }
    } catch { /* logging must never crash the app */ }
  });
  return logBusy;
}

async function readLogTail(maxEntries) {
  try {
    const all = await fsp.readFile(logFile(), 'utf8');
    const entries = all.split(/\n(?=\d{4}-\d{2}-\d{2}T)/).map((e) => e.trimEnd()).filter(Boolean);
    return entries.slice(-maxEntries);
  } catch {
    return [];
  }
}

function envInfo() {
  return {
    version: app.getVersion(),
    kind: process.env.PORTABLE_EXECUTABLE_DIR ? 'portable' : (app.isPackaged ? 'installed' : 'running from source'),
    windows: `${os.type()} ${os.release()} (${process.arch})`,
    electron: process.versions.electron
  };
}

async function buildBugReport({ description, steps, crash } = {}) {
  const env = envInfo();
  const desc = String(description || '').trim();
  const firstLine = desc.split(/\r?\n/)[0].slice(0, 70);
  const title = crash ? `Crash: ${String(crash).slice(0, 70)}` : (firstLine ? `Bug: ${firstLine}` : 'Bug report');
  const head = [
    '**What happened?**',
    desc || (crash ? `The app crashed: ${crash}` : '_Describe what happened here._'),
    '',
    '**Steps to reproduce**',
    String(steps || '').trim() || '1. \n2. \n3. ',
    '',
    '---',
    `**App:** Quiz Parts Pro v${env.version} (${env.kind})`,
    `**Windows:** ${env.windows}`,
    `**Electron:** ${env.electron}`,
    ''
  ].join('\n');
  // GitHub links have a length limit, so include as many recent log entries as fit.
  let entries = await readLogTail(15);
  const make = (list) => head + (list.length
    ? `\n<details><summary>Recent log (${list.length} entries)</summary>\n\n\`\`\`\n${list.join('\n')}\n\`\`\`\n</details>\n`
    : '\n_No log entries._\n');
  let body = make(entries);
  while (encodeURIComponent(body).length > 6500 && entries.length) {
    entries = entries.slice(1);
    body = make(entries);
  }
  if (encodeURIComponent(body).length > 6500) body = head.slice(0, 2000);
  return { title: redact(title), body: redact(body) };
}

function issueUrl(report) {
  if (!UPDATE_REPO || !/^[\w.-]+\/[\w.-]+$/.test(UPDATE_REPO)) return '';
  const p = new URLSearchParams({ title: report.title, body: report.body, labels: 'bug' });
  return `https://github.com/${UPDATE_REPO}/issues/new?${p}`;
}

let crashDialogOpen = false;
async function crashDialog(message, detail) {
  if (crashDialogOpen) return;
  crashDialogOpen = true;
  try {
    const parent = win && !win.isDestroyed() ? win : null;
    const opts = {
      type: 'error', title: 'Quiz Parts Pro', message,
      detail: `${detail || ''}\n\nThe details were saved to the error log.`.trim(),
      buttons: ['Reload', 'Report bug', 'Quit'], defaultId: 0, cancelId: 0
    };
    const r = parent ? await dialog.showMessageBox(parent, opts) : await dialog.showMessageBox(opts);
    if (r.response === 1) {
      const report = await buildBugReport({ crash: `${message} ${detail || ''}`.trim() });
      const url = issueUrl(report);
      if (url) await shell.openExternal(url);
      else clipboard.writeText(`${report.title}\n\n${report.body}`);
    }
    if (r.response === 2) { forceQuit(); return; }
    if (win && !win.isDestroyed()) win.webContents.reload();
    else createWindow();
  } finally {
    crashDialogOpen = false;
  }
}

process.on('uncaughtException', (err) => {
  logEntry('ERROR', 'main', err && err.message ? err.message : String(err), err && err.stack);
  if (app.isReady()) crashDialog('Quiz Parts Pro ran into an unexpected problem.', err && err.message);
});
process.on('unhandledRejection', (reason) => {
  const err = reason instanceof Error ? reason : new Error(String(reason));
  logEntry('ERROR', 'main', `Unhandled: ${err.message}`, err.stack);
});

ipcMain.handle('log:write', (_e, entry) => {
  const e = entry || {};
  const level = ['INFO', 'WARN', 'ERROR'].includes(String(e.level).toUpperCase()) ? String(e.level).toUpperCase() : 'INFO';
  const ctx = e.context ? ` (${String(e.context).slice(0, 120)})` : '';
  return logEntry(level, 'app', String(e.message || '').slice(0, 1000) + ctx, e.details ? String(e.details).slice(0, 6000) : '');
});
ipcMain.handle('log:read', async (_e, n) => (await readLogTail(Math.min(Math.max(Number(n) || 200, 1), 1000))).join('\n'));
ipcMain.handle('log:clear', async () => {
  await logBusy;
  try { await fsp.writeFile(logFile(), '', 'utf8'); } catch { /* ignore */ }
  return true;
});
ipcMain.handle('log:open', async () => {
  const f = logFile();
  try { await fsp.mkdir(path.dirname(f), { recursive: true }); await fsp.access(f); shell.showItemInFolder(f); }
  catch { await shell.openPath(path.dirname(f)); }
});
ipcMain.handle('bug:preview', async (_e, data) => {
  const r = await buildBugReport(data || {});
  return { ...r, canOpen: !!issueUrl(r) };
});
ipcMain.handle('bug:open', async (_e, data) => {
  const r = await buildBugReport(data || {});
  const url = issueUrl(r);
  if (!url) {
    clipboard.writeText(`${r.title}\n\n${r.body}`);
    return { ok: false, copied: true };
  }
  await shell.openExternal(url);
  logEntry('INFO', 'app', 'Opened a bug report on GitHub');
  return { ok: true };
});

app.whenReady().then(() => logEntry('INFO', 'main', `App started (${envInfo().kind}, ${envInfo().windows})`));

// ---------- work files: trimmed sounds, edited pictures, imported files, sessions ----------
function sessionsDir() { return path.join(app.getPath('userData'), 'sessions'); }

// Only files the app made or copied in may be read back from the renderer.
function isOwnFile(p) {
  const real = path.resolve(String(p || ''));
  const inDir = (dir) => {
    const d = path.resolve(dir) + path.sep;
    return real.startsWith(d);
  };
  return inDir(clipsDir()) || inDir(sessionsDir());
}

async function workPath(base, ext) {
  await fsp.mkdir(clipsDir(), { recursive: true });
  const safe = sanitizeName(base || 'file').slice(0, 60);
  return uniquePath(clipsDir(), `${safe}-${Date.now().toString(36)}`, ext);
}

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.bmp', '.tif', '.tiff', '.svg']);
const GIF_EXT = new Set(['.gif']);
const AUDIO_EXT = new Set(['.mp3', '.wav', '.ogg', '.oga', '.flac', '.m4a', '.aac', '.opus', '.wma']);
const VIDEO_EXT = new Set(['.mp4', '.mkv', '.mov', '.avi', '.webm', '.m4v', '.wmv', '.flv', '.mpg', '.mpeg', '.ts', '.m2ts']);

function kindForExt(ext) {
  const e = ext.toLowerCase();
  if (GIF_EXT.has(e)) return 'gif';
  if (IMAGE_EXT.has(e)) return 'picture';
  if (AUDIO_EXT.has(e)) return 'sound';
  if (VIDEO_EXT.has(e)) return 'video';
  return null;
}

async function importPaths(paths) {
  const out = [];
  for (const p of (paths || []).slice(0, 200)) {
    try {
      const st = await fsp.stat(p);
      if (!st.isFile()) continue;
      const ext = path.extname(p);
      const kind = kindForExt(ext);
      const name = path.basename(p, ext);
      if (!kind) { out.push({ ok: false, name: path.basename(p), error: 'Not a picture, sound or video file' }); continue; }
      if (kind === 'video') {
        chosenVideos.add(p);
        out.push({ ok: true, kind, path: p, url: pathToFileURL(p).href, name: path.basename(p) });
        continue;
      }
      if (st.size > MAX_DOWNLOAD_BYTES) { out.push({ ok: false, name: path.basename(p), error: 'File is too large' }); continue; }
      const dest = await workPath(name, ext.toLowerCase());
      await fsp.copyFile(p, dest);
      out.push({ ok: true, kind, path: dest, url: pathToFileURL(dest).href, name, ext: ext.toLowerCase(), size: st.size });
    } catch (err) {
      out.push({ ok: false, name: path.basename(String(p)), error: err.message || String(err) });
    }
  }
  return out;
}

ipcMain.handle('files:choose', async () => {
  const res = await dialog.showOpenDialog(win, {
    title: 'Add your own files',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Pictures, sounds and videos', extensions: [...IMAGE_EXT, ...GIF_EXT, ...AUDIO_EXT, ...VIDEO_EXT].map((e) => e.slice(1)) },
      { name: 'All files', extensions: ['*'] }
    ]
  });
  if (res.canceled || !res.filePaths.length) return [];
  return importPaths(res.filePaths);
});

ipcMain.handle('files:import', async (_e, paths) => importPaths(Array.isArray(paths) ? paths.map(String) : []));

// Get a local copy of a sound (downloading it if needed) so it can be trimmed.
ipcMain.handle('audio:prepare', async (_e, { url, localPath, name }) => {
  try {
    if (localPath) {
      if (!isOwnFile(localPath)) return { ok: false, error: 'File not found.' };
      return { ok: true, path: localPath, url: pathToFileURL(localPath).href };
    }
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) return { ok: false, error: 'Unsupported link.' };
    const res = await net.fetch(u.toString(), { headers: { 'User-Agent': UA } });
    if (!res.ok) return { ok: false, error: `Download failed (HTTP ${res.status}).` };
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_DOWNLOAD_BYTES) return { ok: false, error: 'File is too large.' };
    const ext = pickExt(res.url || url, res.headers.get('content-type'), '.mp3');
    const dest = await workPath(name || 'sound', ext);
    await fsp.writeFile(dest, buf);
    return { ok: true, path: dest, url: pathToFileURL(dest).href };
  } catch (err) {
    return { ok: false, error: err.message || String(err) };
  }
});

ipcMain.handle('audio:trim', async (e, o) => {
  const ff = ffmpegPath();
  if (!ff) return { ok: false, error: "The sound trimmer can't find FFmpeg. Reinstall the app, or use a build from GitHub Actions." };
  if (clipProc) return { ok: false, error: 'Already working on another clip or sound.' };
  if (!o || !isOwnFile(o.input)) return { ok: false, error: 'Open the sound again.' };
  const start = Math.max(0, Number(o.start) || 0);
  const dur = (Number(o.end) || 0) - start;
  if (!(dur >= 0.2)) return { ok: false, error: 'The end time has to be after the start time.' };
  if (dur > 1200) return { ok: false, error: 'Keep trimmed sounds under 20 minutes.' };
  const fi = Math.min(Math.max(Number(o.fadeIn) || 0, 0), dur / 2);
  const fo = Math.min(Math.max(Number(o.fadeOut) || 0, 0), dur / 2);
  const isWav = o.format === 'wav';
  const out = await workPath(o.name || 'sound', isWav ? '.wav' : '.mp3');
  const filters = [];
  if (fi > 0) filters.push(`afade=t=in:st=0:d=${fi.toFixed(2)}`);
  if (fo > 0) filters.push(`afade=t=out:st=${(dur - fo).toFixed(2)}:d=${fo.toFixed(2)}`);
  if (o.normalize) filters.push('loudnorm=I=-16:TP=-1.5:LRA=11');
  const args = ['-hide_banner', '-y', '-ss', start.toFixed(3), '-t', dur.toFixed(3), '-i', o.input, '-vn'];
  if (filters.length) args.push('-af', filters.join(','));
  if (isWav) args.push('-c:a', 'pcm_s16le', '-ar', '44100');
  else args.push('-c:a', 'libmp3lame', '-q:a', '2', '-ar', '44100');
  args.push(out);

  return new Promise((resolve) => {
    let tail = '';
    clipProc = spawn(ff, args, { windowsHide: true });
    clipProc.stderr.on('data', (chunk) => {
      const text = chunk.toString();
      tail = (tail + text).slice(-2000);
      const m = text.match(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/);
      if (m && !e.sender.isDestroyed()) {
        const t = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
        e.sender.send('clip:progress', { pct: Math.min(99, Math.round((t / dur) * 100)) });
      }
    });
    clipProc.on('error', (err) => { clipProc = null; resolve({ ok: false, error: err.message || 'FFmpeg could not start.' }); });
    clipProc.on('close', async (code) => {
      clipProc = null;
      if (code !== 0) {
        fsp.unlink(out).catch(() => {});
        const last = tail.trim().split(/\r?\n/).slice(-2).join(' ');
        resolve({ ok: false, error: code === null ? 'Cancelled.' : `FFmpeg couldn't trim the sound. ${last}`.trim() });
        return;
      }
      try {
        const st = await fsp.stat(out);
        resolve({ ok: true, path: out, url: pathToFileURL(out).href, size: st.size, format: isWav ? 'wav' : 'mp3' });
      } catch {
        resolve({ ok: false, error: 'The trimmed sound was not created.' });
      }
    });
  });
});

// Load a picture as a data URL so the editor can draw it on a canvas.
const IMG_MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.bmp': 'image/bmp', '.svg': 'image/svg+xml' };
ipcMain.handle('image:load', async (_e, { url, localPath }) => {
  try {
    let buf;
    let mime = '';
    if (localPath) {
      if (!isOwnFile(localPath)) return { ok: false, error: 'File not found.' };
      buf = await fsp.readFile(localPath);
      mime = IMG_MIME[path.extname(localPath).toLowerCase()] || 'image/png';
    } else {
      const u = new URL(url);
      if (!/^https?:$/.test(u.protocol)) return { ok: false, error: 'Unsupported link.' };
      const res = await net.fetch(u.toString(), { headers: { 'User-Agent': UA } });
      if (!res.ok) return { ok: false, error: `Download failed (HTTP ${res.status}).` };
      buf = Buffer.from(await res.arrayBuffer());
      mime = String(res.headers.get('content-type') || '').split(';')[0] || 'image/jpeg';
    }
    if (buf.length > 40 * 1024 * 1024) return { ok: false, error: 'This picture is too big to edit.' };
    if (!/^image\//.test(mime)) mime = 'image/jpeg';
    return { ok: true, dataUrl: `data:${mime};base64,${buf.toString('base64')}` };
  } catch (err) {
    return { ok: false, error: err.message || String(err) };
  }
});

// Save an edited picture (bytes from the editor canvas) as a work file.
ipcMain.handle('image:save', async (_e, { bytes, ext, name }) => {
  try {
    const e = ext === '.png' ? '.png' : '.jpg';
    const buf = Buffer.from(bytes);
    if (!buf.length || buf.length > MAX_DOWNLOAD_BYTES) return { ok: false, error: 'The edited picture is empty or too big.' };
    const dest = await workPath(name || 'picture', e);
    await fsp.writeFile(dest, buf);
    return { ok: true, path: dest, url: pathToFileURL(dest).href, size: buf.length };
  } catch (err) {
    return { ok: false, error: err.message || String(err) };
  }
});

// ---------- saved sessions ----------
async function copyIntoSession(dir, p, cache) {
  if (!p || !isOwnFile(p)) return p;
  if (cache.has(p)) return cache.get(p);
  const dest = path.join(dir, path.basename(p));
  try { await fsp.copyFile(p, dest); } catch { return p; }
  cache.set(p, dest);
  return dest;
}

async function rewriteMedia(it, dir, cache) {
  if (!it || typeof it !== 'object') return it;
  if (it.localPath) {
    const oldUrl = pathToFileURL(it.localPath).href;
    const np = await copyIntoSession(dir, it.localPath, cache);
    const nu = pathToFileURL(np).href;
    if (it.fileUrl === oldUrl) it.fileUrl = nu;
    if (it.thumb === oldUrl) it.thumb = nu;
    if (it.preview === oldUrl) it.preview = nu;
    it.localPath = np;
  }
  return it;
}

ipcMain.handle('session:save', async (_e, { name, folder, items, draft }) => {
  try {
    const id = `s${Date.now().toString(36)}`;
    const dir = path.join(sessionsDir(), id);
    await fsp.mkdir(dir, { recursive: true });
    const cache = new Map();
    const fix = async (it) => {
      await rewriteMedia(it, dir, cache);
      if (it && it.kind === 'round' && Array.isArray(it.questions)) {
        for (const q of it.questions) if (q.media) await rewriteMedia(q.media, dir, cache);
      }
      return it;
    };
    const savedItems = [];
    for (const it of items || []) savedItems.push(await fix(JSON.parse(JSON.stringify(it))));
    const savedDraft = draft ? await fix(JSON.parse(JSON.stringify(draft))) : null;
    const data = {
      version: 1, id, name: String(name || 'Untitled session').slice(0, 80), folder: folder || '',
      saved: new Date().toISOString(), items: savedItems, draft: savedDraft
    };
    await fsp.writeFile(path.join(dir, 'session.json'), JSON.stringify(data), 'utf8');
    return { ok: true, id };
  } catch (err) {
    return { ok: false, error: err.message || String(err) };
  }
});

ipcMain.handle('session:list', async () => {
  const list = [];
  try {
    const dirs = await fsp.readdir(sessionsDir());
    for (const d of dirs) {
      try {
        const data = JSON.parse(await fsp.readFile(path.join(sessionsDir(), d, 'session.json'), 'utf8'));
        list.push({ id: data.id, name: data.name, folder: data.folder, saved: data.saved, count: (data.items || []).length, hasDraft: !!data.draft });
      } catch { /* skip broken */ }
    }
  } catch { /* none yet */ }
  return list.sort((a, b) => String(b.saved).localeCompare(String(a.saved)));
});

ipcMain.handle('session:load', async (_e, id) => {
  if (!/^s[a-z0-9]+$/.test(String(id))) return { ok: false, error: 'Session not found.' };
  try {
    const data = JSON.parse(await fsp.readFile(path.join(sessionsDir(), id, 'session.json'), 'utf8'));
    let missing = 0;
    const check = (it) => { if (it && it.localPath && !fs.existsSync(it.localPath)) missing++; };
    for (const it of data.items || []) {
      check(it);
      if (it.kind === 'round') (it.questions || []).forEach((q) => check(q.media));
      if (it.localPath && /\.(mp3|wav|ogg|flac|m4a|aac|opus)$/i.test(it.localPath)) it.preview = pathToFileURL(it.localPath).href;
    }
    return { ok: true, session: data, missing };
  } catch (err) {
    return { ok: false, error: 'Could not open that session.' };
  }
});

ipcMain.handle('session:delete', async (_e, id) => {
  if (!/^s[a-z0-9]+$/.test(String(id))) return false;
  await fsp.rm(path.join(sessionsDir(), id), { recursive: true, force: true });
  return true;
});

// ---------- program profile conversions ----------
function sanitizeProfile(p) {
  const P = p && typeof p === 'object' ? p : {};
  const pic = P.pictures || {};
  const snd = P.sounds || {};
  const clampDim = (v, d) => Math.min(8192, Math.max(16, parseInt(v, 10) || d));
  return {
    name: String(P.name || 'Keep originals').slice(0, 80),
    pictures: {
      format: ['keep', 'jpg', 'png'].includes(pic.format) ? pic.format : 'keep',
      size: pic.size === 'custom' ? 'custom' : 'none',
      width: clampDim(pic.width, 1920),
      height: clampDim(pic.height, 1080),
      fit: pic.fit === 'fill' ? 'fill' : 'fit',
      jpegExt: pic.jpegExt === 'jpeg' ? 'jpeg' : 'jpg'
    },
    gifs: P.gifs === 'mp4' ? 'mp4' : 'keep',
    sounds: { format: ['keep', 'mp3', 'wav', 'm4a'].includes(snd.format) ? snd.format : 'keep', level: !!snd.level },
    folders: ['setting', 'none', 'type'].includes(P.folders) ? P.folders : 'setting'
  };
}

const STILL_IMAGE = /^\.(jpe?g|png|webp|bmp|tiff?)$/i;

// Works out the FFmpeg job a file needs, or null to save it as it is.
function conversionFor(kind, ext, profile) {
  const e = String(ext || '').toLowerCase();
  if ((kind === 'gif' || kind === 'clip') && e === '.gif') {
    if (profile.gifs !== 'mp4') return null;
    return { outExt: '.mp4', args: ['-movflags', '+faststart', '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-an'] };
  }
  if (kind === 'picture') {
    if (!STILL_IMAGE.test(e)) return null; // SVG and others: keep as they are
    const pic = profile.pictures;
    const wantExt = pic.format === 'jpg' ? '.jpg' : pic.format === 'png' ? '.png' : (e === '.jpeg' ? '.jpg' : e);
    const resize = pic.size === 'custom';
    if (!resize && (pic.format === 'keep' || wantExt === (e === '.jpeg' ? '.jpg' : e))) return null;
    if (!['.jpg', '.png', '.webp', '.bmp'].includes(wantExt)) return null;
    const W = pic.width;
    const H = pic.height;
    const vf = [];
    if (resize) {
      if (pic.fit === 'fill') vf.push(`scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`);
      else vf.push(`scale=w='min(${W},iw)':h='min(${H},ih)':force_original_aspect_ratio=decrease`);
    }
    const args = [];
    if (vf.length) args.push('-vf', vf.join(','));
    if (wantExt === '.jpg') args.push('-q:v', '2', '-pix_fmt', 'yuvj444p');
    args.push('-frames:v', '1');
    return { outExt: wantExt, args };
  }
  if (kind === 'sound') {
    const snd = profile.sounds;
    const fmt = snd.format === 'keep' ? e.replace('.', '') : snd.format;
    if (snd.format === 'keep' && !snd.level) return null;
    const codec = {
      mp3: ['-c:a', 'libmp3lame', '-q:a', '2'],
      wav: ['-c:a', 'pcm_s16le'],
      m4a: ['-c:a', 'aac', '-b:a', '192k'],
      ogg: ['-c:a', 'libvorbis', '-q:a', '5'],
      flac: ['-c:a', 'flac']
    }[fmt];
    if (!codec) return { outExt: '.mp3', args: ['-vn', ...(snd.level ? ['-af', 'loudnorm=I=-16:TP=-1.5:LRA=11'] : []), '-c:a', 'libmp3lame', '-q:a', '2', '-ar', '44100'] };
    return { outExt: '.' + fmt, args: ['-vn', ...(snd.level ? ['-af', 'loudnorm=I=-16:TP=-1.5:LRA=11'] : []), ...codec, '-ar', '44100'] };
  }
  return null;
}

function runFfmpeg(args, timeoutMs) {
  const ff = ffmpegPath();
  if (!ff) return Promise.resolve({ ok: false, error: 'FFmpeg is not available' });
  return new Promise((resolve) => {
    let tail = '';
    let done = false;
    const proc = spawn(ff, ['-hide_banner', '-y', ...args], { windowsHide: true });
    const timer = setTimeout(() => { if (!done) { try { proc.kill(); } catch { /* ignore */ } } }, timeoutMs || 300000);
    proc.stderr.on('data', (c) => { tail = (tail + c.toString()).slice(-1500); });
    proc.on('error', (err) => { done = true; clearTimeout(timer); resolve({ ok: false, error: err.message || 'FFmpeg could not start' }); });
    proc.on('close', (code) => {
      done = true;
      clearTimeout(timer);
      resolve(code === 0 ? { ok: true } : { ok: false, error: code === null ? 'took too long' : (tail.trim().split(/\r?\n/).pop() || `FFmpeg exit code ${code}`) });
    });
  });
}

async function convertBuffer(buf, ext, job) {
  const inPath = await workPath('convert-in', String(ext || '.bin').toLowerCase());
  const outPath = await workPath('convert-out', job.outExt);
  try {
    await fsp.writeFile(inPath, buf);
    const r = await runFfmpeg(['-i', inPath, ...job.args, outPath]);
    if (!r.ok) return r;
    const out = await fsp.readFile(outPath);
    if (!out.length) return { ok: false, error: 'conversion made an empty file' };
    return { ok: true, buf: out, ext: job.outExt };
  } catch (err) {
    return { ok: false, error: err.message || String(err) };
  } finally {
    fsp.unlink(inPath).catch(() => {});
    fsp.unlink(outPath).catch(() => {});
  }
}
