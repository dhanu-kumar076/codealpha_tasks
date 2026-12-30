/**
 * Built-in curated playlist + Web Audio API procedural synth engine.
 * Gives the player real, pleasant, zero-dependency audio out of the box
 * with accurate duration, play/pause, seek, volume, mute, and analyser data.
 */
(function (global) {
  "use strict";

  const BUILTIN_TRACKS = [
    {
      id: "midnight-drift",
      title: "Midnight Drift",
      artist: "Nocturne Lab",
      duration: 64,
      bpm: 86,
      style: "lofi",
      symbol: "☾",
      accent1: "#ff7a59",
      accent2: "#ffb347",
      glow: "rgba(255, 122, 89, 0.36)",
      chords: [
        [220.0, 261.63, 329.63, 392.0], // Am7
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [261.63, 329.63, 392.0, 493.88], // Cmaj7
        [196.0, 246.94, 293.66, 392.0] // G6
      ],
      melody: [659.25, 0, 587.33, 523.25, 0, 659.25, 783.99, 0, 659.25, 523.25, 0, 440.0, 523.25, 0, 392.0, 0],
      bass: [110.0, 87.31, 130.81, 98.0],
      source: "synth"
    },
    {
      id: "neon-horizon",
      title: "Neon Horizon",
      artist: "Kairo Synth",
      duration: 72,
      bpm: 112,
      style: "synthwave",
      symbol: "◈",
      accent1: "#a855f7",
      accent2: "#ec4899",
      glow: "rgba(168, 85, 247, 0.38)",
      chords: [
        [146.83, 174.61, 220.0, 261.63], // Dm7
        [233.08, 293.66, 349.23, 440.0], // Bbmaj7
        [174.61, 220.0, 261.63, 349.23], // F
        [130.81, 196.0, 261.63, 329.63] // C
      ],
      melody: [587.33, 698.46, 880.0, 698.46, 587.33, 523.25, 659.25, 587.33, 466.16, 587.33, 698.46, 587.33, 523.25, 659.25, 783.99, 659.25],
      bass: [73.42, 116.54, 87.31, 65.41],
      source: "synth"
    },
    {
      id: "ocean-glass",
      title: "Ocean Glass",
      artist: "Marea Ambient",
      duration: 60,
      bpm: 72,
      style: "ambient",
      symbol: "≈",
      accent1: "#06b6d4",
      accent2: "#3b82f6",
      glow: "rgba(6, 182, 212, 0.35)",
      chords: [
        [164.81, 246.94, 329.63, 392.0], // Em
        [130.81, 196.0, 246.94, 329.63], // Cmaj7
        [196.0, 246.94, 293.66, 369.99], // Gmaj7
        [146.83, 220.0, 293.66, 369.99] // D
      ],
      melody: [659.25, 0, 0, 493.88, 587.33, 0, 659.25, 0, 739.99, 0, 0, 587.33, 493.88, 0, 0, 440.0],
      bass: [82.41, 65.41, 98.0, 73.42],
      source: "synth"
    },
    {
      id: "golden-hour",
      title: "Golden Hour",
      artist: "Solstice Trio",
      duration: 58,
      bpm: 96,
      style: "chill",
      symbol: "☼",
      accent1: "#f59e0b",
      accent2: "#10b981",
      glow: "rgba(245, 158, 11, 0.34)",
      chords: [
        [196.0, 246.94, 293.66, 369.99], // Gmaj7
        [164.81, 196.0, 246.94, 293.66], // Em7
        [220.0, 261.63, 329.63, 392.0], // Am7
        [146.83, 220.0, 261.63, 329.63] // D9
      ],
      melody: [783.99, 0, 739.99, 587.33, 659.25, 0, 493.88, 587.33, 523.25, 0, 659.25, 587.33, 493.88, 0, 440.0, 0],
      bass: [98.0, 82.41, 110.0, 73.42],
      source: "synth"
    },
    {
      id: "aurora-pulse",
      title: "Aurora Pulse",
      artist: "Vespera",
      duration: 68,
      bpm: 104,
      style: "electronic",
      symbol: "✦",
      accent1: "#14b8a6",
      accent2: "#6366f1",
      glow: "rgba(20, 184, 166, 0.35)",
      chords: [
        [220.0, 261.63, 329.63, 440.0], // Am
        [196.0, 246.94, 293.66, 392.0], // G
        [174.61, 220.0, 261.63, 349.23], // F
        [164.81, 207.65, 246.94, 329.63] // E
      ],
      melody: [440.0, 523.25, 659.25, 0, 783.99, 659.25, 587.33, 523.25, 440.0, 523.25, 698.46, 0, 659.25, 587.33, 493.88, 0],
      bass: [110.0, 98.0, 87.31, 82.41],
      source: "synth"
    }
  ];

  class SynthEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.analyser = null;
      this.sessionGain = null;
      this.track = null;
      this.isPlaying = false;
      this.volume = 0.75;
      this.muted = false;
      this.pausedAt = 0;
      this.startCtxTime = 0;
      this.schedulerTimer = null;
      this.nextStep = 0;
      this.nextStepTime = 0;
      this.endedFired = false;
      this.onEnded = null;
      this.noiseBuffer = null;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume;

        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 64;
        this.analyser.smoothingTimeConstant = 0.78;

        // Warm master lowpass filter
        this.masterFilter = this.ctx.createBiquadFilter();
        this.masterFilter.type = "lowpass";
        this.masterFilter.frequency.value = 4800;

        this.masterFilter.connect(this.masterGain);
        this.masterGain.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);

        this.noiseBuffer = this._createNoiseBuffer();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    _createNoiseBuffer() {
      const length = Math.floor(this.ctx.sampleRate * 0.12);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    _createSessionGain() {
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(1, this.ctx.currentTime + 0.04);
      g.connect(this.masterFilter);
      return g;
    }

    _fadeOutSession() {
      if (!this.sessionGain || !this.ctx) return;
      const old = this.sessionGain;
      this.sessionGain = null;
      const now = this.ctx.currentTime;
      try {
        old.gain.cancelScheduledValues(now);
        old.gain.setValueAtTime(Math.max(old.gain.value, 0.0001), now);
        old.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
        setTimeout(() => old.disconnect(), 90);
      } catch (_) {
        old.disconnect();
      }
    }

    load(track) {
      this.stopScheduler();
      this._fadeOutSession();
      this.track = track;
      this.pausedAt = 0;
      this.endedFired = false;
      this.isPlaying = false;
    }

    getCurrentTime() {
      if (!this.track) return 0;
      if (!this.isPlaying || !this.ctx) {
        return Math.min(this.pausedAt, this.track.duration);
      }
      return Math.min(Math.max(0, this.ctx.currentTime - this.startCtxTime), this.track.duration);
    }

    getDuration() {
      return this.track ? this.track.duration : 0;
    }

    setVolume(val) {
      this.volume = Math.max(0, Math.min(1, val));
      if (this.masterGain && this.ctx) {
        const target = this.muted ? 0 : this.volume;
        this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.masterGain && this.ctx) {
        const target = this.muted ? 0 : this.volume;
        this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
      }
    }

    play() {
      if (!this.track) return;
      this.ensureContext();
      if (this.isPlaying) return;

      if (this.pausedAt >= this.track.duration - 0.05) {
        this.pausedAt = 0;
      }

      this.endedFired = false;
      this.isPlaying = true;
      this.sessionGain = this._createSessionGain();

      const stepSec = 60 / this.track.bpm / 2; // 8th notes
      this.startCtxTime = this.ctx.currentTime - this.pausedAt;
      this.nextStep = Math.ceil(this.pausedAt / stepSec);
      this.nextStepTime = this.startCtxTime + this.nextStep * stepSec;

      this.schedulerTimer = setInterval(() => this._schedule(), 40);
      this._schedule();
    }

    pause() {
      if (!this.isPlaying) return;
      this.pausedAt = this.getCurrentTime();
      this.isPlaying = false;
      this.stopScheduler();
      this._fadeOutSession();
    }

    seek(seconds) {
      if (!this.track) return;
      const clamped = Math.max(0, Math.min(seconds, this.track.duration));
      this.pausedAt = clamped;
      this.endedFired = false;

      if (this.isPlaying && this.ctx) {
        this._fadeOutSession();
        this.sessionGain = this._createSessionGain();
        const stepSec = 60 / this.track.bpm / 2;
        this.startCtxTime = this.ctx.currentTime - clamped;
        this.nextStep = Math.ceil(clamped / stepSec);
        this.nextStepTime = this.startCtxTime + this.nextStep * stepSec;
      }
    }

    stopScheduler() {
      if (this.schedulerTimer) {
        clearInterval(this.schedulerTimer);
        this.schedulerTimer = null;
      }
    }

    getFrequencyData(targetArray) {
      if (!this.analyser || !this.isPlaying) {
        targetArray.fill(0);
        return false;
      }
      this.analyser.getByteFrequencyData(targetArray);
      return true;
    }

    _schedule() {
      if (!this.isPlaying || !this.track || !this.ctx || !this.sessionGain) return;

      const current = this.getCurrentTime();
      if (current >= this.track.duration && !this.endedFired) {
        this.endedFired = true;
        this.pause();
        this.pausedAt = this.track.duration;
        if (typeof this.onEnded === "function") {
          this.onEnded();
        }
        return;
      }

      const stepSec = 60 / this.track.bpm / 2; // 8th note
      const lookahead = 0.2;
      const trackEndCtxTime = this.startCtxTime + this.track.duration;

      while (this.nextStepTime < this.ctx.currentTime + lookahead && this.nextStepTime < trackEndCtxTime) {
        if (this.nextStepTime >= this.ctx.currentTime - 0.03) {
          this._triggerStep(this.nextStep, this.nextStepTime, stepSec);
        }
        this.nextStep++;
        this.nextStepTime = this.startCtxTime + this.nextStep * stepSec;
      }
    }

    _triggerStep(step, time, stepSec) {
      const t = this.track;
      const out = this.sessionGain;
      const barStep = step % 8; // 8 eighth notes per bar
      const chordIndex = Math.floor(step / 8) % t.chords.length;
      const chord = t.chords[chordIndex];
      const bassFreq = t.bass[chordIndex];

      // Gentle fade out in the last 3 seconds of the track
      const trackTime = time - this.startCtxTime;
      const fadeOut = trackTime > t.duration - 3 ? Math.max(0.05, (t.duration - trackTime) / 3) : 1;

      // Pad / Chord on downbeat of each bar
      if (barStep === 0) {
        this._playPad(out, chord, time, stepSec * 8, fadeOut);
      }

      // Bass note
      if (t.style === "synthwave") {
        // Driving 8th-note synthwave bass
        this._playBass(out, bassFreq, time, stepSec * 0.85, (barStep % 2 === 0 ? 0.22 : 0.14) * fadeOut, "sawtooth");
      } else if (barStep === 0 || barStep === 4) {
        this._playBass(out, bassFreq, time, stepSec * 3.4, 0.2 * fadeOut, "triangle");
      }

      // Melody note
      const melFreq = t.melody[step % t.melody.length];
      if (melFreq > 0) {
        const wave = t.style === "ambient" ? "sine" : t.style === "synthwave" ? "triangle" : "sine";
        const gainAmt = t.style === "ambient" ? 0.11 : 0.13;
        this._playLead(out, melFreq, time, stepSec * (t.style === "ambient" ? 2.6 : 1.5), gainAmt * fadeOut, wave);
      }

      // Soft percussion (except pure ambient)
      if (t.style !== "ambient") {
        if (barStep === 0 || (barStep === 4 && t.style !== "lofi") || (barStep === 5 && t.style === "lofi")) {
          this._playKick(out, time, (t.style === "synthwave" ? 0.26 : 0.18) * fadeOut);
        }
        if (barStep === 2 || barStep === 6) {
          this._playHat(out, time, 0.045 * fadeOut);
        }
      }
    }

    _playPad(out, chord, time, duration, fadeOut) {
      chord.forEach((freq) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();

        osc.type = this.track.style === "synthwave" ? "sawtooth" : "triangle";
        osc.frequency.setValueAtTime(freq, time);
        osc.detune.setValueAtTime((Math.random() - 0.5) * 6, time);

        filter.type = "lowpass";
        filter.frequency.setValueAtTime(this.track.style === "ambient" ? 720 : 980, time);

        const peak = 0.045 * fadeOut;
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.linearRampToValueAtTime(peak, time + Math.min(0.35, duration * 0.25));
        gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(out);

        osc.start(time);
        osc.stop(time + duration + 0.05);
      });
    }

    _playBass(out, freq, time, duration, peak, type) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, time);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(type === "sawtooth" ? 420 : 320, time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(peak, time + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);

      osc.start(time);
      osc.stop(time + duration + 0.03);
    }

    _playLead(out, freq, time, duration, peak, type) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(peak, time + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      osc.connect(gain);
      gain.connect(out);

      osc.start(time);
      osc.stop(time + duration + 0.04);
    }

    _playKick(out, time, peak) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(115, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);

      gain.gain.setValueAtTime(peak, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);

      osc.connect(gain);
      gain.connect(out);

      osc.start(time);
      osc.stop(time + 0.2);
    }

    _playHat(out, time, peak) {
      if (!this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.setValueAtTime(6500, time);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(peak, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(out);

      src.start(time);
      src.stop(time + 0.06);
    }
  }

  global.BUILTIN_TRACKS = BUILTIN_TRACKS;
  global.SynthEngine = SynthEngine;
})(window);
