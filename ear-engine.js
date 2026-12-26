// Two independent paths use one context. Microphone samples only go into
// the pitch detector. The dial only sees the output of the instrument.
const EarEngine = (() => {
  let context, meter, voice, wave, animation, playback = 0;
  const mic = AudioCore.createPitchInput(async () => { await ready(); return context; }, 'use the keys');
  const {stopMic} = mic;
  const ring = document.getElementById('soundRing');
  const dial = document.getElementById('replayBtn');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function draw(live) {
    if (live) meter.getFloatTimeDomainData(wave);
    let path = '';
    for (let i = 0; i < 180; i++) {
      const angle = Math.PI * i / 90;
      const sample = live ? wave[4 * i] : 0;
      const radius = 71 + 3 * Math.cos(angle * 12) + Math.min(15, Math.max(-10, sample * 80));
      path += (i ? 'L' : 'M') + (radius * Math.cos(angle)).toFixed(1) + ' ' + (radius * Math.sin(angle)).toFixed(1);
    }
    ring.setAttribute('d', path + 'Z');
  }
  draw(false);
  async function ready() {
    if (!context) {
      context = new (window.AudioContext || window.webkitAudioContext)();
      meter = context.createAnalyser();
      meter.fftSize = 1024;
      wave = new Float32Array(meter.fftSize);
      meter.connect(context.destination);
    }
    if (context.state !== 'running') await context.resume();
  }
  function stopSound() {
    playback++;
    cancelAnimationFrame(animation);
    if (voice) {
      const now = context.currentTime;
      voice.bus.gain.setTargetAtTime(0, now, .006);
      voice.sources.forEach(node => node.stop(now + .03));
      voice = null;
    }
    dial.classList.remove('sounding');
    draw(false);
  }
  // Play one or several phrases using the audio clock. One batch owns all
  // future notes, so changing exercises or replaying cancels the entire batch.
  async function play(groups, { style = 'melodic', slow = false, preview = false, started, sounded, ended } = {}) {
    stopMic();
    stopSound();
    const token = playback;
    await ready();
    if (token !== playback) return;
    const bus = context.createGain();
    bus.connect(meter);
    const sources = [];
    voice = { bus, sources };
    let time = context.currentTime + .025;
    const spacing = slow ? .82 : .49;
    const together = style === 'harmonic';
    const length = preview ? .4 : together ? (slow ? 1.95 : 1.22) : spacing * .98;
    const starts = [], notesAt = [];
    for (const phrase of groups) {
      starts.push(time);
      const notes = style === 'down' ? [...phrase].reverse() : phrase;
      const level = .165 / (together ? Math.sqrt(notes.length) : 1);
      for (const midi of notes) {
        notesAt.push({ time, midi });
        const note = context.createGain();
        note.connect(bus);
        const g = note.gain;
        g.setValueAtTime(0, time);
        g.linearRampToValueAtTime(level, time + .014);
        g.exponentialRampToValueAtTime(level * .6, time + length * .58);
        g.exponentialRampToValueAtTime(.0001, time + length);
        // Warm fundamental, with two softer partials like a struck key.
        for (const [multiple, weight] of [[1, 1], [2, .22], [3, .09]]) {
          const osc = context.createOscillator();
          const partial = context.createGain();
          osc.frequency.value = AudioCore.freqFromMidi(midi) * multiple;
          partial.gain.value = weight;
          osc.connect(partial).connect(note);
          osc.start(time);
          osc.stop(time + length + .01);
          sources.push(osc);
        }
        if (!together) time += spacing;
      }
      time += (together ? length : 0) + .5;
    }
    dial.classList.add('sounding');
    let index = 0, noteIndex = 0, last = 0;
    function animate(stamp) {
      if (token !== playback) return;
      while (index < starts.length && context.currentTime >= starts[index]) {
        started?.(index);
        index++;
      }
      while (noteIndex < notesAt.length && context.currentTime >= notesAt[noteIndex].time) {
        sounded?.(notesAt[noteIndex].midi, noteIndex);
        noteIndex++;
      }
      if (!reduced.matches && stamp - last > 32) { draw(true); last = stamp; }
      animation = requestAnimationFrame(animate);
    }
    animation = requestAnimationFrame(animate);
    sources.at(-1).onended = () => {
      bus.disconnect();
      if (token !== playback) return;
      voice = null;
      stopSound();
      ended?.();
    };
  }

  function listen(options) {
    stopSound();
    return mic.listen(options);
  }
  function stop() { stopMic(); stopSound(); }
  return { play, listen, stop, stopMic, get listening() { return mic.listening; } };
})();
