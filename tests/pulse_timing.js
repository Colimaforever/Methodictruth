// Run with node tests/pulse_timing.js
const assert = require('node:assert/strict');
const P = require('../pulse-timing.js');
const modes = {pulse:['quarters','eighths','triplets'], void:['1','2','4'], pendulum:['40','0','-40'],
  fracture:['offbeat','three','tresillo'], groove:['backbeat','eighths','tresillo']};
let rounds=0;
for (const [mode,choices] of Object.entries(modes)) for (const choice of choices)
  for (let bpm=45;bpm<=180;bpm++) for (const swing of [50,55,60,67]) {
    const plan = P.plan({mode,bpm,choice,swing});
    assert.equal(plan.ticks.filter(t=>t.silent).length,4*plan.gap);
    assert.equal(plan.targets.length,plan.bars*plan.rhythm.length);
    assert.ok(plan.duration+4*plan.beat < 50000);
    const round = P.take(plan,62);
    plan.targets.forEach((t,i) => {
      if (i) assert.ok(t.at-plan.targets[i-1].at > 2*plan.window);
      assert.equal(round.add(t.at+62).index,i);
    });
    const result = round.result();
    assert.equal(result.missed+result.extra,0);
    assert.equal(result.close,plan.targets.length);
    assert.ok(Math.abs(result.bias)<.001);
    rounds++;
  }

const build = (mode,choice) => P.plan({mode,bpm:75,choice,swing:60});
const plan = build('pulse','eighths');
assert.deepEqual(plan.targets.slice(0,4).map(t=>t.at),[0,480,800,1280]);
const round = P.take(plan);
assert.equal(round.add(-800),null);
assert.equal(round.add(-47).error,-47);
assert.ok(round.add(5).extra);
assert.equal(round.add(480+19).error,19);
const result = round.result();
assert.deepEqual([result.missed,result.close,result.extra,result.bias],[30,1,1,-14]);
const gap = build('void','4');
const silent = P.take(gap);
gap.targets.forEach(t => silent.add(t.at+(t.bar<2?25:60)));
assert.equal(silent.result().returnShift,35);
const trained = P.take(build('pendulum','40'));
assert.equal(trained.add(0).error,-40);
const offbeat = build('fracture','offbeat');
assert.deepEqual(offbeat.targets.slice(0,3).map(t=>t.at),[480,1280,2080]);
const calibration = P.plan({mode:'calibrate'});
const cal = P.take(calibration);
assert.equal(cal.result().calibration,null);
calibration.targets.forEach((t,i)=>cal.add(t.at+[90,85,300,96,90,80,90,120][i]));
assert.equal(cal.result().calibration,90);
const scattered = P.take(calibration);
calibration.targets.forEach((t,i)=>scattered.add(t.at+(i%2?190:-140)));
assert.equal(scattered.result().calibration,null);
const device = {currentTime:2.1,outputLatency:.1};
assert.equal(P.audioTime(device,935,1000),1.935);
device.getOutputTimestamp=()=>({performanceTime:985,contextTime:1.98});
assert.equal(P.audioTime(device,935,1000),1.93);
console.log('Passed',rounds,'tempo, exercise and swing combinations, drift, matching and calibration.');
