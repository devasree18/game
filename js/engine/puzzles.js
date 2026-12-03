(function () {
  window.GhostTrain = window.GhostTrain || {};

  class PuzzleManager {
    constructor() {
      this.clockHour = 12;
      this.clockMinute = 0;
    }

    initClockUI(onSolved, onClose) {
      const prevH = document.getElementById('btn-hour-prev');
      const nextH = document.getElementById('btn-hour-next');
      const prevM = document.getElementById('btn-min-prev');
      const nextM = document.getElementById('btn-min-next');
      const submitBtn = document.getElementById('btn-clock-submit');
      const closeBtn = document.getElementById('btn-clock-close');

      prevH.onclick = () => {
        this.clockHour = this.clockHour === 1 ? 12 : this.clockHour - 1;
        window.GhostTrain.audio.playClockTick();
        this.drawClock();
      };
      nextH.onclick = () => {
        this.clockHour = this.clockHour === 12 ? 1 : this.clockHour + 1;
        window.GhostTrain.audio.playClockTick();
        this.drawClock();
      };
      prevM.onclick = () => {
        this.clockMinute = (this.clockMinute + 55) % 60;
        window.GhostTrain.audio.playClockTick();
        this.drawClock();
      };
      nextM.onclick = () => {
        this.clockMinute = (this.clockMinute + 5) % 60;
        window.GhostTrain.audio.playClockTick();
        this.drawClock();
      };
      submitBtn.onclick = () => {
        const fb = document.getElementById('clock-feedback');
        if (this.clockHour === 11 && this.clockMinute === 45) {
          fb.style.color = '#4ade80';
          fb.textContent = '11:45 — The gears lock! A hidden compartment clicks open.';
          window.GhostTrain.audio.playClockChime();
          setTimeout(() => onSolved(), 450);
        } else {
          fb.style.color = '#fca5a5';
          fb.textContent = 'Nothing happens. Check the mirrors in Normal and Haunted realities.';
          window.GhostTrain.audio.playDamage();
        }
      };
      closeBtn.onclick = () => onClose();
    }

    openClockPuzzle() {
      document.getElementById('clock-feedback').textContent = '';
      document.getElementById('screen-clock-puzzle').classList.remove('hidden');
      this.drawClock();
    }

    closeClockPuzzle() {
      document.getElementById('screen-clock-puzzle').classList.add('hidden');
    }

    drawClock() {
      const canvas = document.getElementById('clock-puzzle-canvas');
      const readout = document.getElementById('clock-readout');
      const minStr = String(this.clockMinute).padStart(2, '0');
      readout.textContent = `${this.clockHour} : ${minStr}`;

      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const r = 92;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Clock dial
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tick marks & numbers
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let n = 1; n <= 12; n++) {
        const ang = (n / 12) * Math.PI * 2 - Math.PI / 2;
        const tx = cx + Math.cos(ang) * (r - 18);
        const ty = cy + Math.sin(ang) * (r - 18);
        ctx.fillText(String(n), tx, ty);
      }

      // Hour hand
      const hAng = ((this.clockHour % 12) + this.clockMinute / 60) * (Math.PI / 6) - Math.PI / 2;
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(hAng) * 48, cy + Math.sin(hAng) * 48);
      ctx.stroke();

      // Minute hand
      const mAng = (this.clockMinute / 60) * Math.PI * 2 - Math.PI / 2;
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(mAng) * 72, cy + Math.sin(mAng) * 72);
      ctx.stroke();

      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    updateLoopPuzzle(state, callbacks) {
      const lp = state.loopPuzzle;
      if (!lp || state.loopBroken) return;

      const TILE = window.GhostTrain.TILE;
      const pCol = state.player.x / TILE;
      state.loopSigilsDone = state.loopSigilsDone || {};

      // Check seals in ANY order; once green, they stay permanently green!
      for (const sigil of lp.sigils) {
        if (state.loopSigilsDone[sigil.index]) continue;
        const sx = sigil.col * TILE;
        const sy = sigil.row * TILE;
        const dist = Math.hypot(state.player.x - sx, state.player.y - sy);
        if (dist < 46) {
          if (state.reality === sigil.requiredReality) {
            state.loopSigilsDone[sigil.index] = true;
            state.loopStep = Object.keys(state.loopSigilsDone).length;
            window.GhostTrain.audio.playPickup();
            if (state.loopStep >= lp.sigils.length) {
              state.loopBroken = true;
              window.GhostTrain.audio.playClockChime();
              callbacks.toast('The Endless Corridor shatters! Walk straight ahead to the Clock Parlor!');
              window.GhostTrain.vfx.triggerShake(7, 0.35);
            } else {
              const remaining = lp.sigils.find((s) => !state.loopSigilsDone[s.index]);
              callbacks.toast(`${sigil.label} lit! Now shift (Space) & step on ${remaining.label}!`);
            }
          } else if (state.loopToastCooldown <= 0) {
            state.loopToastCooldown = 1.6;
            const need = sigil.requiredReality.toUpperCase();
            callbacks.toast(`Press SPACE here to shift to ${need} reality for ${sigil.label}!`);
          }
        }
      }

      // Loop trap trigger if player reaches end of corridor without breaking loop
      if (pCol >= lp.triggerCol && !state.loopBroken) {
        state.player.x = lp.resetCol * TILE;
        window.GhostTrain.audio.playRealityShift(true);
        callbacks.flashReality();
        callbacks.toast('Corridor looped! Light both seals: SUN (Normal) & MOON (Haunted).');
      }
    }

    triggerWatchAbility(state, callbacks) {
      if (!state.levelConfig.hasPocketWatch) return;
      const mode = state.watchMode;
      const cost = mode === 'reverse' ? 40 : 35;

      if (state.watchCooldowns[mode] > 0) {
        callbacks.toast(`${mode.toUpperCase()} is recharging (${state.watchCooldowns[mode].toFixed(1)}s).`);
        return;
      }
      if (state.watchEnergy < cost) {
        callbacks.toast('Not enough Pocket Watch energy!');
        return;
      }

      state.watchEnergy -= cost;
      state.watchCooldowns[mode] = mode === 'reverse' ? 7.5 : 8.0;
      window.GhostTrain.audio.playTimePower(mode);

      if (mode === 'freeze') {
        state.timeFrozenTimer = 4.0;
        state.timeFrozen = true;
        callbacks.toast('FREEZE TIME: Pistons & electrical arcs halted for 4s!');
      } else if (mode === 'slow') {
        state.timeSlowedTimer = 5.0;
        state.timeSlowed = true;
        callbacks.toast('SLOW TIME: Phantom Conductor & hazards slowed!');
      } else if (mode === 'reverse') {
        if (state.rewindHistory.length > 0) {
          const snap = state.rewindHistory[0];
          state.player.x = snap.x;
          state.player.y = snap.y;
          state.player.hidden = false;
          state.player.hiddenSpot = null;
          state.player.health = Math.max(state.player.health, snap.health);
          state.rewindHistory = [];
        }
        // Also restore tripped emergency fuse on Station 2!
        let restoredFuse = false;
        for (const st of state.stations) {
          if (st.fuseTripped) {
            st.fuseTripped = false;
            restoredFuse = true;
          }
        }
        window.GhostTrain.vfx.triggerShake(6, 0.25);
        callbacks.toast(
          restoredFuse
            ? 'REVERSE TIME: Rewound & restored Station 2\'s blown fuse!'
            : 'REVERSE TIME: Rewound 3.5 seconds along your timeline!'
        );
      }
    }
  }

  window.GhostTrain.puzzles = new PuzzleManager();
})();
