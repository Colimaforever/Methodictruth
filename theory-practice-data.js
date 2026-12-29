// Practice on a six-string guitar. The caller supplies the atlas's pitch
// spellings and positions so we never have to infer notes from labels.
const Practice = (() => {
  'use strict';
  const choose = a => a[Math.floor(Math.random()*a.length)];
  function shuffle(items) {
    const a = items.slice();
    for (let i=a.length-1; i>0; i--) {
      const j = Math.floor(Math.random()*(i+1));
      [a[i],a[j]] = [a[j],a[i]];
    }
    return a;
  }

  // Short, singable exercises. Anchor intervals on the tonic and balance
  // steps with small skips. An answering phrase can take a different path.
  function call(route,level,previous = []) {
    const length = [0,1,2,4,4,4][level];
    const first = level === 2 ? route[0] :
      choose(route.filter(c => c !== previous[0] && (level < 3 || c.midi <= route[0].midi+7)));
    const result = [first];
    while (result.length < length) {
      const last = result.at(-1);
      const next = route.filter(c => c !== last && (level === 2 ?
        c !== previous[1] : Math.abs(c.midi-last.midi) <= 5));
      result.push(choose(next));
    }
    return result;
  }

  // In Find mode any octave on the requested string is valid. Deal at
  // most one card per pitch/string and visit each string before repeating.
  function deck(cells, string, find) {
    const groups = new Map();
    for (const c of shuffle(cells)) {
      if (string && c.string !== string) continue;
      if (!groups.has(c.string)) groups.set(c.string,[]);
      const group = groups.get(c.string);
      if (!find || !group.some(b => b.note.pitch === c.note.pitch)) group.push(c);
    }
    const round = [];
    while (round.length < 8) {
      const active = shuffle([...groups.values()].filter(g => g.length));
      if (!active.length) break;
      for (const group of active) {
        round.push(group.pop());
        if (round.length === 8) break;
      }
    }
    return round;
  }

  // One distinct chord tone per string. Keep voices in order and limit
  // stretches to four fret spaces. An open string doesn't tie up a finger.
  function grips(open,chord,top) {
    const result = [], grip = [];
    function add(tones,lo,hi) {
      if (!tones.length) {
        result.push(grip.slice());
        return;
      }
      const string = top+grip.length;
      const base = open[6-string];
      for (const note of tones) {
        for (let fret=(note.pitch-base%12+12)%12; fret<=22; fret+=12) {
          const midi = base+fret;
          if (grip.length && midi >= grip.at(-1).midi) continue;
          const low = fret ? Math.min(lo,fret) : lo, high = Math.max(hi,fret);
          if (high-low > 4 || (low > 5 && high && !fret)) continue;
          if (low > 5 && grip.some(c => !c.fret)) continue;
          grip.push({string,fret,note,midi});
          add(tones.filter(n => n !== note),low,high);
          grip.pop();
        }
      }
    }
    add(chord.tones,Infinity,0);
    return result;
  }
  const distance = (a,b) => a.reduce((sum,c,i) => sum+Math.abs(c.fret-b[i].fret),0);

  // Find a path through the entire line, not independent nearest pairs.
  // First expand the requested window only as far as necessary. Within
  // those bounds minimize total travel, then prefer holds and compact grips.
  function lead(open,line,top,first,last) {
    const cache = new Map();
    const layers = line.map(chord => {
      if (!cache.has(chord)) {
        const options = grips(open,chord,top).map(shape => {
          const frets = shape.map(c => c.fret);
          const left = Math.min(...frets), right = Math.max(...frets);
          return {shape,span:right-left,outside:Math.max(0,first-left,right-last)};
        });
        cache.set(chord,options);
      }
      return cache.get(chord);
    });
    if (layers.some(layer => !layer.length)) return null;
    const expand = Math.max(...layers.map(layer => Math.min(...layer.map(c => c.outside))));
    let prev = [];
    for (const layer of layers) {
      const current = [];
      for (const {shape,span,outside} of layer) {
        if (outside > expand) continue;
        let best;
        const local = span+outside*2;
        for (const parent of prev) {
          const moved = shape.filter((c,i) => c.fret !== parent.shape[i].fret).length;
          const cost = parent.cost + 100000*distance(parent.shape,shape) + 1000*moved + local;
          if (!best || best.cost > cost) best = {shape,cost,parent};
        }
        current.push(best || {shape,cost:local});
      }
      prev = current;
    }
    let node = prev.sort((a,b) => a.cost-b.cost)[0];
    const shapes = [];
    while (node) { shapes.unshift(node.shape); node = node.parent; }
    const frets = shapes.flat().map(c => c.fret);
    return {shapes,first:Math.min(first,...frets),last:Math.max(last,...frets)};
  }
  return {call,deck,grips,distance,lead};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Practice;
