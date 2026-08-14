// ─── State ───────────────────────────────────────────────────────────────────────────────
let files = [], busy = false;
let cancelAll = false, cancelCurrent = false;

// ─── Persistent preferences ──────────────────────────────────────────────────────────
const PREFS_KEY = 'superview-prefs';
function savePrefs() {
  const prefs = {
    crf:        document.getElementById('opt-crf').value,
    encoder:    document.getElementById('opt-enc').value,
    hwDecode:   document.getElementById('opt-hwdecode').checked,
    autoCrop:   document.getElementById('opt-crop').checked,
    squeeze:    document.getElementById('opt-squeeze').checked,
    highQuality:document.getElementById('opt-hq').checked,
    outDir:     selectedOutDir
  };
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}
function loadPrefs() {
  try {
    const prefs = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
    if (prefs.crf !== undefined) {
      document.getElementById('opt-crf').value = prefs.crf;
      document.getElementById('crf-val').textContent = prefs.crf;
    }
    if (prefs.encoder !== undefined) document.getElementById('opt-enc').value = prefs.encoder;
    if (prefs.hwDecode !== undefined) document.getElementById('opt-hwdecode').checked = prefs.hwDecode;
    if (prefs.autoCrop !== undefined) document.getElementById('opt-crop').checked = prefs.autoCrop;
    if (prefs.squeeze !== undefined) document.getElementById('opt-squeeze').checked = prefs.squeeze;
    if (prefs.highQuality !== undefined) document.getElementById('opt-hq').checked = prefs.highQuality;
    if (prefs.outDir) {
      selectedOutDir = prefs.outDir;
      document.getElementById('lbl-out-dir').textContent = prefs.outDir;
    }
  } catch(e) {}
}
// Auto-save on any sidebar change
['opt-crf','opt-enc','opt-hwdecode','opt-crop','opt-squeeze','opt-hq'].forEach(id => {
  const el = document.getElementById(id);
  if (el) el.addEventListener('change', savePrefs);
});
// Load on startup (called after DOM ready)
loadPrefs();


// ─── Tooltip engine (position:fixed — never clipped) ─────────────────────────
const TIPS = {
  crf: {
    title: 'CRF — Constant Rate Factor',
    html: `<p>Controls the <b>quality vs file size</b> tradeoff.</p>
<table>
  <tr><td>Value</td><td>Quality</td><td>Speed</td><td>Size</td></tr>
  <tr><td>0</td><td>Lossless</td><td>🐌 Very slow</td><td>📦 Huge</td></tr>
  <tr><td>18</td><td>Near-lossless</td><td>🐢 Slow</td><td>📦 Large</td></tr>
  <tr><td>23</td><td>Default ✅</td><td>⚡ Normal</td><td>✅ Good</td></tr>
  <tr><td>28</td><td>Compressed</td><td>⚡ Fast</td><td>📦 Small</td></tr>
</table>
<p>Lower = better quality, bigger file.<br/><b>23 is a great default.</b></p>`
  },
  encoder: {
    title: 'Encoder — Speed vs Quality',
    html: `<p>How the video is re-encoded after stretching.</p>
<table>
  <tr><td>Encoder</td><td>GPU</td><td>Speed</td><td>Quality</td></tr>
  <tr><td>libx265</td><td>CPU</td><td>🐢 Slow</td><td>⭐⭐⭐ Best</td></tr>
  <tr><td>libx264</td><td>CPU</td><td>🐢 Slow</td><td>⭐⭐ Good</td></tr>
  <tr><td>hevc_nvenc</td><td>NVIDIA</td><td>⚡ Fast</td><td>⭐⭐ Great</td></tr>
  <tr><td>hevc_amf</td><td>AMD</td><td>⚡ Fast</td><td>⭐⭐ Great</td></tr>
  <tr><td>hevc_qsv</td><td>Intel</td><td>⚡ Fast</td><td>⭐⭐ Good</td></tr>
</table>
<p>GPU encoders are <b>4–10× faster</b> with minimal quality loss.<br/>Pick the one matching your GPU brand.</p>`
  },
  hwdecode: {
    title: 'Hardware Decode (--hw-decode)',
    html: `<p>Uses your <b>GPU to decode</b> the source video instead of the CPU.</p>
<p>✅ <b>Faster</b> processing — less CPU load<br/>
✅ Best combined with a <b>GPU encoder</b><br/>
⚠️ May not work on all systems</p>`
  }
};

const tipPanel = document.getElementById('tooltip-panel');
const tipTitle = document.getElementById('tip-title');
const tipBody  = document.getElementById('tip-body');
let activeIcon = null;

document.querySelectorAll('.help-icon[data-tip]').forEach(icon => {
  icon.addEventListener('mouseenter', () => {
    const key = icon.dataset.tip;
    const tip = TIPS[key]; if (!tip) return;
    tipTitle.textContent = tip.title;
    tipBody.innerHTML    = tip.html;
    const r = icon.getBoundingClientRect();
    // Position to the right of icon; flip left if near right edge
    let left = r.right + 10;
    let top  = r.top + r.height / 2 - 20;
    if (left + 290 > window.innerWidth) left = r.left - 290;
    if (top + 300 > window.innerHeight) top = window.innerHeight - 310;
    tipPanel.style.left = left + 'px';
    tipPanel.style.top  = Math.max(8, top) + 'px';
    tipPanel.classList.add('show');
    icon.classList.add('active');
    activeIcon = icon;
  });
  icon.addEventListener('mouseleave', () => {
    tipPanel.classList.remove('show');
    icon.classList.remove('active');
    activeIcon = null;
  });
});



// ─── Boot ─────────────────────────────────────────────────────────────────────
(async () => {
  const s = await window.api.checkSetup();
  show(s.binaryExists ? 'main' : 'setup');
})();

// ─── Win controls ─────────────────────────────────────────────────────────────
document.getElementById('btn-min').onclick   = () => window.api.minimize();
document.getElementById('btn-max').onclick   = () => window.api.maximize();
document.getElementById('btn-close').onclick = () => window.api.close();

function show(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(name + '-screen').classList.add('active');
}

// ─── SETUP ────────────────────────────────────────────────────────────────────
const logEl   = document.getElementById('setup-log');
const dlWrap  = document.getElementById('dl-progress-wrap');
const dlFill  = document.getElementById('dl-fill');
const dlStat  = document.getElementById('dl-status');
const btnInst = document.getElementById('btn-install');

window.api.onSetupLog(({ type, data }) => {
  if (type === 'step') {
    setStep(data, 'active');
    dlWrap.style.display = 'block';
    dlFill.classList.add('anim');
    dlFill.style.width = '0%';
    return;
  }
  if (type === 'progress') {
    dlFill.classList.remove('anim');
    dlFill.style.width = data + '%';
    dlStat.textContent = `Downloading… ${data}%`;
    return;
  }
  if (type === 'ok') {
    const activeStep = document.querySelector('.step.active');
    if (activeStep) setStep(activeStep.id, 'done');
    logEl.classList.add('show');
    appendLog(data, 'ok');
    dlFill.classList.remove('anim');
    return;
  }
  if (type === 'info') {
    dlStat.textContent = data;
    return;
  }
  if (type === 'warn') {
    appendLog(data, 'info');
    return;
  }
  if (type === 'error') {
    const activeStep = document.querySelector('.step.active');
    if (activeStep) setStep(activeStep.id, 'error');
    logEl.classList.add('show');
    appendLog(data, 'err');
    btnInst.disabled = false;
    btnInst.innerHTML = '<span class="icon">🔄</span> Retry';
    return;
  }
  if (type === 'done') {
    dlStat.textContent = '✓ Ready!';
    dlFill.style.width = '100%';
    appendLog(data, 'ok');
    setTimeout(() => show('main'), 900);
  }
});

function setStep(id, state) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('active', 'done', 'error');
  el.classList.add(state);
  const ico = el.querySelector('.step-ico');
  if (state === 'active') ico.innerHTML = '<span class="spin">⚙</span>';
  if (state === 'done')   ico.textContent = '✓';
  if (state === 'error')  ico.textContent = '✗';
}
function appendLog(txt, cls) {
  const p = document.createElement('p');
  p.className = 'l-' + cls; p.textContent = txt;
  logEl.appendChild(p); logEl.scrollTop = logEl.scrollHeight;
}

btnInst.onclick = async () => {
  btnInst.disabled = true;
  btnInst.innerHTML = '<span class="spin">⚙</span> Installing…';
  const r = await window.api.runSetup();
  if (!r.success) {
    btnInst.disabled = false;
    btnInst.innerHTML = '<span class="icon">🔄</span> Retry';
  }
};

// ─── DROP ZONE ────────────────────────────────────────────────────────────────
const dz = document.getElementById('drop-zone');
dz.addEventListener('dragover',  e => { e.preventDefault(); dz.classList.add('over'); });
dz.addEventListener('dragleave', () => dz.classList.remove('over'));
dz.addEventListener('drop', e => {
  e.preventDefault(); dz.classList.remove('over');
  const valid = [...e.dataTransfer.files].filter(f => /\.(mp4|mov|avi|mkv|webm|mts|m2ts)$/i.test(f.name));
  if (!valid.length) return toast('No valid video files found', 'err');
  addFiles(valid.map(f => f.path));
});
dz.addEventListener('click', browse);
document.getElementById('browse-link').addEventListener('click', e => { e.stopPropagation(); browse(); });

async function browse() {
  const paths = await window.api.selectFiles();
  if (paths?.length) addFiles(paths);
}
function addFiles(paths) {
  const existing = new Set(files.map(f => f.path));
  let added = 0;
  paths.forEach(p => {
    if (existing.has(p)) return;
    const f = { path: p, name: p.split(/[\\/]/).pop(), status: 'waiting', meta: null, miniPct: 0 };
    files.push(f);
    added++;
    
    // Fetch metadata asynchronously
    window.api.getVideoMetadata(p).then(meta => {
      f.meta = meta;
      renderList();
    });
  });
  if (!added) return toast('Already in the list', 'err');
  renderList(); syncBtn();
}
function removeFile(p) { files = files.filter(f => f.path !== p); renderList(); syncBtn(); }

function formatDuration(secs) {
  if (!secs) return "0s";
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function renderList() {
  const el = document.getElementById('file-list');
  el.innerHTML = '';
  files.forEach(f => {
    const d = document.createElement('div');
    d.className = `fc ${f.status}`;
    d.dataset.path = f.path;
    const fileUrl = 'file:///' + f.path.replace(/\\/g, '/');
    const badgeLabels = { waiting:'Waiting', processing:'Processing...', done:'✓ Done', error:'✗ Error', cancelled:'⏹ Cancelled' };
    d.innerHTML = `
      <div class="fc-thumb" style="align-self:flex-start; margin-top:6px; width:96px; height:54px; padding:0; overflow:hidden; background:#000;">
        <video src="${fileUrl}" preload="metadata" muted style="width:100%; height:100%; object-fit:cover; pointer-events:none;"></video>
      </div>
      <div class="fc-info" style="flex-grow:1; display:flex; flex-direction:column; gap:4px;">
        <div class="fc-name" title="${f.path}">${f.name}</div>
        ${f.meta ? `
        <div style="display:flex; gap:6px; font-size:10px; color:var(--text-1);">
          <span style="background:var(--bg-3); padding:2px 6px; border-radius:4px; border:1px solid var(--border);">${f.meta.width}x${f.meta.height}</span>
          <span style="background:var(--bg-3); padding:2px 6px; border-radius:4px; border:1px solid var(--border);">${f.meta.fps} FPS</span>
          <span style="background:var(--bg-3); padding:2px 6px; border-radius:4px; border:1px solid var(--border);">${(f.meta.codec || '').toUpperCase()}</span>
          <span style="background:var(--bg-3); padding:2px 6px; border-radius:4px; border:1px solid var(--border);">&#x23F1; ${formatDuration(f.meta.duration)}</span>
        </div>
        ` : `<div class="fc-path">${f.path}</div>`}
        <div class="fc-mini-prog${f.status === 'processing' ? ' show' : ''}">
          <div class="fc-mini-fill" style="width:${f.miniPct || 0}%"></div>
        </div>
      </div>
      <span class="fc-badge ${f.status}" style="align-self:flex-start; margin-top:6px;">${badgeLabels[f.status] || f.status}</span>
      ${f.status === 'waiting' ? `<button class="fc-rm" data-p="${f.path}" style="align-self:flex-start; margin-top:6px;">✕</button>` : ''}
    `;
    el.appendChild(d);
  });
  el.querySelectorAll('.fc-rm').forEach(b => b.onclick = () => removeFile(b.dataset.p));
}
function syncBtn() {
  document.getElementById('btn-convert').disabled = !files.length || busy;
}

// ─── CONVERT ───────────────────────────────────────────────────────────────────────────────
document.getElementById('btn-convert').onclick = startConvert;
document.getElementById('btn-clear').onclick = () => {
  if (busy) return;
  files = []; renderList(); syncBtn();
  document.getElementById('preview').classList.remove('show');
  document.getElementById('progress-panel').classList.remove('show');
};

// Cancel ALL remaining queued files
document.getElementById('btn-cancel-all').onclick = () => {
  cancelAll = true;
  window.api.cancelConversion(); // also kill current process
  document.getElementById('btn-cancel-all').style.display = 'none';
  document.getElementById('btn-cancel-cur').style.display = 'none';
};
// Cancel only current file
document.getElementById('btn-cancel-cur').onclick = () => {
  cancelCurrent = true;
  window.api.cancelConversion();
};

async function startConvert() {
  if (busy || !files.length) return;
  busy = true; cancelAll = false; cancelCurrent = false;
  syncBtn();

  const opts = {
    crf:        parseInt(document.getElementById('opt-crf').value),
    encoder:    document.getElementById('opt-enc').value || undefined,
    hwDecode:   document.getElementById('opt-hwdecode').checked,
    autoCrop:   document.getElementById('opt-crop').checked,
    squeeze:    document.getElementById('opt-squeeze').checked,
    highQuality:document.getElementById('opt-hq').checked,
    outDir:     selectedOutDir
  };
  savePrefs();

  const panel    = document.getElementById('progress-panel');
  const fill     = document.getElementById('conv-fill');
  const pct      = document.getElementById('pp-pct');
  const label    = document.getElementById('pp-label');
  const logDiv   = document.getElementById('conv-log');
  const btnCancelCur = document.getElementById('btn-cancel-cur');
  const btnCancelAll = document.getElementById('btn-cancel-all');

  panel.classList.add('show');
  logDiv.innerHTML = '';
  document.getElementById('preview').classList.remove('show');
  btnCancelAll.style.display = 'inline-flex';
  btnCancelCur.style.display = 'block';

  let successCount = 0, errorCount = 0, cancelledCount = 0;

  for (let i = 0; i < files.length; i++) {
    const f = files[i];

    // Skip if cancelled or whole batch cancelled
    if (cancelAll || f.status === 'cancelled') {
      f.status = 'cancelled'; f.miniPct = 0;
      cancelledCount++;
      renderList(); continue;
    }

    cancelCurrent = false;
    f.status = 'processing'; f.miniPct = 0;
    renderList();
    label.textContent = `${f.name}  (${i+1}/${files.length})`;
    fill.style.width = '0%'; pct.textContent = '0%';

    window.api.removeProgressListener();
    let lastOutput = null;

    window.api.onProgress(({ type, data }) => {
      if (type === 'progress') {
        fill.style.width  = data.pct + '%';
        pct.textContent   = data.pct + '%';
        f.miniPct = data.pct;
        // Update mini bar without full re-render
        const card = document.querySelector(`[data-path="${CSS.escape(f.path)}"] .fc-mini-fill`);
        if (card) card.style.width = data.pct + '%';
        if (data.eta) document.getElementById('conv-eta').textContent = data.eta;
      } else if (type === 'log') {
        const p = document.createElement('div');
        p.textContent = data.trim();
        logDiv.appendChild(p); logDiv.scrollTop = logDiv.scrollHeight;
      } else if (type === 'done') {
        lastOutput = data.outputPath;
        fill.style.width = '100%'; pct.textContent = '100%';
        document.getElementById('conv-eta').textContent = '';
      } else if (type === 'cancelled') {
        f.status = 'cancelled';
      } else if (type === 'error') {
        const p = document.createElement('div');
        p.style.color = 'var(--danger)'; p.textContent = data;
        logDiv.appendChild(p);
      }
    });

    const result = await window.api.convertVideo({ inputPath: f.path, options: opts });

    if (result.cancelled) {
      f.status = 'cancelled'; f.miniPct = 0; cancelledCount++;
      toast(`⏹ Cancelled: ${f.name}`, '');
    } else if (result.success) {
      f.status = 'done'; f.miniPct = 100; successCount++;
      toast(`✓ ${f.name} converted!`, 'ok');
      if (i === files.length - 1) showPreview(f.path, result.outputPath);
    } else {
      f.status = 'error'; f.miniPct = 0; errorCount++;
      toast(`✗ Error: ${f.name}`, 'err');
    }
    renderList();
  }

  // Done — hide cancel buttons, update label
  btnCancelCur.style.display = 'none';
  btnCancelAll.style.display = 'none';
  label.textContent = cancelAll
    ? `Stopped — ${successCount} done, ${cancelledCount} cancelled`
    : `Finished — ${successCount} done${ errorCount ? ', ' + errorCount + ' errors' : '' }`;

  // Windows notification
  if (successCount > 0 || errorCount > 0) {
    const notifTitle = errorCount > 0 ? 'SuperView RS — Finished with errors' : 'SuperView RS — Done!';
    const notifBody  = errorCount > 0
      ? `${successCount} converted, ${errorCount} failed${cancelledCount ? ', ' + cancelledCount + ' cancelled' : ''}`
      : `${successCount} video${successCount > 1 ? 's' : ''} converted successfully ✔`;
    window.api.notify(notifTitle, notifBody);
  }

  busy = false; cancelAll = false; cancelCurrent = false;
  syncBtn();
}


async function showPreview(inPath, outPath) {
  const inUrl  = await window.api.getFileUrl(inPath);
  const outUrl = await window.api.getFileUrl(outPath);
  document.getElementById('vid-in').src   = inUrl;
  document.getElementById('vid-out').src  = outUrl;
  document.getElementById('out-path').textContent = outPath;
  document.getElementById('btn-open-folder').onclick = () => window.api.openFolder(outPath);
  const pv = document.getElementById('preview');
  pv.classList.add('show');
  pv.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function setPvMode(mode) {
  const grid = document.getElementById('pv-grid');
  const orig = document.getElementById('pv-orig');
  document.querySelectorAll('.pv-tab').forEach(t => t.classList.remove('on'));
  if (mode === 'sbs') {
    document.getElementById('tab-sbs').classList.add('on');
    grid.classList.remove('solo');
    orig.style.display = '';
  } else {
    document.getElementById('tab-single').classList.add('on');
    grid.classList.add('solo');
    orig.style.display = 'none';
  }
}

// ─── Options & UI ────────────────────────────────────────────────────────────
let selectedOutDir = null;
document.getElementById('btn-out-dir').onclick = async () => {
  const res = await window.api.selectOutFolder();
  if (res && res.length > 0) {
    selectedOutDir = res[0];
    document.getElementById('lbl-out-dir').textContent = selectedOutDir;
  }
};

document.getElementById('opt-crf').oninput = function() {
  document.getElementById('crf-val').textContent = this.value;
};

// ─── Toast ────────────────────────────────────────────────────────────────────
function toast(msg, type = '') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${type==='ok'?'✓':type==='err'?'✗':'ℹ'}</span> ${msg}`;
  document.getElementById('toasts').appendChild(el);
  setTimeout(() => el.remove(), 3500);
}