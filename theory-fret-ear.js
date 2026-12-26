'use strict';
// Relative pitch on a real or virtual guitar. Each question is the tonic
// followed by a pitch in the chosen fingering. No microphone access on load.
function createFretEar({prepare, play, stop, key, reveal, describe, pitchName}) {
  const $ = id => document.getElementById(id);
  const panel = $('earDrill'), micButton = $('earMic'), replay = $('earReplay');
  const input = AudioCore.createPitchInput(prepare,'tap a fret',1350);
  const micTip = 'Optional mic · On-device only · 20 seconds max';
  let cells, route, phase, targets, index, missed, retried, review;
  // Keep enharmonic intervals distinct, especially Lydian ♯4 and blues ♭5.
  const intervals = {
    '1':'octave', '♭2':'minor second', '2':'major second', '♭3':'minor third', '3':'major third',
    '4':'perfect fourth', '♯4':'augmented fourth', '♭5':'diminished fifth', '5':'perfect fifth',
    '♭6':'minor sixth', '6':'major sixth', '♭7':'minor seventh', '7':'major seventh'
  };
  const active = () => !panel.hidden;
  const current = () => targets[index];

  function prompt(title, hint) {
    $('earPrompt').textContent = title;
    $('earHint').textContent = hint;
  }
  function progress() {
    const done = phase === 'summary';
    $('earProgress').textContent = (review ? 'Review' : 'Find by ear') +
      (done ? '' : ' · '+(index+1)+' / '+targets.length);
    $('earSteps').replaceChildren(...targets.map((c,i) => {
      const step = document.createElement('i');
      if (done || i < index || (i === index && phase === 'matched')) {
        step.className = missed.includes(c) ? 'retry' : 'hit';
      } else if (i === index) step.className = 'now';
      return step;
    }));
  }
  function controls(next) {
    phase = next;
    const guessing = phase === 'guess', playing = phase === 'playing', done = phase === 'summary';
    replay.hidden = done;
    replay.disabled = playing;
    replay.textContent = phase === 'ready' ? '▶ Start' : playing ? 'Playing…' : '▶ Replay';
    replay.classList.toggle('primary',phase !== 'matched');
    micButton.hidden = $('earShow').hidden = !(guessing || playing);
    micButton.disabled = $('earShow').disabled = playing;
    $('earNext').hidden = phase !== 'matched' && !(done && missed.length);
    $('earNext').textContent = done ? 'Review misses' : index+1 === targets.length ? 'Results →' : 'Next note →';
    $('earAgain').hidden = !done;
    $('earAgain').classList.toggle('primary',!missed.length);
    $('earMicInfo').textContent = done || phase === 'matched' ? '' : micTip;
    progress();
  }
  function clearMarks() {
    for (const c of cells) c.tile.classList.remove('ear-answer','ear-attempt');
  }
  function showAnswer(chosen, skipped) {
    input.stopMic();
    const goal = current(), spot = chosen || goal;
    if (skipped || retried) missed.push(goal);
    clearMarks();
    // Equal MIDI pitches at different frets are equally good answers.
    for (const c of cells) c.tile.classList.toggle('ear-answer',c.midi === goal.midi);
    reveal(spot.tile);
    controls('matched');
    const degree = goal.note.label;
    const interval = intervals[degree]+(degree === '1' ? '' : ' ('+degree+')');
    prompt((skipped ? 'Answer' : 'Matched')+' · '+route[0].note.name+' → '+goal.note.name,
      interval+' · '+(skipped || retried ? 'Saved for review' : 'First try'));
    $('earMicInfo').textContent = (chosen ? '' : 'One position · ')+describe(spot);
    if (skipped) key(goal.midi,describe(goal),goal.tile);
    $('earNext').focus({preventScroll:true});
  }
  function guess(midi, cell) {
    const goal = current();
    if (midi === goal.midi) return showAnswer(cell,false);
    retried = true;
    clearMarks();
    cell?.tile.classList.add('ear-attempt');
    const higher = midi < goal.midi;
    const sameName = (midi-goal.midi)%12 === 0;
    const offset = Math.abs(midi-goal.midi)/12;
    const hint = sameName ? 'Same note. Move '+(higher ? 'up ' : 'down ')+offset+
      (offset === 1 ? ' octave.' : ' octaves.') : 'Try a '+(higher ? 'higher' : 'lower')+' pitch.';
    prompt((cell ? describe(cell) : 'Heard '+pitchName(midi))+ ' · '+(higher ? 'too low' : 'too high'),
      hint+(input.listening ? ' Mute, then play again.' : ' Replay to compare.'));
  }
  function hear() {
    const tonic = route[0], goal = current(), solved = phase === 'matched';
    if (!solved) clearMarks();
    reveal(tonic.tile);
    // Only light the reference. The target has no tile, caption or pitch highlights.
    play([
      {midi:[tonic.midi],seconds:.7,label:'Root',tile:tonic.tile,blind:true},
      {midi:[goal.midi],seconds:.95,label:'Second note',blind:true,done:() => {
        if (solved) return;
        controls('guess');
        prompt('Find the second note.','Tap a fret or play the exact pitch with the mic.');
        if (document.activeElement === document.body) {
          $('neckBoard').querySelector('[tabindex="0"]').focus({preventScroll:true});
        }
      }}
    ]);
    if (!solved) {
      controls('playing');
      prompt('Listen for two notes.','The root comes first · '+describe(tonic));
    }
  }
  function begin(pool, isReview = false) {
    stop();
    clearMarks();
    // A shuffle covers every scale degree once before repeating any.
    targets = pool.slice();
    for (let i=targets.length-1; i>0; i--) {
      const j = Math.floor(Math.random()*(i+1));
      [targets[i],targets[j]] = [targets[j],targets[i]];
    }
    review = isReview;
    index = 0;
    missed = [];
    retried = false;
    controls('ready');
    prompt('Find the second note.','Hear '+route[0].note.name+' first. Match the next pitch by tapping a fret or playing your guitar.');
  }
  function open(positions, fingering, autoplay) {
    cells = positions;
    route = fingering;
    $('scales').classList.add('finding');
    panel.hidden = false;
    begin(route.slice(1));
    if (autoplay) hear();
    if (panel.getBoundingClientRect().bottom > innerHeight-20) {
      const anchor = $('scales').offsetHeight+72 <= innerHeight ? $('scales') : $('neckScroll');
      anchor.scrollIntoView({block:'start'});
    }
  }
  function interrupt() {
    input.stopMic();
    if (phase === 'playing') {
      controls('ready');
      prompt('Playback stopped.','Listen again to answer this note.');
    }
  }
  function close() {
    if (!active()) return;
    stop();
    clearMarks();
    $('scales').classList.remove('finding');
    panel.hidden = true;
    phase = null;
    $('earSteps').replaceChildren();
    $('earProgress').textContent = '';
    prompt('','');
    cells = route = targets = missed = null;
  }
  $('earExit').onclick = () => { close(); $('findByEar').focus({preventScroll:true}); };
  replay.onclick = hear;
  $('earShow').onclick = () => showAnswer(null,true);
  $('earAgain').onclick = () => { begin(route.slice(1)); hear(); };
  $('earNext').onclick = () => {
    if (phase === 'summary') { begin(missed,true); return hear(); }
    if (++index < targets.length) {
      retried = false;
      controls('ready');
      return hear();
    }
    stop();
    clearMarks();
    controls('summary');
    prompt((targets.length-missed.length)+' of '+targets.length+' on the first try.',
      missed.length ? 'Practice again · '+missed.map(c => c.note.name).join(' · ') :
        'Every pitch matched. Try this scale in a new position.');
    $(missed.length ? 'earNext' : 'earAgain').focus({preventScroll:true});
  };
  micButton.onclick = () => {
    if (input.listening) return input.stopMic();
    stop();
    const report = text => { $('earMicInfo').textContent = text; };
    report('Waiting for microphone access…');
    micButton.textContent = 'Stop mic';
    micButton.setAttribute('aria-pressed','true');
    $('stop').disabled = false;
    input.listen({
      accept:info => guess(info.midi),
      report,
      closed() {
        $('stop').disabled = true;
        micButton.textContent = 'Use mic';
        micButton.setAttribute('aria-pressed','false');
        report(micTip);
      }
    });
  };
  function tap(c) {
    if (phase === 'playing' || phase === 'ready') return;
    stop();
    key(c.midi,describe(c),c.tile);
    if (phase === 'guess') guess(c.midi,c);
  }
  return {open,active,close,interrupt,tap};
}
