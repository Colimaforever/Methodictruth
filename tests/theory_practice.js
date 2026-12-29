// Run with node tests/theory_practice.js
const assert = require('node:assert/strict');
const T = require('../theory-data.js');
const P = require('../theory-practice-data.js');
const open = T.guitarOpen;
let maps = 0, paths = 0;
for (const scale of T.scales) {
  for (let root=0; root<12; root++) {
    const notes = T.notesFor(root,scale);
    for (let first=-1; first<=17; first++) {
      const cells = T.guitarMap(notes,Math.max(first,0),first===-1 ? 22 : first+5);
      const route = T.guitarPath(cells,notes);
      for (let level=1;level<=5;level++) {
        const a = P.call(route,level), b = P.call(route,level,a);
        assert.equal(a.length,[0,1,2,4,4,4][level]);
        assert.ok(a.every((c,i) => route.includes(c) && (!i || a[i-1] !== c)));
        if (level === 2) assert.equal(a[0],route[0]);
        assert.notDeepEqual(a,b);
      }
      const find = P.deck(cells,0,true);
      assert.equal(new Set(find.slice(0,6).map(c => c.string)).size,6);
      assert.equal(new Set(find.map(c => c.string+'-'+c.note.pitch)).size,find.length);
      for (let string=1;string<=6;string++) {
        const name = P.deck(cells,string,false);
        assert.ok(name.length && name.length<=8 && name.every(c => c.string===string));
        assert.equal(name.length,new Set(name).size);
      }
      maps++;
    }
    for (const seventh of [false,true]) {
      const line = T.chordsFor(notes,seventh);
      const size = seventh ? 4 : 3;
      if (line.some(c => c.tones.length !== size)) continue;
      for (const first of [0,5,17]) for (let top=1;top<=7-size;top++) {
        const path = P.lead(open,line,top,first,first+5);
        assert.ok(path);
        assert.equal(path.shapes.length,line.length);
        path.shapes.forEach((shape,i) => {
          assert.deepEqual(new Set(shape.map(c => c.note)),new Set(line[i].tones));
          const frets = shape.map(c => c.fret).filter(Boolean);
          assert.ok(Math.max(...frets)-Math.min(...frets)<=4);
          shape.forEach((c,j) => {
            assert.equal(c.string,top+j);
            assert.ok(c.fret>=path.first && c.fret<=path.last && c.fret>=0 && c.fret<=22);
            assert.equal(c.midi,open[6-c.string]+c.fret);
            assert.equal(c.midi%12,c.note.pitch);
            if (j) assert.ok(c.midi<shape[j-1].midi);
          });
        });
        paths++;
      }
    }
  }
}
// Compare the optimized route with exhaustive choices over a short progression.
const chords = T.chordsFor(T.notesFor(9,T.scales.find(s => s.name==='Dorian')),true);
const pair = [chords[0],chords[3]];
const best = P.lead(open,pair,1,5,10);
assert.deepEqual(best.shapes.map(s => s.map(c => c.fret)),[[8,8,9,7],[8,7,7,7]]);
assert.equal(P.distance(...best.shapes),3);
const line = [...pair,chords[1],chords[4]];
const options = line.map(chord => P.grips(open,chord,1));
const costs = [];
for (const a of options[0]) for (const b of options[1])
  for (const c of options[2]) for (const d of options[3])
    costs.push(P.distance(a,b)+P.distance(b,c)+P.distance(c,d));
const path = P.lead(open,line,1,0,22).shapes;
assert.equal(path.slice(1).reduce((sum,s,i) => sum+P.distance(path[i],s),0),Math.min(...costs));
console.log('Passed',maps,'ear and fretboard maps and',paths,'voice-leading paths.');
