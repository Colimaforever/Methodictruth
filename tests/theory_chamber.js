// Run with node tests/theory_chamber.js
const assert = require('node:assert/strict');
const T = require('../theory-data.js');
const chamber = require('../theory-chamber.js');
let maps = 0;
for (const scale of T.scales) {
  for (let root=0;root<12;root++) {
    const notes = T.notesFor(root,scale);
    const presets = chamber.presets(T,scale,notes);
    for (const seventh of [true,false]) {
      const chords = T.chordsFor(notes,seventh);
      for (const [key,line] of Object.entries(presets)) {
        if (!line && key === 'four') continue;
        assert.equal(line.length,{one:1,two:2,four:4}[key]);
        assert.ok(line.every(i=>chords[i]));
      }
      let last;
      for (const chord of chords) {
        const {bass,pad} = chamber.voicing(chord,last);
        assert.equal(bass%12,chord.root.pitch);
        assert.ok(bass < pad[0] && pad.at(-1) <= 69);
        assert.deepEqual(new Set(pad.map(T.pc)),new Set(chord.tones.map(n=>n.pitch)));
        last = pad;
        for (const note of notes) {
          const distance = Math.min(...chord.tones.map(n=>Math.abs((note.pitch-n.pitch+18)%12-6)));
          assert.equal(chamber.role(note,chord),note === chord.root ? 'root' :
            distance === 0 ? 'tone' : distance === 1 ? 'tension' : 'scale');
        }
        for (let first=-1; first<=17; first++) {
          const cells = T.guitarMap(notes,Math.max(first,0),first<0 ? 22 : first+5);
          const [from,to] = chamber.move(cells,chord);
          assert.ok(cells.includes(from) && cells.includes(to));
          assert.equal(from.string,to.string);
          assert.ok(Math.abs(from.fret-to.fret)<=2);
          assert.ok(!chord.tones.includes(from.note) && chord.tones.includes(to.note));
          assert.doesNotMatch(chamber.tip(chord,chords[0],to.note), /undefined/);
          maps++;
        }
      }
    }
  }
}
const scale = T.scales.find(s=>s.name === T.minor);
const notes = T.notesFor(9,scale);
const palette = T.chordsFor(notes,true);
const line = chamber.presets(T,scale,notes).four.map(i=>palette[i]);
assert.deepEqual(line.map(c=>c.name),['Am7','Fmaj7','Cmaj7','G7']);
const move = chamber.move(T.guitarMap(notes,5,10),line[0]);
assert.deepEqual(move.map(c=>[c.string,c.fret]),[[2,6],[2,5]]);
assert.equal(chamber.tip(line[0],line[1],move[1].note),'Hold E into Fmaj7 · fifth → major seventh');
console.log('Passed',maps,'chord maps, resolutions, bass notes and voicings.');
