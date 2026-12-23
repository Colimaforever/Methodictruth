// Situations start from where a musician is stuck, not from a concept.
//
// Pitches are semitones above the first note of the two-note chord, so every
// example follows the note chosen on the page. "Home" is the note the ear
// settles on. In a fifth that is the lower note. A fourth is the same pair
// turned upside down, and its upper note usually sounds like home, so melodies
// and held notes are measured from there and the bass lines differ.
//
// Each take lasts whole slots, and Before always lasts as long as After. A
// note in `hold` rings past its own event, for held basses and suspensions.
const Situations = (() => {
  const shapes = {
    fifths: {label:'Fifths', home:0, top:7},
    fourths: {label:'Fourths', home:5, top:5}
  };
  const labels = ['1','♭2','2','♭3','3','4','♭5','5','♭6','6','♭7','7'];
  const list = [
    {id:'two-notes', title:'I’ve got two notes and don’t know where to go'},
    {id:'play-over', title:'I don’t know what to play over it'},
    {id:'bridge', title:'I need a bridge that sounds new'}
  ];
  const pc = n => ((n % 12) + 12) % 12;
  const chord = (steps,slots = 1,extra = {}) => ({steps,slots,...extra});
  const sum = events => events.reduce((n,e) => n+e.slots,0);
  // Ring one note under or over a whole phrase, struck once.
  const under = (note,events) => events.map((e,i) => i ? e :
    {...e,hold:[...(e.hold || []),{step:note,slots:sum(events)}]});

  function build(id,shape) {
    const {home:h, top} = shapes[shape], fifths = shape === 'fifths';
    const pair = start => [start,start+top];
    const A = pair(0), B = pair(-2);
    const n = step => '{'+pc(step)+'}';
    const loop = [chord(A),chord(B),chord(A),chord(B),chord(A)];

    // Four melody notes per chord. A null lets the last note ring on, and
    // 'rest' leaves silence. The chords underneath are struck once each.
    function over(bars) {
      const events = [];
      bars.forEach((bar,i) => {
        const steps = i%2 ? B : A;
        bar.forEach((note,j) => {
          const first = j === 0;
          if (!first && note === null) { events.at(-1).slots += .25; return; }
          const event = {steps:[],slots:.25,hold:first ? steps.map(step => ({step,slots:1})) : [],chord:steps};
          if (typeof note === 'number') {
            let length = 1;
            while (bar[j+length] === null) length++;
            event.hold.push({step:h+note,slots:length*.25});
          }
          events.push(event);
        });
      });
      return events;
    }

    if (id === 'two-notes') {
      const bass = [-4,-5,-7,-9], line = [A,B,A,B];
      return {
        start:loop.slice(0,4), caption:'Two notes, then the same shape a whole step lower.',
        moves:[
          {name:'Move it', term:'parallel motion',
            say:`Keep the shape and start it somewhere new. Try ${n(5)}, ${n(3)} or ${n(8)}.`,
            why:'Two notes a fifth or fourth apart don’t say major or minor, so the shape rarely sounds wrong in a new place.',
            guitar:fifths ? 'It’s a power chord. Keep your grip and slide.' :
              'Two neighbouring strings at the same fret, except G and B. Slide the pair.',
            before:loop, after:[chord(A),chord(B),chord(pair(5)),chord(pair(3)),chord(A)]},
          {name:'Anchor it', term:'pedal point',
            say:`Hold a low ${n(h)} while the chords move above it.`,
            why:'The low note tells the ear you never left, so the change on top feels like drifting.',
            guitar:`Easiest when ${n(h)} is an open string. Hit it once and let it ring.`,
            before:loop, after:under(h-12,loop)},
          {name:'Swap the floor', term:'changing the bass',
            say:`Play your part exactly as it is. Put a bass line under it: ${bass.map(n).join(', ')}.`,
            why:fifths ? `${n(-4)} under the first chord gives a lush major seventh sound. ${n(-7)} keeps it open. Your part never changed.` :
              `${n(-4)} under the first chord turns it minor. ${n(-7)} keeps it open. Your part never changed.`,
            guitar:'Leave this one to a bass or synth, or loop your part and play the bass line over it.',
            before:loop, after:[...line.map((c,i) => chord([bass[i],...c])),chord([h-12,...A])]},
          {name:'Cross paths', term:'contrary motion',
            say:`When the chord steps down, send a high note up: ${n(h)} to ${n(h+2)}. In Before, it follows the chord down.`,
            why:`Parts that move apart sound like two players instead of one block. ${n(h+2)} also makes the second chord sound major.`,
            guitar:'Play the high line on one string and slide between the notes.',
            before:[...line.map((c,i) => chord([...c,h+(i%2 ? 10 : 12)])),chord([...A,h+12])],
            after:[...line.map((c,i) => chord([...c,h+(i%2 ? 14 : 12)])),chord([...A,h+12])]},
          {name:'Hang on', term:'suspension',
            say:`Hold ${n(h)} into the second chord, then let it fall to ${n(h-2)}.`,
            why:'The late note leans against the new chord, then settles. That small wait is the feeling.',
            guitar:'Slide or pull off down to the last note, just after the chord changes.',
            before:[...line.map((c,i) => chord([...c,h+(i%2 ? 10 : 12)])),chord([...A,h+12])],
            after:[...[0,1].flatMap(() => [
              chord(A,1,{hold:[{step:h+12,slots:1.5}]}),
              chord([],.5,{hold:B.map(step => ({step,slots:1})),chord:B}),
              chord([h+10],.5,{chord:B})]),chord([...A,h+12])]},
          {name:'Save the third', term:'major and minor',
            say:`Leave ${n(h+3)} and ${n(h+4)} out of the whole song, then add one at the end. ${n(h+3)} is dark, ${n(h+4)} is bright.`,
            why:`That one note decides major or minor. Hold it back and it becomes a moment. Keep ${n(h+4)} off the second chord, where it can sound sour.`,
            guitar:'Add the note on a higher string and leave the shape alone.',
            before:loop,
            after:[...loop.slice(0,4),chord([...A,h+15])],
            other:[...loop.slice(0,4),chord([...A,h+16])], names:['After: dark','After: bright']},
          {name:'Jump octaves', term:'octave doubling',
            say:'Play the same two chords an octave higher, on top of the first ones.',
            why:'Nothing new to learn and nothing to clash, but it sounds taller. Good for a last chorus.',
            guitar:'Double the part higher up the neck on a second track.',
            before:loop, after:[...loop.slice(0,2),...[A,B,A].map(c => chord([...c,...c.map(s => s+12)]))]}
        ]
      };
    }
    if (id === 'play-over') {
      const busy = [[12,14,17,19],[17,14,12,10],[12,14,17,19],[22,19,17,14],[12,null,null,null]];
      const safe = [0,2,5,7,10].map(step => n(h+step));
      return {
        start:loop.slice(0,4), caption:`Safe notes over both chords: ${safe.join(', ')}.`, safe:[0,2,5,7,10].map(s => h+s),
        moves:[
          {name:'Safe notes', term:'pentatonic scale',
            say:`Make up a line from only these five: ${safe.join(', ')}.`,
            why:`None of them clash with either chord. ${n(h+2)} makes the second chord sound major, so use it when you want light.`,
            guitar:'Find all five in one position before you try to be clever with them.',
            before:loop, after:over([[19,17,14,null],[14,17,10,null],[12,14,17,19],[22,null,17,null],[19,null,null,null]])},
          {name:'Land on it', term:'target notes',
            say:'Play whatever you like on the way, but be on a note from the chord when the chord changes.',
            why:'The ear forgives almost anything between changes. It remembers where you landed.',
            guitar:'Pick the landing note first, then work backwards to reach it.',
            before:over([[12,14,17,14],[12,14,17,22],[17,14,12,14],[12,14,17,19],[17,null,null,null]]),
            after:over([[12,14,17,19],[17,14,12,10],[12,14,17,22],[14,17,14,10],[12,null,null,null]])},
          {name:'One note, two chords', term:'common tone',
            say:`Hold ${n(h+2)} over everything and let the chords change under it.`,
            why:'The note stays the same but means something different each time. Restless on the first chord, sweet on the second.',
            guitar:'One long note with some echo is enough. Volume swells work well too.',
            before:over([[12,null,null,null],[10,null,null,null],[12,null,null,null],[10,null,null,null],[12,null,null,null]]),
            after:under(h+14,loop)},
          {name:'Leave holes', term:'phrasing',
            say:'Play over the first chord. Stay quiet over the second.',
            why:'The silence makes the next phrase sound like an answer, and leaves room for a voice.',
            guitar:'Take your hand off the strings if you have to.',
            before:over(busy),
            after:over([[12,14,17,null],['rest',null,null,null],[19,17,14,null],['rest',null,null,null],[12,null,null,null]])}
        ]
      };
    }
    const verse = [chord(A,1,{part:'Verse'}),chord(B,1,{part:'Verse'})];
    const back = chord(A,1,{part:'Home'});
    const plain = [A,B,A,B,A,B,A].map(c => chord(c,1,{part:'Verse'}));
    const bridge = chords => chords.map(c => chord(c,1,{part:'Bridge'}));
    return {
      start:plain.slice(0,4), caption:'The verse on repeat. Each move plays verse, bridge, then home.',
      moves:[
        {name:'New ground', term:'new roots',
          say:`Same shape, new starting notes: ${n(5)}, ${n(3)}, then ${n(8)}. Let your second chord walk you back.`,
          why:'The sound stays yours while the ground moves, so home feels like a place you left.',
          guitar:'Nothing new for your hand. Only the starting fret changes.',
          before:plain, after:[...verse,...bridge([pair(5),pair(3),pair(-4),B]),back]},
        {name:'Held bass', term:'pedal point',
          say:`Hold a low ${n(h)} through the whole bridge and move only the top.`,
          why:'It feels suspended, like the song is holding its breath. Dropping the bass note is the way out.',
          guitar:'Let one low string ring and move the shape on the strings above it.',
          before:plain, after:[...verse,...under(h-12,bridge([A,pair(3),pair(5),pair(3)])),back]},
        {name:'The missing third', term:'major and minor',
          say:`Keep your two chords, but finally add their thirds: ${n(h+3)}, then ${n(h+2)}.`,
          why:'After a song that never said major or minor, it’s like someone turning on a lamp. Take them away again for home.',
          guitar:`Play just ${n(h+3)} and ${n(h+2)} over the old part.`,
          before:plain, after:[...verse,...bridge([[...A,h+15],[...B,h+14],[...A,h+15],[...B,h+14]]),back]},
        {name:'Take away', term:'thinning out',
          say:'Drop the low note and leave only the top one, up high. Bring everything back at once.',
          why:'You don’t need new material if the way back in is big enough.',
          guitar:'Pick single high notes, then strum the full shape on the return.',
          before:plain, after:[...verse,...bridge([[top+12],[top+10],[top+12],[top+10]]),
            {...back,steps:[h-12,...A,...A.map(s => s+12)]}]}
      ]
    };
  }

  // Every pitch class a situation can mention, as scale degrees, so the page's
  // speller can choose readable note names for any starting note.
  const degrees = [0,1,2,3,4,5,7,8,9,10].map(step =>
    ({step,label:labels[step],index:Number(labels[step].at(-1))-1}));
  const takes = move => [['Before',move.before],[move.names?.[0] || 'After',move.after],
    ...(move.other ? [[move.names[1],move.other]] : [])];
  const text = (string,name) => string.replace(/\{(\d+)\}/g,(_,step) => name(+step));
  // The most notes heard at once sets the level, so a fuller take isn't louder.
  function peak(events) {
    const notes = [];
    let at = 0;
    for (const e of events) {
      for (const _ of e.steps) notes.push([at,at+e.slots]);
      for (const h of e.hold || []) notes.push([at,at+h.slots]);
      at += e.slots;
    }
    return Math.max(...notes.map(([start]) => notes.filter(([a,b]) => a<=start && b>start+1e-6).length));
  }
  return {list,shapes,degrees,build,takes,text,sum,peak,pc};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Situations;
