// Broadsheet Soundtrack Engine
// 3 genuinely distinct soundtracks mastered for crisp audibility on both phone & laptop speakers,
// with iOS Safari Media Playback unlock (plays cleanly even if phone ringer switch is on silent!).

(function (global) {
  const MOODS = {
    sunrise: {
      name: 'Sunrise Calm',
      subtitle: 'Early morning pads & soft harp',
      stepMs: 460
    },
    groovy: {
      name: 'Funky Groove',
      subtitle: 'Bouncy bassline & chill beat',
      stepMs: 142
    },
    jazz: {
      name: 'Midnight Jazz',
      subtitle: 'Walking bass, smoky keys & brushes',
      stepMs: 230
    }
  };

  // Tiny 0.1s silent WAV used to activate iOS Media Playback channel on user gesture
  const SILENT_WAV_DATA_URI =
    'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

  class SoundtrackEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.mixBus = null;
      this.reverbSend = null;
      this.noiseBuffer = null;
      this.iosUnlockAudio = null;

      this.isPlaying = false;
      this.mood = 'sunrise';
      this.volume = 0.5;
      this.step = 0;
      this.timer = null;
    }

    // MUST be called synchronously inside a tap/click handler for iOS Safari
    unlockSync() {
      try {
        if (navigator.audioSession && 'type' in navigator.audioSession) {
          navigator.audioSession.type = 'playback';
        }
      } catch (_) {}

      try {
        if (!this.iosUnlockAudio) {
          const a = document.createElement('audio');
          a.setAttribute('playsinline', '');
          a.setAttribute('webkit-playsinline', '');
          a.src = SILENT_WAV_DATA_URI;
          a.volume = 0.01;
          this.iosUnlockAudio = a;
        }
        const p = this.iosUnlockAudio.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (_) {}

      this.initContext();
      if (this.ctx && this.ctx.state === 'suspended') {
        try {
          this.ctx.resume();
        } catch (_) {}
      }

      // Play a 1-sample silent buffer synchronously to wake WebKit WebAudio immediately
      if (this.ctx) {
        try {
          const b = this.ctx.createBuffer(1, 1, 22050);
          const s = this.ctx.createBufferSource();
          s.buffer = b;
          s.connect(this.ctx.destination);
          s.start(0);
        } catch (_) {}
      }
    }

    initContext() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Soft dynamics compressor so phone speakers sound full, clear & never clip
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.01;
      comp.release.value = 0.2;

      const master = ctx.createGain();
      master.gain.value = 0.0001;

      comp.connect(master);
      master.connect(ctx.destination);

      this.mixBus = comp;
      this.masterGain = master;

      // Warm room echo
      const delay = ctx.createDelay(1.0);
      delay.delayTime.value = 0.28;
      const fb = ctx.createGain();
      fb.gain.value = 0.26;
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.value = 1600;

      const send = ctx.createGain();
      send.gain.value = 0.28;
      send.connect(delay);
      delay.connect(lpf);
      lpf.connect(fb);
      fb.connect(delay);
      lpf.connect(comp);
      this.reverbSend = send;

      // Reusable noise buffer for drums & jazz brushes
      const len = Math.floor(ctx.sampleRate * 0.35);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }

    // Properly audible master curve (50% = comfortable cozy level, 100% = full)
    effectiveGain() {
      const v = Math.max(0.05, Math.min(1, Number(this.volume) || 0.5));
      return v * 0.95;
    }

    // --- SYNTHESIS PRIMITIVES (Phone-Speaker-Friendly Harmonics) ---

    playPadChord(freqs, durSec, gainLevel = 0.30) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      freqs.forEach((f, i) => {
        const start = now + i * 0.035;
        const osc = ctx.createOscillator();
        const filt = ctx.createBiquadFilter();
        const g = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, start);
        osc.detune.setValueAtTime((i % 2 ? 1 : -1) * 4, start);

        filt.type = 'lowpass';
        filt.frequency.value = 1400;

        const peak = gainLevel / Math.sqrt(freqs.length);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(peak, start + 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, start + durSec);

        osc.connect(filt);
        filt.connect(g);
        g.connect(this.mixBus);
        g.connect(this.reverbSend);

        osc.start(start);
        osc.stop(start + durSec + 0.1);
      });
    }

    playHarpNote(freq, gainLevel = 0.24) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const over = ctx.createOscillator();
      const g = ctx.createGain();
      const og = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      over.type = 'sine';
      over.frequency.setValueAtTime(freq * 2, now);
      og.gain.value = 0.22;

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainLevel, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.7);

      osc.connect(g);
      over.connect(og);
      og.connect(g);
      g.connect(this.mixBus);
      g.connect(this.reverbSend);

      osc.start(now);
      over.start(now);
      osc.stop(now + 1.8);
      over.stop(now + 1.8);
    }

    playFunkBass(freq, durSec = 0.24, gainLevel = 0.42) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const upper = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();

      // Add 2nd harmonic so bass punches clearly even on small phone speakers!
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 2, now); // octave up punch for mobile clarity
      upper.type = 'triangle';
      upper.frequency.setValueAtTime(freq, now);

      filt.type = 'lowpass';
      filt.Q.value = 3.0;
      filt.frequency.setValueAtTime(1350, now);
      filt.frequency.exponentialRampToValueAtTime(320, now + durSec);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainLevel, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + durSec);

      const upperGain = ctx.createGain();
      upperGain.gain.value = 0.65;

      osc.connect(filt);
      upper.connect(upperGain);
      upperGain.connect(filt);
      filt.connect(g);
      g.connect(this.mixBus);

      osc.start(now);
      upper.start(now);
      osc.stop(now + durSec + 0.05);
      upper.stop(now + durSec + 0.05);
    }

    playRhodesStab(freqs, durSec = 0.36, gainLevel = 0.32) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      freqs.forEach((f, idx) => {
        const start = now + idx * 0.012;
        const osc = ctx.createOscillator();
        const filt = ctx.createBiquadFilter();
        const g = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, start);

        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(2400, start);
        filt.frequency.exponentialRampToValueAtTime(850, start + durSec);

        const peak = gainLevel / Math.sqrt(freqs.length);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(peak, start + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, start + durSec);

        osc.connect(filt);
        filt.connect(g);
        g.connect(this.mixBus);
        g.connect(this.reverbSend);

        osc.start(start);
        osc.stop(start + durSec + 0.06);
      });
    }

    playKick(gainLevel = 0.52) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(155, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.11);

      g.gain.setValueAtTime(gainLevel, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

      osc.connect(g);
      g.connect(this.mixBus);

      osc.start(now);
      osc.stop(now + 0.18);
    }

    playRim(gainLevel = 0.28) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1750;
      bp.Q.value = 1.8;

      const g = ctx.createGain();
      g.gain.setValueAtTime(gainLevel, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.mixBus);

      src.start(now);
      src.stop(now + 0.09);
    }

    playHat(gainLevel = 0.14, open = false) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6000;

      const dur = open ? 0.12 : 0.04;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainLevel, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(hp);
      hp.connect(g);
      g.connect(this.mixBus);

      src.start(now);
      src.stop(now + dur + 0.02);
    }

    playUprightBass(freq, durSec = 0.58, gainLevel = 0.42) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const woody = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      // Warm 2nd harmonic so walking jazz bass sings clearly on phone speakers
      woody.type = 'triangle';
      woody.frequency.setValueAtTime(freq * 2, now);

      const woodyGain = ctx.createGain();
      woodyGain.gain.value = 0.55;

      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(720, now);
      filt.frequency.exponentialRampToValueAtTime(260, now + durSec);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainLevel, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + durSec);

      osc.connect(filt);
      woody.connect(woodyGain);
      woodyGain.connect(filt);
      filt.connect(g);
      g.connect(this.mixBus);

      osc.start(now);
      woody.start(now);
      osc.stop(now + durSec + 0.05);
      woody.stop(now + durSec + 0.05);
    }

    playBrush(gainLevel = 0.14, longSweep = false) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = longSweep ? 3400 : 5200;
      bp.Q.value = 1.0;

      const dur = longSweep ? 0.25 : 0.09;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainLevel, now + (longSweep ? 0.04 : 0.01));
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.mixBus);
      g.connect(this.reverbSend);

      src.start(now);
      src.stop(now + dur + 0.03);
    }

    // --- 3 DISTINCT TRACK SEQUENCERS ---

    stepSunrise(s) {
      const bar = Math.floor(s / 8) % 4;
      const pos = s % 8;

      const chords = [
        [261.63, 329.63, 392.00, 493.88],
        [174.61, 220.00, 261.63, 329.63],
        [220.00, 261.63, 329.63, 392.00],
        [196.00, 246.94, 293.66, 392.00]
      ];
      const arps = [
        [523.25, 659.25, 783.99, 987.77, 783.99, 659.25],
        [440.00, 523.25, 659.25, 880.00, 659.25, 523.25],
        [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25],
        [493.88, 587.33, 783.99, 987.77, 783.99, 587.33]
      ];

      if (pos === 0) this.playPadChord(chords[bar], 4.0, 0.34);
      if (pos === 1 || pos === 3 || pos === 5 || pos === 6) {
        const seq = arps[bar];
        const note = seq[(pos + bar) % seq.length];
        this.playHarpNote(note, pos === 3 ? 0.28 : 0.20);
      }
    }

    stepGroovy(s) {
      const bar = Math.floor(s / 16) % 4;
      const p = s % 16;

      if (p === 0 || p === 6 || p === 10) this.playKick(p === 0 ? 0.55 : 0.40);
      if (p === 4 || p === 12) this.playRim(0.30);
      if (p % 2 === 0) this.playHat(p % 4 === 2 ? 0.16 : 0.09, p === 14);

      const bassBars = [
        { 0: 73.42, 3: 73.42, 6: 87.31, 8: 110.00, 10: 146.83, 14: 130.81 },
        { 0: 98.00, 3: 98.00, 6: 110.00, 8: 123.47, 10: 146.83, 14: 123.47 },
        { 0: 65.41, 3: 65.41, 6: 82.41, 8: 98.00, 10: 130.81, 14: 110.00 },
        { 0: 55.00, 3: 55.00, 6: 65.41, 8: 73.42, 10: 82.41, 14: 98.00 }
      ];
      const bassNote = bassBars[bar][p];
      if (bassNote) this.playFunkBass(bassNote, p === 10 ? 0.30 : 0.20, 0.44);

      const stabs = [
        [293.66, 349.23, 440.00, 523.25],
        [293.66, 349.23, 440.00, 493.88],
        [261.63, 329.63, 392.00, 493.88],
        [261.63, 329.63, 392.00, 440.00]
      ];
      if (p === 2 || p === 7 || p === 11) {
        this.playRhodesStab(stabs[bar], p === 7 ? 0.44 : 0.24, 0.34);
      }
    }

    stepJazz(s) {
      const bar = Math.floor(s / 12) % 4;
      const p = s % 12;

      const walk = [
        [98.00, 116.54, 146.83, 138.59],
        [130.81, 116.54, 98.00, 82.41],
        [87.31, 110.00, 130.81, 123.47],
        [146.83, 130.81, 116.54, 103.83]
      ];
      if (p % 3 === 0) {
        this.playUprightBass(walk[bar][p / 3], 0.60, 0.44);
      }

      if (p === 0 || p === 6) this.playBrush(0.13, true);
      if (p === 3 || p === 9) this.playBrush(0.16, false);
      if (p === 5 || p === 11) this.playBrush(0.10, false);

      const voicings = [
        [233.08, 293.66, 349.23, 440.00],
        [233.08, 293.66, 329.63, 440.00],
        [220.00, 261.63, 329.63, 392.00],
        [207.65, 261.63, 311.13, 392.00]
      ];
      if (p === 0 || p === 5) {
        this.playRhodesStab(voicings[bar], p === 0 ? 1.15 : 0.72, 0.32);
      }

      const solos = [
        { 2: 587.33, 8: 523.25, 11: 466.16 },
        { 2: 440.00, 7: 493.88, 10: 523.25 },
        { 3: 659.25, 8: 587.33, 11: 523.25 },
        { 2: 466.16, 6: 440.00, 9: 392.00 }
      ];
      if (solos[bar][p] && (Math.floor(s / 48) % 2 === 0 || p === 2)) {
        this.playHarpNote(solos[bar][p], 0.22);
      }
    }

    tick() {
      if (!this.isPlaying || !this.ctx) return;
      if (this.ctx.state === 'suspended') {
        try { this.ctx.resume(); } catch (_) {}
      }
      const preset = MOODS[this.mood] || MOODS.sunrise;

      if (this.mood === 'groovy') this.stepGroovy(this.step);
      else if (this.mood === 'jazz') this.stepJazz(this.step);
      else this.stepSunrise(this.step);

      this.step += 1;
      this.timer = setTimeout(() => this.tick(), preset.stepMs);
    }

    start() {
      this.unlockSync();
      if (!this.ctx) return false;

      if (this.isPlaying) return true;
      this.isPlaying = true;
      this.step = 0;

      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.01, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(this.effectiveGain(), now + 0.25);
      this.tick();
      return true;
    }

    stop() {
      this.isPlaying = false;
      clearTimeout(this.timer);
      this.timer = null;

      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.14);
      }
    }

    setMood(moodKey) {
      if (!MOODS[moodKey]) return;
      this.mood = moodKey;
      if (this.isPlaying) {
        clearTimeout(this.timer);
        this.step = 0;
        this.tick();
      }
    }

    setVolume(vol) {
      this.volume = Math.max(0.05, Math.min(1, Number(vol) || 0.5));
      if (this.ctx && this.masterGain && this.isPlaying) {
        this.masterGain.gain.setTargetAtTime(this.effectiveGain(), this.ctx.currentTime, 0.06);
      }
    }
  }

  global.BroadsheetAudio = {
    MOODS,
    engine: new SoundtrackEngine()
  };
})(window);
