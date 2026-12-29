// Degrees retain their letters. An augmented fourth and a diminished fifth
// land on the same piano key but do different work in a scale.
const Theory = (() => {
  const letters = 'CDEFGAB';
  const natural = [0,2,4,5,7,9,11];
  const sharps = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
  const flats = ['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
  const pc = n => ((n % 12) + 12) % 12;
  const accidental = n => (n < 0 ? '♭' : '♯').repeat(Math.abs(n));
  const major = 'Major (Ionian)', minor = 'Natural Minor (Aeolian)';
  const modes = [major,'Dorian','Phrygian','Lydian','Mixolydian',minor,'Locrian'];
  const modeHints = ['Major third and seventh','Minor with a raised sixth','Minor with a lowered second',
    'Major with a raised fourth','Major with a lowered seventh','Natural minor','Lowered second and fifth'];

  // A short pair of phrases isolates one difference over a fixed tonic.
  // Both are written as semitones, including 12 for the octave.
  const scales = [
    [major, '1 2 3 4 5 6 7', 'Minor → major', [0,3,7,3,0], [0,4,7,4,0],
      'Sing the third as it rises from {3} to {4}. The root and fifth stay put.'],
    [minor, '1 2 ♭3 4 5 ♭6 ♭7', 'Major → minor', [0,4,7,4,0], [0,3,7,3,0],
      'Keep the bass on {0}. Lower the third from {4} to {3} and listen to the chord change.'],
    ['Dorian', '1 2 ♭3 4 5 6 ♭7', 'Minor → Dorian', [0,3,7,8,7], [0,3,7,9,7],
      'Lift {8} to {9}. That raised sixth lets you play a major IV chord over a minor tonic.'],
    ['Phrygian', '1 ♭2 ♭3 4 5 ♭6 ♭7', 'Minor → Phrygian', [0,2,3,2,0], [0,1,3,1,0],
      'Hear {2} drop to {1}. Sing the half step from {1} back to {0}.'],
    ['Lydian', '1 2 3 ♯4 5 6 7', 'Major → Lydian', [0,4,5,7,0], [0,4,6,7,0],
      'Raise the fourth from {5} to {6}. Hold it against {0} before resolving up to {7}.'],
    ['Mixolydian', '1 2 3 4 5 6 ♭7', 'Major → Mixolydian', [0,4,7,11,12], [0,4,7,10,12],
      'Lower the seventh from {11} to {10}. Hear the wider last step back to {0}.'],
    ['Locrian', '1 ♭2 ♭3 4 ♭5 ♭6 ♭7', 'Phrygian → Locrian', [0,1,3,7,0], [0,1,3,6,0],
      'Move {7} down to {6}. The tonic triad now has a diminished fifth.'],
    ['Harmonic Minor', '1 2 ♭3 4 5 ♭6 7', 'Natural → harmonic', [7,8,10,12], [7,8,11,12],
      'Raise {10} to {11}. Listen for the wide leap from {8}, then the half step home.'],
    ['Melodic Minor', '1 2 ♭3 4 5 6 7', 'Harmonic → melodic', [7,8,11,12], [7,9,11,12],
      'Raise {8} to {9} to smooth the climb. Here the jazz form keeps these notes in both directions.'],
    ['Pentatonic Major', '1 2 3 5 6', 'Major → pentatonic', [0,2,4,5,7,9,11,12], [0,2,4,7,9,12],
      'Leave out the fourth and seventh. Sing the new gaps from {4} to {7} and {9} to {0}.'],
    ['Pentatonic Minor', '1 ♭3 4 5 ♭7', 'Minor → pentatonic', [0,2,3,5,7,8,10,12], [0,3,5,7,10,12],
      'Remove the second and sixth. Start a riff with the leap from {0} to {3}.'],
    ['Blues', '1 ♭3 4 ♭5 5 ♭7', 'Pentatonic → blues', [0,3,5,7,10], [0,3,5,6,7,10],
      'Slide through {6} between {5} and {7}. Try it briefly, then hold it to hear the tension.'],
    ['Hijaz', '1 ♭2 3 4 5 ♭6 ♭7', 'Phrygian → Hijaz', [0,1,3,5,0], [0,1,4,5,0],
      'Sing the opening four notes. The wide step from {1} to {4} sits between two narrow steps.'],
    ['Rast (approx.)', '1 2 ♭3 4 5 6 ♭7', 'Thirds around Rast', [0,2,4,5], [0,2,3,5],
      'These two thirds bracket the neutral third often heard in Arabic Rast. Neither captures its precise tuning.'],
    ['Bayati (approx.)', '1 ♭2 ♭3 4 5 ♭6 ♭7', 'Seconds around Bayati', [0,2,3,5], [0,1,3,5],
      'Listen for the space between {2} and {1}. The second in Arabic Bayati often lies between these pitches.'],
    ['Chahargah', '1 2 ♭3 ♯4 5 ♭6 7', 'Raise the fourth', [2,3,5,7], [2,3,6,7],
      'Trace the leap from {3} to {6}. This exercise only sketches one possible pitch pattern.'],
    ['Nikriz', '1 2 ♭3 ♯4 5 6 ♭7', 'Dorian → Nikriz', [0,2,3,5,7], [0,2,3,6,7],
      'Sing the leap from {3} to {6}, then let the raised fourth rise to the fifth.'],
    ['Phrygian Dominant', '1 ♭2 3 4 5 ♭6 ♭7', 'Raise the third', [0,1,3,1,0], [0,1,4,1,0],
      'Hold the flat second {1} in mind while the minor third {3} rises to {4}.'],
    ['Double Harmonic Major', '1 ♭2 3 4 5 ♭6 7', 'Raise the seventh', [0,1,4,7,8,10,12], [0,1,4,7,8,11,12],
      'Match the leap from {1} to {4} with the leap from {8} to {11}.'],
    ['Hungarian Minor', '1 2 ♭3 ♯4 5 ♭6 7', 'Raise the fourth', [0,3,5,7,8], [0,3,6,7,8],
      'Change the fourth from {5} to {6}. Play the three adjacent notes {6}, {7}, {8} slowly.']
  ].map(([name, formula, compare, before, after, lesson], i) => {
    const degrees = formula.split(' ').map(label => {
      const index = Number(label.at(-1)) - 1;
      const step = natural[index] + (label.includes('♭') ? -1 : label.includes('♯') ? 1 : 0);
      return {label, index, step};
    });
    return {name, degrees, compare, before, after, lesson, approximation:i >= 12 && i <= 16};
  });

  function spelled(root, scale, spelling) {
    return scale.degrees.map(degree => {
      const letter = (letters.indexOf(spelling[0]) + degree.index) % 7;
      const pitch = pc(root + degree.step);
      const alter = pc(pitch - natural[letter] + 6) - 6;
      return {...degree, pitch, name:letters[letter] + accidental(alter)};
    });
  }
  function notesFor(root, scale) {
    const options = [flats[root],sharps[root]].map(s => spelled(root, scale, s));
    const cost = notes => notes.reduce((n, note) => n + (note.name.length - 1) ** 2, 0);
    return options.sort((a,b) => cost(a) - cost(b))[0];
  }
  function pitchName(notes, pitch) {
    const match = notes.find(n => n.pitch === pc(pitch));
    if (match) return match.name;
    const defaults = notes.some(n => n.name.includes('♯')) ? sharps : flats;
    return defaults[pc(pitch)];
  }
  function lessonText(scale, notes, text = scale.lesson) {
    return text.replace(/\{(\d+)\}/g, (_, step) => {
      // A changed degree keeps its letter, even when the accidental changes.
      const pos = scale.before.indexOf(+step);
      if (pos >= 0 && scale.before.length === scale.after.length && scale.after[pos] !== +step) {
        const counterpart = notes.find(n => n.step === scale.after[pos]);
        if (counterpart) {
          const letter = counterpart.name[0];
          const delta = pc(notes[0].pitch + Number(step) - natural[letters.indexOf(letter)] + 6) - 6;
          return letter + accidental(delta);
        }
      }
      return pitchName(notes, notes[0].pitch + Number(step));
    });
  }
  // A two-chord vamp keeps the root in the ear while the characteristic
  // degree enters or leaves. Indices address the in-scale chord palette.
  function vamp(scale,notes) {
    const patterns = {
      [major]:[3, 'Sing {4} over the first chord. Lift it to {5} over the second and come back.'],
      [minor]:[5, 'Keep singing {3} through both chords. Listen to how the bass changes its color.'],
      Dorian:[3, 'Sing {7} over the minor chord, then {9} over the major IV. The raised sixth gives Dorian its sound.'],
      Phrygian:[1, 'Move from {0} to {1} and back. The bass traces that same half step.'],
      Lydian:[1, 'Sing {4} on the first chord and {6} on the second. Hear the raised fourth against the tonic.'],
      Mixolydian:[6, 'Let {0} fall a whole step to {10} when the chord moves to the flat seventh.'],
      Locrian:[1, 'Hold {6} through both chords. It starts as a diminished fifth and becomes a perfect fifth.'],
      'Harmonic Minor':[4, 'Sing {11} over the dominant and let it rise to {0} as the loop begins again.'],
      'Melodic Minor':[3, 'Sing {7} and then {9}. The major sixth is the third of the IV chord.']
    };
    const pair = patterns[scale.name];
    return pair && {line:[0,pair[0]],hint:lessonText(scale,notes,pair[1])};
  }
  function question(scale,notes) {
    if (scale.after.length < scale.before.length) return 'Which phrase leaves out two notes and uses the pentatonic scale?';
    if (scale.name === 'Blues') return lessonText(scale,notes,'Which phrase adds the blue note {6}?');
    const i = scale.after.findIndex((step,i) => scale.before[i] !== step);
    return lessonText(scale,notes,'Which phrase uses {'+scale.after[i]+'} in place of {'+scale.before[i]+'}?');
  }
  function builderNotes(root, intervals) {
    // A diminished seventh and a major sixth share a key.
    const dim7 = intervals.join() === '0,3,6,9';
    const labels = ['1','♭2','2','♭3','3','4','♭5','5','♯5',dim7 ? '♭♭7' : '6','♭7','7'];
    const degrees = labels.map((label,step) => ({step,index:Number(label.at(-1))-1,label}));
    const name = notesFor(root,{degrees:intervals.map(i => degrees[i])})[0].name;
    return spelled(root,{degrees},name);
  }
  // Interval recipe, display symbol, spoken name, transfer code, instrument suffix.
  const recipes = [
    ['0,4,7','','Major','maj',''], ['0,3,7','m','Minor','min','m'],
    ['0,3,6','°','Diminished','dim','dim'], ['0,4,8','+','Augmented','aug','aug'],
    ['0,4,7,11','maj7','Major 7','maj7','maj7'], ['0,4,7,10','7','Dominant 7','dom7','7'],
    ['0,3,7,10','m7','Minor 7','min7','m7'], ['0,3,6,10','ø7','Half-dim 7','m7b5','m7b5'],
    ['0,3,6,9','°7','Diminished 7',null,'dim7'], ['0,4,8,11','+maj7','Aug. major 7',null,'maj7#5'],
    ['0,3,7,11','mMaj7','Minor major 7',null,'mMaj7'],
    ['0,4,6','(♭5)','Major flat 5',null,'b5'], ['0,4,6,10','7♭5','Dominant flat 5',null,'7b5']
  ].map(([pattern,symbol,quality,q,suffix]) => ({steps:pattern.split(',').map(Number),symbol,quality,q,suffix}));
  function chordsFor(notes, seventh) {
    const chords = [];
    notes.forEach((root,i) => {
      let tones;
      if (notes.length === 7) {
        tones = Array.from({length:seventh ? 4 : 3}, (_, j) => notes[(i + j*2) % 7]);
      } else {
        // In a gapped scale, stacking alternate degrees won't give thirds.
        // Offer only complete triads and sevenths contained in the scale.
        const candidates = recipes.filter(r => r.steps.length <= (seventh ? 4 : 3) &&
          r.steps.every(step => notes.some(n => n.pitch === pc(root.pitch + step))));
        const best = candidates.sort((a,b) => b.steps.length - a.steps.length)[0];
        if (!best) return;
        tones = best.steps.map(step => notes.find(n => n.pitch === pc(root.pitch + step)));
      }
      const steps = tones.map(n => pc(n.pitch - root.pitch));
      const recipe = recipes.find(r => r.steps.join() === steps.join());
      const symbol = recipe ? recipe.symbol : ' (' + steps.slice(1).join(',') + ')';
      const numeral = ['I','II','III','IV','V','VI','VII'][root.index];
      const roman = root.label.slice(0,-1) + (steps[1] === 3 ? numeral.toLowerCase() : numeral)
        + (recipe ? symbol.replace(/^m(?!aj)/, '') : '⁎');
      chords.push({root, steps, tones, ...recipe, roman, name:root.name + symbol,
        quality:recipe?.quality || 'Scale stack'});
    });
    return chords;
  }
  function chordMidi(chord, inversion = 0) {
    const notes = chord.steps.map(step => 48 + chord.root.pitch + step);
    for (let i=0; i<inversion; i++) notes.push(notes.shift()+12);
    return notes;
  }
  function cadence(from, to, notes) {
    const a = from.root.step, b = to.root.step;
    if (a === 7 && b === 0 && from.steps[1] === 4)
      return 'Dominant to tonic. Sing ' + from.tones[1].name + ' up a half step to ' + notes[0].name + '.';
    if (a === 7 && b === 0 && from.steps[1] === 3)
      return 'Minor v to tonic. The whole step from ' + from.tones[1].name + ' to ' + notes[0].name + ' gives a softer landing.';
    if (a === 5 && b === 0 && from.tones.includes(notes[0])) return 'Plagal motion. Hold the tonic while the fourth falls to the third.';
    if (a === 7 && [8,9].includes(b) && from.steps[1] === 4) return 'Deceptive motion. The dominant lands on degree six instead of the tonic.';
    if (pc(b-a) === 5) return 'The bass moves up a fourth, the same destination as falling a fifth.';
    const shared = from.tones.filter(n => to.tones.includes(n));
    if (shared.length) return 'Hold ' + shared.map(n => n.name).join(' and ') + ' while the other voices change.';
    return 'Sing the bass moving from ' + from.root.name + ' to ' + to.root.name + '. Then play the full chords.';
  }
  // MIDI from string 6 to string 1. One fret raises the pitch one semitone.
  const guitarOpen = [40,45,50,55,59,64];
  function guitarMap(notes, first, last) {
    const tones = new Map(notes.map(n => [n.pitch, n]));
    const cells = [];
    guitarOpen.forEach((open,i) => {
      for (let fret=first; fret<=last; fret++) {
        const midi = open+fret, note = tones.get(pc(midi));
        if (note) cells.push({string:6-i, fret, midi, note});
      }
    });
    return cells;
  }

  // Within the selected frets, look for an ascending octave that fits the
  // hand. Try four adjacent frets first. A wider reach is sometimes needed
  // near the window edges. Fret zero costs no stretch.
  function guitarPath(cells, notes) {
    const steps = [...notes.map(n => n.step),12];
    let best, cost = Infinity;
    for (const start of cells.filter(c => c.note.step === 0)) {
      for (let left=Math.max(0,start.fret-5); left<=start.fret; left++) {
        for (let width=3; width<=5; width++) {
          const candidates = cells.filter(c => c.fret >= left && c.fret <= left+width);
          const route = steps.map(step => candidates.find(c => c.midi === start.midi+step));
          if (route.some(c => !c) || route[0] !== start) continue;
          const fretted = route.map(c => c.fret).filter(Boolean);
          const span = Math.max(...fretted)-Math.min(...fretted);
          const travel = route.slice(1).reduce((sum,c,i) => sum+Math.abs(c.fret-route[i].fret),0);
          const crossings = start.string-route[route.length-1].string;
          const score = 12*Math.max(0,span-3) + 2*span + travel/4 + crossings*3
            + (6-start.string)*6 + left*.4;
          if (score < cost) { cost = score; best = route; }
        }
      }
    }
    return best;
  }

  // Compare parallel modes with the same tonic. Use the mode's spelling
  // for both sets, including the natural fifth before a Locrian change.
  function pentatonicMode(root, mode) {
    const minorFamily = mode.degrees.some(d => d.step === 3);
    const family = minorFamily ? 'Minor' : 'Major';
    const pentatonic = scales.find(s => s.name === 'Pentatonic '+family);
    const full = notesFor(root,mode);
    const five = spelled(root,pentatonic,full[0].name);
    const edits = full.filter(n => !five.some(b => b.step === n.step))
      .map(note => ({note, replaces:five.find(b => b.index === note.index)}));
    const union = [...five,...edits.map(e => e.note)].sort((a,b) => a.step-b.step);
    const name = mode.name === minor ? 'Aeolian' : mode.name === major ? 'Ionian' : mode.name;
    function selection(enabled) {
      const changes = edits.filter((e,i) => enabled[i]);
      return union.filter(n => five.includes(n) ? !changes.some(e => e.replaces === n) :
        changes.some(e => e.note === n));
    }
    return {mode,name,family,five,full,edits,union,selection};
  }

  // Anchor the five-note fingering first. Fit the extra pitches into
  // its octave so a comparison never jumps to a different register.
  function pentatonicPath(cells, fivePath, selection) {
    const start = fivePath[0];
    const frets = fivePath.map(c => c.fret);
    const center = (Math.min(...frets)+Math.max(...frets))/2;
    const path = selection.map(n => {
      const midi = start.midi+n.step;
      return fivePath.find(c => c.midi === midi) ||
        cells.filter(c => c.midi === midi)
          .sort((a,b) => Math.abs(a.fret-center)-Math.abs(b.fret-center))[0];
    });
    return [...path,fivePath.at(-1)];
  }

  // A small, playable move from each new degree to a familiar scale tone.
  function pentatonicMove(cells, plan, edit) {
    const kept = plan.five.filter(b => plan.full.some(n => n.step === b.step));
    const destinations = cells.filter(c => kept.includes(c.note));
    let move, cost = Infinity;
    for (const a of cells.filter(c => c.note === edit.note)) {
      for (const b of destinations) {
        if (a.string !== b.string) continue;
        const score = 100*Math.abs(a.fret-b.fret)+5*a.string+Math.abs(a.fret-6);
        if (score < cost) { move = [a,b]; cost = score; }
      }
    }
    return move;
  }

  return {pentatonicMode, pentatonicPath, pentatonicMove, guitarOpen, guitarMap, guitarPath, scales, modes, modeHints, major, minor, natural, sharps, flats, notesFor, pitchName,
    lessonText, question, vamp, builderNotes, recipes, chordsFor, chordMidi, cadence, pc};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Theory;
