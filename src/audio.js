// TAIVAS SHIELD — Web Audio API Amiga Paula-Inspired Chiptune & Arcade SFX Engine

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Driving Nordic Amiga synth-tracker progression (D minor -> Bb -> C -> A7 -> D minor)
const BASS_SEQ = [
  38, 38, 50, 38, 38, 45, 38, 50, // Dm
  34, 34, 46, 34, 34, 41, 34, 46, // Bb
  36, 36, 48, 36, 36, 43, 36, 48, // C
  33, 33, 45, 33, 36, 38, 40, 45, // A -> turnaround
];

const LEAD_SEQ = [
  62, 0, 65, 69, 74, 0, 72, 69,
  70, 0, 69, 65, 62, 0, 65, 69,
  67, 0, 64, 67, 72, 0, 74, 72,
  69, 0, 67, 64, 61, 64, 69, 0,
];

const ARP_CHORDS = [
  [50, 53, 57], // Dm
  [46, 50, 53], // Bb
  [48, 52, 55], // C
  [45, 49, 52], // A
];

export class AmigaAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.noiseBuffer = null;

    this.musicEnabled = true;
    this.sfxEnabled = true;
    this.volume = 0.65;
    this.combatIntensity = false; // false = calm tactical prep, true = wave combat groove

    this._step = 0;
    this._timerId = null;
    this._unlocked = false;
  }

  unlock() {
    if (this._unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.volume;

    // Gentle Amiga Paula-style lowpass filter (~6.5 kHz warm retro bite!)
    this.paulaFilter = this.ctx.createBiquadFilter();
    this.paulaFilter.type = 'lowpass';
    this.paulaFilter.frequency.value = 6800;
    this.paulaFilter.Q.value = 0.7;

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicEnabled ? 0.24 : 0;

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxEnabled ? 0.55 : 0;

    this.musicGain.connect(this.paulaFilter);
    this.sfxGain.connect(this.paulaFilter);
    this.paulaFilter.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    // Pre-build crunchy lo-fi noise buffer for Amiga explosions & snare
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * 1.0);
    this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let hold = 0;
    for (let i = 0; i < len; i++) {
      // Sample-and-hold every 3 samples for crisp 14kHz Amiga Paula crunch
      if (i % 3 === 0) hold = Math.random() * 2 - 1;
      data[i] = hold;
    }

    this._unlocked = true;
    this._startSequencer();
  }

  setVolume(norm) {
    this.volume = Math.max(0, Math.min(1, norm));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(enabled ? 0.24 : 0, this.ctx.currentTime, 0.04);
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = enabled;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(enabled ? 0.55 : 0, this.ctx.currentTime, 0.02);
    }
  }

  setCombatIntensity(active) {
    this.combatIntensity = active;
  }

  pauseMusic(paused) {
    if (!this.ctx) return;
    if (paused) {
      this.ctx.suspend().catch(() => {});
    } else if (this._unlocked) {
      this.ctx.resume().catch(() => {});
    }
  }

  _startSequencer() {
    if (this._timerId) return;
    const stepMs = 118; // ~127 BPM sixteenth-ish pulse
    this._timerId = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || !this.musicEnabled) return;
      this._playTrackerStep(this._step);
      this._step = (this._step + 1) % 32;
    }, stepMs);
  }

  _playTrackerStep(step) {
    const t = this.ctx.currentTime;
    const chord = ARP_CHORDS[Math.floor(step / 8) % ARP_CHORDS.length];

    // 1. Punchy Bassline (plays every step in combat, every 2nd step in prep)
    if (this.combatIntensity || step % 2 === 0) {
      const note = BASS_SEQ[step];
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToFreq(note), t);
      gain.gain.setValueAtTime(this.combatIntensity ? 0.34 : 0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.115);
    }

    // 2. Classic Amiga Chiptune Chord Arpeggio
    const arpNote = chord[step % 3] + (step % 4 === 0 ? 12 : 0);
    const arpOsc = this.ctx.createOscillator();
    const arpGain = this.ctx.createGain();
    arpOsc.type = 'square';
    arpOsc.frequency.setValueAtTime(midiToFreq(arpNote), t);
    arpGain.gain.setValueAtTime(this.combatIntensity ? 0.11 : 0.08, t);
    arpGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    arpOsc.connect(arpGain);
    arpGain.connect(this.musicGain);
    arpOsc.start(t);
    arpOsc.stop(t + 0.095);

    if (!this.combatIntensity) return;

    // 3. Heroic Lead Melody during active waves
    const leadNote = LEAD_SEQ[step];
    if (leadNote > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(leadNote), t);
      gain.gain.setValueAtTime(0.24, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.2);
    }

    // 4. Crisp Amiga Tracker Drums (Kick on 0/4, Snare on 2/6, Hat on odd)
    const beatPos = step % 8;
    if (beatPos === 0 || beatPos === 4) {
      const kOsc = this.ctx.createOscillator();
      const kGain = this.ctx.createGain();
      kOsc.type = 'sine';
      kOsc.frequency.setValueAtTime(128, t);
      kOsc.frequency.exponentialRampToValueAtTime(38, t + 0.085);
      kGain.gain.setValueAtTime(0.45, t);
      kGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      kOsc.connect(kGain);
      kGain.connect(this.musicGain);
      kOsc.start(t);
      kOsc.stop(t + 0.095);
    } else if (beatPos === 2 || beatPos === 6) {
      this._noiseBurst(0.075, 1900, 0.22, this.musicGain);
    } else {
      this._noiseBurst(0.025, 5200, 0.07, this.musicGain);
    }
  }

  _noiseBurst(duration, filterFreq, gainVal, dest) {
    if (!this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t);
    filter.Q.value = 0.9;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainVal, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(t);
    src.stop(t + duration + 0.01);
  }

  _tone(freqStart, freqEnd, duration, type, gainVal, delay = 0) {
    if (!this.ctx || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);
    }
    gain.gain.setValueAtTime(gainVal, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }

  vulcan() {
    this._tone(210 + Math.random() * 45, 75, 0.045, 'sawtooth', 0.16);
  }

  flak() {
    this._tone(320 + Math.random() * 60, 95, 0.055, 'square', 0.12);
  }

  sidewinder() {
    if (!this.ctx || !this.sfxEnabled || this.ctx.state !== 'running') return;
    this._tone(920, 1480, 0.07, 'square', 0.16);
    this._noiseBurst(0.24, 2400, 0.28, this.sfxGain);
    this._tone(420, 180, 0.22, 'sawtooth', 0.14, 0.03);
  }

  sam() {
    if (!this.ctx || !this.sfxEnabled || this.ctx.state !== 'running') return;
    this._noiseBurst(0.2, 1600, 0.22, this.sfxGain);
    this._tone(260, 520, 0.16, 'triangle', 0.14);
  }

  explosion(big = false) {
    if (!this.ctx || !this.sfxEnabled || this.ctx.state !== 'running') return;
    this._noiseBurst(big ? 0.42 : 0.22, big ? 480 : 900, big ? 0.52 : 0.32, this.sfxGain);
    this._tone(big ? 115 : 155, 28, big ? 0.38 : 0.2, 'sawtooth', big ? 0.36 : 0.22);
  }

  flare() {
    this._tone(1600, 620, 0.12, 'triangle', 0.16);
  }

  build() {
    this._tone(440, 440, 0.06, 'square', 0.18, 0);
    this._tone(660, 660, 0.11, 'square', 0.18, 0.055);
  }

  upgrade() {
    this._tone(523, 523, 0.06, 'square', 0.16, 0);
    this._tone(659, 659, 0.06, 'square', 0.16, 0.055);
    this._tone(784, 784, 0.06, 'square', 0.16, 0.11);
    this._tone(1046, 1046, 0.14, 'square', 0.18, 0.165);
  }

  sell() {
    this._tone(520, 340, 0.11, 'triangle', 0.18);
  }

  radarAlert() {
    this._tone(880, 880, 0.08, 'sine', 0.15, 0);
    this._tone(1175, 1175, 0.1, 'sine', 0.15, 0.1);
  }

  cityHit() {
    this.explosion(true);
    this._tone(310, 180, 0.25, 'sawtooth', 0.28, 0.05);
    this._tone(240, 150, 0.25, 'sawtooth', 0.24, 0.22);
  }

  rearm() {
    this._tone(740, 980, 0.06, 'triangle', 0.14);
  }

  lockReady() {
    this._tone(1320, 1320, 0.045, 'square', 0.13, 0);
    this._tone(1760, 1760, 0.06, 'square', 0.13, 0.055);
  }

  pickup() {
    const notes = [523, 659, 784, 1046, 1318];
    for (let i = 0; i < notes.length; i++) {
      this._tone(notes[i], notes[i], 0.08, 'square', 0.16, i * 0.055);
    }
  }

  wingman() {
    if (!this.ctx || !this.sfxEnabled || this.ctx.state !== 'running') return;
    this._noiseBurst(0.35, 1400, 0.26, this.sfxGain);
    this._tone(523, 523, 0.09, 'sawtooth', 0.18, 0);
    this._tone(659, 659, 0.09, 'sawtooth', 0.18, 0.09);
    this._tone(784, 1046, 0.24, 'sawtooth', 0.22, 0.18);
  }

  waveClear() {
    const notes = [523, 659, 784, 1046, 784, 1046];
    const times = [0, 0.08, 0.16, 0.24, 0.36, 0.44];
    for (let i = 0; i < notes.length; i++) {
      this._tone(notes[i], notes[i], i === notes.length - 1 ? 0.28 : 0.08, 'square', 0.18, times[i]);
    }
  }

  gameOver() {
    this._tone(392, 370, 0.22, 'sawtooth', 0.22, 0);
    this._tone(349, 330, 0.22, 'sawtooth', 0.22, 0.22);
    this._tone(294, 196, 0.5, 'sawtooth', 0.24, 0.44);
  }
}
