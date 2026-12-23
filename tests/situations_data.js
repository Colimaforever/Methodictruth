// Run with node tests/situations_data.js
const assert = require('node:assert/strict');
const S = require('../situations-data.js');
const T = require('../theory-data.js');

const {pc} = S;
const known = new Set(S.degrees.map(d => d.step));
const sound = events => JSON.stringify(events.map(e => [e.steps,e.slots,e.hold]));
// Every note as [step, start, end], whether struck in an event or held past it.
function timeline(events) {
  const notes = [];
  let at = 0;
  for (const e of events) {
    for (const step of e.steps) notes.push([step,at,at+e.slots]);
    for (const h of e.hold || []) notes.push([h.step,at,at+h.slots]);
    at += e.slots;
  }
  return notes;
}
const at = (events,time) => timeline(events).filter(([,a,b]) => a <= time && b > time+1e-6).map(([s]) => s).sort((a,b) => a-b);

let takes = 0;
for (const {id} of S.list) for (const shape of Object.keys(S.shapes)) {
  const situation = S.build(id,shape);
  for (const move of situation.moves) {
    const where = [id,shape,move.name].join(' / ');
    const all = S.takes(move), length = S.sum(move.before);
    assert.equal(new Set(all.map(([,e]) => sound(e))).size,all.length,where+' takes must differ');
    for (const [label,events] of all) {
      takes++;
      assert.ok(Math.abs(S.sum(events)-length) < 1e-9,where+' '+label+' length');
      for (const [step,a,b] of timeline(events)) {
        assert.ok(known.has(pc(step)),where+' has no spelling for '+step);
        assert.ok(b <= length+1e-9 && a < b,where+' rings past the end');
        assert.ok(step >= -14 && step <= 29,where+' out of range '+step);
      }
      for (let t=0; t<length; t+=.25) assert.ok(at(events,t).length,where+' goes silent');
    }
    for (const [,step] of (move.say+move.why+move.guitar).matchAll(/\{(\d+)\}/g)) assert.ok(known.has(+step),where);
    // Any note name in the text must resolve, with no doubled accidentals.
    for (let root=0; root<12; root++) {
      const notes = T.notesFor(root,{degrees:S.degrees});
      const text = S.text(move.say+move.why+move.guitar,s => T.pitchName(notes,root+s));
      assert.doesNotMatch(text,/[{}]|undefined|♭♭|♯♯/,where);
    }
  }
}

// Spelling in D, the key these came from: flats below the tonic, F♯ above.
const inD = T.notesFor(2,{degrees:S.degrees});
const names = steps => steps.map(s => T.pitchName(inD,2+s)).join(' ');
const move = (id,shape,name) => S.build(id,shape).moves.find(m => m.name === name);
const {before,after} = move('two-notes','fifths','Swap the floor');
assert.deepEqual(before.slice(0,2).map(e => names(e.steps)),['D A','C G']);
assert.deepEqual(after.slice(0,4).map(e => names(e.steps)),['B♭ D A','A C G','G D A','F C G']);
assert.deepEqual(move('two-notes','fourths','Swap the floor').after.slice(0,4).map(e => names(e.steps)),
  ['B♭ D G','A C F','G D G','F C F']);

for (const [shape,{home}] of Object.entries(S.shapes)) {
  // The player's own part never changes in the takes that claim it doesn't.
  for (const name of ['Anchor it','Swap the floor']) {
    const m = move('two-notes',shape,name);
    m.before.forEach((e,i) => e.steps.forEach(step => assert.ok(m.after[i].steps.includes(step),name)));
  }
  // Pedal point: one struck note under every chord.
  const anchor = move('two-notes',shape,'Anchor it').after;
  for (let t=0; t<5; t++) assert.equal(at(anchor,t)[0],home-12);
  // Contrary motion: the top rises as the chord falls, and only then.
  const cross = move('two-notes',shape,'Cross paths');
  const top = (events,i) => Math.max(...events[i].steps), low = (events,i) => Math.min(...events[i].steps);
  assert.ok(low(cross.after,1) < low(cross.after,0) && top(cross.after,1) > top(cross.after,0));
  assert.ok(top(cross.before,1) < top(cross.before,0));
  // Suspension: the old note is still there at the change, then steps down.
  const hang = move('two-notes',shape,'Hang on').after;
  assert.ok(at(hang,1).includes(home+12) && !at(hang,1).includes(home+10));
  assert.ok(at(hang,1.5).includes(home+10) && !at(hang,1.5).includes(home+12));
  assert.deepEqual(at(hang,1.5).slice(0,2),S.build('two-notes',shape).start[1].steps,'chord holds through');
  // The third stays out until the last chord. The bright one is a tritone
  // above the second chord's home, which is the warning in the text.
  const third = move('two-notes',shape,'Save the third');
  for (const [events,interval] of [[third.after,3],[third.other,4]]) {
    for (const e of events.slice(0,-1)) for (const s of e.steps) {
      assert.ok(![3,4].includes(pc(s-home)),'the third arrives early');
    }
    assert.equal(pc(top(events,4)-home),interval);
  }
  assert.equal(pc(home+4-(home-2)),6);
  // Safe notes: a five-note scale with no semitone against either chord.
  const play = S.build('play-over',shape), safe = play.safe.map(pc);
  assert.deepEqual([...new Set(play.safe.map(s => pc(s-home)))],[0,2,5,7,10]);
  for (const e of play.start) for (const s of e.steps) for (const n of safe) assert.ok(![1,11].includes(pc(n-s)));
  for (const m of play.moves) for (const [,events] of S.takes(m)) for (const [step] of timeline(events)) {
    assert.ok(safe.includes(pc(step)),m.name+' leaves the safe notes');
  }
  // Landing: every chord change in After meets a note of that chord.
  const land = play.moves.find(m => m.name === 'Land on it');
  const chords = i => (i%2 ? [home-2,home+2,home+5] : [home,home+7]).map(pc);
  const melody = (events,t) => pc(at(events,t).at(-1));
  for (let i=0; i<5; i++) assert.ok(chords(i).includes(melody(land.after,i)),'lands on bar '+i);
  assert.ok([1,2,3,4].every(i => !chords(i).includes(melody(land.before,i))),'Before misses each change');
  // Leaving space really is silence from the melody, not a held note.
  const holes = play.moves.find(m => m.name === 'Leave holes').after;
  assert.equal(at(holes,1.5).length,2);
  // Bridges begin and end at home.
  for (const m of S.build('bridge',shape).moves) {
    assert.deepEqual(m.after.map(e => e.part),['Verse','Verse',...Array(4).fill('Bridge'),'Home']);
  }
}
console.log('Passed '+takes+' takes in both shapes, with spelling in all twelve keys.');
