// Two independent paths use one context. Microphone samples only go into
// the pitch detector. The dial only sees the output of the instrument.
const EarEngine = (() => {
  let context, meter, voice, wave, animation, playback = 0;
  let listening = null;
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

  function stopMic() {
    const session = listening;
    if (!session) return;
    listening = null;
    clearTimeout(session.limit);
    clearInterval(session.timer);
    session.source?.disconnect();
    session.stream?.getTracks().forEach(track => track.stop());
    session.closed();
  }

  // Require a stable note near an equal-tempered pitch, followed by a short
  // break. This prevents a sustained vowel or a slide filling multiple slots.
  async function listen({ accept, report, closed }) {
    stopMic();
    stopSound();
    const session = { closed };
    listening = session;
    function expire() {
      if (listening !== session) return;
      stopMic();
      report('Mic off. Start it again or finish on the keys.');
    }
    session.limit = setTimeout(expire, 20000);
    try {
      await ready();
      if (session !== listening) return;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, autoGainControl: false, noiseSuppression: false, echoCancellation: false }
      });
      // Permission can resolve after cancel, a page change or a timeout.
      if (session !== listening) { stream.getTracks().forEach(track => track.stop()); return; }
      session.stream = stream;
      stream.getAudioTracks()[0].addEventListener('ended', expire);
      const analyser = context.createAnalyser();
      analyser.fftSize = context.sampleRate > 60000 ? 4096 : 2048;
      const detector = new AudioCore.PitchDetector(analyser.fftSize, context.sampleRate,
        { minFreq: 65, maxFreq: 1100, rmsThreshold: .008, clarityThreshold: .8 });
      const buffer = new Float32Array(analyser.fftSize);
      session.source = context.createMediaStreamSource(stream);
      session.source.connect(analyser);
      let last, stable = 0, silent = 0, locked = false;
      report('Listening. Hold one note, then leave a short gap.');
      session.timer = setInterval(() => {
        analyser.getFloatTimeDomainData(buffer);
        const { freq } = detector.detect(buffer);
        if (freq < 0) {
          stable = 0;
          if (++silent >= 3) locked = false;
          return;
        }
        silent = 0;
        if (locked) return;
        const info = AudioCore.noteFromFreq(freq);
        if (Math.abs(info.cents) > 40) { stable = 0; return; }
        stable = last === info.midi ? stable + 1 : 1;
        last = info.midi;
        if (stable >= 5) {
          locked = true;
          accept(info);
        }
      }, 45);
    } catch (error) {
      if (listening !== session) return;
      stopMic();
      report('Microphone unavailable. Use the keys, or check your browser’s mic permissions.');
    }
  }
  function stop() { stopMic(); stopSound(); }
  return { play, listen, stop, stopMic, get listening() { return !!listening; } };
})();
