'use strict';
// All three lessons borrow the atlas's physical fretboard, tuning, audio
// clock and transport. Only the active lesson owns input and feedback.
function createPractice({$,all,option,button,pressed,query,strings,ascii,describe,reveal,
  play,stop,key,drawNeck,show,windowFrets,range,voice,makeBus,silence,prepare,state,editLine}) {
  const T = Theory;
  const rooms = all('[data-room]');
  let room = rooms.find(el => el.dataset.room === query.get('practice'))?.dataset.room || 'echo';
  let current, playing, cells, route, scale, notes, root;
  const fret = c => c.fret ? 'fret '+c.fret : 'open';
  const location = c => strings[c.string]+' · '+fret(c);
  const say = (id,text) => { $(id).textContent = text; };
  function load(id,param) {
    const value = query.get(param);
    if ([...$(id).options].some(o => o.value === value)) $(id).value = value;
  }
  function link(params) {
    const link = new URLSearchParams({practice:room,root:ascii(root),scale:scale.name,fret:range.value,...params});
    $('studioLink').href = 'theory.html?'+link;
  }
  function fitStage() {
    const top = $(room+'Stage').getBoundingClientRect().top;
    const bottom = $('studioNeck').getBoundingClientRect().bottom;
    if (bottom > innerHeight-12 && top > 64)
      window.scrollBy(0,Math.min(top-64,bottom-innerHeight+12));
  }
  function keyboardStart(cell) {
    for (const c of cells) c.tile.tabIndex = c === cell ? 0 : -1;
    reveal(cell.tile);
  }
  function interrupt() {
    current?.interrupt?.();
    if (playing) {
      playing.el.textContent = playing.label;
      playing = null;
    }
  }
  function perform(el,events,done) {
    if (playing?.el === el) return stop();
    events.at(-1).done = () => { interrupt(); done?.(); };
    play(events);
    playing = {el,label:el.textContent};
    el.textContent = '■ Stop';
  }
  function open(name) {
    room = name;
    show('practice');
    $('practice').scrollIntoView({block:'nearest'});
  }
  rooms.forEach(el => el.onclick = () => {
    if (room !== el.dataset.room) {
      room = el.dataset.room;
      show('practice');
    }
  });

  const echo = (() => {
    const input = AudioCore.createPitchInput(prepare,'tap the fretboard',1350);
    const privacy = 'Optional mic · 20 seconds · Processed on this device';
    let level, call, answer, pair, phase, revealed, result, progress, pad, padTicket = 0;
    const free = () => level >= 4;
    const count = () => answer.length;
    const title = (text,hint) => {
      say('echoTitle',text);
      say('echoHint',hint);
    };
    load('echoLevel','level');
    load('echoSpeed','speed');
    const save = () => link({level,speed:$('echoSpeed').value});
    $('echoLevel').onchange = () => show('practice');
    $('echoSpeed').onchange = () => { stop(); save(); };

    function slots() {
      const done = phase === 'done';
      $('echoSlots').replaceChildren(...call.map((c,i) => {
        const tile = document.createElement('div');
        const a = answer[i];
        const hit = a && a.midi === c.midi;
        if (done && !free() && a) tile.className = hit ? 'right' : 'miss';
        const top = document.createElement('b'), low = document.createElement('small');
        top.textContent = done ? c.note.name : a ? a.name : '·';
        low.textContent = done ? (!a ? (c.string===1 ? 'e' : strings[c.string].slice(-1))+' '+c.fret :
          free() ? '↳ '+a.name : hit ? '✓' : a.name+(a.midi<c.midi ? ' ↑' : ' ↓')) : i+1;
        tile.append(top,low);
        const grade = hit ? ', matched' : a?.midi<c.midi ? ', too low' : ', too high';
        tile.setAttribute('aria-label','Note '+(i+1)+(done ? ', call '+describe(c) : '')+
          (a ? ', answer '+a.name+(done && !free() ? grade : '') : ''));
        return tile;
      }));
    }
    function controls() {
      const done = phase === 'done', ready = phase === 'ready', live = phase === 'answer';
      $('echoStage').dataset.phase = phase;
      $('echoStage').toggleAttribute('data-complete',done && !revealed && progress>=4);
      $('echoPlay').textContent = ready ? '▶ Hear call' : '▶ Replay call';
      $('echoRoot').hidden = !ready;
      $('echoMic').hidden = !live;
      $('echoUndo').hidden = !live;
      $('echoUndo').disabled = !count();
      $('echoReveal').hidden = !live;
      $('echoReview').hidden = !done || revealed;
      $('echoRetry').hidden = !done;
      $('echoNext').hidden = !done && !live;
      $('echoAdvance').hidden = !done || !result || level === 5;
      $('echoNext').classList.toggle('primary',done && $('echoAdvance').hidden);
      if (!input.listening) say('echoPrivacy',live ? privacy : '');
      say('echoCount',notes[0].name+' · '+(free() ? 'Answer freely' : 'Match the pitches')+
        (progress ? ' · '+progress+(free() ? ' answered' : ' matched') : ''));
      slots();
    }
    function request() {
      phase = 'answer';
      const chord = level === 5 ? pair[Math.floor(count()/2)] : null;
      title(chord ? 'Answer over '+chord.name : free() ? 'Play your reply' : 'Play it back',
        (count()+1)+' of '+call.length+' · '+(chord ? 'Aim for '+chord.tones.map(t => t.name).join(' or ')+'.' :
          free() ? 'Change the ending. Leave room to breathe.' : 'Tap a fret or play one clear note into the mic.'));
      controls();
    }
    function ready() {
      phase = 'ready';
      const prompt = ['','Find one pitch','Match two notes','Echo four notes','Answer in four notes','Play over two chords'];
      title(prompt[level],level === 5 ? pair.map(c => c.name).join(' → ')+' · Two notes per chord. Use headphones with the mic.' :
        free() ? 'Listen to the shape, then give it a different ending.' :
        'Listen first. Match the exact pitch'+(level > 1 ? 'es in order' : '')+', in your own time.');
      controls();
    }
    function reset(fresh) {
      stop();
      for (const c of cells) c.tile.classList.remove('ear-answer');
      if (fresh) call = Practice.call(route,level,call);
      answer = [];
      revealed = result = false;
      ready();
    }
    function draw() {
      ({cells,route} = drawNeck());
      level = +$('echoLevel').value;
      const palette = T.chordsFor(notes,true);
      pair = (T.vamp(scale,notes)?.line || [0,1]).map(i => palette[i]);
      call = [];
      say('echoRoot','▶ Root '+describe(route[0]));
      progress = 0;
      reset(true);
      save();
      say('studioTip','The call stays in the octave from '+location(route[0])+' to '+location(route.at(-1))+'. The first three levels test pitch and octave. Sing the call, then match it on guitar. '+
        'After a miss, compare the call with your notes beside the arrows. Each arrow shows which way to move. '+
        'In The Dialogue and The Oracle, invent your own ending and listen back. These levels leave the phrasing to you.');
    }
    function events(sequence,caption,blind) {
      const beat = +$('echoSpeed').value;
      return sequence.map((c,i) => {
        const slot = $('echoSlots').children[i];
        const chord = level === 5 ? pair[Math.floor(i/2)] : null;
        return {midi:[c.midi],seconds:beat+(i === sequence.length-1 ? .45 : 0),
          blind,tile:slot,label:caption+' · '+(i+1)+(chord ? ' · '+chord.name : ''),
          hold:chord && i%2===0 ? T.chordMidi(chord).map(midi => ({midi:midi-12,seconds:2*beat})) : [],
          begin:() => {
            for (const cell of cells) cell.tile.classList.remove('ear-answer');
            if (blind) return;
            const cell = c.tile ? c : c.cell || cells.find(b => b.midi === c.midi);
            if (cell) { cell.tile.classList.add('ear-answer'); reveal(cell.tile); }
          }};
      });
    }
    function hear() {
      if (playing?.el === $('echoPlay')) return stop();
      const done = phase === 'done';
      stop();
      if (!done) {
        phase = 'listening';
        title('Listen…',level === 5 ? pair.map(c => c.name).join(' → ') : 'Hold the sound in your ear.');
        controls();
      }
      perform($('echoPlay'),events(call,'Call',!done),() => {
        if (!done) { request(); backing(); fitStage(); }
      });
    }
    function finish(skipped) {
      input.stopMic();
      stopPad();
      phase = 'done';
      revealed = skipped;
      const hits = call.filter((c,i) => c.midi === answer[i]?.midi).length;
      result = !skipped && (free() || hits === call.length);
      if (result) progress++;
      for (const c of call) c.tile.classList.add('ear-answer');
      reveal(call[0].tile);
      if (skipped) {
        title('The call',call.map(c => strings[c.string]+' '+c.fret).join(' → '));
      } else if (free()) {
        const landing = answer.at(-1);
        const chord = pair[1];
        const landed = chord.tones.some(t => t.pitch === T.pc(landing.midi));
        title('Your reply ends on '+landing.name,level === 5 ?
          (landed ? 'A chord tone of '+chord.name+'. Let it ring.' : 'Try resolving to '+chord.root.name+' over '+chord.name+'.') :
          (landing.midi === call.at(-1).midi ? 'Same ending. Try landing on a different pitch.' : 'Compare the two endings. Which one feels settled?'));
      } else {
        const i = call.findIndex((c,j) => c.midi !== answer[j].midi);
        title(hits+' of '+call.length+' matched',result ? 'Exact pitches. Try another call or move up a level.' :
          'Note '+(i+1)+' · '+(answer[i].midi < call[i].midi ? 'Go higher' : 'Go lower')+' to '+describe(call[i])+'.');
      }
      controls();
    }
    // Chords for the free reply change at the player's pace. No live mic
    // monitoring. Headphones keep the accompaniment out of pitch detection.
    function stopPad() {
      padTicket++;
      if (pad) {
        silence(pad);
        pad = null;
        if (!input.listening) $('stop').disabled = true;
      }
    }
    async function backing() {
      if (level !== 5 || phase !== 'answer') return;
      stopPad();
      const ticket = padTicket;
      const ctx = await prepare();
      if (ticket !== padTicket) return;
      const chord = pair[Math.floor(count()/2)];
      pad = makeBus();
      $('stop').disabled = false;
      for (const midi of T.chordMidi(chord)) voice(pad,midi-12,ctx.currentTime,6,.046,true);
      setTimeout(() => { if (ticket === padTicket) stopPad(); },6200);
    }
    function accept(midi,cell) {
      if (phase !== 'answer') return;
      const name = T.pitchName(notes,midi);
      answer.push({midi,name,cell});
      if (cell) key(midi,describe(cell),cell.tile);
      if (count() === call.length) return finish(false);
      request();
      if (count() === 2) backing();
    }
    function tap(cell) {
      if (phase === 'listening') return;
      if (phase !== 'answer') {
        stop();
        return key(cell.midi,describe(cell),cell.tile);
      }
      input.stopMic();
      if (!pad) backing();
      accept(cell.midi,cell);
    }
    $('echoRoot').onclick = () => {
      const c = route[0];
      reveal(c.tile);
      key(c.midi,describe(c),c.tile);
    };
    $('echoPlay').onclick = hear;
    $('echoNext').onclick = () => { reset(true); hear(); };
    $('echoAdvance').onclick = () => {
      $('echoLevel').value = level+1;
      show('practice');
    };
    $('echoRetry').onclick = () => { reset(false); hear(); };
    $('echoReveal').onclick = () => { stop(); answer = []; finish(true); };
    $('echoUndo').onclick = () => { stop(); answer.pop(); request(); };
    $('echoReview').onclick = () => {
      perform($('echoReview'),[...events(call,'Call',false),...events(answer,'Reply',false)]);
    };
    $('echoMic').onclick = () => {
      if (input.listening) return input.stopMic();
      stop();
      const report = text => {
        say('echoPrivacy',text);
        if (input.listening && !pad) backing();
      };
      report('Waiting for microphone access…');
      say('echoMic','Stop mic');
      pressed($('echoMic'),true);
      $('stop').disabled = false;
      input.listen({
        accept:info => accept(info.midi),
        report,
        closed() {
          stopPad();
          $('stop').disabled = true;
          say('echoMic','Use mic');
          pressed($('echoMic'),false);
          report(privacy);
        }
      });
    };
    function interruptEcho() {
      input.stopMic();
      stopPad();
      if (phase === 'listening' && playing) {
        if (count()) request(); else ready();
      }
    }
    return {draw,tap,interrupt:interruptEcho};
  })();

  const mastery = (() => {
    let pool, find, cards, missed, index, attempted, solved, reviewing;
    const string = $('masteryString');
    strings.slice(1).forEach((name,i) => string.add(option(name+' · '+(i+1),i+1)));
    load('masteryString','string');
    load('masteryMode','mode');
    load('masteryPool','pool');
    for (const el of all('#masterySettings select')) el.onchange = () => show('practice');
    const title = (text,hint) => {
      say('masteryTitle',text);
      say('masteryHint',hint);
    };
    function progress() {
      const over = index === cards.length;
      say('masteryCount',(reviewing ? 'Review' : 'Fretboard')+' · '+
        (over ? 'Complete' : (index+1)+' / '+cards.length));
      $('masterySteps').replaceChildren(...cards.map((c,i) => {
        const step = document.createElement('i');
        if (i < index || i === index && solved) step.className = missed.includes(c) ? 'miss' : 'right';
        else if (i === index) step.className = 'now';
        return step;
      }));
      $('masteryNotes').hidden = find || solved || over;
      $('masteryReveal').hidden = solved || over;
      $('masteryNext').hidden = over ? !missed.length : !solved;
      $('masteryRestart').hidden = !over;
      say('masteryNext',over ? 'Review misses' : index === cards.length-1 ? 'Results →' : 'Next fret →');
    }
    function clear() {
      for (const c of cells) {
        c.tile.removeAttribute('data-mark');
        c.tile.firstChild.textContent = '';
        c.tile.setAttribute('aria-label',location(c));
      }
    }
    function mark(c,mark) {
      c.tile.dataset.mark = mark;
      c.tile.firstChild.textContent = c.note.name;
      c.tile.setAttribute('aria-label',describe(c));
    }
    function ask() {
      stop();
      clear();
      attempted = solved = false;
      const goal = cards[index];
      progress();
      if (find) {
        // Don't give away the answer with a focus ring or automatic scroll.
        const row = cells.filter(c => c.string === goal.string);
        for (const c of row) c.tile.dataset.mark = 'row';
        keyboardStart(row[0]);
        title('Find '+goal.note.name+' on '+strings[goal.string],'String '+goal.string+' · Tap any matching fret on this string.');
      } else {
        goal.tile.dataset.mark = 'target';
        goal.tile.firstChild.textContent = '?';
        keyboardStart(goal);
        title('Name this note',location(goal)+' · Tap the marker to hear it.');
      }
    }
    function begin(queue,review = false) {
      cards = queue;
      reviewing = review;
      missed = [];
      index = 0;
      ask();
    }
    function start() {
      begin(Practice.deck(pool,+string.value,find));
    }
    function resolve(chosen,skip) {
      const goal = cards[index];
      const spot = chosen || goal;
      solved = true;
      if (attempted || skip) missed.push(goal);
      clear();
      for (const c of cells) {
        if (c === spot || (find && c.string === goal.string && c.note.pitch === goal.note.pitch)) mark(c,'hit');
      }
      keyboardStart(spot);
      key(spot.midi,describe(spot),spot.tile);
      progress();
      title((skip ? 'Answer' : 'Correct')+' · '+spot.note.name,location(spot)+
        (skip || attempted ? ' · Saved for review' : ' · First try'));
      $('masteryNext').focus({preventScroll:true});
    }
    function guess(pitch,c) {
      if (solved || !cards[index]) return;
      const goal = cards[index];
      const wrongString = find && goal.string !== c.string;
      if (!wrongString && pitch === goal.note.pitch) return resolve(c,false);
      attempted = true;
      if (c) {
        mark(c,'miss');
        key(c.midi,describe(c),c.tile);
        const nearest = cells.filter(b => b.string === goal.string && b.note.pitch === goal.note.pitch)
          .sort((a,b) => Math.abs(a.fret-c.fret)-Math.abs(b.fret-c.fret))[0];
        const step = nearest.fret > c.fret ? 'higher' : 'lower';
        say('masteryHint',wrongString ? 'Try string '+goal.string+' · '+strings[goal.string]+'.' :
          'That’s '+c.note.name+'. Try a '+step+' fret on this string.');
      } else {
        const steps = T.pc(goal.note.pitch-T.guitarOpen[6-goal.string]);
        say('masteryHint','Start on '+T.sharps[T.guitarOpen[6-goal.string]%12]+'. Count up '+steps+
          ' half step'+(steps===1 ? '' : 's')+(goal.fret >= 12 ? ' from fret 12.' : ' from the open string.'));
      }
    }
    function tap(c) {
      if (find && !solved && cards[index]) return guess(c.note.pitch,c);
      // Keep the target pitch out of both the live caption and its label.
      key(c.midi,!find && cards[index] && !solved ? location(c) : describe(c),c.tile);
    }
    $('masteryReveal').onclick = () => resolve(null,true);
    $('masteryRestart').onclick = start;
    $('masteryNext').onclick = () => {
      if (index === cards.length) return begin(missed,true);
      if (++index < cards.length) { ask(); fitStage(); return; }
      stop();
      clear();
      progress();
      title((cards.length-missed.length)+' of '+cards.length+' first try',missed.length ?
        'Review '+missed.map(c => c.note.name+' on '+strings[c.string]).join(' · ')+'.' :
        'Try the other direction, or move up the neck.');
      $(missed.length ? 'masteryNext' : 'masteryRestart').focus({preventScroll:true});
    };
    function draw() {
      find = $('masteryMode').value === 'find';
      const chromatic = T.sharps.map((n,pitch) => ({pitch,step:T.pc(pitch-root),name:T.pitchName(notes,pitch)}));
      ({cells} = drawNeck(chromatic,null));
      pool = $('masteryPool').value === 'all' ? cells : cells.filter(c => notes.some(n => n.pitch === c.note.pitch));
      $('masteryNotes').replaceChildren(...chromatic.map(n => button(n.name,() => guess(n.pitch))));
      link({mode:$('masteryMode').value,string:string.value,pool:$('masteryPool').value});
      say('studioTip','Find a note asks for a pitch on a particular string. Name a fret reverses the question. '+
        'Any octave on the requested string counts. Scale only limits the questions while keeping every fret playable. '+
        'Use the double dots at fret 12 as another open string, one octave higher.');
      start();
    }
    return {draw,tap};
  })();

  const leading = (() => {
    const source = $('leadSource'), size = $('leadSize'), group = $('leadStrings');
    const from = $('leadFrom'), to = $('leadTo');
    let palette, line, shapes, at, pair, expanded, saved, savedScale, offset;
    let first = true;
    load('leadSize','size');
    const isDraft = () => source.value === 'draft';
    function setOptions(scaleChanged) {
      const triads = T.chordsFor(notes,false), sevenths = T.chordsFor(notes,true);
      const canUseFour = sevenths.every(c => c.tones.length === 4);
      size.options[1].disabled = !canUseFour;
      if (!canUseFour) size.value = '3';
      palette = size.value === '4' ? sevenths : triads;
      const top = group.value;
      group.replaceChildren(...Array.from({length:7-Number(size.value)},(_,i) =>
        option('Str. '+(i+1)+'–'+(i+Number(size.value)),i+1)));
      if (+top <= group.options.length && top) group.value = top;
      for (const el of [from,to]) {
        const old = el.value;
        el.replaceChildren(...palette.map((c,i) => option(c.name+' · '+c.roman,i)));
        if (!scaleChanged && old && palette[+old]) el.value = old;
        else if (el === to) el.value = T.vamp(scale,notes)?.line[1] ?? 1;
      }
      if (first) {
        first = false;
        load('leadFrom','from');
        load('leadTo','to');
        load('leadStrings','strings');
        const encoded = query.get('changes') || '';
        if (/^[0-6]{2,16}$/.test(encoded) && [...encoded].every(n => palette[+n])) {
          saved = [...encoded].map(Number);
          source.value = 'draft';
        }
      }
      source.options[1].disabled = !saved && state().line.length < 2;
      if (source.options[1].disabled) source.value = 'pair';
      $('leadPair').hidden = isDraft();
      $('leadLine').hidden = $('leadAll').hidden = !isDraft();
      $('leadEdit').textContent = isDraft() ? 'Edit progression ↗' : 'Open in Progressions ↗';
      pair = isDraft() ? saved || state().line : [+from.value,+to.value];
      line = pair.map(i => palette[i]);
    }
    function highlight(voices) {
      for (const c of cells) c.tile.classList.toggle('voice-live',voices.includes(c));
      if (voices.length) reveal(voices[0].tile);
    }
    function events(steps,full = false) {
      return steps.map(i => ({
        midi:shapes[i].map(c => c.midi),label:line[i].name,seconds:1.45,strum:true,
        begin:() => {
          if (full && at !== Math.max(0,i-1)) paint(Math.max(0,i-1));
          highlight(shapes[i]);
        }
      }));
    }
    function paint(index) {
      at = index;
      const a = shapes[at], b = shapes[at+1];
      const holds = a.filter((c,i) => c === b[i]).map(c => c.note.name);
      const steps = Practice.distance(a,b);
      const movement = steps+' fret'+(steps===1 ? '' : 's')+' of total movement';
      say('leadMessage',line[at].name+' → '+line[at+1].name+' · '+
        (holds.length ? 'Hold '+holds.join(' and ')+' · ' : '')+movement+expanded);
      all('#leadLine button').forEach((el,i) => pressed(el,i === at));
      for (const c of cells) {
        const left = a.includes(c), right = b.includes(c);
        c.tile.hidden = !left && !right;
        c.tile.dataset.voice = left && right ? 'hold' : left ? 'from' : 'to';
        c.tile.classList.remove('voice-live');
        c.tile.setAttribute('aria-label',describe(c)+', '+(left && right ? 'hold' : left ? 'first chord' : 'next chord'));
      }
      all('#neckBoard .fret-slide').forEach(el => el.remove());
      a.forEach((c,i) => {
        if (c === b[i]) return;
        const slide = document.createElement('span');
        const low = Math.min(c.fret,b[i].fret), span = Math.abs(c.fret-b[i].fret)+1;
        slide.className = 'fret-slide'+(low === c.fret ? '' : ' left');
        slide.style.gridColumn = (low-offset+2)+' / span '+span;
        slide.style.gridRow = c.string+1;
        slide.style.setProperty('--across',span);
        slide.setAttribute('aria-hidden','true');
        $('neckBoard').append(slide);
      });
      keyboardStart(a[0]);
      $('leadVoices').replaceChildren(...a.map((c,i) => {
        const dest = b[i], delta = dest.fret-c.fret;
        const motion = !delta ? 'Hold' : delta > 0 ? '↑ '+delta : '↓ '+(-delta);
        const el = button('',() => {
          play([c,dest].map(spot => ({midi:[spot.midi],seconds:1.05,label:describe(spot),
            begin:() => highlight([spot]),done:() => highlight([])})));
        });
        el.innerHTML = '<small>▶ '+strings[c.string]+'</small><span>'+c.note.name+' <b>'+c.fret+'</b></span>'+
          '<em>'+motion+'</em><span>'+dest.note.name+' <b>'+dest.fret+'</b></span>';
        el.setAttribute('aria-label','Play '+describe(c)+' to '+describe(dest));
        return el;
      }));
      link({size:size.value,strings:group.value,...(isDraft() ?
        {changes:pair.join(''),step:at} : {from:from.value,to:to.value})});
    }
    function draw() {
      const scaleChanged = savedScale !== scale;
      if (scaleChanged) { saved = null; savedScale = scale; }
      const linked = first;
      setOptions(scaleChanged);
      const {first:low,last:high} = windowFrets();
      const path = Practice.lead(T.guitarOpen,line,+group.value,low,high);
      expanded = path.first < low || path.last > high ? ' · Extended to frets '+path.first+'–'+path.last : '';
      if (size.options[1].disabled) expanded += ' · Only triads fit every chord in this scale';
      offset = path.first;
      ({cells} = drawNeck(notes,null,path));
      shapes = path.shapes.map(shape => shape.map(spot =>
        cells.find(c => c.string === spot.string && c.fret === spot.fret)));
      $('leadLine').replaceChildren(...line.slice(1).map((c,i) =>
        button(line[i].name+' → '+c.name,() => { stop(); paint(i); })));
      const step = Number(query.get('step'));
      const selected = linked && Number.isInteger(step) && step>=0 ? step : 0;
      paint(Math.min(selected,line.length-2));
      say('studioTip','Start with the gold circles. Move to the blue squares while holding the double rings. '+
        'Each strip lets you hear one string. The number beside a note is its fret. The arrows show how far the finger moves. '+
        'The lab fits one tone per string, then minimizes the sum of fret changes across the entire line. '+
        'If the shapes need more room, the neck expands. Try different string groups for another inversion.');
    }
    for (const el of [from,to,group,size,source]) el.onchange = () => { stop(); draw(); };
    $('leadHear').onclick = () => perform($('leadHear'),events([at,at+1]));
    $('leadAll').onclick = () => perform($('leadAll'),events(line.map((_,i) => i),true));
    $('leadEdit').onclick = () => {
      editLine(pair,size.value === '4');
      saved = null;
    };
    $('lineToLab').onclick = () => {
      first = false;
      saved = null;
      source.value = 'draft';
      size.value = state().seventh ? '4' : '3';
      open('leading');
    };
    return {draw,tap:c => key(c.midi,describe(c),c.tile),interrupt() {
      for (const c of cells) c.tile.classList.remove('voice-live');
    }};
  })();

  const pulse = createPulse({$,all,pressed,option,stop,prepare,query,link,state});
  function draw() {
    ({notes,scale,root} = state());
    current = {echo,mastery,leading,pulse}[room];
    $('studioGuide').hidden = $('studioNeck').hidden =
      $('studioTools').parentElement.hidden = room === 'pulse';
    if (room !== 'pulse') say('studioReadout','Standard tuning · High E on top');
    $('practice').dataset.active = room;
    for (const el of rooms) {
      const name = el.dataset.room;
      pressed(el,name === room);
      if (name !== 'pulse') $(name+'Settings').hidden = name !== room;
      $(name+'Stage').hidden = name !== room;
    }
    current.draw();
  }
  return {draw,open,interrupt,tap:c => current.tap(c)};
}
