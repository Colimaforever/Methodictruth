// The chord map and the backing instrument share the same spelled tones.
const Chamber = (() => {
  'use strict';

  function presets(theory, scale, notes) {
    const palette = theory.chordsFor(notes,true);
    const vamp = theory.vamp(scale,notes);
    const pair = vamp?.line || [0,1];
    let four = [0,5,3,4];
    if (scale.name === theory.minor) four = [0,5,2,6];
    else if (scale.name === 'Dorian') four = [0,3,2,6];
    else if (scale.name === 'Harmonic Minor') four = [0,5,3,4];
    else if (scale.name !== theory.major) four = [0,pair[1],2,4];
    if (palette.length < 7 || four.some(i => !palette[i].symbol)) four = null;
    return {four,two:pair,one:[0]};
  }

  function role(note,chord) {
    if (note.pitch === chord.root.pitch) return 'root';
    if (chord.tones.some(n => n.pitch === note.pitch)) return 'tone';
    return chord.tones.some(n => [1,11].includes(Math.abs(n.pitch-note.pitch))) ? 'tension' : 'scale';
  }

  // Describe what a common tone does when the bass changes under it.
  function interval(note,chord) {
    const i = (note.pitch-chord.root.pitch+12)%12;
    if (i === 9 && chord.tones[3] === note) return 'diminished seventh';
    return ['root','minor second','second','minor third','major third','fourth','flat fifth',
      'fifth','augmented fifth','sixth','minor seventh','major seventh'][i];
  }

  function tip(chord,next,landing) {
    if (chord === next) return 'Let '+landing.name+' ring over '+chord.name+'.';
    const shared = [landing,...chord.tones].find(n => next.tones.includes(n));
    if (!shared) return 'Aim for '+next.root.name+' when '+next.name+' begins.';
    return 'Hold '+shared.name+' into '+next.name+' · '+interval(shared,chord)+' → '+interval(shared,next);
  }

  // Find a resolution on one string inside the practice window. Prefer
  // semitones, then whole steps. A gapped scale can need a wider move.
  function move(cells,chord) {
    let result, score = Infinity;
    const destinations = cells.filter(c => chord.tones.includes(c.note));
    for (const from of cells) {
      if (chord.tones.includes(from.note)) continue;
      for (const to of destinations) {
        if (from.string !== to.string) continue;
        const cost = 100*Math.abs(from.fret-to.fret) + Math.abs(from.string-2)*5
          + Math.abs(to.fret-6) + (to.note === chord.root ? 0 : 3);
        if (cost < score) { result = [from,to]; score = cost; }
      }
    }
    return result;
  }

  // Pick a close inversion for the pad. Common notes stay in the same
  // octave where possible. The bass always plays the actual chord root.
  function voicing(chord,previous = []) {
    const bass = 33+(chord.root.pitch+3)%12;
    const shapes = chord.tones.map(t => {
      const low = 47+(t.pitch+1)%12;
      return chord.tones.map(n => low+(n.pitch-t.pitch+12)%12).sort((a,b) => a-b);
    });
    const cost = shape => shape.reduce((sum,m,i) =>
      sum + Math.abs(m-(previous[i] ?? 52+i*4)) + .32*Math.abs(m-59),0);
    shapes.sort((a,b) => cost(a)-cost(b));
    return {bass, pad:shapes[0]};
  }

  // A soft stereo pad, a centered bass and an optional plucked voice.
  // All oscillators are short-lived or explicitly released on exit.
  function ensemble(ctx,volume) {
    const master = ctx.createGain(), room = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
    room.connect(master);
    const keys = new Map();
    const wave = ctx.createPeriodicWave(new Float32Array(6),new Float32Array([0,1,.3,.14,.05,.028]));
    // Unequal, filtered early reflections. No feedback path or sample files.
    for (const [delay,side,level] of [[.093,-.75,.17],[.161,.8,.14],[.287,-.4,.09],[.421,.45,.055]]) {
      const tap = ctx.createDelay(), tone = ctx.createBiquadFilter(), send = ctx.createGain();
      tap.delayTime.value = delay;
      tone.frequency.value = 1450;
      send.gain.value = level;
      room.connect(tap).connect(tone).connect(send);
      pan(send,side,master);
    }
    function pan(node,side,destination) {
      if (!ctx.createStereoPanner || !side) return node.connect(destination);
      const panner = ctx.createStereoPanner();
      panner.pan.value = side;
      node.connect(panner).connect(destination);
    }
    function oscillator(midi,cents,side,env,at) {
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(wave);
      osc.frequency.value = AudioCore.freqFromMidi(midi);
      osc.detune.value = cents;
      pan(osc,side,env);
      osc.start(at);
      return osc;
    }
    function down(midi,at) {
      const bass = midi < 45, env = ctx.createGain();
      env.connect(bass ? master : room);
      const voices = bass ? [oscillator(midi,0,0,env,at)] :
        [oscillator(midi,-4,-.62,env,at),oscillator(midi,4,.62,env,at)];
      env.gain.setValueAtTime(0,at);
      env.gain.linearRampToValueAtTime(bass ? .125 : .037,at+(bass ? .035 : .22));
      env.gain.setTargetAtTime(bass ? .082 : .028,at+.32,.4);
      keys.set(midi,time => {
        env.gain.setTargetAtTime(0,time,bass ? .05 : .12);
        voices.forEach(v => v.stop(time+.72));
      });
    }
    function chord({bass,pad},at) {
      const next = [bass,...pad];
      for (const [midi,release] of keys) {
        if (next.includes(midi)) continue;
        release(at);
        keys.delete(midi);
      }
      for (const midi of next) if (!keys.has(midi)) down(midi,at);
    }
    function pulse({bass,pad},beat,at,seconds) {
      const midi = beat%4 === 0 ? bass+12 : pad[(beat-1)%pad.length]+12;
      const env = ctx.createGain();
      env.connect(room);
      const osc = oscillator(midi,0,beat%2 ? .25 : -.25,env,at);
      env.gain.setValueAtTime(0,at);
      env.gain.linearRampToValueAtTime(beat%4 === 0 ? .09 : .055,at+.009);
      env.gain.exponentialRampToValueAtTime(.0001,at+seconds*1.4);
      osc.stop(at+seconds*1.4+.02);
    }
    return {
      chord, pulse,
      volume:value => master.gain.setTargetAtTime(value,ctx.currentTime,.025),
      stop() {
        const now = ctx.currentTime;
        master.gain.setTargetAtTime(0,now,.009);
        for (const release of keys.values()) release(now);
        keys.clear();
        setTimeout(() => { master.disconnect(); room.disconnect(); },100);
      }
    };
  }

  // Schedule a little ahead on the audio clock. Screen updates consume
  // those exact timestamps, including at a tempo change or loop boundary.
  function run(ctx,line,start,settings,paint) {
    const voices = ensemble(ctx,settings.volume());
    const queue = [];
    let position = start, beat = 0, at = ctx.currentTime+.045, frame, shape;
    function schedule() {
      if (at < ctx.currentTime) at = ctx.currentTime+.015;
      while (at < ctx.currentTime+.13) {
        const seconds = 60/settings.bpm();
        if (beat === 0) {
          shape = voicing(line[position],shape?.pad);
          voices.chord(shape,at);
        }
        if (settings.pulse()) voices.pulse(shape,beat,at,seconds);
        queue.push({position,beat,at});
        at += seconds;
        if (++beat >= settings.beats()) {
          beat = 0;
          position = (position+1)%line.length;
        }
      }
    }
    function tick() {
      while (queue.length && queue[0].at <= ctx.currentTime) {
        const item = queue.shift();
        paint(item.position,item.beat);
      }
      frame = requestAnimationFrame(tick);
    }
    schedule();
    const timer = setInterval(schedule,35);
    tick();
    return {
      volume:voices.volume,
      stop() {
        clearInterval(timer);
        cancelAnimationFrame(frame);
        voices.stop();
      }
    };
  }
  return {presets,role,move,voicing,tip,run};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Chamber;
