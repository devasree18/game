(function () {
  window.GhostTrain = window.GhostTrain || {};

  class HorrorAudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.settings = {
        master: 0.8,
        music: 0.7,
        sfx: 0.85,
        muted: false
      };
      this.isAmbienceRunning = false;
      this.trainTimer = null;
      this.heartbeatTimer = null;
      this.spookyTimer = null;
      this.droneNodes = [];
      this.currentLevel = 1;
      this.tension = 0; // 0..1
      this.lastStepAt = 0;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
    }

    setSettings(partial) {
      this.settings = { ...this.settings, ...partial };
      this.applyVolumes();
    }

    applyVolumes() {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const m = this.settings.muted ? 0 : this.settings.master;
      this.masterGain.gain.setTargetAtTime(m, now, 0.04);
      this.musicGain.gain.setTargetAtTime(this.settings.music, now, 0.04);
      this.sfxGain.gain.setTargetAtTime(this.settings.sfx, now, 0.04);
    }

    startAmbience(levelNum) {
      this.init();
      if (!this.ctx) return;
      this.currentLevel = levelNum || 1;
      if (this.isAmbienceRunning) {
        this.updateDronePitch();
        return;
      }
      this.isAmbienceRunning = true;

      // Low ominous train drone
      const freqs = [48, 72.5, 96];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = idx === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.value = f;
        filter.type = 'lowpass';
        filter.frequency.value = idx === 0 ? 130 : 210;
        gain.gain.value = idx === 0 ? 0.07 : 0.035;
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicGain);
        osc.start();
        this.droneNodes.push({ osc, filter, gain, baseFreq: f });
      });

      this.updateDronePitch();

      // Rhythmic railway track clatter: ta-dum ... ta-dum
      const scheduleClack = () => {
        if (!this.isAmbienceRunning) return;
        const baseTempo = this.currentLevel === 4 ? 540 : this.currentLevel === 3 ? 650 : 780;
        if (this.ctx && this.ctx.state === 'running') {
          this.playTrackClack();
          if (Math.random() < 0.2 + this.tension * 0.35) {
            setTimeout(() => this.playTrackClack(0.7), 135);
          }
        }
        this.trainTimer = setTimeout(scheduleClack, baseTempo);
      };
      scheduleClack();

      // Dynamic Heartbeat when ghosts draw near
      const scheduleHeartbeat = () => {
        if (!this.isAmbienceRunning) return;
        if (this.ctx && this.ctx.state === 'running' && this.tension > 0.32) {
          this.playHeartbeat(this.tension);
        }
        const beatGap = Math.max(420, 1050 - this.tension * 580);
        this.heartbeatTimer = setTimeout(scheduleHeartbeat, beatGap);
      };
      scheduleHeartbeat();

      // Random chilling horror events: ghost moans, distant train whistles, cabin creaks
      const scheduleSpooky = () => {
        if (!this.isAmbienceRunning) return;
        if (this.ctx && this.ctx.state === 'running') {
          const r = Math.random();
          if (r < 0.45) this.playGhostMoan(0.5 + this.tension * 0.5);
          else if (r < 0.75) this.playCabinCreak();
          else this.playDistantWhistle();
        }
        const nextDelay = 5200 + Math.random() * 4800;
        this.spookyTimer = setTimeout(scheduleSpooky, nextDelay);
      };
      this.spookyTimer = setTimeout(scheduleSpooky, 2600);
    }

    stopAmbience() {
      this.isAmbienceRunning = false;
      if (this.trainTimer) {
        clearTimeout(this.trainTimer);
        this.trainTimer = null;
      }
      if (this.heartbeatTimer) {
        clearTimeout(this.heartbeatTimer);
        this.heartbeatTimer = null;
      }
      if (this.spookyTimer) {
        clearTimeout(this.spookyTimer);
        this.spookyTimer = null;
      }
      this.droneNodes.forEach(({ osc }) => {
        try { osc.stop(); } catch (_) {}
      });
      this.droneNodes = [];
    }

    setTension(val) {
      this.tension = Math.max(0, Math.min(1, val));
      if (!this.ctx || !this.droneNodes.length) return;
      const now = this.ctx.currentTime;
      this.droneNodes.forEach((node, i) => {
        const detune = this.tension * (i === 1 ? 18 : 6);
        node.osc.detune.setTargetAtTime(detune, now, 0.25);
        node.filter.frequency.setTargetAtTime(140 + this.tension * 320, now, 0.25);
        node.gain.gain.setTargetAtTime((i === 0 ? 0.065 : 0.035) + this.tension * 0.045, now, 0.25);
      });
    }

    updateDronePitch() {
      if (!this.ctx || !this.droneNodes.length) return;
      const mult = [1, 0.92, 1.04, 1.12][this.currentLevel - 1] || 1;
      const now = this.ctx.currentTime;
      this.droneNodes.forEach((n) => {
        n.osc.frequency.setTargetAtTime(n.baseFreq * mult, now, 0.4);
      });
    }

    playTrackClack(scale = 1) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(92 * scale, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.09);
      gain.gain.setValueAtTime(0.055 * scale, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.11);
    }

    playFootstep(loud = false) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = performance.now();
      const minGap = loud ? 200 : 320;
      if (now - this.lastStepAt < minGap) return;
      this.lastStepAt = now;

      const t = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 0.06;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = loud ? 560 : 320;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(loud ? 0.22 : 0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      noise.start(t);
    }

    playTone(freq, duration, type = 'sine', vol = 0.18, slideTo = null) {
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + duration);
      }
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + duration + 0.02);
    }

    playNoiseBurst(duration, freq = 900, vol = 0.16, filterType = 'bandpass') {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const size = Math.floor(this.ctx.sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, size, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < size; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / size);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = freq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.start(t);
    }

    playPickup() {
      this.playTone(520, 0.11, 'triangle', 0.16, 780);
      setTimeout(() => this.playTone(780, 0.14, 'sine', 0.14, 1040), 75);
    }

    playDecoy() {
      this.playTone(1320, 0.14, 'sine', 0.16, 880);
      setTimeout(() => this.playTone(1180, 0.12, 'triangle', 0.12, 620), 90);
    }

    playClatter() {
      this.playNoiseBurst(0.24, 1450, 0.25, 'highpass');
      this.playTone(210, 0.18, 'sawtooth', 0.14, 95);
    }

    playDoorCreak() {
      this.playTone(190, 0.36, 'sawtooth', 0.14, 115);
      setTimeout(() => this.playTone(145, 0.25, 'triangle', 0.12, 240), 120);
    }

    playRealityShift(toHaunted) {
      if (toHaunted) {
        this.playTone(440, 0.45, 'sawtooth', 0.15, 165);
        this.playTone(660, 0.45, 'sine', 0.12, 220);
      } else {
        this.playTone(180, 0.42, 'sine', 0.16, 520);
        this.playTone(270, 0.4, 'triangle', 0.12, 680);
      }
      this.playNoiseBurst(0.28, 1200, 0.12, 'bandpass');
    }

    playClockTick() {
      this.playTone(980, 0.04, 'square', 0.08, 600);
    }

    playClockChime() {
      [392, 493.88, 587.33, 784].forEach((f, idx) => {
        setTimeout(() => this.playTone(f, 0.55, 'triangle', 0.18), idx * 180);
      });
    }

    playFlashlightClick() {
      this.playTone(1500, 0.035, 'square', 0.1, 700);
    }

    playPanelPower() {
      this.playTone(140, 0.35, 'sawtooth', 0.14, 420);
      setTimeout(() => this.playTone(520, 0.25, 'sine', 0.14, 880), 160);
    }

    playWhisper() {
      this.playNoiseBurst(0.55, 1950, 0.18, 'bandpass');
      this.playTone(310, 0.55, 'sine', 0.11, 185);
      this.playTone(465, 0.48, 'triangle', 0.06, 290);
    }

    playGhostMoan(intensity = 0.7) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      const base = 240 + Math.random() * 90;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.linearRampToValueAtTime(base * 1.28, t + 0.45);
      osc.frequency.exponentialRampToValueAtTime(base * 0.68, t + 1.45);

      lfo.frequency.value = 5.5;
      lfoGain.gain.value = 14;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      const peak = 0.08 * intensity;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(peak, t + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.5);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      lfo.start(t);
      osc.stop(t + 1.55);
      lfo.stop(t + 1.55);
      this.playNoiseBurst(0.9, 950, 0.05 * intensity, 'bandpass');
    }

    playHeartbeat(intensity = 0.6) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const vol = 0.1 + intensity * 0.14;
      this.playTone(62, 0.11, 'sine', vol, 32);
      setTimeout(() => this.playTone(54, 0.13, 'sine', vol * 0.8, 28), 165);
    }

    playDistantWhistle() {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime;
      [311.13, 370.0, 466.16].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.linearRampToValueAtTime(freq * 0.96, t + 1.4);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(i === 0 ? 0.055 : 0.035, t + 0.25);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 1.45);
        osc.connect(gain);
        gain.connect(this.musicGain);
        osc.start(t);
        osc.stop(t + 1.5);
      });
    }

    playCabinCreak() {
      if (!this.ctx || this.ctx.state !== 'running') return;
      this.playTone(135, 0.65, 'sawtooth', 0.06, 88);
      this.playNoiseBurst(0.45, 620, 0.05, 'bandpass');
    }

    playHorrorStinger() {
      if (!this.ctx || this.ctx.state !== 'running') return;
      this.playTone(622.25, 0.55, 'sawtooth', 0.12, 587.33);
      this.playTone(440, 0.55, 'sawtooth', 0.11, 415.3);
      this.playNoiseBurst(0.32, 1600, 0.14, 'highpass');
    }

    playScreamerShriek() {
      this.playTone(920, 0.65, 'sawtooth', 0.26, 380);
      this.playTone(1340, 0.6, 'square', 0.14, 620);
      this.playNoiseBurst(0.55, 2200, 0.22, 'bandpass');
    }

    playShadowHiss() {
      this.playNoiseBurst(0.32, 2600, 0.16, 'highpass');
    }

    playTimePower(mode) {
      if (mode === 'freeze') {
        this.playTone(880, 0.5, 'sine', 0.18, 220);
        this.playTone(1320, 0.45, 'triangle', 0.12, 330);
      } else if (mode === 'reverse') {
        this.playTone(220, 0.45, 'triangle', 0.18, 880);
        setTimeout(() => this.playTone(330, 0.35, 'sine', 0.16, 990), 110);
      } else {
        this.playTone(420, 0.55, 'sine', 0.18, 130);
      }
    }

    playBossHorn() {
      this.playTone(110, 0.85, 'sawtooth', 0.2, 82);
      this.playTone(165, 0.85, 'sawtooth', 0.15, 123);
    }

    playDamage() {
      this.playTone(140, 0.22, 'sawtooth', 0.24, 55);
      this.playNoiseBurst(0.18, 500, 0.22, 'lowpass');
    }

    playLevelClear() {
      [293.66, 349.23, 440, 587.33].forEach((f, idx) => {
        setTimeout(() => this.playTone(f, 0.45, 'triangle', 0.16), idx * 140);
      });
    }

    playGameOver() {
      [220, 196, 164.81, 110].forEach((f, idx) => {
        setTimeout(() => this.playTone(f, 0.5, 'sawtooth', 0.16, f * 0.88), idx * 190);
      });
    }
  }

  window.GhostTrain.audio = new HorrorAudioEngine();
})();
