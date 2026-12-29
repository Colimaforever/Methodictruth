// AudioWorklet for separated attacks, e.g. muted strings or hand claps.
// Send just the block timestamp. No recording, monitoring or sample transfer.
class PulseOnset extends AudioWorkletProcessor {
  constructor() {
    super();
    this.floor = .004;
    this.fast = 0;
    this.last = -sampleRate;
  }
  process(inputs) {
    const x = inputs[0]?.[0];
    if (!x) return true;
    let sum = 0;
    for (const v of x) sum += v*v;
    const rms = Math.sqrt(sum/x.length);
    const threshold = Math.max(.014,3.5*this.floor,1.6*this.fast);
    if (rms>threshold && currentFrame-this.last>sampleRate*.075) {
      this.port.postMessage(currentFrame/sampleRate);
      this.last = currentFrame;
    }
    const dt = x.length/sampleRate;
    this.fast += (rms-this.fast)*(1-Math.exp(-dt/.013));
    this.floor += (rms-this.floor)*(1-Math.exp(-dt/.085));
    return true;
  }
}
registerProcessor('pulse-onset',PulseOnset);
