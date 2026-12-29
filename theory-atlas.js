// The harmonic atlas. Musical state is expressed in degrees so the same
// progression follows a change of tonic, spelling or chord size.
(() => {
  'use strict';
  const T = Theory, $ = id => document.getElementById(id);
  const all = selector => [...$('atlas').querySelectorAll(selector)];
  const pressed = (el, state) => el.setAttribute('aria-pressed', String(state));
  const option = (label,value) => new Option(label,value);
  const button = (text, action) => {
    const el = document.createElement('button');
    el.textContent = text;
    el.onclick = action;
    return el;
  };
  const ascii = pitch => T.sharps[pitch].replace('♯','#');
  const query = new URLSearchParams(location.search);
  const practiceLink = ['echo','mastery','leading','pulse'].includes(query.get('practice'));
  const requested = (query.get('root') || '').replace('#','♯').replace('b','♭');
  let root = Math.max(0,T.sharps.indexOf(requested),T.flats.indexOf(requested));
  let scale = T.scales.find(s => s.name === query.get('scale')) || T.scales[0];
  if (practiceLink) {
    if (!query.has('root')) root = 9;
    if (!query.has('scale')) scale = T.scales.find(s => s.name ===
      (['leading','pulse'].includes(query.get('practice')) ? 'Dorian' : 'Pentatonic Minor'));
  }
  let pentOpen = query.get('practice') === 'pentatonic';
  const exploring = () => view === 'modes' && pentOpen;
  let view = 'scales', notes, chords, selected = 0, seventh = false;
  let intervals = [0,4,7], loop = false;
  let situation = Situations.list.find(s => s.id === query.get('situation')) || Situations.list[0];
  let shape = query.get('shape') === 'fourths' ? 'fourths' : 'fifths', stuckKeys = [];
  const drafts = new Map();
  const base = () => 48 + root;
  const pitchName = pitch => T.pitchName(notes,pitch);
  const shortName = s => s.name.split(' (')[0];
  const noteTags = n => `<strong>${n.name}</strong><small>${n.label}</small>`;
  const mapping = 'awsedftgyhujk';
  const compact = matchMedia('(max-width:600px)');
  const SYNTH_GUIDE_SCALES = {
    'Major (Ionian)': 'Major', 'Natural Minor (Aeolian)': 'Natural Minor', 'Dorian': 'Dorian', 'Phrygian': 'Phrygian',
    'Lydian': 'Lydian', 'Mixolydian': 'Mixolydian', 'Locrian': 'Locrian', 'Harmonic Minor': 'Harmonic Minor',
    'Melodic Minor': 'Melodic Minor', 'Pentatonic Major': 'Major Pentatonic', 'Pentatonic Minor': 'Minor Pentatonic',
    'Blues': 'Blues', 'Phrygian Dominant': 'Phrygian Dominant', 'Double Harmonic Major': 'Double Harmonic',
    'Hungarian Minor': 'Hungarian Minor', 'Hijaz': 'Phrygian Dominant',
  };

  // Schedule on the audio clock. A separate bus lets a musician play on
  // top of a loop, and makes Stop silence even notes scheduled in advance.
  let context, wave, bus, keysBus, generation = 0, frame;
  const held = new Map();
  let sounding = [], restore = null;
  function highlight() {
    if (onNeck()) {
      const plucked = new Set([...held.values()].map(note => note.tile));
      cells.forEach(c => c.tile.classList.toggle('plucked',plucked.has(c.tile)));
    }
    const active = [...sounding, ...held.keys()];
    const pitches = new Set(active.map(T.pc));
    // Exact octaves on the keyboard. Fold out-of-range tones into view.
    const low = compact.matches ? 60 : 48;
    const keys = new Set(active.map(m => m < low || m > 72 ? low+T.pc(m) : m));
    all('[data-pitch]').forEach(el => el.classList.toggle('sounding',
      el.dataset.midi ? keys.has(+el.dataset.midi) : pitches.has(+el.dataset.pitch)));
  }
  function status(text) {
    if (view === 'practice') {
      if ($('practice').dataset.active !== 'pulse') $('studioReadout').textContent = text || 'Standard tuning · High E on top';
      return;
    }
    const display = exploring() ? $('pentReadout') : onNeck() ? $(improvise ? 'jamNote' : 'fretReadout') : $('playing');
    if (!text && !exploring() && onNeck() && improvise) text = jam.hint();
    text ||= onNeck() ? 'Tap a note to hear it' : 'Play the keys';
    if (display.textContent !== text) display.textContent = text;
  }
  function silence(node) {
    if (!node) return;
    node.gain.setTargetAtTime(0,context.currentTime,.006);
    setTimeout(() => node.disconnect(),60);
  }
  function stop() {
    if (view === 'practice') studio.interrupt();
    drill.interrupt();
    jam.stopLoop();
    generation++;
    cancelAnimationFrame(frame);
    silence(bus);
    silence(keysBus);
    bus = keysBus = null;
    held.clear();
    sounding = [];
    highlight();
    all('.current').forEach(el => el.classList.remove('current'));
    $('stop').disabled = true;
    $('playLine').textContent = '▶ Play';
    restore?.();
    restore = null;
    status();
  }
  async function unlock() {
    if (!context) {
      context = new (window.AudioContext || window.webkitAudioContext)();
      wave = context.createPeriodicWave(new Float32Array(6),new Float32Array([0,1,.29,.14,.055,.025]));
    }
    if (context.state !== 'running') await context.resume();
  }
  function makeBus() {
    const output = context.createGain();
    output.connect(context.destination);
    return output;
  }
  // Held notes keep most of their level until just before they end, so a low
  // note under a whole phrase is still there when the last chord arrives.
  function voice(output,midi,start,seconds,level,sustain = false) {
    const osc = context.createOscillator(), env = context.createGain();
    osc.setPeriodicWave(wave);
    osc.frequency.value = AudioCore.freqFromMidi(midi);
    env.gain.setValueAtTime(0,start);
    env.gain.linearRampToValueAtTime(level,start+.014);
    env.gain.exponentialRampToValueAtTime(level*(sustain ? .72 : .44),
      start+(sustain ? Math.max(seconds*.76,seconds-.4) : seconds*.76));
    env.gain.exponentialRampToValueAtTime(.0001,start+seconds+.09);
    osc.connect(env).connect(output);
    osc.start(start);
    osc.stop(start+seconds+.1);
  }
  function unavailable() {
    stop();
    if (drill.active()) $('earPrompt').textContent = 'Check browser audio settings, then try again.';
    status('Sound unavailable. Check browser audio settings.');
  }
  async function key(midi,caption,tile) {
    const ticket = generation;
    try {
      await unlock();
      if (generation !== ticket) return;
      keysBus ||= makeBus();
      voice(keysBus,midi,context.currentTime,.68,.115);
      const stamp = {tile};
      held.set(midi,stamp);
      highlight();
      if (!bus) status(caption || pitchName(midi));
      setTimeout(() => {
        if (held.get(midi) !== stamp) return;
        held.delete(midi);
        highlight();
        if (!bus && !held.size && !onNeck()) status();
      },600);
    } catch { unavailable(); }
  }
  async function play(events, repeat, repeatFrom = 0) {
    stop();
    const ticket = generation;
    $('stop').disabled = false;
    try {
      await unlock();
      if (ticket !== generation) return;
      bus = makeBus();
      let next = context.currentTime+.02, ringing = [];
      const pending = [];
      // An event may also start notes that outlast it: hold:[{midi,seconds}].
      function schedule(from = 0) {
        for (let i=from; i<events.length; i++) {
          const e = events[i];
          const start = next;
          next += e.seconds;
          pending.push({...e,start});
          const level = e.level || .18 / Math.sqrt(e.midi.length);
          e.midi.forEach((n,i) => voice(bus,n,start + (e.strum ? i*.033 : 0),
            e.seconds*.94,level));
          e.hold?.forEach(h => voice(bus,h.midi,start,h.seconds*.97,level,true));
        }
      }
      schedule();
      function tick() {
        if (ticket !== generation) return;
        const now = context.currentTime;
        if (now >= next-.15 && repeat?.()) schedule(repeatFrom);
        if (now >= next) {
          bus.disconnect();
          bus = null;
          sounding = [];
          highlight();
          all('.current').forEach(el => el.classList.remove('current'));
          $('stop').disabled = true;
          $('playLine').textContent = '▶ Play';
          restore?.();
          restore = null;
          status();
          events.at(-1).done?.();
          return;
        }
        while (pending.length && pending[0].start <= now) {
          const event = pending.shift();
          event.begin?.();
          ringing = ringing.filter(h => h.end > event.start+.05);
          event.hold?.forEach(h => ringing.push({midi:h.midi,end:event.start+h.seconds}));
          sounding = event.blind ? [] : [...event.midi,...ringing.map(h => h.midi)];
          highlight();
          status(event.label);
          all('.current').forEach(el => el.classList.remove('current'));
          event.tile?.classList.add('current');
          if (event.cue) {
            event.cue.classList.add('current');
            reveal(event.tile);
          }
        }
        frame = requestAnimationFrame(tick);
      }
      tick();
    } catch { unavailable(); }
  }
  const phrase = (steps,label,tonic = base(),blind = false) =>
    steps.map((n,i) => ({midi:[tonic+n,...(i === 0 ? [tonic-12] : [])],
      seconds:i === steps.length-1 ? .66 : .33, label, blind}));
  const runScale = (s,tonic,label) => {
    const up = s.degrees.map(d => d.step);
    play(phrase([...up,12,...up.reverse()],label,tonic));
  };
  const soundChord = (midi,label,broken = false) => play(broken
    ? midi.map(n => ({midi:[n],label,seconds:.4}))
    : [{midi,label,seconds:1.6}]);
  $('stop').onclick = stop;
  document.addEventListener('visibilitychange',() => { if (document.hidden) stop(); });
  window.addEventListener('pagehide',stop);
  window.addEventListener('keydown',e => {
    if (e.key === 'Escape') return stop();
    if (drill.active() || view === 'practice') return;
    if (e.altKey || e.metaKey || e.ctrlKey || e.repeat ||
        e.target.matches('select, input, textarea, [contenteditable]')) return;
    const i = mapping.indexOf(e.key.toLowerCase());
    if (i !== -1) key(60+i);
  });

  function piano() {
    const count = compact.matches ? 1 : 2;
    const total = count*7+1;
    const picked = view === 'stuck' ? stuckKeys : view === 'builder' ? intervals.map(i => T.pc(i+root)) :
      view === 'chords' ? chords[selected].tones.map(n => n.pitch) : notes.map(n => n.pitch);
    const tonic = view === 'chords' ? chords[selected].root.pitch :
      view === 'stuck' ? T.pc(root+Situations.shapes[shape].home) : root;
    const keys = [];
    let whites = 0;
    for (let i=0; i<=count*12; i++) {
      const pitch = i%12, white = T.natural.includes(pitch);
      const midi = (count === 2 ? 48 : 60)+i;
      const el = button(pitchName(pitch),() => key(midi));
      el.dataset.pitch = pitch;
      el.dataset.midi = midi;
      el.setAttribute('aria-label',pitchName(pitch)+' octave '+(Math.floor(midi/12)-1));
      el.className = white ? 'ivory' : 'ebony';
      if (picked.includes(pitch)) el.classList.add(pitch === tonic ? 'tonic' : 'included');
      el.style.left = 100*(whites - (white ? 0 : .31))/total+'%';
      el.style.width = 100*(white ? 1 : .62)/total+'%';
      if (white) whites++;
      keys.push(el);
    }
    $('theoryPiano').replaceChildren(...keys);
    highlight();
  }
  compact.addEventListener('change',piano);

  // Twelve positions, with the tonic at noon. Each line inside the circle
  // joins alternate scale notes, the same motion used to stack thirds.
  function wheel() {
    const point = (i,r) => [150+r*Math.sin(i*Math.PI/6),150-r*Math.cos(i*Math.PI/6)];
    const ring = (r,c) => `<circle cx="150" cy="150" r="${r}" class="${c}"/>`;
    const path = (a,b) => `<path d="M${a}L${b}"/>`;
    let svg = ring(146,'outer') + ring(143,'') + ring(135,'')+ring(117,'')+ring(90,'')+ring(83,'outer');
    for (let i=0; i<144; i++) {
      svg += path(point(i/12,i%12 ? i%3 ? 139 : 136 : 131),point(i/12,143));
    }
    for (let i=0; i<12; i++) svg += path(point(i,46),point(i,90));
    svg += '<g class="constellation">';
    notes.forEach((n,i) => {
      svg += path(point(n.step,83),point(notes[(i+2)%notes.length].step,83));
      svg += path(point(n.step,83),point(n.step,102));
    });
    svg += `<polygon points="${notes.map(n => point(n.step,83)).join(' ')}"/></g>`;
    svg += ring(47,'rim')+ring(43,'rim')+ring(37,'core');
    for (let i=0; i<12; i+=3) {
      svg += `<polygon class="star" points="${[point(i,53),point(i+.14,43),point(i,36),point(i-.14,43)].join(' ')}"/>`;
    }
    $('wheel').innerHTML = `<svg viewBox="0 0 300 300" aria-hidden="true">${svg}</svg>
      <div class="center-note" aria-hidden="true">${notes[0].name}<small>Tonic</small></div>`;
    for (let i=0; i<12; i++) {
      const [x,y] = point(i,116), pitch = T.pc(root+i);
      const el = button(pitchName(pitch),() => key(base()+i));
      el.style.left = x/3+'%';
      el.style.top = y/3+'%';
      el.dataset.pitch = pitch;
      el.setAttribute('aria-label','Play '+pitchName(pitch));
      if (notes.some(n => n.step === i)) el.className = i ? 'included' : 'tonic';
      $('wheel').append(el);
    }
  }
  // The fretboard uses the same scale spelling and audio clock as the piano.
  let improvise = query.get('practice') === 'improvise';
  let guitar = improvise || query.get('instrument') === 'guitar', degrees = false, repeatScale = false;
  let cells = [], route = [];
  const onNeck = () => view === 'practice' || exploring() || (guitar && view === 'scales');
  const strings = ['', 'High E','B','G','D','A','Low E'];
  const range = $('fretRange'), board = $('neckBoard');
  range.add(option('Full neck','all'));
  for (let f=0; f<=17; f++) range.add(option('Frets '+f+'–'+(f+5),f));
  range.value = query.get('fret') || (practiceLink ? '5' : '');
  if (!range.value) range.value = matchMedia('(max-width:1160px)').matches ? '0' : 'all';

  $('choosePiano').onclick = () => { guitar = improvise = false; show('scales'); };
  $('chooseGuitar').onclick = () => { guitar = true; improvise = false; show('scales'); };
  $('chooseChamber').onclick = () => { guitar = improvise = true; show('scales'); };
  $('neckNotes').onclick = () => { degrees = false; labelFrets(); };
  $('neckDegrees').onclick = () => { degrees = true; labelFrets(); };
  range.onchange = () => {
    if (view === 'practice') return show(view);
    if (exploring()) { stop(); pent.paintNeck(); return; }
    if (improvise) { drawNeck(); jam.refresh(); return; }
    const practice = drill.active();
    stop();
    drawNeck();
    if (practice) drill.open(cells,route,false);
  };
  $('fretBack').onclick = () => { range.selectedIndex--; range.onchange(); };
  $('fretNext').onclick = () => { range.selectedIndex++; range.onchange(); };

  function labelFrets() {
    pressed($('neckNotes'),!degrees);
    pressed($('neckDegrees'),degrees);
    cells.forEach(c => c.tile.firstChild.textContent = degrees ? c.note.label : c.note.name);
  }
  function describe(c) {
    return c.note.name+' · '+strings[c.string]+' · '+(c.fret ? 'fret '+c.fret : 'open');
  }
  const drill = createFretEar({
    prepare:async () => { await unlock(); return context; },
    play, stop, key, reveal, describe, pitchName
  });
  $('findByEar').onclick = () => {
    closeQuiz();
    drill.open(cells,route,true);
  };
  function pluck(c) {
    reveal(c.tile);
    if (view === 'practice') return studio.tap(c);
    if (drill.active()) return drill.tap(c);
    key(c.midi,describe(c),c.tile);
  }
  function reveal(tile) {
    const scroller = $('neckScroll');
    const rect = tile.getBoundingClientRect(), frame = scroller.getBoundingClientRect();
    const left = frame.left+board.querySelector('.string-name').offsetWidth;
    if (rect.left < left || rect.right > frame.right) {
      scroller.scrollLeft += rect.left-(left+frame.right-rect.width)/2;
    }
  }
  function windowFrets() {
    return range.value === 'all' ? {first:0,last:22} : {first:+range.value,last:+range.value+5};
  }
  function drawNeck(mapNotes = notes, pathNotes = notes, bounds = windowFrets()) {
    const {first,last} = bounds;
    $('fretBack').disabled = windowFrets().first === 0;
    $('fretNext').disabled = windowFrets().last === 22;
    $('neckRoot').textContent = notes[0].name+' root';
    $('neckOpen').hidden = first !== 0;
    const link = new URLSearchParams({instrument:'guitar',root:ascii(root),scale:scale.name,fret:range.value});
    $('neckLink').href = 'theory.html?'+link;
    link.set('practice','ear');
    $('earLink').href = 'theory.html?'+link;
    $('neckScroll').scrollLeft = 0;
    board.classList.toggle('full',range.value === 'all');
    board.style.minWidth = last-first > 5 && range.value !== 'all' ? (last-first+2)*40+'px' : '';
    board.style.setProperty('--frets',last-first+1);
    board.replaceChildren();
    function place(el,row,col,cls) {
      el.style.gridRow = row;
      el.style.gridColumn = col;
      el.className = cls;
      board.append(el);
      return el;
    }
    function part(row,col,cls,text = '') {
      const el = place(document.createElement('span'),row,col,cls);
      el.setAttribute('aria-hidden','true');
      el.textContent = text;
      return el;
    }
    for (let f=first; f<=last; f++) {
      const col = f-first+2;
      part(1,col,'fret-number',f);
      const strip = part('2 / 8',col,f ? 'neck-col' : 'neck-col nut');
      strip.dataset.fret = f;
      if ([3,5,7,9,15,17,19,21].includes(f)) strip.append(document.createElement('i'));
      if (f === 12) strip.append(document.createElement('i'),document.createElement('i'));
    }
    strings.slice(1).forEach((name,i) => {
      part(i+2,'2 / -1','wire').style.height = (1+i*.48)+'px';
      part(i+2,1,'string-name',i === 0 ? 'e' : name.slice(-1));
    });
    cells = T.guitarMap(mapNotes,first,last);
    route = pathNotes ? T.guitarPath(cells,pathNotes) : [];
    for (const c of cells) {
      const el = button('',() => pluck(c));
      el.append(document.createElement('span'));
      el.setAttribute('aria-label','Play '+describe(c)+', string '+c.string+', degree '+c.note.label);
      el.dataset.string = c.string;
      el.dataset.fret = c.fret;
      el.tabIndex = c === (route[0] || cells[0]) ? 0 : -1;
      c.tile = place(el,c.string+1,c.fret-first+2,c.note.step ? 'tone' : 'tonic');
    }
    labelFrets();
    if (view === 'practice') {
      status();
      return {cells,route};
    }
    if (exploring()) return status();
    $('neckPath').replaceChildren();
    let group, string;
    for (const c of route) {
      if (c.string !== string) {
        string = c.string;
        group = document.createElement('span');
        group.textContent = strings[string];
        $('neckPath').append(group);
      }
      c.cue = button(c.fret,() => pluck(c));
      c.cue.setAttribute('aria-label','Play '+describe(c));
      group.append(c.cue);
    }
    status();
  }
  // A single tab stop for the whole board. Follow a string horizontally,
  // or move to the closest scale tone on the adjoining string.
  board.onfocusin = e => {
    board.querySelector('[tabindex="0"]').tabIndex = -1;
    e.target.tabIndex = 0;
    reveal(e.target);
  };
  board.onkeydown = e => {
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const {string,fret} = e.target.dataset;
    const across = e.key === 'ArrowLeft' || e.key === 'ArrowRight';
    const direction = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
    const next = cells.filter(c => !c.tile.hidden && (across
      ? c.string === +string && (c.fret-fret)*direction > 0
      : c.string === +string+direction));
    next.sort((a,b) => Math.abs(a.fret-fret)-Math.abs(b.fret-fret));
    next[0]?.tile.focus();
  };
  const practiceTempo = $('practiceTempo');
  for (let bpm=40; bpm<=160; bpm+=5) practiceTempo.add(option(bpm+' BPM',bpm));
  practiceTempo.value = 90;
  practiceTempo.onchange = stop;
  $('neckLoop').onclick = () => {
    repeatScale = !repeatScale;
    pressed($('neckLoop'),repeatScale);
  };
  function playFingering() {
    if (restore) return stop();
    // The final root doubles as the first beat of the next octave.
    play([...route,...route.slice(0,-1).reverse()].map(c => ({
      midi:[c.midi],seconds:60/+practiceTempo.value,label:describe(c),tile:c.tile,cue:c.cue
    })),() => repeatScale,1);
    $('playScale').textContent = '■ Stop';
    restore = () => { $('playScale').textContent = '▶ Play scale'; };
  }

  // Share the existing guitar neck and progression editor. A preset is
  // independent of the editor's draft until the musician chooses Edit.
  const jam = (() => {
    const pattern = $('jamPattern'), tempo = $('jamTempo'), beats = $('jamBeats');
    const strip = $('jamLine'), pulse = $('jamPulse'), volume = $('jamVolume');
    const labels = {root:'root',tone:'chord tone',scale:'scale tone',tension:'tension'};
    let line = [], indices, current = 0, player = null, running = false, hint = '';
    const settings = {
      bpm:() => +tempo.value, beats:() => +beats.value,
      pulse:() => pulse.getAttribute('aria-pressed') === 'true',
      volume:() => +volume.value/100
    };
    for (let bpm=40; bpm<=180; bpm+=5) tempo.add(option(bpm+' BPM',bpm));
    tempo.value = 75;

    function restoreLink() {
      if (!improvise) return;
      const select = (el,value) => {
        if ([...el.options].some(o => o.value === value)) el.value = value;
      };
      select(pattern,query.get('pattern'));
      select(tempo,query.get('bpm'));
      select(beats,query.get('beats'));
      pressed(pulse,query.get('pulse') !== 'off');
      if (pattern.value !== 'draft') return;
      const encoded = query.get('line') || '';
      const size = query.get('size') === '7';
      const count = T.chordsFor(T.notesFor(root,scale),size).length;
      if (/^[0-6]{1,16}$/.test(encoded) && [...encoded].every(i => +i < count)) {
        seventh = size;
        drafts.set(scale,{line:[...encoded].map(Number),history:[]});
      }
    }
    function link() {
      const params = new URLSearchParams({practice:'improvise',root:ascii(root),scale:scale.name,
        fret:range.value,pattern:pattern.value,bpm:tempo.value,beats:beats.value});
      if (!settings.pulse()) params.set('pulse','off');
      if (pattern.value === 'draft') {
        params.set('line',indices.join(''));
        params.set('size',seventh ? '7' : '3');
      }
      $('jamLink').href = 'theory.html?'+params;
    }
    function paintNeck() {
      const chord = line[current];
      for (const c of cells) {
        const role = Chamber.role(c.note,chord);
        c.tile.dataset.role = role;
        const label = labels[role];
        c.tile.setAttribute('aria-label','Play '+describe(c)+', '+label+' over '+chord.name);
      }
      const [a,b] = Chamber.move(cells,chord);
      hint = Chamber.tip(chord,line[(current+1)%line.length],b.note);
      $('jamNote').textContent = hint;
      $('jamMove').classList.toggle('whole',Math.abs(a.fret-b.fret) === 2);
      $('jamIdea').textContent = 'Try this · '+strings[a.string]+' string';
      [a,b].forEach((c,i) => {
        const el = $('jamMove').children[i];
        el.textContent = c.note.name+' · '+(c.fret ? 'fret '+c.fret : 'open');
        el.setAttribute('aria-label','Play '+describe(c));
        el.onclick = () => pluck(c);
      });
    }
    function selectChord(i) {
      current = i;
      const chord = line[i], tile = strip.children[i];
      [...strip.children].forEach((el,j) => pressed(el,j === i));
      if (tile.offsetLeft < strip.scrollLeft || tile.offsetLeft+tile.offsetWidth > strip.scrollLeft+strip.clientWidth) {
        strip.scrollLeft = tile.offsetLeft-(strip.clientWidth-tile.offsetWidth)/2;
      }
      $('jamLive').textContent = chord.name+' · '+chord.tones.map(n => n.name).join(' ');
      $('jamNext').textContent = line.length === 1 ? 'Hold' : 'Next · '+line[(i+1)%line.length].name;
      paintNeck();
    }
    function drawMeter() {
      $('jamMeter').replaceChildren(...Array.from({length:settings.beats()},() => document.createElement('i')));
    }
    function beat(i,n) {
      if (current !== i) selectChord(i);
      [...$('jamMeter').children].forEach((el,j) => el.classList.toggle('on',n === j));
    }
    function stopLoop() {
      if (!running) return;
      running = false;
      player?.stop();
      player = null;
      $('jamPlay').textContent = '▶ Play loop';
      beat(current,-1);
    }
    async function start(i) {
      stop();
      const ticket = generation;
      running = true;
      $('stop').disabled = false;
      $('jamPlay').textContent = '■ Stop loop';
      selectChord(i);
      try {
        await unlock();
        if (generation !== ticket) return;
        player = Chamber.run(context,line,i,settings,beat);
      } catch { unavailable(); }
    }
    function draw() {
      const presets = Chamber.presets(T,scale,notes);
      pattern.querySelector('[value=four]').disabled = !presets.four;
      pattern.querySelector('[value=draft]').disabled = !draft().line.length;
      if (pattern.selectedOptions[0].disabled) pattern.value = 'two';
      const custom = pattern.value === 'draft';
      indices = custom ? draft().line : presets[pattern.value];
      const palette = custom ? chords : T.chordsFor(notes,true);
      line = indices.map(i => palette[i]);
      strip.replaceChildren(...line.map((c,i) => {
        const el = button('',() => {
          if (running) return start(i);
          selectChord(i);
          soundChord(T.chordMidi(c),c.name);
        });
        const roman = document.createElement('small'), name = document.createElement('strong');
        roman.textContent = c.roman;
        name.textContent = c.name;
        el.append(roman,name);
        el.setAttribute('aria-label','Chord '+(i+1)+', '+c.name);
        return el;
      }));
      drawMeter();
      selectChord(0);
      link();
    }
    $('jamPlay').onclick = () => {
      if (running) return stop();
      start(current);
      if ($('neckBoard').getBoundingClientRect().bottom > innerHeight-10) {
        const header = $('jamMove').getBoundingClientRect().bottom-$('scales').getBoundingClientRect().top;
        $(header+80 < innerHeight ? 'scales' : 'chamber').scrollIntoView({block:'start'});
      }
    };
    pulse.onclick = () => { pressed(pulse,!settings.pulse()); link(); };
    volume.oninput = () => player?.volume(settings.volume());
    tempo.onchange = link;
    beats.onchange = () => {
      drawMeter();
      link();
    };
    pattern.onchange = () => {
      const resume = running;
      stop();
      draw();
      if (resume) start(0);
    };
    $('jamEdit').onclick = () => {
      if (pattern.value !== 'draft') {
        seventh = true;
        edit(indices.slice());
      }
      $('tempo').value = tempo.value;
      show('progressions');
      $('line').scrollIntoView({block:'center'});
    };
    $('jamFromLine').onclick = () => {
      pattern.value = 'draft';
      tempo.value = $('tempo').value;
      beats.value = '2';
      guitar = improvise = true;
      show('scales');
      $('scales').scrollIntoView({block:'start'});
      $('jamPlay').focus({preventScroll:true});
    };
    return {restoreLink,draw,stopLoop,hint:() => hint,refresh:() => { paintNeck(); link(); }};
  })();

  function scaleView() {
    if (guitar) drawNeck();
    else wheel();
    if (improvise) jam.draw();
    $('scaleFamily').textContent = improvise ? 'Improvisation Chamber' : guitar ? 'Standard tuning · 22 frets' : scale.compare;
    $('scaleTitle').textContent = notes[0].name+' '+shortName(scale);
    $('lesson').textContent = T.lessonText(scale,notes);
    $('scaleNotes').replaceChildren(...notes.map((n,i) => {
      const el = button('',() => guitar ? pluck(route[i]) : key(base()+n.step));
      el.innerHTML = noteTags(n);
      el.dataset.pitch = n.pitch;
      el.setAttribute('aria-label','Play '+n.name+', degree '+n.label);
      return el;
    }));
    const gaps = notes.map((n,i) => (notes[i+1]?.step ?? 12)-n.step);
    $('scaleIntervals').textContent = 'Steps   '+gaps.map(g => ['','H','W','1½'][g]).join(' · ');
    const vamp = T.vamp(scale,notes);
    $('vamp').hidden = !vamp;
    if (vamp) {
      $('vamp').textContent = '↻ Loop '+vamp.line.map(i => chords[i].name).join(' → ');
      $('vamp').onclick = () => {
        edit(vamp.line);
        loop = true;
        pressed($('loop'),true);
        show('progressions');
        $('playLine').click();
        $('playLine').scrollIntoView({block:'center'});
      };
    }
    const guide = SYNTH_GUIDE_SCALES[scale.name];
    $('scaleSynthLink').hidden = !guide;
    if (guide) $('scaleSynthLink').href = 'synth.html?'+new URLSearchParams({root:ascii(root),scale:guide});
  }
  $('playScale').onclick = () => guitar ? playFingering() : runScale(scale,base(),$('scaleTitle').textContent);
  function compare(swapped = false,blind = false) {
    const pair = swapped ? [scale.after,scale.before] : [scale.before,scale.after];
    const labels = scale.compare.includes(' → ') ? scale.compare.split(' → ') : ['First phrase','Second phrase'];
    play(pair.flatMap((p,i) => phrase(p,blind ? 'Phrase '+(i+1) : labels[i],base(),blind)));
  }
  $('compare').onclick = () => compare();
  let swapped;
  function closeQuiz() {
    $('challenge').hidden = true;
    $('quiz').textContent = 'Test my ear';
  }
  $('quiz').onclick = () => {
    if (!$('challenge').hidden) { stop(); closeQuiz(); return; }
    swapped = Math.random() < .5;
    $('challenge').hidden = false;
    $('quiz').textContent = 'End test';
    $('question').textContent = T.question(scale,notes);
    $('repeat').textContent = 'Replay';
    ['choiceA','choiceB'].forEach((id,i) => {
      $(id).textContent = 'Phrase '+(i+1);
      $(id).disabled = false;
      $(id).onclick = () => {
        stop();
        const correct = swapped ? 0 : 1;
        $('question').textContent = (correct === i ? 'Right. ' : 'Listen again. ')+
          'Phrase '+(correct+1)+' matches. '+T.lessonText(scale,notes);
        $('choiceA').disabled = $('choiceB').disabled = true;
        $('repeat').textContent = 'Try again';
        compare(swapped,true);
      };
    });
    compare(swapped,true);
  };
  $('repeat').onclick = () => {
    if (!$('choiceA').disabled) return compare(swapped,true);
    closeQuiz();
    $('quiz').click();
  };


  function shapesFor(chord) {
    const pitches = chord.tones.map(t => t.pitch);
    const parsed = chord.suffix == null ? null : ChordShapes.parseChord(ascii(chord.root.pitch)+chord.suffix);
    const shapes = ChordShapes.guitarVoicings(parsed).filter(v => {
      const played = v.strings.filter(s => !s.muted);
      return pitches.every(p => played.some(s => s.pc === p)) && played.every(s => pitches.includes(s.pc)) &&
        assignFingers(v.frets.map(f => f ?? -1),played.map(s => s.string));
    });
    // A compact voicing with one of each tone also covers unusual stacks
    // that don't have a named open or barre shape in the shared library.
    const open = T.guitarOpen;
    const compactShapes = [];
    function search(start, remaining, strings) {
      const string = start+strings.length;
      if (!remaining.length) {
        const fretted = strings.map(s => s.fret).filter(Boolean);
        if (Math.max(...fretted)-Math.min(...fretted)>3) return;
        const full = open.map((_,i) => strings[i-start] || {string:i,muted:true,fret:null});
        const frets = full.map(s => s.fret);
        if (shapes.some(v => v.frets.join() === frets.join())) return;
        compactShapes.push({frets,strings:full,name:'Close grip · '+pitchName(strings[0].pc)+' bass'});
        return;
      }
      remaining.forEach(pc => {
        const fret = T.pc(pc-open[string]);
        const interval = T.pc(pc-chord.root.pitch);
        const tone = {string,pc,fret,degree:ChordShapes.degreeLabel(interval),role:ChordShapes.roleOf(interval)};
        search(start,remaining.filter(p => p!==pc),[...strings,tone]);
      });
    }
    for (let i=0; i<=6-pitches.length; i++) search(i,pitches,[]);
    const height = v => Math.max(...v.frets);
    compactShapes.sort((a,b) => height(a)-height(b));
    const available = [...shapes,...compactShapes.slice(0,3)];
    if (chord.suffix === 'dim7') {
      for (const shape of available) {
        for (const string of shape.strings) {
          if (string.pc === chord.tones[3].pitch) string.degree = '°7';
        }
      }
    }
    return available;
  }
  function voicing(c) {
    const inversion = +$('inversion').value;
    const midi = T.chordMidi(c,inversion);
    $('voicingName').textContent = c.name + (inversion ? '/'+pitchName(midi[0]) : '')+' · '+c.quality;
    $('voicingFormula').textContent = midi.map(pitchName).join(' · ')+'  —  '+pitchName(midi[0])+' in the bass';
    $('playChord').onclick = () => soundChord(midi,c.name);
    $('broken').onclick = () => soundChord(midi,c.name,true);
  }
  function chordDetail() {
    const c = chords[selected];
    $('inversion').replaceChildren(...c.tones.map((n,i) =>
      option(['Root position','First inversion','Second inversion','Third inversion'][i],i)));
    voicing(c);
    $('inversion').onchange = () => { voicing(c); $('broken').click(); };
    $('chordSynthLink').hidden = c.suffix == null;
    $('chordGuitarLink').hidden = c.suffix == null || !ChordShapes.parseChord(ascii(c.root.pitch)+c.suffix);
    $('chordSynthLink').href = 'synth.html?'+new URLSearchParams({root:ascii(c.root.pitch),chord:c.suffix});
    $('chordGuitarLink').href = 'chord-voicings.html?'+new URLSearchParams({root:ascii(c.root.pitch),q:c.suffix});
    $('appendChord').disabled = draft().line.length >= 16;
    $('appendChord').onclick = () => {
      edit([...draft().line,selected]);
      show('progressions');
      soundChord(T.chordMidi(c),c.name);
    };
    const shapes = shapesFor(c);
    $('shape').replaceChildren(...shapes.map((v,i) => option(v.name,i)));
    $('playGuitar').hidden = $('shape').hidden = !shapes.length;
    function diagram() {
      const v = shapes[+$('shape').value];
      $('guitarDiagram').innerHTML = v ? ChordShapes.renderChordBox(v) : '';
      $('frets').textContent = v ? ChordShapes.fretsText(v) : 'No complete shape in reach.';
      $('playGuitar').onclick = () => play([{midi:ChordShapes.voicingToMidi(v),label:c.name,seconds:2,strum:true}]);
    }
    $('shape').onchange = () => { stop(); diagram(); };
    diagram();
  }
  function shelf() {
    const writing = view === 'progressions';
    $('shelfHint').textContent = writing ? 'Tap a chord to append' : 'Choose a chord';
    pressed($('triads'),!seventh);
    pressed($('sevenths'),seventh);
    $('stackHint').textContent = notes.length !== 7 ?
      'Only complete chords within the scale are shown. Sevenths keep the triad when no seventh fits.' :
      chords.some(c => !c.suffix && !c.q) ? '⁎ Numbers in parentheses count semitones above the chord root.' : '';
    $('chordGrid').replaceChildren(...chords.map((c,i) => {
      const el = button('',() => {
        if (writing) return append(i);
        selected = i;
        all('#chordGrid button').forEach((b,j) => pressed(b,i===j));
        chordDetail();
        piano();
        soundChord(T.chordMidi(c),c.name);
      });
      el.innerHTML = `<small>${c.roman}</small><strong>${c.name}</strong><small>${c.tones.map(n => n.name).join(' ')}</small>`;
      el.setAttribute('aria-label', (writing ? 'Append ' : 'Play ')+c.name+' '+c.quality);
      if (!writing) pressed(el,i===selected);
      return el;
    }));
  }

  // Each scale keeps its own draft while moving between views and keys.
  function draft() {
    if (!drafts.has(scale)) drafts.set(scale,{line:chords.length===7 ? [1,4,0] : [0,1,0],history:[]});
    return drafts.get(scale);
  }
  const progression = () => draft().line.map(i => chords[i]);
  function edit(line) {
    if (line.length > 16) return;
    stop();
    const d = draft();
    d.history.push(d.line);
    if (d.history.length>50) d.history.shift();
    d.line = line;
    if (view === 'progressions') writeView();
  }
  function append(i) {
    edit([...draft().line,i]);
    soundChord(T.chordMidi(chords[i]),chords[i].name);
  }
  function suggestions() {
    const last = progression().at(-1);
    $('next').replaceChildren();
    if (!last || draft().line.length === 16) return;
    const heading = document.createElement('div');
    heading.className = 'eyebrow';
    heading.textContent = 'Where can '+last.name+' go?';
    $('next').append(heading);
    const preferences = last.root.step === 7 ? [0,9,8,5] : [T.pc(last.root.step+5),0,7,5,9,8];
    const targets = [...new Set([...preferences.map(step => chords.find(c => c.root.step===step)),...chords])];
    targets.filter(c => c && c!==last).slice(0,2).forEach(c => {
      const el = button('',() => append(chords.indexOf(c)));
      el.innerHTML = `<b>+ ${c.roman} · ${c.name}</b> ${T.cadence(last,c,notes)}`;
      $('next').append(el);
    });
  }
  function writeView() {
    const d = draft(), line = progression();
    const examples = chords.length === 7 ? [[1,4,0],[0,5,3,4],[0,4,5,3],[0,3,0],[3,4,5]] : [[0,1,0],[1,0,1]];
    const vamp = T.vamp(scale,notes);
    if (vamp) examples.unshift(vamp.line);
    $('vampHint').hidden = !vamp || d.line.join() !== vamp.line.join();
    $('vampHint').textContent = vamp?.hint || '';
    $('preset').replaceChildren(option('Load an example…',''),...examples.map((arr,i) =>
      option(arr.map(n => chords[n].roman).join(' – '),i)));
    $('preset').onchange = () => { if ($('preset').value) edit(examples[+$('preset').value]); };
    $('line').replaceChildren(...line.map((c,i) => {
      const tile = document.createElement('div');
      const hear = button('',() => play([{midi:T.chordMidi(c),seconds:1.3,label:c.name,tile}]));
      hear.innerHTML = `<small>${c.roman}</small><strong>${c.name}</strong>`;
      const remove = button('×',() => edit(d.line.filter((_,j) => i!==j)));
      remove.setAttribute('aria-label','Remove '+c.name+' at position '+(i+1));
      tile.append(hear,remove);
      return tile;
    }));
    all('#chordGrid button').forEach(el => el.disabled = line.length>=16);
    $('length').textContent = line.length+' / 16 · 2 beats each';
    $('undo').disabled = !d.history.length;
    $('lineToLab').disabled = line.length < 2;
    $('jamFromLine').disabled = $('clearLine').disabled = $('playLine').disabled = !line.length;
    suggestions();
    const unsupported = line.find(c => !c.q);
    all('[data-target]').forEach(el => el.disabled = !line.length || !!unsupported);
    $('transferHint').textContent = unsupported ? unsupported.name+' isn’t supported in the other tools. Try triads or swap that chord.' : '';
  }
  $('undo').onclick = () => {
    stop();
    draft().line = draft().history.pop();
    writeView();
  };
  $('clearLine').onclick = () => edit([]);
  $('loop').onclick = () => { loop = !loop; pressed($('loop'),loop); };
  $('tempo').onchange = stop;
  $('playLine').onclick = () => {
    if ($('playLine').textContent === '■ Stop') return stop();
    const tiles = all('#line > div');
    play(progression().map((c,i) => ({
      midi:T.chordMidi(c),label:c.roman+' · '+c.name,seconds:120/+$('tempo').value,tile:tiles[i]
    })),() => loop);
    $('playLine').textContent = '■ Stop';
  };
  all('[data-target]').forEach(el => el.onclick = () => {
    stop();
    try {
      sessionStorage.setItem('mt-practice',JSON.stringify({
        key:{pc:root,mode:notes.some(n => n.step===3) ? 'Minor' : 'Major'},
        bpm:+$('tempo').value,chords:progression().map(c => ({pc:c.root.pitch,q:c.q}))
      }));
      // Keep this draft with the current history entry for Back, even
      // when the browser evicts the document from its page cache.
      history.replaceState({...history.state,atlas:{
        root,scale:scale.name,seventh,line:draft().line,tempo:$('tempo').value
      }},'');
      location.href = el.dataset.target+'.html#practice';
    } catch {
      $('transferHint').textContent = 'Your browser blocked tab storage. Allow it to take these chords to another tool.';
    }
  });


  // The builder works in semitones and permits any subset, including
  // clusters. Only name exact matches, leaving the rest as intervals.
  const examples = {'Major':[0,4,7],'Minor':[0,3,7],'Sus4':[0,5,7],'Maj7':[0,4,7,11],
    'Min7':[0,3,7,10],'Dom7':[0,4,7,10],'Add9':[0,2,4,7]};
  function setIntervals(values) {
    intervals = values;
    builder();
    piano();
    $('playBuiltChord').click();
  }
  Object.entries(examples).forEach(([label,values]) =>
    $('recipes').append(button(label,() => setIntervals(values))));
  T.sharps.forEach((_,i) => {
    const el = button('',() => setIntervals(intervals.includes(i) ? intervals.filter(n => n!==i) :
      [...intervals,i].sort((a,b) => a-b)));
    el.dataset.semitone = i;
    el.disabled = i === 0;
    $('intervalButtons').append(el);
  });
  function builder() {
    notes = T.builderNotes(root,intervals);
    const midi = intervals.map(i => base()+i);
    const recipe = T.recipes.find(r => r.steps.join() === intervals.join());
    const match = identifyChord(midi);
    const quality = recipe?.quality || (match.name === '?' ? 'Custom intervals' : match.fullName);
    const label = notes[0].name+(recipe?.symbol ?? '');
    $('chordBuilderName').textContent = label+' · '+quality;
    $('builtNotes').textContent = midi.map(pitchName).join(' · ')+' — Toggle a degree to hear how the chord changes.';
    all('#recipes button').forEach(el => pressed(el,examples[el.textContent].join()===intervals.join()));
    all('#intervalButtons button').forEach((el,i) => {
      el.innerHTML = `<strong>${pitchName(root+i)}</strong><small>${i ? notes[i].label : 'Root'}</small>`;
      pressed(el,intervals.includes(i));
    });
    $('playBuiltChord').onclick = () => soundChord(midi,label);
    $('builtArp').onclick = () => soundChord(midi,label,true);
  }
  $('clearBuiltChord').onclick = () => setIntervals([0]);

  // Parallel modes keep one root. The relative-mode list below instead
  // keeps the parent scale and moves the tonic.
  const pent = (() => {
    const byName = name => T.scales.find(s => s.name === name);
    const families = {
      Minor:[T.minor,'Dorian','Phrygian','Locrian'],
      Major:[T.major,'Lydian','Mixolydian']
    };
    const initial = s => T.modes.includes(s.name) ? s :
      s.degrees.some(d => d.step === 3) ? byName('Dorian') : byName(T.major);
    const tips = {
      Ionian:'Sing {11} and let it climb one fret to {0}.',
      Lydian:'Hold the raised fourth, {6}, against {0}. Slide up one fret to {7}.',
      Mixolydian:'Leave space after the flat seventh, {10}. Then climb two frets to {0}.',
      Aeolian:'Let the flat sixth, {8}, fall one fret to {7}. Try the same phrase in Dorian.',
      Dorian:'Hold {9} as {0}m7 changes to {5}7. The sixth of {0} Dorian becomes the third of {5}7.',
      Phrygian:'Land on the flat second, {1}, then slide down one fret to {0}.',
      Locrian:'Play {0}, {3} and {6} together to hear the diminished chord on the root.'
    };
    let mode = initial(scale), plan, enabled;
    if (pentOpen && !query.has('scale')) mode = byName('Dorian');
    const none = () => plan.edits.map(() => false);
    const allOn = () => plan.edits.map(() => true);

    function choose(s, focus = false) {
      stop();
      mode = s;
      enabled = null;
      pentOpen = true;
      show('modes');
      if (focus) $('pentModes').querySelector('[aria-pressed=true]').focus({preventScroll:true});
    }
    $('fromPentatonic').onclick = () => { if (!pentOpen) choose(initial(scale)); };
    $('relativeModes').onclick = () => { pentOpen = false; show('modes'); };
    $('pentFamily').onchange = () => choose(byName(families[$('pentFamily').value][0]));
    all('.open-pent').forEach(el => el.onclick = () => {
      choose(initial(scale),true);
      $('modes').scrollIntoView({block:'start'});
    });

    function apply(flags) {
      const audible = plan.selection(flags);
      for (const c of cells) {
        c.tile.hidden = !audible.includes(c.note);
        if (c.tile.hidden) c.tile.tabIndex = -1;
      }
      if (!board.querySelector('[tabindex="0"]')) route[0].tile.tabIndex = 0;
      [...$('pentEdits').children].forEach((el,i) => pressed(el,flags[i]));
      $('pentReset').textContent = flags.some(Boolean) ? 'Five only' : 'Show all';
      $('pentNotes').textContent = audible.map(n => n.name).join('  ·  ');
      if (!$('pentPlay').classList.contains('playing'))
        $('pentPlay').textContent = '▶ Play '+audible.length+' notes';
    }
    function update() {
      apply(enabled);
      const params = new URLSearchParams({practice:'pentatonic',root:ascii(root),
        scale:mode.name,fret:range.value,notes:enabled.map(Number).join('')});
      $('pentLink').href = 'theory.html?'+params;
    }
    $('pentReset').onclick = () => {
      stop();
      enabled = enabled.some(Boolean) ? none() : allOn();
      update();
    };

    // A comparison temporarily displays the actual notes being played.
    // Leaving, interrupting or finishing it restores the learner's switches.
    function phrase(flags, title, path, cue) {
      const anchor = route[0].midi;
      const time = path.length === 2 ? .7 : .4;
      return path.map((c,i) => ({
        midi:[c.midi],seconds:i === path.length-1 ? .95 : time,
        label:title+' · '+describe(c),tile:c.tile,cue,
        begin:i === 0 ? () => apply(flags) : null,
        hold:i === 0 ? [{midi:anchor-12,seconds:time*(path.length-1)+.84}] : []
      }));
    }
    function listen(el,events) {
      if (el.classList.contains('playing')) return stop();
      play(events);
      el.classList.add('playing');
      const label = el.querySelector('span') || el;
      const text = label.textContent;
      label.textContent = '■ Stop';
      restore = () => {
        label.textContent = text;
        el.classList.remove('playing');
        apply(enabled);
      };
    }
    $('pentCompare').onclick = () => {
      const full = T.pentatonicPath(cells,route,plan.full);
      const el = $('pentCompare');
      listen(el,[...phrase(none(),'Pentatonic',route,el),...phrase(allOn(),plan.name,full,el)]);
    };
    $('pentPlay').onclick = () => {
      const path = T.pentatonicPath(cells,route,plan.selection(enabled));
      listen($('pentPlay'),phrase(enabled,'Selection',path,$('pentPlay')));
    };

    function paintNeck() {
      drawNeck(plan.union,plan.five);
      for (const c of cells) {
        const edit = plan.edits.find(e => e.note === c.note);
        if (!edit) continue;
        c.tile.dataset.change = edit.replaces ? 'lowered' : 'added';
        c.tile.setAttribute('aria-label',c.tile.getAttribute('aria-label')+
          (edit.replaces ? ', lowered fifth' : ', added note'));
      }
      const moves = plan.edits.map(edit => T.pentatonicMove(cells,plan,edit));
      $('pentMoves').replaceChildren(...moves.map(([a,b],i) => {
        const el = button('',() => {
          const flags = none();
          flags[i] = true;
          listen(el,phrase(flags,plan.name,[a,b],el));
        });
        const fret = c => c.fret || 'open';
        el.innerHTML = '<span>▶ '+a.note.name+' → '+b.note.name+'</span><small>'+
          strings[a.string]+' string · '+fret(a)+' → '+fret(b)+'</small>';
        return el;
      }));
      update();
    }

    function draw() {
      plan = T.pentatonicMode(root,mode);
      notes = plan.full;
      if (!enabled) {
        const flags = query.get('notes') || '';
        enabled = readLink && /^[01]+$/.test(flags) && flags.length === plan.edits.length ?
          [...flags].map(n => n === '1') : allOn();
        readLink = false;
      }
      $('pentFamily').value = plan.family;
      $('pentOrigin').textContent = 'From '+notes[0].name+' '+plan.family.toLowerCase()+' pentatonic';
      $('pentTitle').textContent = notes[0].name+' '+plan.name;
      $('pentModes').replaceChildren(...families[plan.family].map(name => {
        const s = byName(name), choice = T.pentatonicMode(root,s);
        const el = button('',() => choose(s,true));
        pressed(el,s === mode);
        el.innerHTML = '<strong>'+choice.name+'</strong><small>'+
          choice.edits.map(e => e.note.name).join(' · ')+'</small>';
        return el;
      }));
      $('pentEdits').replaceChildren(...plan.edits.map(({note,replaces},i) => {
        const title = (replaces ? replaces.name+' → ' : '+ ')+note.name+' · '+note.label;
        const el = button(title,() => {
          stop();
          enabled[i] = !enabled[i];
          update();
        });
        el.setAttribute('aria-label',replaces ? 'Lower '+replaces.name+' to '+note.name :
          'Add '+note.name+', degree '+note.label);
        return el;
      }));
      const extra = plan.edits.filter(e => !e.replaces).map(e => e.note.name);
      const swap = plan.edits.find(e => e.replaces);
      $('pentLesson').textContent = 'Add '+extra.join(' and ')+
        (swap ? ', then lower '+swap.replaces.name+' to '+swap.note.name : '')+
        '. '+T.lessonText(mode,notes,tips[plan.name]);
      paintNeck();
    }
    function useMode(ear) {
      scale = mode;
      selected = 0;
      guitar = true;
      improvise = !ear;
      if (!ear) $('jamPattern').value = 'two';
      show('scales');
      if (ear) drill.open(cells,route,false);
      $('scales').scrollIntoView({block:'start'});
      $(ear ? 'earReplay' : 'jamPlay').focus({preventScroll:true});
    }
    $('pentJam').onclick = () => useMode(false);
    $('pentEar').onclick = () => useMode(true);
    $('pentEcho').onclick = () => {
      scale = mode;
      selected = 0;
      studio.open('echo');
    };
    let readLink = pentOpen;
    return {draw,paintNeck};
  })();

  function modeRow(s,tonic,label,hint) {
    const row = document.createElement('div');
    const listen = button('▶ '+label,() => runScale(s,48+tonic,label));
    const desc = document.createElement('span');
    desc.textContent = hint;
    const open = button('Explore ↗',() => {
      root = tonic;
      scale = s;
      selected = 0;
      show('scales');
      $('atlas').scrollIntoView();
      $('playScale').focus({preventScroll:true});
    });
    open.setAttribute('aria-label','Explore '+label);
    row.append(listen,desc,open);
    return row;
  }
  function modes() {
    if (exploring()) return pent.draw();
    const parent = T.notesFor(root,T.scales[0]);
    $('modeTitle').textContent = 'Modes of '+parent[0].name+' major';
    $('modeList').replaceChildren(...T.modes.map((name,i) => {
      const s = T.scales.find(item => item.name===name);
      const title = i===0 ? 'Ionian' : i===5 ? 'Aeolian' : name;
      return modeRow(s,parent[i].pitch,parent[i].name+' '+title,T.modeHints[i]);
    }));
    const hints = ['Arabic Hijaz · A wide second step','Arabic Rast · Listen between the thirds',
      'Arabic Bayati · A flexible second','Persian Chahargah · A keyboard sketch','Turkish Nikriz · A raised fourth'];
    $('maqamList').replaceChildren(...T.scales.filter(s => s.approximation).map((s,i) =>
      modeRow(s,root,shortName(s),hints[i])));
  }

  // Situations. Every move is a pair of takes at the same speed, one change apart.
  const SLOT = 60/93*2;
  Situations.list.forEach(s => $('stuckList').append(button(s.title,() => { situation = s; show('stuck'); })));
  Object.entries(Situations.shapes).forEach(([id,s]) => {
    const el = button(s.label,() => { shape = id; show('stuck'); });
    el.dataset.shape = id;
    $('stuckShape').append(el);
  });
  function stuck() {
    notes = T.notesFor(root,{degrees:Situations.degrees});
    const s = Situations.build(situation.id,shape), start = s.start;
    const words = string => Situations.text(string,step => pitchName(root+step));
    const name = steps => steps.map(step => pitchName(root+step)).join('+');
    stuckKeys = (s.safe || start.flatMap(e => e.steps)).map(step => T.pc(root+step));
    [...$('stuckList').children].forEach((el,i) => pressed(el,Situations.list[i] === situation));
    [...$('stuckShape').children].forEach(el => pressed(el,el.dataset.shape === shape));
    $('stuckTitle').textContent = name(start[0].steps)+' to '+name(start[1].steps);
    $('stuckCaption').textContent = words(s.caption);
    function hear(events,label,tile) {
      if (tile.classList.contains('playing')) return stop();
      // Match takes by ear, but let one big chord be big instead of hushing the rest.
      const level = .2/Math.sqrt(Math.min(3,Situations.peak(events)));
      const midi = step => base()+step;
      play(events.map(e => ({tile,level,seconds:e.slots*SLOT,midi:e.steps.map(midi),
        hold:e.hold?.map(h => ({midi:midi(h.step),seconds:h.slots*SLOT})),
        label:[label,e.part].filter(Boolean).join(' · ')})));
      // The Stop button may be off screen by now, so this one becomes it.
      const text = tile.textContent;
      tile.textContent = '■ '+text.slice(2);
      tile.classList.add('playing');
      restore = () => { tile.textContent = text; tile.classList.remove('playing'); };
    }
    $('playStuck').onclick = () => hear(start,name(start[0].steps)+' to '+name(start[1].steps),$('playStuck'));
    $('moves').replaceChildren(...s.moves.map(m => {
      const card = document.createElement('article');
      const line = (tag,className,string) => {
        const el = document.createElement(tag);
        el.className = className;
        el.textContent = words(string);
        return el;
      };
      const head = document.createElement('div');
      head.className = 'move-name';
      head.append(line('h3','',m.name),line('small','',m.term));
      const tip = line('p','move-guitar','');
      const tag = document.createElement('span');
      tag.textContent = 'On guitar';
      tip.append(tag,' '+words(m.guitar));
      const actions = document.createElement('div');
      actions.className = 'actions';
      Situations.takes(m).forEach(([label,events],i) => {
        const el = button('▶ '+label,() => hear(events,m.name+' · '+label,el));
        el.setAttribute('aria-label','Play '+m.name+', '+label);
        if (i) el.classList.add('after');
        actions.append(el);
      });
      card.append(head,line('p','',m.say),line('p','move-why',m.why),tip,actions);
      return card;
    }));
  }

  const studio = createPractice({
    $,all,option,button,pressed,query,strings,ascii,describe,reveal,
    play,stop,key,drawNeck,show,windowFrets,range,voice,makeBus,silence,
    prepare:async () => { await unlock(); return context; },
    state:() => ({notes,root,scale,line:draft().line,seventh}),
    editLine(indices,useSeventh) {
      if (seventh !== useSeventh || draft().line.join() !== indices.join()) {
        seventh = useSeventh;
        edit(indices.slice());
      }
      show('progressions');
      $('line').scrollIntoView({block:'center'});
    }
  });

  function show(next) {
    const practice = drill.active() && next === 'scales' && guitar && !improvise;
    drill.close();
    stop();
    closeQuiz();
    view = next;
    $('instrument').hidden = view !== 'scales';
    $('modeBasis').hidden = view !== 'modes';
    $('pentPicker').hidden = $('pentExplorer').hidden = !exploring();
    $('relativePanel').hidden = exploring();
    pressed($('relativeModes'),!pentOpen);
    pressed($('fromPentatonic'),pentOpen);
    // Move the actual neck so its tuning, range and keyboard controls stay in sync.
    if (exploring() || view === 'practice') {
      $(exploring() ? 'pentHead' : 'studioTools').append($('neckTools'));
      $(exploring() ? 'pentNeck' : 'studioNeck').append($('neckScroll'));
    } else if (!$('guitarScale').contains(board)) {
      $('scaleHeading').append($('neckTools'));
      $('chamber').after($('neckScroll'));
    }
    pressed($('chooseChamber'),improvise);
    pressed($('chooseGuitar'),guitar && !improvise);
    $('scales').classList.toggle('jamming',improvise);
    $('chamber').hidden = $('chamberGuide').hidden = !improvise;
    pressed($('choosePiano'),!guitar);
    $('scales').classList.toggle('on-guitar',onNeck());
    $('wheel').hidden = $('keybed').hidden = onNeck();
    $('neckTools').hidden = $('guitarScale').hidden = !onNeck();
    $(onNeck() ? 'pathControl' : 'scaleActions').prepend($('playScale'));
    status();
    $('rootSelect').value = root;
    $('scaleSelect').value = scale.name;
    notes = T.notesFor(root,view === 'modes' ? T.scales[0] : scale);
    chords = T.chordsFor(notes,seventh);
    all('[data-view]').forEach(el => {
      const active = el.dataset.view === view;
      pressed(el,active);
      $(el.dataset.view).hidden = !active;
    });
    $('rootLabel').textContent = view === 'modes' && !exploring() ? 'Parent key' : view === 'stuck' ? 'First note' : 'Root';
    $('scalePicker').hidden = ['modes','builder','stuck'].includes(view);
    $('tuning').hidden = !scale.approximation || $('scalePicker').hidden;
    $('chordShelf').hidden = !['chords','progressions'].includes(view);
    if (!$('chordShelf').hidden) shelf();
    ({scales:scaleView,chords:chordDetail,progressions:writeView,builder,modes,stuck,practice:studio.draw})[view]();
    piano();
    if (practice) drill.open(cells,route,false);
  }
  T.sharps.forEach((s,i) => $('rootSelect').add(option(s===T.flats[i] ? s : s+' / '+T.flats[i],i)));
  T.scales.forEach(s => $('scaleSelect').add(option(s.name,s.name)));
  for (let i=40; i<=180; i+=5) $('tempo').add(option(i,i));
  $('tempo').value = 90;
  $('rootSelect').onchange = () => { root = +$('rootSelect').value; show(view); };
  $('scaleSelect').onchange = () => {
    scale = T.scales[$('scaleSelect').selectedIndex];
    selected = 0;
    show(view);
  };
  $('triads').onclick = () => { seventh = false; show(view); };
  $('sevenths').onclick = () => { seventh = true; show(view); };
  all('[data-view]').forEach(el => el.onclick = () => show(el.dataset.view));
  jam.restoreLink();
  const saved = history.state?.atlas;
  if (saved && Number.isInteger(saved.root) && saved.root>=0 && saved.root<12) {
    const known = T.scales.find(s => s.name === saved.scale);
    const size = known && T.chordsFor(T.notesFor(saved.root,known),saved.seventh).length;
    if (known && Array.isArray(saved.line) && saved.line.length<=16 &&
        saved.line.every(i => Number.isInteger(i) && i>=0 && i<size)) {
      root = saved.root;
      scale = known;
      seventh = !!saved.seventh;
      drafts.set(scale,{line:saved.line,history:[]});
      if (Array.from($('tempo').options).some(o => o.value===saved.tempo)) $('tempo').value = saved.tempo;
      return show('progressions');
    }
  }
  const start = all('[data-view]').find(el => el.dataset.view===(query.has('situation') ? 'stuck' : location.hash.slice(1)));
  show(start?.dataset.view || (practiceLink ? 'practice' : pentOpen ? 'modes' : view));
  if (onNeck() && query.get('practice') === 'ear') drill.open(cells,route,false);
})();
