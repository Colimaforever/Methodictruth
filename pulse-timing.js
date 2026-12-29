// Times are milliseconds relative to the first downbeat after a one-bar count-in.
const PulseTiming = (() => {
  'use strict';
  const beats = [0,1,2,3];
  function pattern(kind,swing) {
    switch (kind) {
      case 'eighths': return beats.flatMap(i => [i,i+swing]);
      case 'triplets': return beats.flatMap(i => [i,i+1/3,i+2/3]);
      case 'offbeat': return beats.map(i => i+swing);
      case 'three': return [0,2/3,4/3,2,2+2/3,3+1/3];
      case 'tresillo': return [0,1.5,3];
      case 'backbeat': return [1,3];
      default: return beats;
    }
  }
  function plan({mode,bpm,choice,swing}) {
    const calibrate = mode === 'calibrate';
    const beat = 60000/(calibrate ? 75 : bpm);
    const gap = mode === 'void' ? Number(choice) : 0;
    const bars = calibrate ? 2 : 4+gap;
    const shift = mode === 'pendulum' ? Number(choice) : 0;
    const rhythm = pattern(calibrate ? 'quarters' : choice,swing/100);
    const targets = [], ticks = [];
    // Matching windows never overlap, even at the short end of a swung pair.
    const minSpace = Math.min(...rhythm.map((b,i) => ((rhythm[i+1] ?? rhythm[0]+4)-b)*beat));
    const window = Math.min(calibrate ? 335 : 235, minSpace*.47);
    const pocket = Math.min(35,window*.65);
    for (let bar=-1;bar<bars;bar++) {
      const silent = gap>0 && bar>=2 && bar<2+gap;
      for (const n of beats) ticks.push({at:(bar*4+n)*beat,bar,n,silent});
      if (bar<0) continue;
      for (const b of rhythm) targets.push({at:(bar*4+b)*beat+shift,bar,silent});
    }
    return {mode,beat,gap,bars,shift,rhythm,ticks,targets,window,pocket,duration:bars*4*beat};
  }

  const median = values => {
    const sorted = values.slice().sort((a,b) => a-b);
    const n = sorted.length;
    return n ? (sorted[Math.floor(n/2)]+sorted[Math.floor((n-1)/2)])/2 : null;
  };
  function take(plan,offset = 0) {
    const hits = plan.targets.map(() => null);
    let extra = 0;
    function add(raw) {
      const t = raw-offset;
      if (t < -plan.window || t > plan.duration+plan.window) return null;
      const index = plan.targets.findIndex(target => Math.abs(t-target.at)<=plan.window);
      if (index === -1 || hits[index] !== null) {
        extra++;
        return {extra:true};
      }
      const error = t-plan.targets[index].at;
      hits[index] = error;
      return {index,error};
    }
    function result() {
      const matched = hits.filter(x => x !== null);
      const bias = median(matched);
      const center = (start,end) => median(hits.filter((x,i) => x !== null &&
        plan.targets[i].bar >= start && plan.targets[i].bar < end));
      const before = center(0,2), after = center(2+plan.gap,3+plan.gap);
      const spread = median(matched.map(v => Math.abs(v-bias)));
      return {
        hits,extra,bias,spread,matched:matched.length,missed:hits.length-matched.length,
        close:matched.filter(x => Math.abs(x)<=plan.pocket).length,
        returnShift:plan.gap && before!==null && after!==null ? after-before : null,
        calibration:plan.mode==='calibrate' && matched.length>=6 && spread<=55 && extra<=2 ? Math.round(bias) : null
      };
    }
    return {add,result};
  }

  // Map DOM event timestamps onto the audible timeline. Using the event's
  // timestamp avoids charging the player for a busy main thread.
  function audioTime(context,stamp,now) {
    const out = context.getOutputTimestamp?.();
    if (out?.performanceTime > 0 && out.contextTime > 0 && Math.abs(now-out.performanceTime)<500)
      return out.contextTime+(stamp-out.performanceTime)/1000;
    return context.currentTime+(stamp-now)/1000-(context.outputLatency || 0);
  }
  return {plan,take,audioTime};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = PulseTiming;
