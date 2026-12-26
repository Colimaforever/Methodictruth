// Run with node tests/theory_data.js
const assert = require('node:assert/strict');
const T = require('../theory-data.js');

assert.equal(T.scales.length,20);
const major = T.scales[0];
const dorian = T.scales.find(s => s.name === 'Dorian');
const names = notes => notes.map(n => n.name);
assert.deepEqual(names(T.notesFor(5,major)),['F','G','A','B♭','C','D','E']);
assert.deepEqual(names(T.notesFor(1,major)),['D♭','E♭','F','G♭','A♭','B♭','C']);
assert.deepEqual(names(T.notesFor(11,major)),['B','C♯','D♯','E','F♯','G♯','A♯']);
assert.equal(T.question(dorian,T.notesFor(2,dorian)),'Which phrase uses B in place of B♭?');
assert.deepEqual(T.chordsFor(T.notesFor(0,major),true).map(c=>c.name),
  ['Cmaj7','Dm7','Em7','Fmaj7','G7','Am7','Bø7']);
assert.deepEqual(T.chordsFor(T.notesFor(9,T.scales[7]),false).map(c=>c.name),
  ['Am','B°','C+','Dm','E','F','G♯°']);
assert.equal(T.builderNotes(0,[0,3,6,9])[9].name,'B♭♭');

assert.deepEqual(T.guitarOpen,[40,45,50,55,59,64]);
const pentatonic = T.notesFor(9,T.scales.find(s => s.name === 'Pentatonic Minor'));
for (const [first,last] of [[0,22],[5,10]]) {
  const path = T.guitarPath(T.guitarMap(pentatonic,first,last),pentatonic);
  assert.deepEqual(path.map(c=>[c.string,c.fret]),[[6,5],[6,8],[5,5],[5,7],[4,5],[4,7]]);
}
function checkGuitar(notes,first,last) {
  const cells = T.guitarMap(notes,first,last);
  const expected = [];
  for (let string=6; string>=1; string--) {
    for (let fret=first; fret<=last; fret++) {
      const midi = T.guitarOpen[6-string]+fret;
      const note = notes.find(n=>n.pitch === midi%12);
      if (note) expected.push({string,fret,midi,note});
    }
  }
  assert.deepEqual(cells,expected);
  const route = T.guitarPath(cells,notes);
  assert.ok(route.every(c=>cells.includes(c)));
  assert.deepEqual(route.map(c=>c.note),[...notes,notes[0]]);
  assert.deepEqual(route.map(c=>c.midi-route[0].midi),[...notes.map(n=>n.step),12]);
  assert.ok(route.every((c,i)=>!i || c.string<=route[i-1].string));
  const frets = route.map(c=>c.fret).filter(Boolean);
  assert.ok(Math.max(...frets)-Math.min(...frets)<=4);
}
for (const scale of T.scales) {
  const reference = T.chordsFor(T.notesFor(0,scale),false);
  assert.ok(reference.length >= 2);
  for (let root=0;root<12;root++) {
    const notes = T.notesFor(root,scale);
    assert.equal(new Set(notes.map(n=>n.pitch)).size,notes.length);
    checkGuitar(notes,0,22);
    for (let first=0;first<=17;first++) checkGuitar(notes,first,first+5);
    const vamp = T.vamp(scale,notes);
    if (T.modes.includes(scale.name)) {
      assert.ok(vamp.line.every(i => reference[i]));
      assert.doesNotMatch(vamp.hint,/[{}]|undefined/);
    }
    assert.ok(scale.after.every(n => notes.some(d=>d.step === T.pc(n))));
    assert.doesNotMatch(T.lessonText(scale,notes)+T.question(scale,notes),/[{}]|undefined/);
    assert.ok(notes.every(n => T.pc(root+n.step)===n.pitch && n.name.length<=3));
    for (const seventh of [false,true]) {
      const chords = T.chordsFor(notes,seventh);
      assert.deepEqual(chords.map(c=>c.root.step),reference.map(c=>c.root.step));
      for (const c of chords) {
        assert.ok(c.tones.every(n=>notes.includes(n)));
        assert.ok(c.steps.every((n,i)=>!i || n>c.steps[i-1]));
        for(let inv=0;inv<c.tones.length;inv++) {
          const midi = T.chordMidi(c,inv);
          assert.equal(midi[0]%12,c.tones[inv].pitch);
          assert.deepEqual(new Set(midi.map(T.pc)),new Set(c.tones.map(n=>n.pitch)));
          assert.ok(midi.every((n,i)=>!i || n>midi[i-1]));
        }
      }
    }
  }
}
console.log('Passed 240 key and scale combinations, 4,560 fretboard maps and paths, chord stacks, inversions and spelling.');
