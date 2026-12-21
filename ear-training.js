// The analyzer handoff exposes the current chord to the site's workflow test.
let currentRootPc = 0, currentAnswer = null;
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const engine = EarEngine;
  const practice = takeSongPractice();
  const modes = [...document.querySelectorAll('[data-mode]')];
  const names = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const intervals = ['Minor 2nd', 'Major 2nd', 'Minor 3rd', 'Major 3rd', 'Perfect 4th', 'Tritone',
    'Perfect 5th', 'Minor 6th', 'Major 6th', 'Minor 7th', 'Major 7th', 'Octave'].map((name, i) => ({
    name, steps:[0, i + 1], value:String(i + 1),
    symbol:['m2','M2','m3','M3','P4','TT','P5','m6','M6','m7','M7','P8'][i]
  }));
  const chords = [
    ['maj','Major',[0,4,7]], ['min','Minor',[0,3,7]],
    ['dim','Diminished',[0,3,6]], ['aug','Augmented',[0,4,8]],
    ['maj7','Major 7',[0,4,7,11]], ['dom7','Dominant 7',[0,4,7,10]],
    ['min7','Minor 7',[0,3,7,10]], ['m7b5','Half-dim 7',[0,3,6,10]],
    ['dim7','Diminished 7',[0,3,6,9]]
  ].map(([suffix,name,steps]) => ({suffix, name, steps, value:suffix}));
  const scales = {
    major: { steps:[0,2,4,5,7,9,11], degrees:['Do','Re','Mi','Fa','Sol','La','Ti'] },
    minor: { steps:[0,2,3,5,7,8,10], degrees:['Do','Re','Me','Fa','Sol','Le','Te'] }
  };
  // Keep one letter per degree. For example, the third of F sharp is A sharp.
  function spell(root, step, degree, letter = names[root][0]) {
    const letters = 'CDEFGAB';
    const i = (letters.indexOf(letter) + degree) % 7;
    const difference = (root + step - [0,2,4,5,7,9,11][i] + 18) % 12 - 6;
    return letters[i] + (difference < 0 ? '♭' : '♯').repeat(Math.abs(difference));
  }
  function tonic(pc) { return (pc < 5 ? 60 : 48) + pc; }
  function choose(list) { return list[Math.floor(Math.random() * list.length)]; }
  function shuffle(list) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  // C sharp and G sharp minor avoid double flats on the seven-key layout.
  function keyName(pc) {
    if ($('scaleSelect').value === 'minor') {
      if (pc === 1) return 'C♯';
      if (pc === 8) return 'G♯';
    }
    return names[pc];
  }
  names.forEach((name, pc) => $('keySelect').add(new Option(name, pc)));
  if (practice) {
    $('chordDifficulty').add(new Option('Your song · in order', 'song'));
    $('chordDifficulty').value = 'song';
  }

  let mode, active;
  const sessions = {};
  const bestKey = { melody:'earTrainingBestMelody', interval:'earTrainingBestInterval', chord:'earTrainingBestChord' };
  const styles = { interval:'melodic', chord:'harmonic' };
  function pool() {
    if (mode === 'interval') {
      const subset = { thirds:[3,4], easy:[3,4,5,7,12] }[$('intervalDifficulty').value];
      return intervals.filter(item => !subset || subset.includes(item.steps[1]));
    }
    if (mode === 'chord') return chords.slice(0, {pair:2, triads:4}[$('chordDifficulty').value] || chords.length);
    const scale = scales[$('scaleSelect').value];
    const size = $('lengthSelect').value === '3' ? 5 : 7;
    const root = Number($('keySelect').value);
    return scale.steps.slice(0, size).map((step, i) => ({
      value:String(i), name:spell(root, step, i, keyName(root)[0]), degree:scale.degrees[i], step
    }));
  }
  function makeSet() {
    if (mode === 'chord' && $('chordDifficulty').value === 'song') {
      return practice.chords.map(c => ({ root:c.pc, answer:chords.find(item => item.suffix === c.q) }));
    }
    const items = pool();
    if (mode === 'melody') {
      const length = Number($('lengthSelect').value);
      // Short, singable lines. Begin with tonic on the easiest setting.
      // Walk by steps, thirds and fourths first, then open the range to a fifth.
      const phrases = [];
      function extend(line) {
        if (line.length === length) { phrases.push(line); return; }
        for (const note of items) {
          const distance = Math.abs(note.step - line.at(-1).step);
          if (distance && distance <= (length === 3 ? 5 : 7)) extend([...line, note]);
        }
      }
      for (const start of (length === 3 ? [items[0]] : [items[0], items[2], items[4]])) extend([start]);
      return shuffle(phrases).slice(0, 8).map(line => ({
        root:Number($('keySelect').value), answer:{ line, steps:line.map(n => n.step) }
      }));
    }
    // Sample each category before repeating, with varied roots.
    const roots = shuffle(names.map((_, i) => i));
    const batch = [];
    while (batch.length < 8) batch.push(...shuffle(items));
    return batch.slice(0,8).map((answer, i) => ({root:roots[i], answer}));
  }
  function loadBest() {
    try { return Number(JSON.parse(localStorage.getItem(bestKey[mode]))?.streak) || 0; }
    catch { return 0; }
  }
  function startSet(review, streak = 0) {
    active = sessions[mode] = {
      questions:review ? shuffle(review) : makeSet(), review:!!review,
      results:[], streak, best:loadBest(), index:0, response:[], heard:false
    };
    render();
  }
  function isDone() { return active.results.length > active.index; }
  function target() { return currentAnswer.steps.map(step => tonic(currentRootPc) + step); }
  function style() { return mode === 'melody' ? 'melodic' : styles[mode]; }
  function phraseName() { return mode === 'chord' ? 'chord' : mode; }
  function setText(id, value) { $(id).textContent = value; }
  function updateScore() {
    const count = active.results.filter(Boolean).length, total = active.results.length;
    setText('correctCount', count + ' / ' + total);
    setText('accuracy', total ? Math.round(count * 100 / total) + '%' : '—');
    setText('streak', active.streak);
    setText('bestStreak', active.best);
    setText('round', (active.review ? 'Review ' : 'Round ') + (active.index + 1) + ' of ' + active.questions.length);
    $('progress').replaceChildren(...active.questions.map((_, i) => {
      const bar = document.createElement('i');
      bar.className = i < total ? (active.results[i] ? 'hit' : 'miss') : i === total ? 'current' : '';
      return bar;
    }));
  }

  function renderChoices() {
    const grid = $('answerGrid'), items = pool();
    grid.className = mode === 'melody' ? 'keys' : [2,4].includes(items.length) ? 'pair' : '';
    grid.replaceChildren(...items.map((item, i) => {
      const button = document.createElement('button');
      button.className = 'answer-btn';
      button.dataset.value = item.value;
      button.textContent = item.name;
      if (mode === 'melody' || mode === 'interval') {
        const sub = document.createElement('small');
        sub.textContent = item.degree || item.symbol;
        if (mode === 'melody') {
          button.title = 'Press ' + (i + 1);
          button.setAttribute('aria-keyshortcuts', String(i + 1));
          if (items.length === 5) sub.textContent += ' · ' + (i + 1);
        }
        button.append(sub);
      }
      button.addEventListener('click', () => mode === 'melody' ? enter(item) : grade(item));
      return button;
    }));
  }
  function updateEntry() {
    const melody = mode === 'melody', done = isDone();
    const filled = melody && active.response.length === currentAnswer.line.length;
    $('entryControls').hidden = !melody || done;
    $('micInfo').hidden = !melody || done;
    $('reviewControls').hidden = !done;
    $('slots').hidden = !melody;
    $('checkBtn').disabled = !filled;
    $('undoBtn').disabled = !active.response.length;
    $('micBtn').disabled = !active.heard || filled;
    $('micBtn').setAttribute('aria-pressed', String(engine.listening));
    setText('micLabel', engine.listening ? 'Stop mic' : 'Use mic');
    for (const b of $('answerGrid').children) {
      b.disabled = !active.heard || done || filled;
      if (done && !melody) {
        const right = b.dataset.value === currentAnswer.value;
        const wrong = !right && b.dataset.value === active.choice.value;
        if (right || wrong) b.setAttribute('aria-label', b.textContent + (right ? ', target' : ', your answer'));
        b.classList.toggle('right', right);
        b.classList.toggle('wrong', wrong);
      }
    }
    if (!melody) return;
    $('slots').replaceChildren(...currentAnswer.line.map((n, i) => {
      const note = active.response[i];
      const slot = document.createElement('span');
      slot.textContent = note?.name || '';
      slot.classList.toggle('empty', !note);
      slot.classList.toggle('waiting', active.heard && !done && i === active.response.length);
      slot.classList.toggle('missed', done && note.value !== n.value);
      slot.setAttribute('aria-label', 'Note ' + (i + 1) + ', ' + (note?.name || 'empty'));
      return slot;
    }));
  }
  function playLabel(value) {
    setText('playText', value);
    $('replayBtn').setAttribute('aria-label', value);
  }
  function render() {
    engine.stop();
    const q = active.questions[active.index];
    currentRootPc = q.root;
    currentAnswer = q.answer;
    $('workbench').hidden = false;
    $('summary').hidden = true;
    setText('prompt', {melody:'Echo the melody', interval:'Name the interval', chord:'Name the chord quality'}[mode]);
    const root = mode === 'melody' ? keyName(q.root) : names[q.root];
    const length = currentAnswer.line?.length;
    setText('instruction', mode === 'melody'
      ? (length === 3 ? 'The first note is ' + root + '. ' : 'Listen for ' + length + ' notes. ') +
        'Hum the phrase, then enter every note in order.'
      : mode === 'interval' ? 'Play the two notes. Sing the distance between them, then choose its name.'
      : 'Listen for the third and fifth above ' + root + '. Choose the quality you hear.');
    setText('rootBtn', 'Hear ' + root);
    playLabel(active.heard ? 'Replay' : 'Play ' + phraseName());
    renderChoices();
    updateEntry();
    updateScore();
    if (active.complete) finish();
    else if (isDone()) showAnswer();
    else setText('feedback','');
  }

  // Feedback remains available until the player moves on. Both versions use
  // the same root and timbre, so the only difference is what was chosen.
  function comparison() {
    if (mode === 'melody') return {steps:active.response.map(n => n.step), label:'Your notes'};
    const alternative = active.choice === currentAnswer
      ? pool().filter(item => item !== currentAnswer).sort((a,b) => distance(a) - distance(b))[0]
      : active.choice;
    return {steps:alternative.steps, label:alternative.name};
  }
  function distance(item) {
    const notes = currentAnswer.steps;
    let cost = 3 * Math.abs(item.steps.length - notes.length);
    item.steps.forEach((n,i) => { if (i < notes.length) cost += Math.abs(n - notes[i]); });
    return cost;
  }
  function noteLabel(i) {
    if (mode === 'melody') return currentAnswer.line[i].name;
    const degree = mode === 'chord' ? i * 2 : i === 0 ? 0 :
      [1,1,2,2,3,3,4,5,5,6,6,7][currentAnswer.steps[1] - 1];
    return spell(currentRootPc, currentAnswer.steps[i], degree);
  }
  function feedbackText(correct) {
    if (mode === 'melody') {
      const line = currentAnswer.line;
      const melody = line.map(n => n.name).join(' · ');
      if (correct) return [melody, 'Sing it once more without the reference.'];
      const i = line.findIndex((n, k) => n.step !== active.response[k].step);
      const delta = line[i].step - active.response[i].step;
      return ['Target ' + melody, 'Note ' + (i + 1) + ' should be ' + line[i].name +
        '. Move ' + (delta > 0 ? 'up ' : 'down ') + Math.abs(delta) + (Math.abs(delta) === 1 ? ' semitone.' : ' semitones.')];
    }
    const other = comparison();
    if (mode === 'interval') {
      const size = currentAnswer.steps[1], delta = other.steps[1] - size;
      return [currentAnswer.name + ' · ' + noteLabel(0) + '–' + noteLabel(1) + ' · ' + size + (size === 1 ? ' semitone' : ' semitones'),
        'The ' + other.label.toLowerCase() + ' is ' + Math.abs(delta) + (Math.abs(delta) === 1 ? ' semitone ' : ' semitones ') +
        (delta > 0 ? 'wider.' : 'narrower.')];
    }
    const quality = currentAnswer.steps, root = names[currentRootPc];
    const notes = quality.map((step, i) => spell(currentRootPc, step, i * 2)).join(' · ');
    const changes = [];
    for (let i = 1; i < Math.max(quality.length,other.steps.length); i++) {
      if (i === quality.length) changes.push('remove the seventh');
      else if (i === other.steps.length) changes.push('add ' + noteLabel(i) + ' as the seventh');
      else if (quality[i] !== other.steps[i]) {
        const part = ['root','third','fifth','seventh'][i];
        const direction = quality[i] > other.steps[i] ? 'raise' : 'lower';
        changes.push(direction + ' the ' + part + ' to ' + noteLabel(i));
      }
    }
    const hint = 'From ' + other.label.toLowerCase() + ', ' + changes.join(', then ') + '.';
    return [root + ' ' + currentAnswer.name + ' · ' + notes, hint];
  }
  function showAnswer() {
    const correct = active.results[active.index];
    const [label, hint] = feedbackText(correct);
    const headline = document.createElement('strong');
    headline.textContent = (correct ? 'Correct · ' : '') + label + '. ';
    $('feedback').dataset.result = correct ? 'hit' : 'miss';
    $('feedback').replaceChildren(headline, document.createTextNode(hint));
    $('compareBtn').hidden = mode === 'melody' && correct;
    setText('breakBtn', mode === 'melody' ? 'Sing along' : 'Note by note');
    setText('nextBtn', active.index + 1 === active.questions.length ? 'Results' : 'Next →');
    updateEntry();
  }
  function grade(choice) {
    if (!active.heard || isDone()) return;
    if (mode === 'melody' && active.response.length !== currentAnswer.line.length) return;
    engine.stop();
    playLabel('Replay');
    active.choice = choice;
    const correct = mode === 'melody'
      ? currentAnswer.line.every((n,i) => n.step === active.response[i].step)
      : choice === currentAnswer;
    active.results.push(correct);
    active.streak = correct ? active.streak + 1 : 0;
    if (!active.review && active.streak > active.best) {
      active.best = active.streak;
      try { localStorage.setItem(bestKey[mode], JSON.stringify({ streak:active.best })); } catch {}
    }
    updateScore();
    showAnswer();
    $('nextBtn').focus({preventScroll:true});
  }
  // Once a fresh set is clean, change one musical variable at a time.
  function nextChallenge() {
    if (mode === 'melody') {
      const n = Number($('lengthSelect').value);
      if (n < 5) return ['Try ' + (n + 1) + ' notes', 'lengthSelect', n + 1,
        'Keep the same key. Hum the longer line in one breath before entering it.'];
      const key = (Number($('keySelect').value) + 7) % 12;
      return ['Try ' + keyName(key), 'keySelect', key, 'Move the scale to a new key. Sing the tonic before each phrase.'];
    }
    if (mode === 'chord') {
      const difficulty = $('chordDifficulty').value;
      if (difficulty === 'pair') return ['Try four triads', 'chordDifficulty', 'triads', 'Listen for a change in the fifth as well as the third.'];
      if (difficulty === 'triads') return ['Add sevenths', 'chordDifficulty', 'all', 'Find the fifth first, then listen for the extra voice above it.'];
    } else {
      const difficulty = $('intervalDifficulty').value;
      if (difficulty === 'thirds') return ['Try five intervals', 'intervalDifficulty', 'easy', 'Sing an open fifth, then try the fourth just below it.'];
      if (difficulty === 'easy') return ['Try all 12', 'intervalDifficulty', 'all', 'Compare unfamiliar distances with a third, fourth or fifth you already know.'];
    }
    const playback = style() === 'harmonic' ? 'down' : 'harmonic';
    return [playback === 'down' ? 'Try descending' : 'Play together', 'playbackStyle', playback,
      'Change how the notes arrive. Sing each voice separately before you answer.'];
  }
  function finish() {
    engine.stop();
    active.complete = true;
    const count = active.results.filter(Boolean).length;
    const total = active.results.length;
    const misses = total - count;
    $('workbench').hidden = true;
    $('summary').hidden = false;
    $('reviewBtn').hidden = !misses;
    $('challengeBtn').hidden = misses > 0 || active.review;
    setText('summaryLabel', active.review ? 'Review complete' : 'Set complete');
    setText('result', count + ' of ' + total + ' correct');
    let advice;
    if (mode === 'melody') {
      advice = misses ? 'Sing the first note of each missed phrase, then add one note at a time on your instrument.'
        : 'Try the same scale in a new key. Sing the phrase before you touch the keys.';
    } else if (misses) {
      const missed = active.questions.filter((_,i) => !active.results[i]).map(q => q.answer.name);
      const counts = new Map();
      for (const name of missed) counts.set(name, (counts.get(name) || 0) + 1);
      const [frequent] = [...counts].sort((a,b) => b[1] - a[1])[0];
      advice = 'Focus on ' + frequent + '. ' + (mode === 'chord' ? 'Sing each chord tone from the root up.' : 'Sing the two notes, then play them together.');
    } else {
      advice = mode === 'chord' ? 'Try a new progression from the Song Analyzer.' : 'Change playback direction and sing each interval before answering.';
    }
    if (!$('challengeBtn').hidden) {
      const [label, , , tip] = nextChallenge();
      setText('challengeBtn', label);
      advice = tip;
    }
    setText('advice',advice);
    $('result').focus({preventScroll:true});
  }

  function report(message) { setText('feedback', message); }
  function highlight(midi) {
    if (mode !== 'melody') return;
    const key = pool().findIndex(item => item.step + tonic(currentRootPc) === midi);
    [...$('answerGrid').children].forEach((b,i) => b.classList.toggle('played', i === key));
  }
  function restLabel() {
    highlight();
    playLabel(active.heard ? 'Replay' : 'Play ' + phraseName());
  }
  function sound(groups, options = {}) {
    highlight();
    engine.play(groups, {style:style(), slow:$('slowBtn').getAttribute('aria-pressed') === 'true',
      ended:restLabel, ...options}).catch(() => {
      engine.stop();
      restLabel();
      report('Audio could not start. Check your device’s sound settings and try again.');
    });
  }
  function play() {
    if (active.complete) return;
    if (!isDone()) report('');
    sound([target()], {
      started:() => playLabel('Playing'),
      ended:() => {
        active.heard = true;
        restLabel();
        updateEntry();
      }
    });
  }
  function enter(item, mic = false) {
    if (!active.heard || isDone() || active.response.length >= currentAnswer.line.length) return;
    if (!mic) {
      engine.stopMic();
      sound([[tonic(currentRootPc) + item.step]], {preview:true});
      restLabel();
    }
    active.response.push(item);
    const full = active.response.length === currentAnswer.line.length;
    if (full) engine.stopMic();
    report(mic ? item.name + (full ? ' · Phrase ready to check.' : ' · Pause, then play the next note.') : '');
    updateEntry();
    if (full && !mic) $('checkBtn').focus({preventScroll:true});
  }
  $('micBtn').addEventListener('click', () => {
    if (engine.listening) { engine.stopMic(); report('Mic off.'); return; }
    restLabel();
    report('Allow microphone access to sing or play.');
    engine.listen({report, closed:updateEntry, accept:info => {
      const note = pool().find(n => (currentRootPc + n.step) % 12 === info.midi % 12);
      if (note) enter(note, true);
      else report(info.note + ' is outside these keys. Pause and try that note again.');
    }});
    updateEntry();
  });
  $('checkBtn').addEventListener('click', () => grade());
  $('undoBtn').addEventListener('click', () => {
    engine.stop();
    restLabel();
    active.response.pop();
    report('');
    updateEntry();
  });
  $('replayBtn').addEventListener('click',play);
  $('slowBtn').addEventListener('click', () => {
    const slow = $('slowBtn');
    slow.setAttribute('aria-pressed',String(slow.getAttribute('aria-pressed') !== 'true'));
    play();
  });
  $('rootBtn').addEventListener('click', () => {
    if (!isDone()) report('');
    sound([[tonic(currentRootPc)]], {style:'harmonic', started:() => playLabel('Root ' + (mode === 'melody' ? keyName(currentRootPc) : names[currentRootPc]))});
  });
  $('compareBtn').addEventListener('click', () => {
    const other = comparison();
    sound([other.steps.map(s => tonic(currentRootPc) + s),target()], {
      started:i => playLabel(i ? 'Target' : other.label), sounded:highlight
    });
  });
  $('breakBtn').addEventListener('click', () => {
    // Show the reference note only once the attempt has been scored.
    sound([target()], {style:'melodic', slow:true, sounded:(midi, i) => {
      highlight(midi);
      const name = noteLabel(i);
      playLabel(mode === 'melody' ? name + ' · ' + currentAnswer.line[i].degree : name);
    }});
  });
  $('nextBtn').addEventListener('click', () => {
    if (!isDone()) return;
    if (active.index + 1 === active.questions.length) { finish(); return; }
    active.index++;
    active.heard = false;
    active.response = [];
    render();
    $('replayBtn').focus({preventScroll:true});
    play();
  });
  $('reviewBtn').addEventListener('click', () => startSet(active.questions.filter((_, i) => !active.results[i])));
  $('againBtn').addEventListener('click', () => startSet(null, active.review ? 0 : active.streak));
  $('challengeBtn').addEventListener('click', () => {
    const [, id, value] = nextChallenge();
    $(id).value = value;
    if (id === 'playbackStyle') styles[mode] = value;
    startSet();
  });
  function switchMode(next) {
    if (mode === next) return;
    engine.stop();
    mode = next;
    modes.forEach(b => b.setAttribute('aria-pressed',String(b.dataset.mode === mode)));
    document.querySelectorAll('[data-show]').forEach(label => {
      label.hidden = !label.dataset.show.split(' ').includes(mode);
    });
    if (mode !== 'melody') $('playbackStyle').value = styles[mode];
    active = sessions[mode];
    if (active) render();
    else startSet();
  }
  modes.forEach(b => b.addEventListener('click', () => switchMode(b.dataset.mode)));
  $('settings').addEventListener('change', e => {
    if (e.target.id === 'playbackStyle') {
      styles[mode] = e.target.value;
      if (active.heard && !active.complete) play();
      else { engine.stop(); restLabel(); }
    } else {
      if (e.target.id === 'scaleSelect') {
        [...$('keySelect').options].forEach((opt,i) => { opt.textContent = keyName(i); });
      }
      startSet();
    }
  });
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
    if (e.key === 'Escape') { engine.stop(); restLabel(); if (!isDone()) report(''); return; }
    if (mode !== 'melody' || isDone() || e.target.closest('select,input,textarea')) return;
    if (/^[1-7]$/.test(e.key)) $('answerGrid').children[+e.key - 1]?.click();
    if (e.key === 'Backspace') { e.preventDefault(); $('undoBtn').click(); }
  });
  function silence() {
    const mic = engine.listening;
    engine.stop();
    restLabel();
    if (mic) report('Mic off.');
  }
  window.addEventListener('pagehide',silence);
  AudioCore.onVisibility(silence);
  switchMode(practice ? 'chord' : 'melody');
})();
