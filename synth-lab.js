// View and save the existing Tone rack. Audio generation stays in synth.html.
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const tools = byId('rackTools');
  const guide = byId('kbPanel');
  const presets = byId('presetPanel');
  const palette = byId('modulePalette');
  function expanded(id, open) {
    byId(id).setAttribute('aria-expanded', String(open));
  }
  function closeTools() {
    tools.classList.remove('open');
    expanded('rackMenu', false);
  }
  function closeGuide() {
    guide.classList.remove('open');
  }
  byId('rackMenu').addEventListener('click', () => {
    expanded('rackMenu', tools.classList.toggle('open'));
  });
  tools.addEventListener('click', e => {
    if (e.target.closest('button') && e.target.id !== 'midiBadge') closeTools();
  });
  byId('closeGuide').addEventListener('click', closeGuide);
  byId('browsePresets').addEventListener('click', () => {
    if (presets.hidden) presetPanelOpen(presets.dataset.cat || 'keys');
    else presetPanelClose();
  });
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('#rackMenu, #rackTools')) closeTools();
    if (!e.target.closest('#kbPanel, #kbToggle')) closeGuide();
    if (!e.target.closest('#modulePalette, #modulePaletteBtn')) modulePaletteClose();
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    closeTools();
    closeGuide();
    modulePaletteClose();
    resetPending();
  });
  function reflectMenus() {
    expanded('modulePaletteBtn', !palette.hidden);
    expanded('browsePresets', !presets.hidden);
    expanded('kbToggle', guide.classList.contains('open'));
  }
  const menuObserver = new MutationObserver(reflectMenus);
  for (const panel of [palette, presets, guide]) {
    menuObserver.observe(panel, { attributeFilter: ['class', 'hidden'] });
  }
  reflectMenus();

  // Audio and modulation are separate graphs. Show only actual neighbors
  // (a row of cards needn't be in series, especially in a hand-wired patch).
  const select = byId('traceModule');
  const links = byId('routeLinks');
  function trace(id) {
    select.value = id;
    if (links.contains(document.activeElement)) select.focus({ preventScroll: true });
    drawRoutes();
    modules[id]?.el.scrollIntoView({ block: 'nearest' });
  }
  function drawRoutes() {
    const id = select.value;
    const neighbors = new Set();
    links.replaceChildren();
    function edge(from, to, el, param) {
      const active = from === id || to === id;
      el.classList.toggle('trace', active);
      el.classList.toggle('quiet', !!id && !active);
      if (!active) return;
      const incoming = to === id;
      const other = modules[incoming ? from : to];
      if (!other) return;
      neighbors.add(other.id);
      const button = document.createElement('button');
      const label = moduleLabel(other);
      button.textContent = (incoming ? label + ' →' : '→ ' + label) + (param ? ' · ' + param : '');
      button.setAttribute('aria-label', (incoming ? 'From ' : 'To ') + label + (param ? ', modulates ' + param : ''));
      button.style.setProperty('--accent', CATEGORY_COLORS[other.def.category]);
      button.addEventListener('click', () => trace(other.id));
      links.append(button);
    }
    const connected = new Set();
    for (const c of cables) {
      connected.add(c.from.el);
      connected.add(c.to.el);
      edge(c.from.moduleId, c.to.moduleId, c.el);
    }
    for (const c of modCables) edge(c.from, c.to, c.el, c.param);
    synthCanvas.querySelectorAll('.port-circle').forEach(el => el.classList.toggle('connected', connected.has(el)));
    for (const m of Object.values(modules)) {
      m.el.classList.toggle('traced', m.id === id);
      m.el.classList.toggle('neighbor', neighbors.has(m.id));
    }
    if (id && !neighbors.size) links.textContent = 'No connections';
    else if (!id && select.options.length > 1) links.textContent = 'Select a module to trace its connections';
  }
  function refreshRoutes() {
    const ordered = rackOrder();
    const selected = select.value;
    select.replaceChildren(new Option('All modules', ''));
    for (const m of ordered) select.add(new Option(moduleLabel(m), m.id));
    if (modules[selected]) select.value = selected;
    const count = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
    byId('routeSummary').textContent = count(ordered.length, 'module') + ' · ' + count(cables.length, 'cable') +
      (modCables.length ? ' · ' + count(modCables.length, 'mod') : '');
    drawRoutes();
  }
  select.addEventListener('change', () => trace(select.value));
  synthCanvas.addEventListener('keydown', e => {
    const port = e.target.closest('.port');
    if (!port || !['Enter', ' '].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) tapPort(portInfoOf(port));
  });
  let queued = false;
  synthCanvas.addEventListener('rackchange', () => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { queued = false; refreshRoutes(); });
  });
  refreshRoutes();

  // Each named sound has its own record, so saving in two tabs doesn't
  // overwrite the entire library. Never persist a sample or an input device.
  const prefix = 'mt:synth:patch:v1:';
  const library = byId('patchLibrary');
  const nameField = byId('patchName');
  const status = byId('patchStatus');
  function storageError() {
    status.textContent = 'Could not access browser storage. Check site permissions and available space.';
  }
  function recall(name) {
    let patch;
    try {
      patch = JSON.parse(localStorage.getItem(prefix + name));
    } catch {
      storageError();
      return;
    }
    if (!validRack(patch) || !patch.m.length) {
      status.textContent = 'This patch is incomplete or incompatible with this version.';
      return;
    }
    if (Object.keys(modules).length && !confirm('Replace the current rack with “' + name + '”? Unsaved changes will be lost.')) return;
    buildPatch(patch);
    byId('presetNow').textContent = name;
    library.close();
    window.scrollTo(0, 0);
  }
  function listPatches() {
    const list = byId('patchList');
    list.replaceChildren();
    try {
      const names = Object.keys(localStorage).filter(k => k.startsWith(prefix)).map(k => k.slice(prefix.length)).sort();
      if (!names.length) status.textContent = 'No patches saved yet.';
      for (const name of names) {
        const row = document.createElement('div');
        const title = document.createElement('span');
        title.textContent = name;
        const load = document.createElement('button');
        load.className = 'synth-btn';
        load.textContent = 'Load';
        load.setAttribute('aria-label', 'Load ' + name);
        load.addEventListener('click', () => recall(name));
        const del = document.createElement('button');
        del.className = 'synth-btn patch-delete';
        del.textContent = 'Delete';
        del.setAttribute('aria-label', 'Delete ' + name);
        del.addEventListener('click', () => {
          if (!confirm('Delete “' + name + '” from this browser?')) return;
          try { localStorage.removeItem(prefix + name); } catch { storageError(); return; }
          status.textContent = 'Patch deleted.';
          listPatches();
        });
        row.append(title, load, del);
        list.append(row);
      }
    } catch { storageError(); }
  }
  byId('openPatches').addEventListener('click', () => {
    nameField.value = '';
    status.textContent = '';
    listPatches();
    library.showModal();
    nameField.focus();
  });
  byId('patchForm').addEventListener('submit', event => {
    event.preventDefault();
    const name = nameField.value.trim();
    if (!name) { status.textContent = 'Enter a name for this patch.'; return; }
    const patch = serializePatch();
    if (!patch.m.length) { status.textContent = 'Add a module before saving.'; return; }
    if (!validRack(patch)) {
      status.textContent = 'Remove samples and live inputs before saving a patch.';
      return;
    }
    try {
      if (localStorage.getItem(prefix + name) !== null && !confirm('Overwrite “' + name + '”?')) return;
      localStorage.setItem(prefix + name, JSON.stringify(patch));
    } catch { storageError(); return; }
    byId('presetNow').textContent = name;
    status.textContent = 'Saved in this browser.';
    listPatches();
  });

  // Tap the limiter in parallel. The analyser has no connection back to
  // the speakers and cannot double the gain or change the recorded signal.
  const canvas = byId('scope');
  const ctx = canvas.getContext('2d');
  const peak = byId('scopePeak');
  let analyser;
  try {
    analyser = Tone.getContext().rawContext.createAnalyser();
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = .68;
    masterOut().connect(analyser);
  } catch {
    peak.textContent = 'Monitor unavailable';
    document.querySelectorAll('.lab-monitor button').forEach(b => { b.disabled = true; });
    return;
  }
  const spectrum = new Float32Array(analyser.frequencyBinCount);
  const wave = new Float32Array(analyser.fftSize);
  const binHz = analyser.context.sampleRate / analyser.fftSize;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let timeMode = false, held = false, visible = false, frame = 0, last = -Infinity;
  let width, height, gradient;
  function draw() {
    const bottom = height - 15;
    ctx.clearRect(0, 0, width, height);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(155,184,207,.14)';
    ctx.fillStyle = '#acaba7';
    ctx.font = '10px monospace';
    ctx.beginPath();
    for (let row = 0; row <= 4; row++) {
      const y = Math.round(bottom * row / 4) + .5;
      ctx.moveTo(0, y); ctx.lineTo(width, y);
    }
    const ticks = timeMode ? (width > 520 ? 10 : 5) : (width > 520 ? 9 : 3);
    for (let i = 0; i <= ticks; i++) {
      const x = Math.round(width * i / ticks);
      ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, bottom);
      ctx.textAlign = i === 0 ? 'left' : i === ticks ? 'right' : 'center';
      const hz = 32 * Math.pow(2, 9 * i / ticks);
      const label = hz < 1000 ? Math.round(hz) : Math.round(hz / 1000) + 'k';
      ctx.fillText(timeMode ? Math.round(i / ticks * 20) + ' ms' : label, x, height - 2);
    }
    ctx.stroke();
    ctx.beginPath();
    if (timeMode) {
      // Align the first rising zero crossing to steady a sustained note.
      let start = 1;
      while (start < wave.length / 2 && !(wave[start - 1] <= 0 && wave[start] > 0)) start++;
      if (start >= wave.length / 2) start = 0;
      const samples = Math.min(wave.length - start, Math.round(analyser.context.sampleRate * .02));
      for (let i = 0; i < samples; i++) {
        ctx.lineTo(width * i / (samples - 1), bottom * (.5 - .49 * wave[start + i]));
      }
    } else {
      let bin = Math.max(1, Math.round(32 / binHz));
      for (let x = 0; x < width; x += 2) {
        const next = Math.min(spectrum.length - 1, Math.round(32 * Math.pow(2, 9 * (x + 2) / width) / binHz));
        let db = spectrum[bin];
        while (bin < next) db = Math.max(db, spectrum[++bin]);
        ctx.lineTo(x, bottom * Math.min(1, Math.max(0, (-db - 6) / 84)));
      }
    }
    ctx.strokeStyle = '#73e3ee';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (!timeMode) {
      ctx.lineTo(width, bottom); ctx.lineTo(0, bottom);
      ctx.fillStyle = gradient;
      ctx.fill();
    }
  }
  function sample(now) {
    frame = requestAnimationFrame(sample);
    if (now - last < (reduced.matches ? 100 : 1000 / 30)) return;
    last = now;
    analyser.getFloatFrequencyData(spectrum);
    analyser.getFloatTimeDomainData(wave);
    let best = 1;
    for (let i = 2; i < spectrum.length; i++) if (spectrum[i] > spectrum[best]) best = i;
    const label = spectrum[best] < -78 ? 'Play a key' : 'Peak ' + Math.round(best * binHz) + ' Hz';
    // Stop repainting a static display once the last note has faded.
    if (label === 'Play a key' && peak.textContent === label) return;
    if (peak.textContent !== label) peak.textContent = label;
    draw();
  }
  function run() {
    cancelAnimationFrame(frame);
    if (visible && !held && !document.hidden) frame = requestAnimationFrame(sample);
  }
  spectrum.fill(-Infinity);
  new ResizeObserver(() => {
    const scale = Math.min(2, devicePixelRatio);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, 'rgba(90,229,242,.55)');
    gradient.addColorStop(1, 'rgba(90,229,242,.01)');
    draw();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); }).observe(canvas);
  document.addEventListener('visibilitychange', run);
  function mode(waveform) {
    timeMode = waveform;
    byId('modeWave').setAttribute('aria-pressed', String(timeMode));
    byId('modeFFT').setAttribute('aria-pressed', String(!timeMode));
    canvas.setAttribute('aria-label', 'Master ' + (timeMode ? 'waveform' : 'spectrum in hertz'));
    draw();
  }
  byId('modeWave').addEventListener('click', () => mode(true));
  byId('modeFFT').addEventListener('click', () => mode(false));
  byId('freezeScope').addEventListener('click', e => {
    held = !held;
    e.currentTarget.setAttribute('aria-pressed', String(held));
    run();
  });
})();
