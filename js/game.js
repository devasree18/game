(function () {
  window.GhostTrain = window.GhostTrain || {};

  const SAVE_KEY = 'ghost_train_g0245_save_v1';

  class GhostTrainGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.mode = 'MENU'; // MENU, LEVELS, INTRO, PLAYING, PAUSED, PUZZLE, ENDING_CHOICE, GAMEOVER, COMPLETE, VICTORY
      this.prevOverlayReturn = 'MENU';
      this.currentLevelId = 1;
      this.state = null;

      this.keys = {};
      this.touchInput = { up: false, down: false, left: false, right: false, run: false };
      this.showTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

      this.saveData = this.loadSaveData();
      this.toastTimer = 0;
      this.lastFrameTime = performance.now();

      this.bindUI();
      this.bindInputs();
      this.syncSettingsUI();
      this.updateTouchVisibility();
      this.refreshMenuStats();
      this.showScreen('screen-menu');

      requestAnimationFrame((t) => this.loop(t));
    }

    defaultSave() {
      return {
        unlockedLevel: 1,
        completedLevels: [],
        evidenceIds: [],
        endingsUnlocked: [],
        playerCharacter: 'survivor',
        audio: { master: 0.8, music: 0.7, sfx: 0.85, muted: false },
        showTouch: this.showTouch
      };
    }

    loadSaveData() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return this.defaultSave();
        const parsed = JSON.parse(raw);
        const def = this.defaultSave();
        return {
          ...def,
          ...parsed,
          audio: { ...def.audio, ...(parsed.audio || {}) },
          completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
          evidenceIds: Array.isArray(parsed.evidenceIds) ? parsed.evidenceIds : [],
          endingsUnlocked: Array.isArray(parsed.endingsUnlocked) ? parsed.endingsUnlocked : []
        };
      } catch (_) {
        return this.defaultSave();
      }
    }

    persistSave() {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(this.saveData));
      } catch (_) {}
      this.refreshMenuStats();
    }

    refreshMenuStats() {
      const countEl = document.getElementById('menu-evidence-count');
      if (countEl) countEl.textContent = String(this.saveData.evidenceIds.length);
      this.syncCharacterButtons();
    }

    syncCharacterButtons() {
      const current = this.saveData.playerCharacter || 'survivor';
      document.querySelectorAll('.char-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.char === current);
      });
    }

    setPlayerCharacter(charId) {
      this.saveData.playerCharacter = charId;
      if (this.state && this.state.player) {
        this.state.player.character = charId;
      }
      this.syncCharacterButtons();
      this.persistSave();
    }

    syncSettingsUI() {
      const a = this.saveData.audio;
      window.GhostTrain.audio.setSettings(a);

      const m = document.getElementById('opt-master-vol');
      const mu = document.getElementById('opt-music-vol');
      const s = document.getElementById('opt-sfx-vol');
      const mute = document.getElementById('opt-mute');
      const touch = document.getElementById('opt-touch');

      if (m) {
        m.value = Math.round(a.master * 100);
        document.getElementById('opt-master-val').textContent = `${m.value}%`;
      }
      if (mu) {
        mu.value = Math.round(a.music * 100);
        document.getElementById('opt-music-val').textContent = `${mu.value}%`;
      }
      if (s) {
        s.value = Math.round(a.sfx * 100);
        document.getElementById('opt-sfx-val').textContent = `${s.value}%`;
      }
      if (mute) mute.checked = !!a.muted;
      if (touch) touch.checked = !!this.saveData.showTouch;
      this.showTouch = !!this.saveData.showTouch;
    }

    updateTouchVisibility() {
      const el = document.getElementById('touch-controls');
      if (!el) return;
      if (this.mode === 'PLAYING' && this.showTouch) {
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    }

    showScreen(id) {
      const screens = [
        'screen-menu',
        'screen-levels',
        'screen-intro',
        'screen-clock-puzzle',
        'screen-ending-choice',
        'screen-evidence',
        'screen-controls',
        'screen-pause',
        'screen-settings',
        'screen-gameover',
        'screen-complete',
        'screen-victory'
      ];
      screens.forEach((sid) => {
        const el = document.getElementById(sid);
        if (el) el.classList.toggle('hidden', sid !== id);
      });
      const hud = document.getElementById('hud');
      if (hud) hud.classList.toggle('hidden', this.mode !== 'PLAYING' && this.mode !== 'PUZZLE' && this.mode !== 'PAUSED');
      this.updateTouchVisibility();
    }

    bindUI() {
      const audio = window.GhostTrain.audio;

      document.getElementById('btn-start-game').onclick = () => {
        audio.init();
        const targetLvl = Math.min(4, Math.max(1, this.saveData.unlockedLevel));
        this.openLevelIntro(targetLvl);
      };

      document.getElementById('btn-level-select').onclick = () => {
        audio.init();
        this.renderLevelSelect();
        this.mode = 'LEVELS';
        this.showScreen('screen-levels');
      };

      document.getElementById('btn-levels-back').onclick = () => {
        this.mode = 'MENU';
        this.showScreen('screen-menu');
      };

      document.getElementById('btn-reset-progress').onclick = () => {
        this.saveData = this.defaultSave();
        this.persistSave();
        this.renderLevelSelect();
      };

      document.getElementById('btn-evidence-log').onclick = () => {
        this.renderEvidenceLog();
        this.showScreen('screen-evidence');
      };
      document.getElementById('btn-evidence-close').onclick = () => {
        this.showScreen('screen-menu');
      };

      document.getElementById('btn-controls-help').onclick = () => this.showScreen('screen-controls');
      document.getElementById('btn-controls-close').onclick = () => this.showScreen('screen-menu');

      document.getElementById('btn-menu-settings').onclick = () => {
        this.prevOverlayReturn = 'MENU';
        this.showScreen('screen-settings');
      };

      document.getElementById('btn-hud-audio').onclick = () => {
        if (this.mode === 'PLAYING') {
          this.mode = 'PAUSED';
          this.prevOverlayReturn = 'PAUSED';
          this.showScreen('screen-settings');
        }
      };

      document.getElementById('btn-pause-settings').onclick = () => {
        this.prevOverlayReturn = 'PAUSED';
        this.showScreen('screen-settings');
      };

      document.getElementById('btn-settings-close').onclick = () => {
        this.persistSave();
        if (this.prevOverlayReturn === 'PAUSED') {
          this.showScreen('screen-pause');
        } else {
          this.showScreen('screen-menu');
        }
      };

      // Audio Sliders
      const bindSlider = (id, valId, key) => {
        const el = document.getElementById(id);
        el.oninput = () => {
          const v = Number(el.value);
          document.getElementById(valId).textContent = `${v}%`;
          this.saveData.audio[key] = v / 100;
          audio.setSettings(this.saveData.audio);
        };
      };
      bindSlider('opt-master-vol', 'opt-master-val', 'master');
      bindSlider('opt-music-vol', 'opt-music-val', 'music');
      bindSlider('opt-sfx-vol', 'opt-sfx-val', 'sfx');

      document.getElementById('opt-mute').onchange = (e) => {
        this.saveData.audio.muted = e.target.checked;
        audio.setSettings(this.saveData.audio);
      };
      document.getElementById('opt-touch').onchange = (e) => {
        this.showTouch = e.target.checked;
        this.saveData.showTouch = this.showTouch;
        this.updateTouchVisibility();
      };

      // Intro screen
      document.getElementById('btn-begin-level').onclick = () => {
        this.startLevel(this.currentLevelId);
      };
      document.getElementById('btn-intro-menu').onclick = () => {
        audio.stopAmbience();
        this.mode = 'MENU';
        this.showScreen('screen-menu');
      };

      // HUD Buttons
      document.getElementById('btn-hud-pause').onclick = () => this.togglePause();
      document.getElementById('btn-hud-restart').onclick = () => this.restartCurrentLevel();
      document.getElementById('btn-hud-touch').onclick = () => {
        this.showTouch = !this.showTouch;
        this.saveData.showTouch = this.showTouch;
        this.syncSettingsUI();
        this.updateTouchVisibility();
      };

      // Pause Screen
      document.getElementById('btn-resume').onclick = () => this.togglePause();
      document.getElementById('btn-pause-restart').onclick = () => this.restartCurrentLevel();
      document.getElementById('btn-pause-menu').onclick = () => this.quitToMenu();

      // Game Over
      document.getElementById('btn-retry-level').onclick = () => this.restartCurrentLevel();
      document.getElementById('btn-gameover-menu').onclick = () => this.quitToMenu();

      // Complete
      document.getElementById('btn-next-level').onclick = () => {
        const nextId = this.currentLevelId + 1;
        if (nextId <= 4) {
          this.openLevelIntro(nextId);
        }
      };
      document.getElementById('btn-complete-menu').onclick = () => this.quitToMenu();

      // Victory
      document.getElementById('btn-victory-levels').onclick = () => {
        this.renderLevelSelect();
        this.mode = 'LEVELS';
        this.showScreen('screen-levels');
      };
      document.getElementById('btn-victory-menu').onclick = () => this.quitToMenu();

      // Pocket Watch HUD Mode Buttons
      document.querySelectorAll('.watch-mode-btn').forEach((btn) => {
        btn.onclick = () => {
          if (!this.state || !this.state.levelConfig.hasPocketWatch) return;
          this.setWatchMode(btn.dataset.mode);
        };
      });

      // Ending Choice Modal
      document.getElementById('btn-choose-secret').onclick = () => this.finishGame('secret');
      document.getElementById('btn-choose-good').onclick = () => this.finishGame('good');

      // Clock Puzzle callbacks
      window.GhostTrain.puzzles.initClockUI(
        () => {
          window.GhostTrain.puzzles.closeClockPuzzle();
          this.mode = 'PLAYING';
          this.showScreen(null);
          if (this.state && this.state.clockPuzzle && !this.state.clockPuzzle.solved) {
            this.state.clockPuzzle.solved = true;
            this.state.items.push({
              id: 'train_key_l2',
              type: 'key',
              label: 'Hidden Train Key',
              col: this.state.clockPuzzle.rewardKeyCol,
              row: this.state.clockPuzzle.rewardKeyRow,
              collected: false
            });
            this.toast('The Clock unlocks its secret compartment! Collect the Hidden Train Key!');
          }
        },
        () => {
          window.GhostTrain.puzzles.closeClockPuzzle();
          this.mode = 'PLAYING';
          this.showScreen(null);
        }
      );

      // Mobile Touch D-pad & Actions
      document.querySelectorAll('.dpad-btn').forEach((btn) => {
        const dir = btn.dataset.dir;
        const setDir = (val) => {
          this.touchInput[dir] = val;
          btn.classList.toggle('pressed', val);
        };
        btn.addEventListener('pointerdown', (e) => { e.preventDefault(); setDir(true); });
        btn.addEventListener('pointerup', () => setDir(false));
        btn.addEventListener('pointerleave', () => setDir(false));
        btn.addEventListener('pointercancel', () => setDir(false));
      });

      const runBtn = document.getElementById('touch-run');
      runBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.touchInput.run = !this.touchInput.run;
        runBtn.classList.toggle('active', this.touchInput.run);
      });
      document.getElementById('touch-interact').onclick = () => this.handleInteractPress();
      document.getElementById('touch-flashlight').onclick = () => this.toggleFlashlight();
      document.getElementById('touch-special').onclick = () => this.handleSpecialAction();

      // Character Selector Buttons (Menu + Intro)
      document.querySelectorAll('.char-btn').forEach((btn) => {
        btn.onclick = () => {
          window.GhostTrain.audio.init();
          window.GhostTrain.audio.playPickup();
          this.setPlayerCharacter(btn.dataset.char);
        };
      });
    }

    bindInputs() {
      window.addEventListener('keydown', (e) => {
        const code = e.code;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
          e.preventDefault();
        }
        this.keys[code] = true;

        if (e.repeat) return;

        if (code === 'KeyP') {
          if (this.mode === 'PLAYING' || this.mode === 'PAUSED') this.togglePause();
        } else if (code === 'KeyR') {
          if (this.mode === 'PLAYING' || this.mode === 'PAUSED' || this.mode === 'GAMEOVER') {
            this.restartCurrentLevel();
          }
        } else if (this.mode === 'PLAYING') {
          if (code === 'KeyE') this.handleInteractPress();
          else if (code === 'KeyF') this.toggleFlashlight();
          else if (code === 'Space') this.handleSpecialAction();
          else if (code === 'Digit1') this.setWatchMode('freeze');
          else if (code === 'Digit2') this.setWatchMode('reverse');
          else if (code === 'Digit3') this.setWatchMode('slow');
          else if (code === 'KeyQ') this.cycleWatchMode();
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
      });
    }

    renderLevelSelect() {
      const grid = document.getElementById('level-select-grid');
      grid.innerHTML = '';
      const cfgs = window.GhostTrain.LEVEL_CONFIGS;

      for (let id = 1; id <= 4; id++) {
        const cfg = cfgs[id];
        const unlocked = id <= this.saveData.unlockedLevel;
        const completed = this.saveData.completedLevels.includes(id);
        const hasEvidence = this.saveData.evidenceIds.includes(id);

        const card = document.createElement('div');
        card.className = `level-card ${unlocked ? '' : 'locked'}`;
        card.innerHTML = `
          <div>
            <div class="level-card-top">
              <span>${cfg.chapterTag}</span>
              <span>${completed ? '✓ SURVIVED' : unlocked ? 'UNLOCKED' : '🔒 LOCKED'}</span>
            </div>
            <h3>${cfg.name}</h3>
            <p>${cfg.theme}</p>
          </div>
          <div class="level-card-meta">
            <span>Evidence: ${hasEvidence ? '★ Collected' : '☆ Hidden'}</span>
            <button class="${unlocked ? 'primary-btn' : 'secondary-btn'}" ${unlocked ? '' : 'disabled'}>
              ${unlocked ? 'PLAY' : 'LOCKED'}
            </button>
          </div>
        `;
        if (unlocked) {
          card.querySelector('button').onclick = () => this.openLevelIntro(id);
        }
        grid.appendChild(card);
      }
    }

    renderEvidenceLog() {
      const list = document.getElementById('evidence-list');
      list.innerHTML = '';
      for (const ev of window.GhostTrain.EVIDENCE_DATA) {
        const found = this.saveData.evidenceIds.includes(ev.id);
        const div = document.createElement('div');
        div.className = `evidence-card ${found ? 'found' : ''}`;
        div.innerHTML = `
          <h4>Chapter ${ev.level}: ${found ? ev.title : ev.lockedTitle}</h4>
          <p>${found ? ev.summary : ev.hint}</p>
        `;
        list.appendChild(div);
      }
    }

    openLevelIntro(levelId) {
      this.currentLevelId = levelId;
      const cfg = window.GhostTrain.LEVEL_CONFIGS[levelId];
      this.mode = 'INTRO';

      document.getElementById('intro-meta').textContent = cfg.chapterTag;
      document.getElementById('intro-title').textContent = cfg.name;
      document.getElementById('intro-story').textContent = cfg.storyIntro;
      document.getElementById('intro-mechanic').textContent = cfg.mechanicBriefing;
      document.getElementById('intro-objective-text').textContent = cfg.objectiveText;

      const ctrlBox = document.getElementById('intro-controls-list');
      ctrlBox.innerHTML = '';
      cfg.controls.forEach((txt) => {
        const span = document.createElement('span');
        span.className = 'ctrl-chip';
        span.textContent = txt;
        ctrlBox.appendChild(span);
      });

      this.showScreen('screen-intro');
    }

    startLevel(levelId) {
      const cfg = window.GhostTrain.LEVEL_CONFIGS[levelId];
      const TILE = window.GhostTrain.TILE;
      this.currentLevelId = levelId;

      this.state = {
        levelConfig: cfg,
        cols: cfg.cols,
        rows: cfg.rows,
        map: cfg.map.slice(),
        elapsed: 0,
        reality: 'normal', // 'normal' | 'haunted'
        hasHandMirror: levelId !== 2, // Level 2 requires finding Cracked Hand Mirror first
        mirrorShiftCooldown: 0,
        decoyCooldown: 0,
        vaultUnlocked: false,
        exitUnlocked: false,
        ticketsCollected: 0,
        hasKey: false,
        panelsPowered: 0,
        stationsDone: 0,
        bossPhase: 1,
        loopBroken: !cfg.loopPuzzle,
        loopStep: 0,
        loopToastCooldown: 0,
        blindTimer: 0,
        // Pocket Watch (Level 4)
        watchMode: 'freeze',
        watchEnergy: 100,
        watchCooldowns: { freeze: 0, reverse: 0, slow: 0 },
        timeFrozen: false,
        timeFrozenTimer: 0,
        timeSlowed: false,
        timeSlowedTimer: 0,
        rewindHistory: [],
        rewindRecordTimer: 0,
        // Active interact channeling
        activeTask: null,
        interactProgress: 0,
        // Evidence count including current save
        totalEvidenceCount: this.saveData.evidenceIds.length,
        player: {
          x: cfg.playerSpawn.col * TILE,
          y: cfg.playerSpawn.row * TILE,
          vx: 0,
          vy: 0,
          angle: 0,
          character: this.saveData.playerCharacter || 'survivor',
          health: 100,
          maxHealth: 100,
          battery: 100,
          flashlightOn: !!cfg.hasFlashlight,
          hidden: false,
          hiddenSpot: null,
          idleTime: 0,
          stepNoiseTimer: 0,
          invulnTimer: 0
        },
        items: (cfg.items || []).map((i) => ({ ...i, collected: false })),
        hidingSpots: (cfg.hidingSpots || []).map((h) => ({ ...h })),
        noiseTraps: (cfg.noiseTraps || []).map((t) => ({ ...t, cooldown: 0 })),
        mirrors: (cfg.mirrors || []).map((m) => ({ ...m })),
        clockPuzzle: cfg.clockPuzzle ? { ...cfg.clockPuzzle, solved: false } : null,
        loopPuzzle: cfg.loopPuzzle ? { ...cfg.loopPuzzle } : null,
        panels: (cfg.panels || []).map((p) => ({ ...p, powered: false })),
        stations: (cfg.stations || []).map((s) => ({ ...s, activated: false, fuseTripped: false })),
        secretAltar: cfg.secretAltar ? { ...cfg.secretAltar } : null,
        hazards: (cfg.hazards || []).map((h) => ({
          ...h,
          baseX: h.col * TILE,
          baseY: h.row * TILE,
          x: h.col * TILE,
          y: h.row * TILE,
          timer: h.phase || 0,
          active: true
        })),
        enemies: window.GhostTrain.enemies.createEnemyInstances(cfg),
        soundWaves: [],
        bossBeams: [],
        projectiles: []
      };

      window.GhostTrain.vfx.initLevel(cfg);
      window.GhostTrain.audio.startAmbience(levelId);
      this.clearTransientOverlays();

      this.mode = 'PLAYING';
      this.showScreen(null);
      this.syncHUD();
      this.toast(`Chapter ${levelId}: ${cfg.name}`);
    }

    restartCurrentLevel() {
      this.startLevel(this.currentLevelId);
    }

    togglePause() {
      if (this.mode === 'PLAYING') {
        this.mode = 'PAUSED';
        document.getElementById('pause-level-label').textContent =
          `Level ${this.currentLevelId}: ${this.state.levelConfig.name}`;
        this.showScreen('screen-pause');
      } else if (this.mode === 'PAUSED') {
        this.mode = 'PLAYING';
        this.showScreen(null);
      }
    }

    clearTransientOverlays() {
      document.getElementById('screamer-blind-overlay').classList.add('hidden');
      document.getElementById('reality-flash-overlay').classList.add('hidden');
      document.getElementById('time-tint-overlay').classList.add('hidden');
      document.getElementById('hud-toast').classList.add('hidden');
    }

    quitToMenu() {
      window.GhostTrain.audio.stopAmbience();
      this.clearTransientOverlays();
      this.mode = 'MENU';
      this.showScreen('screen-menu');
    }

    toast(msg, duration = 3.2) {
      const el = document.getElementById('hud-toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.remove('hidden');
      this.toastTimer = duration;
    }

    flashReality() {
      const el = document.getElementById('reality-flash-overlay');
      el.classList.remove('hidden');
      setTimeout(() => el.classList.add('hidden'), 180);
    }

    emitSound(x, y, maxRadius, loud = false, isDecoy = false) {
      if (!this.state) return;
      this.state.soundWaves.push({
        x,
        y,
        currentRadius: 8,
        maxRadius,
        loud,
        isDecoy,
        alpha: 0.9,
        heardBy: {}
      });
    }

    toggleFlashlight() {
      if (!this.state || !this.state.levelConfig.hasFlashlight) return;
      const p = this.state.player;
      if (!p.flashlightOn && p.battery <= 0) {
        this.toast('Flashlight battery is depleted! Find a Battery Cell!');
        return;
      }
      p.flashlightOn = !p.flashlightOn;
      window.GhostTrain.audio.playFlashlightClick();
    }

    setWatchMode(mode) {
      if (!this.state || !this.state.levelConfig.hasPocketWatch) return;
      this.state.watchMode = mode;
      document.querySelectorAll('.watch-mode-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.mode === mode);
      });
    }

    cycleWatchMode() {
      const order = ['freeze', 'reverse', 'slow'];
      const idx = order.indexOf(this.state.watchMode);
      this.setWatchMode(order[(idx + 1) % order.length]);
    }

    handleSpecialAction() {
      if (!this.state) return;
      const lvl = this.state.levelConfig.id;
      const p = this.state.player;

      if (lvl === 1) {
        if (this.state.decoyCooldown > 0) {
          this.toast(`Decoy recharging (${this.state.decoyCooldown.toFixed(1)}s)...`);
          return;
        }
        this.state.decoyCooldown = 5.5;
        const tx = p.x + Math.cos(p.angle) * 145;
        const ty = p.y + Math.sin(p.angle) * 145;
        const col = Math.floor(tx / window.GhostTrain.TILE);
        const row = Math.floor(ty / window.GhostTrain.TILE);
        const safe = !window.GhostTrain.collision.isTileSolid(this.state, col, row);
        this.emitSound(safe ? tx : p.x, safe ? ty : p.y, 440, true, true);
        window.GhostTrain.audio.playDecoy();
        this.toast('Tossed brass decoy chime!');
      } else if (lvl === 2) {
        this.triggerRealityShift();
      } else if (lvl === 4) {
        window.GhostTrain.puzzles.triggerWatchAbility(this.state, {
          toast: (m) => this.toast(m)
        });
      }
    }

    triggerRealityShift() {
      const s = this.state;
      if (!s.hasHandMirror) {
        this.toast('Find the Cracked Hand Mirror in the foyer first!');
        return;
      }
      if (s.mirrorShiftCooldown > 0) return;

      const targetReality = s.reality === 'normal' ? 'haunted' : 'normal';
      // Prevent shifting directly inside a solid wall of the target reality
      if (window.GhostTrain.collision.circleIntersectsSolid(s, s.player.x, s.player.y, 12, { reality: targetReality })) {
        this.toast('Blocked in the other reality! Step onto open floor before shifting.');
        return;
      }

      s.reality = targetReality;
      s.mirrorShiftCooldown = 0.85;
      window.GhostTrain.audio.playRealityShift(targetReality === 'haunted');
      this.flashReality();
      this.toast(targetReality === 'haunted' ? 'Shifted to HAUNTED REALITY' : 'Shifted to NORMAL REALITY');
    }

    findNearestInteractable() {
      const s = this.state;
      const TILE = window.GhostTrain.TILE;
      const p = s.player;

      // 1. Uncollected Items
      for (const item of s.items) {
        if (item.collected) continue;
        if (Math.hypot(p.x - item.col * TILE, p.y - item.row * TILE) < 42) {
          return { kind: 'item', data: item, prompt: `[E] Pick up ${item.label}` };
        }
      }

      // 2. Hiding Spots
      if (p.hidden) {
        return { kind: 'unhide', prompt: '[E] Step out of hiding' };
      }
      for (const h of s.hidingSpots) {
        if (Math.hypot(p.x - h.col * TILE, p.y - h.row * TILE) < 42) {
          return { kind: 'hide', data: h, prompt: `[E] Hide in ${h.label}` };
        }
      }

      // 3. Mirrors (Level 2)
      for (const m of s.mirrors) {
        if (Math.hypot(p.x - m.col * TILE, p.y - m.row * TILE) < 48) {
          return { kind: 'mirror', data: m, prompt: '[E] Inspect Haunted Mirror' };
        }
      }

      // 4. Grandfather Clock (Level 2)
      if (s.clockPuzzle && !s.clockPuzzle.solved) {
        if (Math.hypot(p.x - s.clockPuzzle.col * TILE, p.y - s.clockPuzzle.row * TILE) < 52) {
          return { kind: 'clock', prompt: '[E] Examine Grandfather Clock' };
        }
      }

      // 5. Electrical Panels (Level 3)
      for (const pan of s.panels) {
        if (!pan.powered && Math.hypot(p.x - pan.col * TILE, p.y - pan.row * TILE) < 48) {
          return { kind: 'panel', data: pan, prompt: `[E] Restore ${pan.label}` };
        }
      }

      // 6. Control Stations (Level 4)
      for (const st of s.stations) {
        if (!st.activated && Math.hypot(p.x - st.col * TILE, p.y - st.row * TILE) < 52) {
          if (st.number > s.bossPhase) {
            return { kind: 'locked_station', data: st, prompt: `Activate Station ${st.number - 1} first!` };
          }
          if (st.fuseTripped) {
            return { kind: 'station_fuse', data: st, prompt: '[E] Manually repair blown fuse (or use 2: REVERSE TIME!)' };
          }
          return { kind: 'station', data: st, prompt: `[E] Activate ${st.label}` };
        }
      }

      // 7. Secret Altar (Level 4)
      if (s.secretAltar && s.stationsDone >= 3) {
        if (Math.hypot(p.x - s.secretAltar.col * TILE, p.y - s.secretAltar.row * TILE) < 52) {
          if (s.totalEvidenceCount >= 4) {
            return { kind: 'secret_altar', prompt: '[E] Activate Soul Release Altar (Secret Truth)' };
          }
          return {
            kind: 'secret_altar_locked',
            prompt: `Soul Release Altar requires all 4 Evidence Docs (${s.totalEvidenceCount}/4)`
          };
        }
      }

      // 8. Exit Door
      const ed = s.levelConfig.exitDoor;
      if (ed && Math.hypot(p.x - (ed.col + 0.5) * TILE, p.y - (ed.row + 0.5) * TILE) < 56) {
        if (s.exitUnlocked) {
          return { kind: 'exit', prompt: '[E] Escape Carriage!' };
        }
        return { kind: 'exit_locked', prompt: 'Exit Door Locked — Complete the level objective!' };
      }

      return null;
    }

    handleInteractPress() {
      if (!this.state) return;
      const target = this.findNearestInteractable();
      if (!target) return;
      const s = this.state;
      const p = s.player;
      const audio = window.GhostTrain.audio;

      if (target.kind === 'item') {
        const it = target.data;
        it.collected = true;
        audio.playPickup();

        if (it.type === 'ticket') {
          s.ticketsCollected++;
          this.toast(`Collected ${it.label} (${s.ticketsCollected}/3)`);
          if (s.ticketsCollected >= 3) {
            s.exitUnlocked = true;
            this.toast('All 3 Ticket Fragments found! Unlock the front Exit Door!');
          }
        } else if (it.type === 'evidence') {
          if (!this.saveData.evidenceIds.includes(it.evidenceId)) {
            this.saveData.evidenceIds.push(it.evidenceId);
            this.persistSave();
          }
          s.totalEvidenceCount = this.saveData.evidenceIds.length;
          this.toast(`SECRET EVIDENCE FOUND (${s.totalEvidenceCount}/4): ${it.label}`);
        } else if (it.type === 'hand_mirror') {
          s.hasHandMirror = true;
          this.toast('Acquired Cracked Hand Mirror! Press SPACE to Reality Shift!');
        } else if (it.type === 'key') {
          s.hasKey = true;
          s.exitUnlocked = true;
          this.toast(`Acquired ${it.label}! Head to the Exit Door!`);
        } else if (it.type === 'battery') {
          p.battery = Math.min(100, p.battery + 45);
          this.toast('Battery +45%');
        } else if (it.type === 'medkit') {
          p.health = Math.min(p.maxHealth, p.health + 40);
          this.toast('First-Aid Kit applied (+40 Health)');
        }
      } else if (target.kind === 'hide') {
        p.hidden = true;
        p.hiddenSpot = target.data;
        p.x = target.data.col * window.GhostTrain.TILE;
        p.y = target.data.row * window.GhostTrain.TILE;
        this.toast(`Hidden inside ${target.data.label}. Enemies cannot spot you here.`);
      } else if (target.kind === 'unhide') {
        p.hidden = false;
        p.hiddenSpot = null;
      } else if (target.kind === 'mirror') {
        const m = target.data;
        const msg = s.reality === 'haunted' ? m.hauntedText : m.normalText;
        this.toast(msg, 5.2);
        audio.playWhisper();
      } else if (target.kind === 'clock') {
        this.mode = 'PUZZLE';
        window.GhostTrain.puzzles.openClockPuzzle();
      } else if (target.kind === 'panel' || target.kind === 'station' || target.kind === 'station_fuse') {
        if (!s.activeTask || s.activeTask.id !== target.data.id) {
          s.activeTask = {
            kind: target.kind,
            id: target.data.id,
            data: target.data,
            duration: target.kind === 'station_fuse' ? 1.8 : 1.0
          };
          s.interactProgress = 0.05;
        } else {
          // Repeated taps accelerate task
          s.interactProgress = Math.min(1, s.interactProgress + 0.28);
        }
      } else if (target.kind === 'secret_altar') {
        this.mode = 'ENDING_CHOICE';
        this.showScreen('screen-ending-choice');
      } else if (target.kind === 'exit') {
        audio.playDoorCreak();
        if (s.levelConfig.id < 4) {
          this.completeLevel();
        } else {
          if (s.totalEvidenceCount >= 4) {
            this.mode = 'ENDING_CHOICE';
            this.showScreen('screen-ending-choice');
          } else {
            this.finishGame('good');
          }
        }
      } else if (target.prompt) {
        this.toast(target.prompt);
      }
    }

    completeActiveTask() {
      const s = this.state;
      const task = s.activeTask;
      s.activeTask = null;
      s.interactProgress = 0;
      if (!task) return;

      const audio = window.GhostTrain.audio;
      if (task.kind === 'panel') {
        task.data.powered = true;
        s.panelsPowered++;
        audio.playPanelPower();
        this.emitSound(
          task.data.col * window.GhostTrain.TILE,
          task.data.row * window.GhostTrain.TILE,
          420,
          true
        );
        if (s.panelsPowered >= 3) {
          s.vaultUnlocked = true;
          this.toast('ALL 3 PANELS POWERED! Security Vault unlocked (Top-Right)!');
        } else {
          this.toast(`Panel Powered (${s.panelsPowered}/3)`);
        }
      } else if (task.kind === 'station_fuse') {
        task.data.fuseTripped = false;
        audio.playPanelPower();
        this.toast('Emergency Fuse manually repaired! Now activate Station 2.');
      } else if (task.kind === 'station') {
        task.data.activated = true;
        s.stationsDone++;
        audio.playPanelPower();
        window.GhostTrain.vfx.triggerShake(8, 0.35);

        if (s.stationsDone === 1) {
          s.bossPhase = 2;
          // Phase 2 trips Station 2's fuse, encouraging Reverse Time or manual repair
          const st2 = s.stations.find((st) => st.number === 2);
          if (st2) st2.fuseTripped = true;
          audio.playBossHorn();
          this.toast('BOSS PHASE 2 — HUNT! Station 2 Fuse tripped (use REVERSE TIME or repair!).', 4.5);
        } else if (s.stationsDone === 2) {
          s.bossPhase = 3;
          audio.playBossHorn();
          this.toast('BOSS PHASE 3 — FINAL ESCAPE! Activate Station 3!', 4.2);
        } else if (s.stationsDone >= 3) {
          s.exitUnlocked = true;
          audio.playClockChime();
          this.toast(
            s.totalEvidenceCount >= 4
              ? 'ALL STATIONS ACTIVE! Reach the Escape Hatch OR the Soul Release Altar!'
              : 'ALL STATIONS ACTIVE! Sprint to the front Escape Hatch!',
            5
          );
        }
      }
    }

    damagePlayer(amount, reason) {
      const s = this.state;
      const p = s.player;
      if (p.invulnTimer > 0 || this.mode !== 'PLAYING') return;

      p.health = Math.max(0, p.health - amount);
      p.invulnTimer = 1.05;
      p.hidden = false;
      p.hiddenSpot = null;
      s.activeTask = null;
      s.interactProgress = 0;

      window.GhostTrain.audio.playDamage();
      window.GhostTrain.vfx.triggerShake(12, 0.35);

      if (p.health <= 0) {
        this.triggerGameOver(reason);
      }
    }

    triggerScreamerEffect(ex, ey) {
      this.state.blindTimer = 2.6;
      this.emitSound(ex, ey, 680, true);
      window.GhostTrain.vfx.triggerShake(11, 0.45);
      this.toast('THE SCREAMER SHRIEKED! Vision disrupted & nearby ghosts alerted!');
    }

    triggerGameOver(reason) {
      this.mode = 'GAMEOVER';
      window.GhostTrain.audio.stopAmbience();
      window.GhostTrain.audio.playGameOver();
      this.clearTransientOverlays();
      document.getElementById('gameover-reason').textContent = reason;
      this.showScreen('screen-gameover');
    }

    completeLevel() {
      const id = this.currentLevelId;
      const cfg = window.GhostTrain.LEVEL_CONFIGS[id];
      this.mode = 'COMPLETE';
      window.GhostTrain.audio.stopAmbience();
      window.GhostTrain.audio.playLevelClear();
      this.clearTransientOverlays();

      if (!this.saveData.completedLevels.includes(id)) {
        this.saveData.completedLevels.push(id);
      }
      if (id < 4 && this.saveData.unlockedLevel < id + 1) {
        this.saveData.unlockedLevel = id + 1;
      }
      this.persistSave();

      document.getElementById('complete-meta').textContent = `CHAPTER ${id} COMPLETE`;
      document.getElementById('complete-title').textContent = cfg.name;
      document.getElementById('complete-quote').textContent = `"${cfg.completionQuote}"`;
      document.getElementById('complete-summary').textContent = cfg.completionSummary;

      const hasEv = this.saveData.evidenceIds.includes(id);
      document.getElementById('complete-evidence-badge').textContent = hasEv
        ? `★ Secret Evidence #${id} Collected (${this.saveData.evidenceIds.length}/4 Total)`
        : `☆ Secret Evidence #${id} was missed in this carriage (${this.saveData.evidenceIds.length}/4 Total)`;

      this.showScreen('screen-complete');
    }

    finishGame(endingType) {
      this.mode = 'VICTORY';
      window.GhostTrain.audio.stopAmbience();
      window.GhostTrain.audio.playClockChime();
      this.clearTransientOverlays();

      if (!this.saveData.completedLevels.includes(4)) {
        this.saveData.completedLevels.push(4);
      }
      if (!this.saveData.endingsUnlocked.includes(endingType)) {
        this.saveData.endingsUnlocked.push(endingType);
      }
      this.persistSave();

      const isSecret = endingType === 'secret';
      document.getElementById('victory-ending-type').textContent = isSecret
        ? 'SECRET ENDING • THE CURSE BROKEN'
        : 'GOOD ENDING • EMERGENCY DEPARTURE';
      document.getElementById('victory-title').textContent = isSecret
        ? 'SOULS FREED FROM THE RAILS'
        : 'ESCAPED INTO THE DAWN';
      document.getElementById('victory-epilogue').textContent = isSecret
        ? 'Raising the Shattered Watch Shard against the Soul Release Altar, you unite the 1924 Manifest and the Stationmaster\'s Telegram. The Phantom Conductor lowers his lantern in quiet recognition as forty-eight spectral passengers step peacefully into morning light — yet far down the empty fog, a distant whistle still echoes.'
        : 'You slam down the Emergency Railway Brake. Steel screams against iron rails as the Ghost Train grinds to a halt outside a mist-choked platform. You leap clear into the cold dawn — knowing the Phantom Conductor still waits inside the smoke.';

      document.getElementById('victory-stats').innerHTML = `
        <span>Chapters Survived: ${this.saveData.completedLevels.length}/4</span>
        <span>•</span>
        <span>Evidence Uncovered: ${this.saveData.evidenceIds.length}/4</span>
        <span>•</span>
        <span>Endings Found: ${this.saveData.endingsUnlocked.length}/2</span>
      `;

      this.showScreen('screen-victory');
    }

    loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;

      if (this.mode === 'PLAYING' && this.state) {
        this.update(dt);
        window.GhostTrain.vfx.render(this.ctx, this.canvas, this.state);
        this.syncHUD();
      } else if ((this.mode === 'PAUSED' || this.mode === 'PUZZLE' || this.mode === 'ENDING_CHOICE') && this.state) {
        window.GhostTrain.vfx.render(this.ctx, this.canvas, this.state);
      }

      requestAnimationFrame((t) => this.loop(t));
    }

    update(dt) {
      const s = this.state;
      const p = s.player;
      const TILE = window.GhostTrain.TILE;
      const col = window.GhostTrain.collision;

      s.elapsed += dt;
      if (s.mirrorShiftCooldown > 0) s.mirrorShiftCooldown = Math.max(0, s.mirrorShiftCooldown - dt);
      if (s.decoyCooldown > 0) s.decoyCooldown = Math.max(0, s.decoyCooldown - dt);
      if (s.loopToastCooldown > 0) s.loopToastCooldown = Math.max(0, s.loopToastCooldown - dt);
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);

      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) document.getElementById('hud-toast').classList.add('hidden');
      }

      if (s.blindTimer > 0) {
        s.blindTimer = Math.max(0, s.blindTimer - dt);
        document.getElementById('screamer-blind-overlay').classList.toggle('hidden', s.blindTimer <= 0);
      }

      // Pocket Watch timers & energy
      if (s.levelConfig.hasPocketWatch) {
        s.watchEnergy = Math.min(100, s.watchEnergy + dt * 7.5);
        ['freeze', 'reverse', 'slow'].forEach((m) => {
          if (s.watchCooldowns[m] > 0) s.watchCooldowns[m] = Math.max(0, s.watchCooldowns[m] - dt);
        });
        if (s.timeFrozenTimer > 0) {
          s.timeFrozenTimer -= dt;
          if (s.timeFrozenTimer <= 0) s.timeFrozen = false;
        }
        if (s.timeSlowedTimer > 0) {
          s.timeSlowedTimer -= dt;
          if (s.timeSlowedTimer <= 0) s.timeSlowed = false;
        }
        const tint = document.getElementById('time-tint-overlay');
        tint.className = s.timeFrozen ? 'mode-freeze' : s.timeSlowed ? 'mode-slow' : 'hidden';

        s.rewindRecordTimer += dt;
        if (s.rewindRecordTimer >= 0.25) {
          s.rewindRecordTimer = 0;
          s.rewindHistory.push({ x: p.x, y: p.y, health: p.health });
          if (s.rewindHistory.length > 14) s.rewindHistory.shift();
        }
      }

      // Flashlight battery drain
      if (s.levelConfig.hasFlashlight && p.flashlightOn) {
        p.battery = Math.max(0, p.battery - dt * 2.1);
        if (p.battery <= 0) {
          p.flashlightOn = false;
          window.GhostTrain.audio.playFlashlightClick();
          this.toast('FLASHLIGHT BATTERY EMPTY! Beware The Shadow!');
        }
      }

      // Player Movement
      let ix = 0;
      let iy = 0;
      if (this.keys['KeyW'] || this.keys['ArrowUp'] || this.touchInput.up) iy -= 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown'] || this.touchInput.down) iy += 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft'] || this.touchInput.left) ix -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight'] || this.touchInput.right) ix += 1;

      const moving = ix !== 0 || iy !== 0;
      if (moving && p.hidden) {
        p.hidden = false;
        p.hiddenSpot = null;
      }

      const running = moving && (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.touchInput.run);
      const speed = running ? 210 : 132;

      if (moving) {
        const len = Math.hypot(ix, iy);
        const nx = ix / len;
        const ny = iy / len;
        p.vx = nx * speed;
        p.vy = ny * speed;
        p.angle = Math.atan2(ny, nx);
        col.moveCircleWithCollision(s, p, p.vx * dt, p.vy * dt, 12);
        p.idleTime = 0;

        window.GhostTrain.audio.playFootstep(running);

        p.stepNoiseTimer -= dt;
        if (p.stepNoiseTimer <= 0) {
          p.stepNoiseTimer = running ? 0.26 : 0.48;
          this.emitSound(p.x, p.y, running ? 305 : 115, running);
        }
      } else {
        p.vx = 0;
        p.vy = 0;
        p.idleTime += dt;
      }

      // Active panel/station channeling
      if (s.activeTask) {
        const tx = s.activeTask.data.col * TILE;
        const ty = s.activeTask.data.row * TILE;
        if (Math.hypot(p.x - tx, p.y - ty) > 58) {
          s.activeTask = null;
          s.interactProgress = 0;
        } else {
          s.interactProgress += dt / s.activeTask.duration;
          if (s.interactProgress >= 1) {
            this.completeActiveTask();
          }
        }
      }

      // Noise Traps (Level 1)
      for (const nt of s.noiseTraps) {
        if (nt.cooldown > 0) nt.cooldown = Math.max(0, nt.cooldown - dt);
        if (nt.cooldown <= 0 && moving && Math.hypot(p.x - nt.col * TILE, p.y - nt.row * TILE) < 24) {
          nt.cooldown = 3.0;
          this.emitSound(nt.col * TILE, nt.row * TILE, nt.radius, true);
          window.GhostTrain.audio.playClatter();
          this.toast(`Stepped on ${nt.label}! Loud noise emitted!`);
        }
      }

      // Level 2 Endless Corridor Loop Check
      if (s.loopPuzzle) {
        window.GhostTrain.puzzles.updateLoopPuzzle(s, {
          toast: (m) => this.toast(m, 3.8),
          flashReality: () => this.flashReality()
        });
      }

      // Update Sound Waves
      for (let i = s.soundWaves.length - 1; i >= 0; i--) {
        const w = s.soundWaves[i];
        w.currentRadius += dt * 360;
        w.alpha = Math.max(0, 1 - w.currentRadius / w.maxRadius);
        if (w.currentRadius >= w.maxRadius) s.soundWaves.splice(i, 1);
      }

      // Update Moving Machinery / Hazards
      const hazScale = s.timeFrozen ? 0 : s.timeSlowed ? 0.35 : 1;
      for (const h of s.hazards) {
        h.timer += dt * hazScale;
        if (h.type === 'piston') {
          const off = Math.sin(h.timer * h.speed) * h.range * TILE;
          h.x = h.baseX + (h.axis === 'x' ? off : 0);
          h.y = h.baseY + (h.axis === 'y' ? off : 0);
          if (!p.hidden && Math.hypot(p.x - h.x, p.y - h.y) < 26) {
            this.damagePlayer(28, `Crushed by ${h.label}!`);
          }
        } else if (h.type === 'spark') {
          const cycle = h.timer % h.period;
          h.active = cycle < h.activeDuration;
          if (h.active && !p.hidden && Math.hypot(p.x - h.x, p.y - h.y) < 26) {
            this.damagePlayer(24, `Electrocuted by ${h.label}!`);
          }
        }
      }

      // Boss Beams & Projectiles (Level 4)
      const projScale = s.timeFrozen ? 0 : s.timeSlowed ? 0.35 : 1;
      for (let i = s.bossBeams.length - 1; i >= 0; i--) {
        const b = s.bossBeams[i];
        if (!b.firing) {
          b.telegraph -= dt * projScale;
          if (b.telegraph <= 0) b.firing = true;
        } else {
          b.fireTimer -= dt;
          if (!b.hitDealt) {
            const distSeg = this.pointToSegmentDist(p.x, p.y, b.x1, b.y1, b.x2, b.y2);
            if (distSeg < 18) {
              b.hitDealt = true;
              this.damagePlayer(28, 'Struck by the Phantom Conductor\'s spectral rail beam!');
            }
          }
          if (b.fireTimer <= 0) s.bossBeams.splice(i, 1);
        }
      }

      for (let i = s.projectiles.length - 1; i >= 0; i--) {
        const pr = s.projectiles[i];
        pr.life -= dt;
        pr.x += pr.vx * dt * projScale;
        pr.y += pr.vy * dt * projScale;
        if (Math.hypot(p.x - pr.x, p.y - pr.y) < pr.radius + 12) {
          s.projectiles.splice(i, 1);
          this.damagePlayer(22, 'Hit by spectral coal fire!');
          continue;
        }
        const tc = Math.floor(pr.x / TILE);
        const tr = Math.floor(pr.y / TILE);
        if (pr.life <= 0 || col.isTileSolid(s, tc, tr)) {
          s.projectiles.splice(i, 1);
        }
      }

      // Update Enemies
      window.GhostTrain.enemies.updateEnemies(s, dt, {
        damagePlayer: (amt, reason) => this.damagePlayer(amt, reason),
        triggerScreamerEffect: (ex, ey) => this.triggerScreamerEffect(ex, ey),
        toast: (m) => this.toast(m)
      });

      window.GhostTrain.vfx.update(dt, s);
    }

    pointToSegmentDist(px, py, x1, y1, x2, y2) {
      const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
      if (l2 === 0) return Math.hypot(px - x1, py - y1);
      let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
      t = Math.max(0, Math.min(1, t));
      return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
    }

    syncHUD() {
      const s = this.state;
      const cfg = s.levelConfig;
      const p = s.player;

      document.getElementById('hud-chapter-tag').textContent = cfg.chapterTag;
      document.getElementById('hud-level-name').textContent = cfg.name;

      // Dynamic Objective Text
      let obj = '';
      if (cfg.id === 1) {
        obj = s.exitUnlocked
          ? 'All Ticket Fragments found! Reach the front Exit Door [E]'
          : `Find Ticket Fragments (${s.ticketsCollected}/3) • Avoid making loud sounds`;
      } else if (cfg.id === 2) {
        if (!s.hasHandMirror) obj = 'Pick up the Cracked Hand Mirror in the foyer [E]';
        else if (!s.loopBroken) obj = 'Light both Endless Hall seals: SUN (Normal) & MOON (Haunted via Space)';
        else if (!s.hasKey) obj = 'Check Mirrors & set the Grandfather Clock to unlock the Hidden Train Key';
        else obj = 'Train Key acquired! Unlock the Exit Door [E]';
      } else if (cfg.id === 3) {
        if (s.panelsPowered < 3) obj = `Power Electrical Panels (${s.panelsPowered}/3) • Keep moving & guard battery`;
        else if (!s.hasKey) obj = 'Security Vault open (Top-Right)! Collect the Emergency Access Key';
        else obj = 'Emergency Key acquired! Reach the Forward Bulkhead [E]';
      } else if (cfg.id === 4) {
        if (s.stationsDone < 3) obj = `Activate Control Stations (${s.stationsDone}/3) • Use Pocket Watch [Space]`;
        else obj = s.totalEvidenceCount >= 4
          ? 'Reach the Escape Hatch OR the Soul Release Altar (4/4 Evidence!)'
          : 'Escape through the front Locomotive Hatch [E]!';
      }
      document.getElementById('hud-objective').textContent = obj;

      // Health & Battery & Special Bars
      document.getElementById('hud-health-bar').style.width = `${(p.health / p.maxHealth) * 100}%`;
      document.getElementById('hud-health-val').textContent = String(Math.ceil(p.health));

      const batRow = document.getElementById('hud-battery-row');
      batRow.classList.toggle('hidden', !cfg.hasFlashlight);
      if (cfg.hasFlashlight) {
        document.getElementById('hud-battery-bar').style.width = `${p.battery}%`;
        document.getElementById('hud-battery-val').textContent = `${Math.ceil(p.battery)}%`;
      }

      const specRow = document.getElementById('hud-special-row');
      const specLabel = document.getElementById('hud-special-label');
      const specBar = document.getElementById('hud-special-bar');
      const specVal = document.getElementById('hud-special-val');
      if (cfg.id === 1) {
        specRow.classList.remove('hidden');
        specLabel.textContent = 'DECOY';
        const pct = s.decoyCooldown <= 0 ? 100 : ((5.5 - s.decoyCooldown) / 5.5) * 100;
        specBar.style.width = `${pct}%`;
        specVal.textContent = s.decoyCooldown <= 0 ? 'READY' : `${s.decoyCooldown.toFixed(1)}s`;
      } else if (cfg.id === 2) {
        specRow.classList.remove('hidden');
        specLabel.textContent = 'MIRROR';
        specBar.style.width = s.hasHandMirror ? '100%' : '0%';
        specVal.textContent = s.hasHandMirror ? s.reality.toUpperCase() : 'LOCKED';
      } else if (cfg.id === 4) {
        specRow.classList.remove('hidden');
        specLabel.textContent = 'WATCH';
        specBar.style.width = `${s.watchEnergy}%`;
        specVal.textContent = `${Math.floor(s.watchEnergy)}%`;
      } else {
        specRow.classList.add('hidden');
      }

      // State Pills
      const pills = [];
      if (p.hidden) pills.push('<span class="state-pill hiding">HIDDEN</span>');
      if (cfg.id === 2) {
        pills.push(
          s.reality === 'haunted'
            ? '<span class="state-pill reality-haunted">HAUNTED REALITY</span>'
            : '<span class="state-pill reality-normal">NORMAL REALITY</span>'
        );
      }
      if (cfg.hasFlashlight) {
        pills.push(`<span class="state-pill">${p.flashlightOn ? 'LIGHT ON' : 'LIGHT OFF'}</span>`);
      }
      if (s.timeFrozen) pills.push('<span class="state-pill reality-haunted">TIME FROZEN</span>');
      if (s.timeSlowed) pills.push('<span class="state-pill reality-normal">TIME SLOWED</span>');
      pills.push(`<span class="state-pill">DOC ${s.totalEvidenceCount}/4</span>`);
      document.getElementById('hud-state-pills').innerHTML = pills.join('');

      // Level 4 Watch & Boss Bars
      document.getElementById('watch-bar').classList.toggle('hidden', !cfg.hasPocketWatch);
      document.getElementById('boss-bar').classList.toggle('hidden', cfg.id !== 4);
      if (cfg.id === 4) {
        const phases = ['PHASE 1 — OBSERVATION', 'PHASE 2 — HUNT', 'PHASE 3 — FINAL ESCAPE'];
        document.getElementById('boss-phase-label').textContent = phases[s.bossPhase - 1] || phases[2];
        document.getElementById('boss-progress-bar').style.width = `${((3 - s.stationsDone) / 3) * 100}%`;
      }

      // Contextual Interact Prompt
      const near = this.findNearestInteractable();
      const promptEl = document.getElementById('hud-prompt');
      if (near) {
        promptEl.textContent = near.prompt;
        promptEl.classList.remove('hidden');
      } else {
        promptEl.classList.add('hidden');
      }

      // Bottom Controls Strip
      document.getElementById('hud-controls-strip').textContent = cfg.controls.join('   •   ');
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.GhostTrain.instance = new GhostTrainGame();
  });
})();
