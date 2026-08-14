const { app, BrowserWindow, ipcMain, shell, dialog, Notification } = require('electron');
const path   = require('path');
const fs     = require('fs');
const https  = require('https');
const http   = require('http');
const { exec, spawn } = require('child_process');
const os     = require('os');

// ─── Paths ────────────────────────────────────────────────────────────────────
const APP_DATA  = path.join(app.getPath('userData'));          // %APPDATA%\SuperView RS
const BIN_DIR   = path.join(APP_DATA, 'bin');
const BINARY    = path.join(BIN_DIR, 'superview-rs.exe');

// superview-rs latest release asset
const SUPERVIEW_EXE_URL = 'https://github.com/i-rly-dc/superview-rs/releases/download/v3.1.8/superview-rs.exe';

// ─── ffmpeg 7.0 (bundled) ──────────────────────────────────────────────────
// In packaged mode, we will manually copy bundled-bin into the resources folder
// so it is easily accessible outside the asar archive.
const unpackedPath = app.isPackaged ? process.resourcesPath : __dirname;

const ffmpegBin  = path.join(unpackedPath, 'bundled-bin', 'ffmpeg.exe');
const ffprobeBin = path.join(unpackedPath, 'bundled-bin', 'ffprobe.exe');

// Ensure bin dir exists
fs.mkdirSync(BIN_DIR, { recursive: true });

// ─── Window ───────────────────────────────────────────────────────────────────
let mainWindow;
let currentProc = null; // currently running superview-rs process

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 780,
    minWidth: 900,
    minHeight: 620,
    frame: false,
    backgroundColor: '#0d1117',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });

// ─── Window controls ──────────────────────────────────────────────────────────
ipcMain.on('win-minimize', () => mainWindow.minimize());
ipcMain.on('win-maximize', () => mainWindow.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize());
ipcMain.on('win-close',    () => mainWindow.close());

// ─── IPC: Check setup ─────────────────────────────────────────────────────────
ipcMain.handle('check-setup', async () => ({
  binaryExists: fs.existsSync(BINARY),
  binaryPath:   BINARY,
  ffmpegPath:   ffmpegBin,
}));

// ─── IPC: Run setup (download superview-rs.exe + verify ffmpeg) ───────────────
ipcMain.handle('run-setup', async (event) => {
  const send = (type, data) => event.sender.send('setup-log', { type, data });

  // Step 1 — Download superview-rs.exe
  send('step', 'step-binary');
  send('info', 'Recherche de la dernière version sur GitHub...');

  let dlUrl = await new Promise((resolve) => {
    https.get('https://api.github.com/repos/i-rly-dc/superview-rs/releases/latest', { headers: { 'User-Agent': 'SuperView-UI' } }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          const asset = json.assets.find(a => a.name === 'superview-rs.exe');
          resolve(asset ? asset.browser_download_url : null);
        } catch (e) { resolve(null); }
      });
    }).on('error', () => resolve(null));
  });

  if (!dlUrl) {
    send('warn', 'API GitHub indisponible. Utilisation de la v3.1.8 (secours)...');
    dlUrl = SUPERVIEW_EXE_URL;
  } else {
    send('info', `Dernière version trouvée : ${dlUrl.split('/').slice(-2)[0]}`);
  }

  send('info', 'Téléchargement de superview-rs.exe...');

  const dlOk = await downloadFile(
    dlUrl,
    BINARY,
    (pct) => send('progress', pct)
  );

  if (!dlOk) {
    send('error', 'Échec du téléchargement. Vérifiez votre connexion internet.');
    return { success: false };
  }
  send('ok', 'superview-rs.exe téléchargé ✓');

  // Step 2 — ffmpeg (already bundled)
  send('step', 'step-ffmpeg');
  send('info', 'Vérification de ffmpeg...');
  if (ffmpegBin && fs.existsSync(ffmpegBin)) {
    send('ok', 'FFmpeg bundlé prêt ✓');
  } else {
    send('warn', 'FFmpeg non trouvé dans le bundle. La conversion pourrait échouer.');
  }

  send('done', 'Installation terminée !');
  return { success: true };
});

// ─── IPC: Convert video ───────────────────────────────────────────────────────
ipcMain.handle('convert-video', async (event, { inputPath, options }) => {
  const send = (type, data) => event.sender.send('convert-progress', { type, data });

  const ext        = path.extname(inputPath);
  const inputName  = path.basename(inputPath, ext);
  
  let outDir = path.dirname(inputPath);
  if (options.outDir) {
    outDir = options.outDir;
  }
  const outputPath = path.join(outDir, `${inputName}_superview${ext}`);

  // Build args
  const args = ['-i', inputPath];
  if (options.squeeze)              args.push('-s');
  if (options.autoCrop)             args.push('--auto-crop');
  if (options.noStretch)            args.push('--no-stretch');
  if (options.highQuality)          args.push('--high-quality');
  if (options.hwDecode)             args.push('--hw-decode');
  if (options.crf !== undefined)    args.push('-c', String(options.crf));
  if (options.encoder)              args.push('-e', options.encoder);
  // Pass bundled ffmpeg path explicitly so superview-rs doesn't search for it
  if (ffmpegBin && fs.existsSync(ffmpegBin)) {
    args.push('--ffmpeg-path', ffmpegBin);
  }
  args.push('-o', outputPath);

  // Inject ffmpeg next to the binary so superview-rs can find it
  const env = { ...process.env };
  if (ffmpegBin && ffmpegBin !== 'ffmpeg') {
    const ffDir = path.dirname(ffmpegBin);
    env.PATH = ffDir + path.delimiter + (env.PATH || '');
    env.FFMPEG_PATH  = ffmpegBin;
    env.FFPROBE_PATH = ffprobeBin || '';
  }

  // Get duration for progress
  let duration = 0;
  try {
    const fp = ffprobeBin || 'ffprobe';
    duration = await new Promise((res) => {
      exec(
        `"${fp}" -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${inputPath}"`,
        { env },
        (err, stdout) => res(parseFloat(stdout) || 0)
      );
    });
  } catch (_) {}

  send('start', { outputPath });

  const startTime = Date.now();
  let lastProg = 0;  // progress never goes backward
  let passOffset = 0; // for 2-pass (High Quality): first pass = 0–50%, second = 50–99%

  return new Promise((resolve) => {
    // shell: false ensures we spawn the actual binary and get its direct PID,
    // and Node handles all argument escaping for us.
    const proc = spawn(BINARY, args, { env });
    currentProc = proc;

    const handleLine = (line) => {
      send('log', line);
      const m = line.match(/progress:\s*([\d.]+)%/i);
      if (m) {
        let raw = parseFloat(m[1]);
        if (isNaN(raw)) return;
        raw = Math.min(99, Math.max(0, raw));

        // Detect start of a second pass: any meaningful drop after being above 20%
        if (passOffset === 0 && raw < lastProg - 5 && lastProg > 20) {
          passOffset = 50;
          lastProg = 50; // reset so second pass can advance from 50%
        }

        // Map raw % into the correct range
        let prog;
        if (passOffset === 0) {
          prog = Math.round(raw);           // single-pass: 0–99
        } else {
          prog = 50 + Math.round(raw / 2);  // second pass: 50–99
        }

        // Never go backward within the current pass
        prog = Math.max(lastProg, Math.min(99, prog));
        lastProg = prog;

        let etaString = '';
        if (prog > 0 && startTime > 0) {
          const elapsed = (Date.now() - startTime) / 1000;
          const totalEstimated = elapsed / (prog / 100);
          const remaining = Math.max(0, totalEstimated - elapsed);
          if (remaining > 0) {
            const mm = Math.floor(remaining / 60);
            const ss = Math.floor(remaining % 60);
            etaString = `ETA: ${mm}m ${ss}s`;
          }
        }

        send('progress', { pct: prog, eta: etaString });
      }
    };



    proc.stdout.on('data', d => handleLine(d.toString()));
    proc.stderr.on('data', d => handleLine(d.toString()));

    proc.on('close', (code) => {
      currentProc = null;
      if (code === 0 && fs.existsSync(outputPath)) {
        send('progress', { pct: 100, eta: '' });
        send('done', { outputPath });
        resolve({ success: true, outputPath });
      } else if (code === null) {
        // killed by cancel
        send('cancelled', {});
        resolve({ success: false, cancelled: true });
      } else {
        send('error', `Process exited with code ${code}`);
        resolve({ success: false });
      }
    });

    proc.on('error', (err) => {
      currentProc = null;
      send('error', `Error: ${err.message}`);
      resolve({ success: false });
    });
  });
});

// ─── IPC: Cancel current conversion ──────────────────────────────────────────
ipcMain.on('cancel-conversion', () => {
  if (currentProc) {
    if (process.platform === 'win32') {
      // /t kills the process tree (including ffmpeg.exe spawned by superview-rs)
      exec(`taskkill /pid ${currentProc.pid} /t /f`);
    } else {
      currentProc.kill('SIGTERM');
    }
    currentProc = null;
  }
});

// ─── IPC: Native Windows notification ────────────────────────────────────────
ipcMain.on('show-notification', (_, { title, body }) => {
  if (Notification.isSupported()) {
    new Notification({ title, body }).show();
  }
});

// ─── IPC: File ops ────────────────────────────────────────────────────────────
ipcMain.on('open-folder', (_, filePath) => shell.showItemInFolder(filePath));
ipcMain.on('open-external', (_, url) => shell.openExternal(url));
ipcMain.handle('get-file-url', (_, filePath) => `file:///${filePath.replace(/\\/g, '/')}`);

ipcMain.handle('get-video-metadata', (_, filePath) => {
  return new Promise((resolve) => {
    const fp = ffprobeBin || 'ffprobe';
    exec(
      `"${fp}" -v error -show_entries stream=width,height,codec_name,r_frame_rate,duration -show_entries format=duration -of json "${filePath}"`,
      (err, stdout) => {
        try {
          const data = JSON.parse(stdout);
          const stream = data.streams && data.streams.find(s => s.codec_name);
          const format = data.format || {};
          const duration = (stream && stream.duration) ? parseFloat(stream.duration) : parseFloat(format.duration);
          
          let fps = 0;
          if (stream && stream.r_frame_rate) {
             const parts = stream.r_frame_rate.split('/');
             if (parts.length === 2 && parseInt(parts[1]) > 0) {
               fps = Math.round(parseInt(parts[0]) / parseInt(parts[1]));
             }
          }
          
          resolve({
            width: stream ? stream.width : null,
            height: stream ? stream.height : null,
            codec: stream ? stream.codec_name : null,
            fps: fps,
            duration: duration || 0
          });
        } catch(e) {
          resolve(null);
        }
      }
    );
  });
});

ipcMain.handle('select-files', async () => {
  const r = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Videos', extensions: ['mp4','mov','avi','mkv','webm','mts','m2ts'] }],
  });
  return r.filePaths;
});
ipcMain.handle('select-out-folder', async () => {
  const r = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  return r.filePaths;
});

// ─── Helper: download with progress ──────────────────────────────────────────
function downloadFile(url, dest, onProgress) {
  return new Promise((resolve) => {
    const file = fs.createWriteStream(dest);
    let received = 0;
    let total = 0;

    const request = (reqUrl, redirects = 0) => {
      if (redirects > 10) { file.close(); resolve(false); return; }
      const mod = reqUrl.startsWith('https') ? https : http;
      mod.get(reqUrl, { headers: { 'User-Agent': 'superview-ui' } }, (res) => {
        // Follow redirects
        if ([301, 302, 303, 307, 308].includes(res.statusCode)) {
          return request(res.headers.location, redirects + 1);
        }
        if (res.statusCode !== 200) {
          file.close(); fs.unlink(dest, () => {}); resolve(false); return;
        }
        total = parseInt(res.headers['content-length'] || '0', 10);
        res.on('data', (chunk) => {
          received += chunk.length;
          if (total > 0 && onProgress) onProgress(Math.round((received / total) * 100));
        });
        res.pipe(file);
        file.on('finish', () => { file.close(); resolve(true); });
        res.on('error', () => { file.close(); fs.unlink(dest, () => {}); resolve(false); });
      }).on('error', () => { file.close(); fs.unlink(dest, () => {}); resolve(false); });
    };

    request(url);
  });
}
