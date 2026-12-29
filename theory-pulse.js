'use strict';
// One short, opt-in session at a time. All sounds are scheduled against the
// same Web Audio clock as the other instruments. Frames only paint the screen.
function createPulse({$,all,pressed,option,stop,prepare,query,link,state}) {
  const modes = {
    pulse:{title:'The Pulse',options:[
      ['quarters','Quarter notes','Tap once with each click. Keep the space between taps even.'],
      ['eighths','Eighth notes','Play two notes per click. Swing delays the second note of each pair.'],
      ['triplets','Triplets','Fit three even taps into each beat. Count one-trip-let, two-trip-let.']
    ]},
    void:{title:'The Void',options:[2,1,4].map(n => [String(n),n+' silent bar'+(n===1?'':'s'),
      'Tap four beats per bar. After two bars the click disappears for '+n+' bar'+(n===1?'':'s')+'. Keep going until it returns.'])},
    pendulum:{title:'The Pendulum',options:[
      ['40','Behind · 40 ms','Let each tap fall just after the click. Keep the delay consistent.'],
      ['-40','Ahead · 40 ms','Anticipate each click by a hair without speeding up.'],
      ['0','On the beat','Land on the click. Compare the feel with playing ahead or behind.']
    ]},
    fracture:{title:'The Fracture',options:[
      ['offbeat','Offbeats','Tap only the “and” between clicks. Swing shifts it toward the next beat.'],
      ['tresillo','3 + 3 + 2','Divide eight even eighth notes into 3, 3 and 2. Play on one, the “and” of two, and four.'],
      ['three','3 against 2','Play three equally spaced taps across every two clicks. Meet the click on beats one and three.']
    ]},
    groove:{title:'The Groove',options:[
      ['backbeat','Backbeat','Tap on two and four. Listen for the new chord on one.'],
      ['eighths','Eighth notes','Play two notes per click as the chords change. Delay the second note with Swing.'],
      ['tresillo','3 + 3 + 2','Play on one, the “and” of two, and four. Keep that rhythm through each chord change.']
    ]}
  };
  const stage = $('pulseStage'), run = $('pulseRun'), pad = $('pulsePad');
  const tempo = $('pulseBpm'), choice = $('pulseChoice'), swing = $('pulseSwing'), input = $('pulseInput');
  const volume = $('pulseVolume'), calibration = $('pulseCalibrate'), clear = $('pulseClear');
  const controls = all('.pulse-controls :is(button,select,input)');
  const say = (id,text) => { $(id).textContent = text; };
  const offsets = new Map();
  const signed = n => (Math.round(n)>0 ? '+' : '')+Math.round(n)+' ms';
  const position = n => Math.abs(n)<.5 ? 'on target' : Math.round(Math.abs(n))+' ms '+(n<0 ? 'early' : 'late');
  let mode = Object.hasOwn(modes,query.get('mode')) ? query.get('mode') : 'pulse';
  let session, loaded, chords, selected;
  if (+query.get('bpm') >= 45 && +query.get('bpm') <= 180) tempo.value = Math.round(+query.get('bpm'));
  if ([...swing.options].some(o => o.value === query.get('swing'))) swing.value = query.get('swing');
  const bpm = () => Math.min(180,Math.max(45,Math.round(+tempo.value || 75)));
  const options = () => ({mode,bpm:bpm(),choice:choice.value,swing:+swing.value});
  function select(which,pick) {
    mode = which;
    selected = modes[which];
    choice.replaceChildren(...selected.options.map(([value,name]) => option(name,value)));
    if (selected.options.some(o => o[0] === pick)) choice.value = pick;
    for (const el of all('[data-pulse]')) pressed(el,el.dataset.pulse === mode);
  }
  select(mode,query.get('pattern'));
  function setGrid(plan) {
    const grid = $('pulseGrid');
    grid.replaceChildren(...[1,2,3,4].map(n => {
      const el = document.createElement('span');
      el.textContent = n;
      return el;
    }));
    for (const beat of plan.rhythm) {
      const dot = document.createElement('i');
      dot.style.left = ((beat+plan.shift/plan.beat)*25)+'%';
      grid.append(dot);
    }
  }
  function idle() {
    const plan = PulseTiming.plan(options());
    say('pulseName',selected.title);
    say('pulseInstruction',selected.options[choice.selectedIndex][2]);
    say('pulseBar','4/4 · '+plan.bars+' bars · '+plan.targets.length+' attacks');
    say('pulsePadText',{tap:'Start',midi:'MIDI',mic:'Mic',listen:'Listen'}[input.value]);
    pad.setAttribute('aria-label','Start tapping exercise');
    say('pulseLive',mode === 'groove' ? chords.map(c => c.name).join(' → ')+' · One bar each' :
      'Gold marks show where to play.');
    say('studioReadout','One bar to count in · Esc to stop');
    $('pulseNeedle').hidden = true;
    stage.dataset.phase = 'ready';
    stage.removeAttribute('data-flash');
    setGrid(plan);
    run.textContent = '▶ Start';
    pad.disabled = input.value!=='tap';
    controls.forEach(el => el.disabled = false);
    $('pulseDown').disabled = bpm()===45;
    $('pulseUp').disabled = bpm()===180;
    const mic = input.value === 'mic', midi = input.value === 'midi';
    const ready = offsets.has(input.value);
    calibration.hidden = input.value === 'listen';
    calibration.disabled = false;
    clear.hidden = !ready;
    clear.disabled = false;
    clear.textContent = ready ? 'Reset '+signed(offsets.get(input.value)) : '';
    run.disabled = mic && !ready;
    const tip = mic ? 'Use headphones and mute the strings. Calibrate first. Mic stays on this device · 60 seconds max.' :
      midi ? 'Play one MIDI note per target. All connected inputs are heard during the round.' :
      input.value === 'listen' ? 'Play along on your instrument. No input or score.' :
      'Tap the circle or press Space. Calibrate to estimate your timing offset.';
    say('pulseNotice',tip);
  }
  function reset() {
    stage.removeAttribute('data-complete');
    $('pulseResults').hidden = true;
    swing.hidden = !['offbeat','eighths'].includes(choice.value);
    stage.dataset.exercise = mode;
    tempo.value = bpm();
    const {notes,scale} = state();
    const palette = Theory.chordsFor(notes,true);
    chords = (Theory.vamp(scale,notes)?.line || [0,1]).map(i => palette[i]);
    link({mode,bpm:bpm(),pattern:choice.value,swing:swing.value});
    idle();
  }
  all('[data-pulse]').forEach(el => el.onclick = () => {
    if (el.dataset.pulse === mode) return;
    stop();
    select(el.dataset.pulse);
    reset();
  });
  for (const el of [tempo,choice,swing,input]) el.onchange = reset;
  $('pulseDown').onclick = () => { tempo.value = bpm()-5; reset(); };
  $('pulseUp').onclick = () => { tempo.value = bpm()+5; reset(); };
  clear.onclick = () => { offsets.delete(input.value); reset(); };
  volume.oninput = () => {
    if (session?.bus) session.bus.gain.setTargetAtTime(+volume.value/100,session.ctx.currentTime,.012);
  };

  // Schedule the short metronome and the optional two-chord exercise up
  // front. Even a delayed screen update cannot move a click.
  function tone(s,frequency,at,duration,gain,type) {
    const osc = s.ctx.createOscillator(), env = s.ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    env.gain.setValueAtTime(0,at);
    env.gain.linearRampToValueAtTime(gain,at+(duration>.3 ? .055 : .002));
    env.gain.exponentialRampToValueAtTime(.0001,at+duration);
    osc.connect(env).connect(s.bus);
    osc.start(at);
    osc.stop(at+duration+.01);
    s.oscillators.push(osc);
  }
  function schedule(s) {
    const {plan,ctx} = s;
    const beat = plan.beat/1000;
    s.bus = ctx.createGain();
    s.bus.gain.value = +volume.value/100;
    s.bus.connect(ctx.destination);
    s.zero = ctx.currentTime+.18+4*beat;
    for (const tick of plan.ticks) {
      if (tick.silent) continue;
      const at = s.zero+tick.at/1000;
      tone(s,tick.n===0 ? 1350 : 920,at,.065,tick.n===0 ? .31 : .23,'sine');
      if (tick.bar>=0 && !tick.n && plan.mode==='groove') {
        const chord = chords[tick.bar%2];
        const shape = Chamber.voicing(chord);
        for (const midi of [shape.bass,...shape.pad])
          tone(s,AudioCore.freqFromMidi(midi),at,beat*3.94,.095,'triangle');
      }
    }
    // A lower sound teaches the pattern in the count-in only.
    const {root} = state();
    const guide = AudioCore.freqFromMidi(60+root);
    if (!s.calibrating) for (const b of plan.rhythm)
      tone(s,guide,s.zero+(b-4)*beat+plan.shift/1000,.105,.21,'triangle');
    setGrid(plan);
    s.index = -1;
    s.last = -Infinity;
    paint(s);
  }
  function paint(s) {
    if (session !== s) return;
    const now = performance.now();
    const t = (PulseTiming.audioTime(s.ctx,now,now)-s.zero)*1000;
    const plan = s.plan;
    if (t>=plan.duration+Math.max(0,s.offset)+95) return finish(s);
    const index = Math.floor(t/plan.beat)+4;
    const tick = plan.ticks[index];
    if (tick && s.index !== index) {
      s.index = index;
      const silent = tick.silent;
      stage.dataset.phase = silent ? 'silent' : tick.bar<0 ? 'count' : 'play';
      if (silent) {
        say('pulseBar','The Void');
        if (s.listening) say('pulsePadText','Listen');
        say('pulseLive','Keep the beat going…');
        $('pulseNeedle').hidden = true;
      } else {
        const bar = tick.bar<0 ? 'Count in' : 'Bar '+(tick.bar+1)+' / '+plan.bars;
        const chord = plan.mode==='groove' && tick.bar>=0 ? ' · '+chords[tick.bar%2].name : '';
        say('pulseBar',bar+chord);
        if (tick.bar===0 && tick.n===0) say('pulseLive',s.listening ? 'Play along' : 'Your turn');
        if (plan.gap && tick.bar===2+plan.gap && tick.n===0) say('pulseLive','Click returns');
        if (tick.bar<0 || s.listening) say('pulsePadText',tick.n+1);
        else say('pulsePadText',s.input==='tap' ? 'Tap' : s.input==='mic' ? 'Mic' : 'MIDI');
      }
      all('#pulseGrid span').forEach((el,n) => el.classList.toggle('lit',!silent && tick.n===n));
    }
    s.frame = requestAnimationFrame(() => paint(s));
  }

  function hit(s,time) {
    if (session!==s || !s.zero || s.listening) return;
    const t = (time-s.zero)*1000;
    if (t-s.last<35) return; // Coalesce a MIDI chord.
    s.last = t;
    const mark = s.take.add(t);
    if (!mark) return;
    stage.dataset.flash = 'on';
    clearTimeout(s.flash);
    s.flash = setTimeout(() => stage.removeAttribute('data-flash'),85);
    if (s.calibrating) {
      if (!mark.extra) say('pulseLive','Calibration · '+(mark.index+1)+' / 8');
      return;
    }
    if (stage.dataset.phase==='silent') return;
    if (mark.extra) { say('pulseLive','Extra tap'); return; }
    say('pulseLive',position(mark.error));
    const needle = $('pulseNeedle');
    needle.hidden = false;
    needle.style.left = (50+mark.error/s.plan.window*47)+'%';
  }
  function timedHit(e) {
    const s = session;
    if (!s?.zero || s.input !== 'tap') return;
    e.preventDefault();
    const now = performance.now();
    hit(s,PulseTiming.audioTime(s.ctx,Math.abs(e.timeStamp-now)<1000 ? e.timeStamp : now,now));
  }
  pad.onpointerdown = e => { if (e.button===0) timedHit(e); };
  pad.onclick = e => {
    if (!session) return start(false);
    if (!e.detail) timedHit(e);
  };
  window.addEventListener('keydown',e => {
    if (!session || e.code!=='Space' || e.altKey || e.metaKey || e.ctrlKey ||
        ![pad,document.body].includes(e.target)) return;
    e.preventDefault();
    if (!e.repeat) timedHit(e);
  });

  function interrupt() {
    const s = session;
    if (!s) return;
    session = null;
    clearTimeout(s.timeout);
    clearTimeout(s.flash);
    cancelAnimationFrame(s.frame);
    for (const osc of s.oscillators) osc.stop();
    s.bus?.disconnect();
    s.source?.disconnect();
    s.detector?.disconnect();
    s.stream?.getTracks().forEach(track => track.stop());
    for (const port of s.ports) port.removeEventListener('midimessage',s.receive);
    $('stop').disabled = true;
    idle();
  }
  function fail(s,reason) {
    if (session !== s) return;
    interrupt();
    say('pulseNotice',reason);
  }
  async function microphone(s) {
    if (!s.ctx.audioWorklet || !navigator.mediaDevices?.getUserMedia) throw new Error();
    loaded ||= s.ctx.audioWorklet.addModule('pulse-onset.js?v=1').catch(err => { loaded=null; throw err; });
    await loaded;
    if (session!==s) return;
    const stream = await navigator.mediaDevices.getUserMedia({audio:{
      channelCount:1,echoCancellation:false,autoGainControl:false,noiseSuppression:false
    }});
    if (session!==s) { stream.getTracks().forEach(track => track.stop()); return; }
    s.stream = stream;
    stream.getAudioTracks()[0].addEventListener('ended',() => fail(s,'Microphone disconnected. Try Tap mode.'));
    s.source = s.ctx.createMediaStreamSource(stream);
    s.detector = new AudioWorkletNode(s.ctx,'pulse-onset',{numberOfOutputs:0});
    s.detector.port.onmessage = e => hit(s,e.data);
    s.source.connect(s.detector);
  }
  async function midi(s) {
    const access = await navigator.requestMIDIAccess({sysex:false});
    if (session!==s) return;
    s.receive = e => {
      if ((e.data[0]&240)===144 && e.data[2]>0)
        hit(s,PulseTiming.audioTime(s.ctx,e.timeStamp,performance.now()));
    };
    for (const port of access.inputs.values()) {
      if (port.state==='disconnected') continue;
      port.addEventListener('midimessage',s.receive);
      s.ports.push(port);
    }
    if (!s.ports.length) fail(s,'No MIDI input found. Connect a controller and start again, or use Tap.');
  }
  async function start(calibrating) {
    if (session) return stop();
    stop();
    reset();
    const plan = PulseTiming.plan(calibrating ? {mode:'calibrate'} : options());
    const offset = calibrating ? 0 : offsets.get(input.value) || 0;
    const s = {plan,offset,input:input.value,listening:input.value==='listen',calibrating,
      take:PulseTiming.take(plan,offset),oscillators:[],ports:[]};
    session = s;
    for (const el of [...controls,clear,calibration]) el.disabled = true;
    run.textContent = '■ Stop';
    $('stop').disabled = false;
    say('pulseBar','Getting ready');
    say('pulseLive','');
    s.timeout = setTimeout(() => fail(s,'Round stopped. Start again when ready.'),60000);
    try {
      s.ctx = await prepare();
      if (session!==s) return;
      if (s.input==='mic') {
        say('pulseNotice','Waiting for mic access. Wear headphones to avoid counting the click.');
        await microphone(s);
      }
      if (s.input==='midi') {
        say('pulseNotice','Connecting MIDI…');
        await midi(s);
      }
      if (session!==s) return;
      if (calibrating) {
        say('pulseName','Calibration');
        say('pulseInstruction','Listen for four clicks. Match the next eight at 75 BPM.');
      }
      say('pulseLive','Listen to the count-in');
      say('pulseNotice',s.input==='mic' ? 'Mic active · Headphones recommended · Stop at any time' :
        s.input==='midi' ? 'Listening for MIDI notes' : s.listening ? 'Listen only' : 'Tap the circle or press Space');
      say('studioReadout','Esc to stop');
      pad.disabled = s.input!=='tap';
      pad.setAttribute('aria-label','Tap the rhythm');
      if (!pad.disabled) pad.focus({preventScroll:true});
      if (run.getBoundingClientRect().bottom>innerHeight-12)
        stage.scrollIntoView({block:'start'});
      schedule(s);
    } catch {
      fail(s,!s.ctx ? 'Audio unavailable. Check browser audio settings.' :
        s.input==='mic' ? 'Mic unavailable. Check permissions or switch to Tap.' :
        s.input==='midi' ? 'MIDI unavailable. Check browser support and permissions or switch to Tap.' :
        'Sound could not start. Please try again.');
    }
  }
  run.onclick = () => start(false);
  calibration.onclick = () => start(true);

  function chart(plan,result) {
    const chart = $('pulseChart');
    chart.replaceChildren(...result.hits.map((error,i) => {
      const dot = document.createElement('span');
      const target = plan.targets[i];
      const label = 'Bar '+(target.bar+1)+', note '+(i%plan.rhythm.length+1)+' · ';
      dot.title = label+(error===null ? 'missed' : position(error));
      dot.setAttribute('role','img');
      dot.setAttribute('aria-label',dot.title);
      if (target.silent) dot.classList.add('gap');
      if (!(i%plan.rhythm.length)) dot.classList.add('bar');
      if (error===null) dot.classList.add('missing');
      else {
        dot.style.setProperty('--delta',error/plan.window*44+'%');
        if (Math.abs(error)<=plan.pocket) dot.classList.add('close');
      }
      return dot;
    }));
    say('pulseKey','Above is late · Below is early · Blue is on target · × missed'+(plan.gap?' · Shaded bars were silent':''));
  }
  function finish(s) {
    const r = s.take.result(), p = s.plan;
    interrupt();
    run.textContent = '▶ Again';
    if (s.calibrating) {
      if (r.calibration === null) {
        say('pulseNotice','No change. Match at least six of eight clicks evenly. '+(s.input==='mic' ?
          'Try distinct, muted attacks with headphones.' : 'Wait through the count-in first.'));
      } else {
        offsets.set(s.input,r.calibration);
        idle();
        say('pulseNotice','Offset set to '+signed(r.calibration)+' for this input. Recalibrate if you change devices.');
      }
      return;
    }
    if (s.listening || !r.matched && !r.extra) {
      say('pulseNotice',s.listening ? 'Round complete. Switch to Tap for timing feedback.' :
        'No hits detected. Try the tap pad or check your selected input.');
      return;
    }
    const offset = offsets.has(s.input) ? ' · Offset '+signed(s.offset) : '';
    say('pulseScore',r.close+' of '+p.targets.length+' within '+Math.round(p.pocket)+' ms');
    say('pulseStats',r.missed+' missed · '+r.extra+' extra'+
      (r.bias===null ? '' : ' · Median '+position(r.bias))+offset);
    let advice;
    if (r.missed>p.targets.length*.3 || r.extra>p.targets.length*.3)
      advice = 'Try a slower tempo and count aloud. Begin after the four count-in clicks.';
    else if (p.gap && r.returnShift!==null)
      advice = 'Your first bar back was '+(Math.abs(r.returnShift)<1 ? 'in line with the first two bars.' :
        Math.round(Math.abs(r.returnShift))+' ms '+(r.returnShift<0?'earlier':'later')+' than the first two bars.')+
        ' Try subdividing quietly through the gap.';
    else if (r.spread>p.pocket)
      advice = 'Your spacing varies. Slow down five BPM and aim for a narrower band of taps.';
    else if (Math.abs(r.bias)>p.pocket)
      advice = (r.bias<0 ? 'You tend to arrive early. Let the beat come to you.' :
        'You tend to arrive late. Start the motion a little sooner.')+
        (offset ? '' : ' Calibrate to check your usual offset.');
    else advice = p.gap ? 'Try a longer gap or a slower pulse.' :
      'Keep this feel and try five BPM faster, or take away the click in the Void.';
    say('pulseAdvice',advice);
    chart(p,r);
    $('pulseResults').hidden = false;
    stage.toggleAttribute('data-complete',r.matched>=Math.min(4,p.targets.length));
    say('studioReadout','Timing estimates · '+tempo.value+' BPM');
  }
  return {draw:reset,interrupt};
}
