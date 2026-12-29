// Run with node tests/theory_pentatonic.js
const assert = require('node:assert/strict');
const T = require('../theory-data.js');
const steps = notes => notes.map(n => n.step);
const positions = path => path.map(c => [c.string,c.fret]);
let maps = 0, paths = 0, moves = 0;

for (const name of T.modes) {
  const mode = T.scales.find(s => s.name === name);
  const major = [T.major,'Lydian','Mixolydian'].includes(name);
  for (let root=0; root<12; root++) {
    const plan = T.pentatonicMode(root,mode);
    assert.equal(plan.family,major ? 'Major' : 'Minor');
    assert.deepEqual(steps(plan.five),major ? [0,2,4,7,9] : [0,3,5,7,10]);
    assert.deepEqual(plan.selection(plan.edits.map(() => false)),plan.five);
    assert.deepEqual(plan.selection(plan.edits.map(() => true)),T.notesFor(root,mode));
    const swaps = plan.edits.filter(e => e.replaces);
    assert.deepEqual(swaps.map(e => [e.replaces.step,e.note.step]),name==='Locrian' ? [[7,6]] : []);
    assert.equal(plan.edits.length-swaps.length,2);

    for (let first=-1; first<=17; first++) {
      const cells = T.guitarMap(plan.union,Math.max(first,0),first===-1 ? 22 : first+5);
      const base = T.guitarPath(cells,plan.five);
      assert.equal(base.length,6);
      maps++;
      for (let mask=0; mask<(1<<plan.edits.length); mask++) {
        const flags = plan.edits.map((_,i) => !!(mask & (1<<i)));
        const selection = plan.selection(flags);
        assert.equal(new Set(selection.map(n => n.index)).size,selection.length);
        assert.equal(selection.length,5+plan.edits.filter((e,i) => flags[i] && !e.replaces).length);
        const path = T.pentatonicPath(cells,base,selection);
        assert.equal(path[0],base[0]);
        assert.equal(path.at(-1),base.at(-1));
        assert.deepEqual(path.map(c => c.midi-base[0].midi),[...steps(selection),12]);
        assert.deepEqual(path.map(c => c.note),[...selection,selection[0]]);
        for (const c of path) {
          assert.equal(c.midi,T.guitarOpen[6-c.string]+c.fret);
          const shared = base.find(b => b.midi===c.midi);
          if (shared) assert.equal(shared,c);
        }
        paths++;
      }
      for (const edit of plan.edits) {
        const move = T.pentatonicMove(cells,plan,edit);
        const [a,b] = move;
        assert.equal(a.note,edit.note);
        assert.ok(plan.five.includes(b.note) && steps(plan.full).includes(b.note.step));
        assert.equal(a.string,b.string);
        assert.ok(Math.abs(a.fret-b.fret)<=2);
        if (root===9 && first===5 && name==='Dorian') {
          assert.deepEqual(positions(move),a.note.name==='B' ? [[1,7],[1,8]] : [[2,7],[2,8]]);
        }
        moves++;
      }
    }
  }
}
console.log('Passed',maps,'pentatonic maps,',paths,'comparisons and',moves,'same-string moves.');
