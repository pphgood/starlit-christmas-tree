/**
 * Built-in Web Audio API Celestial Music Box + Warm Synth Pad + Paper/Wax SFX
 * Plays original winter chimes live in the browser without requiring any external MP3!
 */

const MELODY_NOTES = [
  // Celesta / Music Box original winter waltz motif (Hz)
  523.25, 659.25, 783.99, 1046.5, 987.77, 783.99,
  659.25, 783.99, 880.0, 783.99, 659.25, 587.33,
  523.25, 659.25, 783.99, 1174.66, 1046.5, 987.77,
  880.0, 783.99, 659.25, 587.33, 523.25, 783.99,
];

export class MusicBoxAudio {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.dataArray = null;
    this.isPlaying = false;
    this.stepIndex = 0;
    this.timer = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.42;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);

      this.master.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playChime(freq, duration = 1.6, volume = 0.22) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2.0, now);

    const overGain = this.ctx.createGain();
    overGain.gain.value = 0.16;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(this.master);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + duration + 0.05);
    overtone.stop(now + duration + 0.05);
  }

  playWaxSparkSfx() {
    this.ensureContext();
    [880, 1174.66, 1567.98].forEach((f, i) => {
      setTimeout(() => this.playChime(f, 0.9, 0.18), i * 65);
    });
  }

  toggle() {
    this.ensureContext();
    if (this.isPlaying) {
      this.stop();
      return false;
    }
    this.isPlaying = true;
    const tick = () => {
      if (!this.isPlaying) return;
      const freq = MELODY_NOTES[this.stepIndex % MELODY_NOTES.length];
      this.playChime(freq, 1.8, 0.24);
      if (this.stepIndex % 3 === 0) {
        this.playChime(freq * 0.5, 2.4, 0.14);
      }
      this.stepIndex++;
      this.timer = setTimeout(tick, 420);
    };
    tick();
    return true;
  }

  stop() {
    this.isPlaying = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  getEnergy() {
    if (!this.analyser || !this.isPlaying) return 0;
    this.analyser.getByteFrequencyData(this.dataArray);
    let sum = 0;
    for (let i = 0; i < 16; i++) sum += this.dataArray[i];
    return Math.min(1, sum / (16 * 190));
  }
}
