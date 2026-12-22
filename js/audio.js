/**
 * Pure Web Audio API chiptune SFX + cozy Christmas music-box loop.
 * Includes a filtered wind-whoosh + burner roar on balloon liftoff!
 */

const NOTE_FREQ = {
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, B5: 987.77,
  C6: 1046.5, D6: 1174.66, E6: 1318.51
};

const MUSIC_BOX_MELODY = [
  ["E5", 1], ["G5", 1], ["C6", 1.5], ["B5", 0.5],
  ["A5", 1], ["G5", 1], ["E5", 2],
  ["F5", 1], ["A5", 1], ["G5", 1.5], ["E5", 0.5],
  ["D5", 2], [null, 2],
  ["E5", 1], ["G5", 1], ["C6", 1.5], ["D6", 0.5],
  ["E6", 1], ["D6", 1], ["C6", 2],
  ["A5", 1], ["B5", 1], ["G5", 1], ["E5", 1],
  ["C5", 2.5], [null, 1.5]
];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.unlocked = false;
    this.bgmTimer = null;
    this.melodyIdx = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.55 : 0;
      this.master.connect(this.ctx.destination);
    }

    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }

    if (!this.unlocked) {
      this.unlocked = true;
      this._startBgm();
    }
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.enabled ? 0.55 : 0, this.ctx.currentTime, 0.04);
    }
    if (this.enabled) {
      this.unlock();
    }
  }

  toggle() {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  _tone(freq, { type = "triangle", start = 0, duration = 0.2, gain = 0.14, slideTo = null } = {}) {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime + start;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _whoosh(duration) {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const sampleCount = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 1.7;
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(1350, now + duration * 0.21);
    filter.frequency.exponentialRampToValueAtTime(1700, now + duration * 0.62);
    filter.frequency.exponentialRampToValueAtTime(340, now + duration);

    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(0.095, now + duration * 0.18);
    amp.gain.linearRampToValueAtTime(0.06, now + duration * 0.76);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(amp);
    amp.connect(this.master);
    src.start(now);
  }

  _startBgm() {
    if (this.bgmTimer) return;
    const beatMs = 460;

    const step = () => {
      if (this.enabled && this.ctx && this.ctx.state === "running") {
        const [note, beats] = MUSIC_BOX_MELODY[this.melodyIdx];
        if (note && NOTE_FREQ[note]) {
          const volume = this.quiet ? 0.3 : 1;
          this._tone(NOTE_FREQ[note], { type: "sine", duration: beats * 0.55, gain: 0.042 * volume });
          this._tone(NOTE_FREQ[note] * 2, { type: "triangle", duration: beats * 0.25, gain: 0.011 * volume });
        }
        this.melodyIdx = (this.melodyIdx + 1) % MUSIC_BOX_MELODY.length;
        this.bgmTimer = window.setTimeout(step, beats * beatMs);
      } else {
        this.bgmTimer = window.setTimeout(step, 500);
      }
    };

    this.bgmTimer = window.setTimeout(step, 400);
  }

  playStar(pitch) {
    if (!this.enabled) return;
    this.unlock();
    const notes = ["C5", "D5", "E5", "G5", "A5", "C6", "D6", "E6"];
    const frequency = NOTE_FREQ[notes[Math.floor(pitch * notes.length)]];
    this._tone(frequency, { type: "sine", duration: 1.1, gain: 0.16 });
    this._tone(frequency * 2, { type: "sine", duration: 0.46, gain: 0.04 });
  }

  playWarm() {
    this.unlock();
    this._tone(NOTE_FREQ.E5, { type: "triangle", start: 0, duration: 0.14, gain: 0.11 });
    this._tone(NOTE_FREQ.G5, { type: "triangle", start: 0.09, duration: 0.18, gain: 0.11 });
  }

  playCold() {
    this.unlock();
    this._tone(210, { type: "square", start: 0, duration: 0.11, gain: 0.055, slideTo: 165 });
    this._tone(160, { type: "square", start: 0.1, duration: 0.14, gain: 0.05, slideTo: 130 });
  }

  playAscend(duration) {
    this.unlock();
    this._whoosh(duration);
    const notes = [NOTE_FREQ.C5, NOTE_FREQ.E5, NOTE_FREQ.G5, NOTE_FREQ.C6, NOTE_FREQ.E6];
    notes.forEach((freq, i) => {
      this._tone(freq, { type: "triangle", start: i * 0.065, duration: 0.28, gain: 0.13 });
      this._tone(freq * 0.5, { type: "sine", start: i * 0.065, duration: 0.26, gain: 0.05 });
    });
  }

  playFinale() {
    this.unlock();
    const fanfare = [
      [NOTE_FREQ.C5, 0.0],
      [NOTE_FREQ.E5, 0.09],
      [NOTE_FREQ.G5, 0.18],
      [NOTE_FREQ.B5, 0.27],
      [NOTE_FREQ.C6, 0.36],
      [NOTE_FREQ.E6, 0.48],
      [NOTE_FREQ.C6, 0.62],
      [NOTE_FREQ.G5, 0.72],
      [NOTE_FREQ.C6, 0.85]
    ];
    fanfare.forEach(([freq, t], i) => {
      const dur = i === fanfare.length - 1 ? 0.9 : 0.32;
      this._tone(freq, { type: "triangle", start: t, duration: dur, gain: 0.14 });
      this._tone(freq * 2, { type: "sine", start: t, duration: dur * 0.5, gain: 0.03 });
    });
  }

  playGiftOpen() {
    this.unlock();
    const sparkle = [NOTE_FREQ.G5, NOTE_FREQ.B5, NOTE_FREQ.D6, NOTE_FREQ.E6];
    sparkle.forEach((freq, i) => {
      this._tone(freq, { type: "sine", start: i * 0.06, duration: 0.4, gain: 0.14 });
    });
  }
}
