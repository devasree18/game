(function () {
  window.GhostTrain = window.GhostTrain || {};

  class VFXRenderer {
    constructor() {
      this.lightCanvas = document.createElement('canvas');
      this.lightCtx = this.lightCanvas.getContext('2d');
      this.mapCacheCanvas = document.createElement('canvas');
      this.mapCacheCtx = this.mapCacheCanvas.getContext('2d');
      this.mapCacheKey = '';
      this.particles = [];
      this.ghostWisps = [];
      this.scrollOffset = 0;
      this.shakeTime = 0;
      this.shakeMag = 0;
      this.lightningAlpha = 0;
    }

    initLevel(levelCfg) {
      this.mapCacheKey = '';
      this.ghostWisps = [];
      this.particles = [];
      for (let i = 0; i < 42; i++) {
        this.particles.push({
          x: Math.random() * levelCfg.cols * window.GhostTrain.TILE,
          y: Math.random() * levelCfg.rows * window.GhostTrain.TILE,
          vx: -14 - Math.random() * 24,
          vy: (Math.random() - 0.5) * 10,
          size: 1.5 + Math.random() * 2.5,
          alpha: 0.12 + Math.random() * 0.25
        });
      }
      this.shakeTime = 0;
      this.shakeMag = 0;
      this.lightningAlpha = 0;
    }

    triggerShake(mag = 8, duration = 0.28) {
      this.shakeMag = Math.max(this.shakeMag, mag);
      this.shakeTime = Math.max(this.shakeTime, duration);
    }

    update(dt, state) {
      const timeScale = state.timeFrozen ? 0.08 : state.timeSlowed ? 0.4 : 1;
      this.scrollOffset = (this.scrollOffset + dt * 260 * timeScale) % 400;

      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        if (this.shakeTime === 0) this.shakeMag = 0;
      }

      if (state.levelConfig.exteriorTheme === 'storm' && Math.random() < dt * 0.35) {
        this.lightningAlpha = 0.75;
      }
      if (this.lightningAlpha > 0) {
        this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 2.4);
      }

      const w = state.cols * window.GhostTrain.TILE;
      const h = state.rows * window.GhostTrain.TILE;
      for (const p of this.particles) {
        p.x += p.vx * dt * timeScale;
        p.y += p.vy * dt * timeScale;
        if (p.x < 0) p.x += w;
        if (p.y < 0) p.y += h;
        if (p.y > h) p.y -= h;
      }

      // Spawn subtle spectral wisps behind active ghosts
      for (const e of state.enemies || []) {
        if (e.vanished) continue;
        if (e.activeReality && e.activeReality !== state.reality) continue;
        if (Math.random() < dt * 7) {
          this.ghostWisps.push({
            x: e.x + (Math.random() - 0.5) * 14,
            y: e.y + 8 + (Math.random() - 0.5) * 8,
            r: 4 + Math.random() * 5,
            alpha: 0.34,
            color: e.type === 'screamer'
              ? '239,68,68'
              : e.type === 'shadow'
              ? '15,23,42'
              : e.type === 'phantom_conductor'
              ? '250,204,21'
              : e.activeReality === 'haunted'
              ? '56,189,248'
              : '203,213,225'
          });
        }
      }
      for (let i = this.ghostWisps.length - 1; i >= 0; i--) {
        const wisp = this.ghostWisps[i];
        wisp.alpha -= dt * 0.65;
        wisp.r += dt * 4;
        wisp.y -= dt * 10;
        if (wisp.alpha <= 0) this.ghostWisps.splice(i, 1);
      }
    }

    render(ctx, canvas, state) {
      const TILE = window.GhostTrain.TILE;
      const vw = canvas.width;
      const vh = canvas.height;
      const worldW = state.cols * TILE;
      const worldH = state.rows * TILE;

      // Camera tracks player smoothly, clamped cleanly
      let camX = state.player.x - vw / 2;
      let camY = state.player.y - vh / 2;
      if (worldW <= vw) {
        camX = (worldW - vw) / 2;
      } else {
        camX = Math.max(-40, Math.min(worldW - vw + 40, camX));
      }
      if (worldH <= vh) {
        camY = (worldH - vh) / 2;
      } else {
        camY = Math.max(-40, Math.min(worldH - vh + 40, camY));
      }

      // Screen shake
      let sx = 0;
      let sy = 0;
      if (this.shakeTime > 0) {
        sx = (Math.random() * 2 - 1) * this.shakeMag;
        sy = (Math.random() * 2 - 1) * this.shakeMag;
      }

      ctx.save();
      this.drawExteriorBackdrop(ctx, vw, vh, state);

      ctx.translate(Math.round(-camX + sx), Math.round(-camY + sy));

      // Floor & Train Interior
      this.drawTrainMap(ctx, state);
      this.drawLoopSigils(ctx, state);
      this.drawHidingSpots(ctx, state);
      this.drawNoiseTraps(ctx, state);
      this.drawMirrorsAndClock(ctx, state);
      this.drawPanelsAndStations(ctx, state);
      this.drawItems(ctx, state);
      this.drawHazards(ctx, state);
      this.drawSoundWaves(ctx, state);
      this.drawProjectilesAndBeams(ctx, state);
      this.drawReverseTrail(ctx, state);
      this.drawEnemies(ctx, state);
      this.drawPlayer(ctx, state);
      this.drawParticles(ctx);

      ctx.restore();

      // Dynamic Lighting & Fog Overlay
      this.drawLighting(ctx, vw, vh, camX - sx, camY - sy, state);

      if (this.lightningAlpha > 0.02) {
        ctx.fillStyle = `rgba(210, 230, 255, ${this.lightningAlpha * 0.25})`;
        ctx.fillRect(0, 0, vw, vh);
      }
    }

    drawExteriorBackdrop(ctx, vw, vh, state) {
      const theme = state.levelConfig.exteriorTheme;
      const grad = ctx.createLinearGradient(0, 0, 0, vh);
      if (theme === 'bloodmoon') {
        grad.addColorStop(0, '#1c050a');
        grad.addColorStop(0.5, '#0c0408');
        grad.addColorStop(1, '#18060c');
      } else if (theme === 'storm') {
        grad.addColorStop(0, '#070b14');
        grad.addColorStop(0.5, '#05070d');
        grad.addColorStop(1, '#0b101b');
      } else {
        grad.addColorStop(0, '#05070c');
        grad.addColorStop(1, '#0b1018');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, vw, vh);

      if (theme === 'bloodmoon') {
        ctx.fillStyle = 'rgba(220, 38, 38, 0.22)';
        ctx.beginPath();
        ctx.arc(vw * 0.82, 95, 58, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
        ctx.beginPath();
        ctx.arc(vw * 0.82, 95, 38, 0, Math.PI * 2);
        ctx.fill();
      }

      // Passing railway ties & ghostly poles
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
      ctx.lineWidth = 3;
      const offset = this.scrollOffset % 100;
      for (let x = -offset; x < vw + 100; x += 100) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x - 18, vh);
        ctx.stroke();
      }

      if (theme === 'rain' || theme === 'storm') {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.14)';
        ctx.lineWidth = 1;
        const rOff = (this.scrollOffset * 1.4) % 90;
        for (let x = -rOff; x < vw + 90; x += 45) {
          ctx.beginPath();
          ctx.moveTo(x, 10);
          ctx.lineTo(x - 24, 90);
          ctx.stroke();
        }
      }
    }

    drawTrainMap(ctx, state) {
      const TILE = window.GhostTrain.TILE;
      const worldW = state.cols * TILE;
      const worldH = state.rows * TILE;
      const cacheKey = `${state.levelConfig.id}|${state.reality}|${state.vaultUnlocked}|${state.exitUnlocked}`;

      // Train undercarriage shadow
      ctx.fillStyle = 'rgba(0,0,0,0.68)';
      ctx.fillRect(-10, -10, worldW + 20, worldH + 20);

      if (this.mapCacheKey !== cacheKey) {
        this.mapCacheKey = cacheKey;
        if (this.mapCacheCanvas.width !== worldW || this.mapCacheCanvas.height !== worldH) {
          this.mapCacheCanvas.width = worldW;
          this.mapCacheCanvas.height = worldH;
        }
        this.renderStaticMapToCache(this.mapCacheCtx, state);
      }
      ctx.drawImage(this.mapCacheCanvas, 0, 0);
    }

    renderStaticMapToCache(ctx, state) {
      const TILE = window.GhostTrain.TILE;
      const isHaunted = state.reality === 'haunted';
      const levelId = state.levelConfig.id;
      ctx.clearRect(0, 0, state.cols * TILE, state.rows * TILE);

      for (let r = 0; r < state.rows; r++) {
        for (let c = 0; c < state.cols; c++) {
          const ch = state.map[r][c];
          const x = c * TILE;
          const y = r * TILE;

          // Richer floor planks
          if (isHaunted) {
            ctx.fillStyle = (c + r) % 2 === 0 ? '#111d2e' : '#0c1624';
          } else if (levelId === 3) {
            ctx.fillStyle = (c + r) % 2 === 0 ? '#1b1418' : '#140f12';
          } else if (levelId === 4) {
            ctx.fillStyle = (c + r) % 2 === 0 ? '#1a1c24' : '#14151c';
          } else {
            ctx.fillStyle = (c + r) % 2 === 0 ? '#201813' : '#19130f';
          }
          ctx.fillRect(x, y, TILE, TILE);

          // Floorboard grain lines
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, TILE, TILE);
          ctx.beginPath();
          ctx.moveTo(x, y + TILE * 0.5);
          ctx.lineTo(x + TILE, y + TILE * 0.5);
          ctx.stroke();

          if (ch === '#') {
            ctx.fillStyle = isHaunted ? '#1b283c' : '#252833';
            ctx.fillRect(x, y, TILE, TILE);
            ctx.fillStyle = 'rgba(0,0,0,0.38)';
            ctx.fillRect(x + 4, y + 4, TILE - 8, TILE - 8);
            ctx.strokeStyle = isHaunted ? 'rgba(56, 189, 248, 0.3)' : 'rgba(148, 163, 184, 0.2)';
            ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
            // Rivet highlights
            ctx.fillStyle = 'rgba(255,255,255,0.1)';
            ctx.fillRect(x + 6, y + 6, 3, 3);
            ctx.fillRect(x + TILE - 9, y + TILE - 9, 3, 3);
          } else if (ch === 'W') {
            ctx.fillStyle = '#1d222b';
            ctx.fillRect(x, y, TILE, TILE);
            ctx.fillStyle = levelId === 3 ? 'rgba(220, 38, 38, 0.38)' : 'rgba(125, 211, 252, 0.28)';
            ctx.fillRect(x + 5, y + 9, TILE - 10, TILE - 18);
            ctx.strokeStyle = 'rgba(255,255,255,0.5)';
            ctx.beginPath();
            ctx.moveTo(x + 8, y + 12);
            ctx.lineTo(x + 24, y + 26);
            ctx.lineTo(x + 36, y + 18);
            ctx.stroke();
          } else if (ch === 'S') {
            // Plush train seat with headrest & armrests
            ctx.fillStyle = isHaunted ? '#1e3a5f' : '#631d26';
            ctx.beginPath();
            ctx.roundRect(x + 5, y + 6, TILE - 10, TILE - 12, 5);
            ctx.fill();
            ctx.fillStyle = isHaunted ? '#2c5282' : '#7f2430';
            ctx.fillRect(x + 8, y + 8, TILE - 16, 9);
            ctx.fillStyle = 'rgba(255,255,255,0.12)';
            ctx.fillRect(x + 5, y + 10, 4, TILE - 20);
            ctx.fillRect(x + TILE - 9, y + 10, 4, TILE - 20);
          } else if (ch === 'L') {
            // Strapped vintage luggage trunk
            ctx.fillStyle = '#523820';
            ctx.beginPath();
            ctx.roundRect(x + 6, y + 8, TILE - 12, TILE - 16, 4);
            ctx.fill();
            ctx.strokeStyle = '#926c3d';
            ctx.strokeRect(x + 6, y + 8, TILE - 12, TILE - 16);
            ctx.fillStyle = '#ca8a04';
            ctx.fillRect(x + 12, y + 8, 4, TILE - 16);
            ctx.fillRect(x + TILE - 16, y + 8, 4, TILE - 16);
          } else if (ch === 'A') {
            if (!isHaunted) {
              ctx.fillStyle = '#5c3c1e';
              ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
              ctx.strokeStyle = '#f59e0b';
              ctx.strokeRect(x + 4, y + 4, TILE - 8, TILE - 8);
            } else {
              ctx.strokeStyle = 'rgba(245, 158, 11, 0.25)';
              ctx.setLineDash([4, 4]);
              ctx.strokeRect(x + 4, y + 4, TILE - 8, TILE - 8);
              ctx.setLineDash([]);
            }
          } else if (ch === 'B') {
            if (isHaunted) {
              ctx.fillStyle = '#164e63';
              ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
              ctx.strokeStyle = '#38bdf8';
              ctx.strokeRect(x + 4, y + 4, TILE - 8, TILE - 8);
            } else {
              ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
              ctx.setLineDash([4, 4]);
              ctx.strokeRect(x + 4, y + 4, TILE - 8, TILE - 8);
              ctx.setLineDash([]);
            }
          } else if (ch === 'V') {
            if (!state.vaultUnlocked) {
              ctx.fillStyle = '#450a0a';
              ctx.fillRect(x, y, TILE, TILE);
              ctx.strokeStyle = '#ef4444';
              ctx.lineWidth = 2;
              ctx.strokeRect(x + 4, y + 4, TILE - 8, TILE - 8);
              ctx.fillStyle = '#fca5a5';
              ctx.font = 'bold 10px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText('VAULT', x + TILE / 2, y + TILE / 2 + 4);
            } else {
              ctx.fillStyle = 'rgba(34, 197, 94, 0.14)';
              ctx.fillRect(x, y, TILE, TILE);
            }
          } else if (ch === 'D') {
            ctx.fillStyle = state.exitUnlocked ? '#14532d' : '#451a03';
            ctx.fillRect(x, y, TILE, TILE);
            ctx.strokeStyle = state.exitUnlocked ? '#4ade80' : '#f59e0b';
            ctx.lineWidth = 2.5;
            ctx.strokeRect(x + 4, y + 4, TILE - 8, TILE - 8);
            ctx.fillStyle = state.exitUnlocked ? '#bbf7d0' : '#fde68a';
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(state.exitUnlocked ? 'EXIT' : 'LOCK', x + TILE / 2, y + TILE / 2 + 4);
          }
        }
      }
    }

    drawLoopSigils(ctx, state) {
      if (!state.loopPuzzle) return;
      const TILE = window.GhostTrain.TILE;
      const lp = state.loopPuzzle;
      const doneMap = state.loopSigilsDone || {};
      for (const sigil of lp.sigils) {
        const x = sigil.col * TILE;
        const y = sigil.row * TILE;
        const done = !!doneMap[sigil.index] || state.loopBroken;
        const isSun = sigil.requiredReality === 'normal';

        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, 22, 0, Math.PI * 2);
        ctx.fillStyle = done
          ? 'rgba(34, 197, 94, 0.3)'
          : isSun
          ? 'rgba(245, 158, 11, 0.2)'
          : 'rgba(56, 189, 248, 0.22)';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = done ? '#4ade80' : isSun ? '#fbbf24' : '#38bdf8';
        ctx.stroke();

        ctx.fillStyle = done ? '#bbf7d0' : '#f8fafc';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(isSun ? 'SUN' : 'MOON', x, y);
        ctx.font = 'bold 8px sans-serif';
        ctx.fillText(done ? '✓ LIT' : isSun ? 'NORMAL' : 'HAUNTED', x, y + 10);
        ctx.restore();
      }
    }

    drawHidingSpots(ctx, state) {
      const TILE = window.GhostTrain.TILE;
      for (const h of state.hidingSpots) {
        const x = h.col * TILE;
        const y = h.row * TILE;
        ctx.save();
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.55)';
        ctx.fillStyle = 'rgba(20, 83, 45, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(x - 16, y - 16, 32, 32, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#86efac';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('HIDE', x, y + 3);
        ctx.restore();
      }
    }

    drawNoiseTraps(ctx, state) {
      const TILE = window.GhostTrain.TILE;
      for (const t of state.noiseTraps) {
        const x = t.col * TILE;
        const y = t.row * TILE;
        ctx.save();
        ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
        for (let i = 0; i < 5; i++) {
          const ang = i * 1.2;
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(ang) * 4, y + Math.sin(ang) * 4);
          ctx.lineTo(x + Math.cos(ang) * 11, y + Math.sin(ang) * 9);
          ctx.lineTo(x + Math.cos(ang + 0.5) * 9, y + Math.sin(ang + 0.5) * 11);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawMirrorsAndClock(ctx, state) {
      const TILE = window.GhostTrain.TILE;
      for (const m of state.mirrors) {
        const x = m.col * TILE;
        const y = m.row * TILE;
        ctx.save();
        ctx.fillStyle = state.reality === 'haunted' ? '#38bdf8' : '#e2e8f0';
        ctx.strokeStyle = '#ca8a04';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(x, y, 13, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('MIR', x, y + 3);
        ctx.restore();
      }

      if (state.clockPuzzle) {
        const cp = state.clockPuzzle;
        const x = cp.col * TILE;
        const y = cp.row * TILE;
        ctx.save();
        ctx.fillStyle = cp.solved ? '#166534' : '#713f12';
        ctx.strokeStyle = '#eab308';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x, y, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Hands
        ctx.strokeStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 5, y - 9);
        ctx.moveTo(x, y);
        ctx.lineTo(x + 9, y);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawPanelsAndStations(ctx, state) {
      const TILE = window.GhostTrain.TILE;
      for (const p of state.panels) {
        const x = p.col * TILE;
        const y = p.row * TILE;
        ctx.save();
        ctx.fillStyle = p.powered ? '#14532d' : '#334155';
        ctx.strokeStyle = p.powered ? '#4ade80' : '#f97316';
        ctx.lineWidth = 2;
        ctx.fillRect(x - 14, y - 14, 28, 28);
        ctx.strokeRect(x - 14, y - 14, 28, 28);
        ctx.fillStyle = p.powered ? '#4ade80' : '#fb923c';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.powered ? 'ON' : 'PWR', x, y + 3);
        ctx.restore();
      }

      for (const st of state.stations) {
        const x = st.col * TILE;
        const y = st.row * TILE;
        ctx.save();
        const ready = st.number <= state.bossPhase;
        ctx.fillStyle = st.activated ? '#14532d' : st.fuseTripped ? '#7f1d1d' : ready ? '#1e293b' : '#0f172a';
        ctx.strokeStyle = st.activated ? '#4ade80' : st.fuseTripped ? '#ef4444' : ready ? '#eab308' : '#475569';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(x - 18, y - 18, 36, 36, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(st.activated ? 'OK' : st.fuseTripped ? 'FUSE' : `ST${st.number}`, x, y + 4);
        ctx.restore();
      }

      if (state.secretAltar && state.stationsDone >= 3) {
        const ax = state.secretAltar.col * TILE;
        const ay = state.secretAltar.row * TILE;
        const unlocked = state.totalEvidenceCount >= 4;
        ctx.save();
        ctx.beginPath();
        ctx.arc(ax, ay, 20, 0, Math.PI * 2);
        ctx.fillStyle = unlocked ? 'rgba(234, 179, 8, 0.25)' : 'rgba(100, 116, 139, 0.2)';
        ctx.fill();
        ctx.strokeStyle = unlocked ? '#fde047' : '#64748b';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = unlocked ? '#fef08a' : '#94a3b8';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('TRUTH', ax, ay + 3);
        ctx.restore();
      }
    }

    drawItems(ctx, state) {
      const TILE = window.GhostTrain.TILE;
      const t = state.elapsed;
      for (const item of state.items) {
        if (item.collected) continue;
        const x = item.col * TILE;
        const y = item.row * TILE + Math.sin(t * 3.5 + item.col) * 3;
        ctx.save();

        let color = '#fde047';
        let label = '?';
        if (item.type === 'ticket') { color = '#f59e0b'; label = 'TKT'; }
        else if (item.type === 'evidence') { color = '#fde047'; label = 'DOC'; }
        else if (item.type === 'hand_mirror') { color = '#38bdf8'; label = 'MIR'; }
        else if (item.type === 'key') { color = '#fbbf24'; label = 'KEY'; }
        else if (item.type === 'battery') { color = '#22d3ee'; label = 'BAT'; }
        else if (item.type === 'medkit') { color = '#4ade80'; label = '+HP'; }

        ctx.shadowColor = color;
        ctx.shadowBlur = 10;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        ctx.fillStyle = color;
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, x, y + 3);
        ctx.restore();
      }
    }

    drawHazards(ctx, state) {
      for (const h of state.hazards) {
        ctx.save();
        if (h.type === 'piston') {
          ctx.fillStyle = state.timeFrozen ? '#0e7490' : '#475569';
          ctx.strokeStyle = state.timeFrozen ? '#38bdf8' : '#ef4444';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(h.x - 18, h.y - 18, 36, 36, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fca5a5';
          ctx.font = 'bold 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(state.timeFrozen ? 'FROZ' : 'CRSH', h.x, h.y + 3);
        } else if (h.type === 'spark') {
          ctx.beginPath();
          ctx.arc(h.x, h.y, 22, 0, Math.PI * 2);
          ctx.fillStyle = h.active ? 'rgba(56, 189, 248, 0.35)' : 'rgba(56, 189, 248, 0.08)';
          ctx.fill();
          ctx.strokeStyle = h.active ? '#7dd3fc' : 'rgba(148, 163, 184, 0.35)';
          ctx.lineWidth = h.active ? 2.5 : 1;
          ctx.stroke();
          if (h.active) {
            ctx.strokeStyle = '#fef08a';
            ctx.beginPath();
            ctx.moveTo(h.x - 12, h.y - 6);
            ctx.lineTo(h.x + 2, h.y + 4);
            ctx.lineTo(h.x + 12, h.y - 8);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    drawSoundWaves(ctx, state) {
      for (const w of state.soundWaves) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.currentRadius, 0, Math.PI * 2);
        ctx.strokeStyle = w.isDecoy
          ? `rgba(250, 204, 21, ${w.alpha})`
          : w.loud
          ? `rgba(239, 68, 68, ${w.alpha})`
          : `rgba(148, 163, 184, ${w.alpha})`;
        ctx.lineWidth = w.loud ? 2.5 : 1.5;
        ctx.stroke();
        ctx.restore();
      }
    }

    drawProjectilesAndBeams(ctx, state) {
      for (const beam of state.bossBeams) {
        ctx.save();
        ctx.strokeStyle = beam.firing ? 'rgba(239, 68, 68, 0.85)' : 'rgba(250, 204, 21, 0.45)';
        ctx.lineWidth = beam.firing ? 14 : 4;
        ctx.setLineDash(beam.firing ? [] : [8, 6]);
        ctx.beginPath();
        ctx.moveTo(beam.x1, beam.y1);
        ctx.lineTo(beam.x2, beam.y2);
        ctx.stroke();
        ctx.restore();
      }

      for (const proj of state.projectiles) {
        ctx.save();
        ctx.fillStyle = '#fb923c';
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawReverseTrail(ctx, state) {
      if (!state.levelConfig.hasPocketWatch || !state.rewindHistory.length) return;
      ctx.save();
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      state.rewindHistory.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.restore();
    }

    drawEnemies(ctx, state) {
      // Draw trailing ghost wisps behind enemies
      for (const w of this.ghostWisps) {
        ctx.fillStyle = `rgba(${w.color}, ${w.alpha})`;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const e of state.enemies) {
        if (e.activeReality && e.activeReality !== state.reality) {
          ctx.save();
          ctx.globalAlpha = 0.22;
          this.drawSingleEnemy(ctx, e, state);
          ctx.restore();
          continue;
        }
        if (e.vanished) continue;
        this.drawSingleEnemy(ctx, e, state);
      }
    }

    drawDrapedGhost(ctx, opts, t) {
      const s = opts.scale || 1;
      const armWave = Math.sin(t * 4.4 + (opts.seed || 0)) * 3.5;
      const hemWave = Math.sin(t * 6.2 + (opts.seed || 0)) * 2.5;

      ctx.save();
      ctx.scale(s, s);

      // Soft eerie spectral halo
      if (opts.auraColor) {
        const aura = ctx.createRadialGradient(0, -2, 4, 0, 0, 32);
        aura.addColorStop(0, opts.auraColor);
        aura.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, Math.PI * 2);
        ctx.fill();
      }

      // Billowing draped sheet ghost silhouette (raised arms + flowing skirt)
      const grad = ctx.createLinearGradient(-16, -24, 16, 22);
      grad.addColorStop(0, opts.topColor);
      grad.addColorStop(0.55, opts.midColor);
      grad.addColorStop(1, opts.bottomColor);

      ctx.fillStyle = grad;
      ctx.strokeStyle = opts.outlineColor || '#090d16';
      ctx.lineWidth = 1.8;
      ctx.lineJoin = 'round';

      ctx.beginPath();
      // Top of ghost head
      ctx.moveTo(0, -23);
      // Left neck -> raised spooky left sleeve/arm
      ctx.bezierCurveTo(-5, -23, -7, -14, -8, -11);
      ctx.bezierCurveTo(-14, -15, -20, -24 + armWave, -24, -18 + armWave);
      ctx.bezierCurveTo(-28, -11 + armWave, -24, 1 + armWave * 0.5, -17, 6);
      // Flowing left cloak & wavy tattered bottom hem
      ctx.bezierCurveTo(-18, 13, -19, 19 + hemWave, -13, 21 + hemWave);
      ctx.quadraticCurveTo(-7, 17 - hemWave, -2, 21 + hemWave * 0.6);
      ctx.quadraticCurveTo(4, 24 - hemWave, 9, 19 + hemWave);
      ctx.quadraticCurveTo(15, 23 + hemWave * 0.5, 17, 15);
      // Right cloak -> raised spooky right sleeve/arm
      ctx.bezierCurveTo(23, 8, 28, -8 - armWave, 24, -17 - armWave);
      ctx.bezierCurveTo(20, -23 - armWave, 13, -15, 8, -11);
      ctx.bezierCurveTo(7, -14, 5, -23, 0, -23);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Draped cloth fold lines (just like classic illustrated sheet ghost)
      ctx.strokeStyle = opts.foldColor || 'rgba(15, 23, 42, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.quadraticCurveTo(0, 3, 12, -5);
      ctx.moveTo(-18, -11 + armWave * 0.4);
      ctx.quadraticCurveTo(-16, -1, -11, 4);
      ctx.moveTo(18, -10 - armWave * 0.4);
      ctx.quadraticCurveTo(15, 0, 10, 5);
      ctx.moveTo(-5, 3);
      ctx.lineTo(5, 18);
      ctx.stroke();

      // Hollow dark / glowing eye sockets
      ctx.fillStyle = opts.eyeColor || '#090d16';
      ctx.beginPath();
      ctx.ellipse(-3.5, -14.5, 2.2, 2.9, 0, 0, Math.PI * 2);
      ctx.ellipse(3.5, -14.5, 2.2, 2.9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Nose/shadow bridge line
      ctx.strokeStyle = opts.eyeColor || '#090d16';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(0, -10);
      ctx.stroke();

      if (opts.pupilColor) {
        ctx.fillStyle = opts.pupilColor;
        ctx.beginPath();
        ctx.arc(-3.5, -14.5, 1.0, 0, Math.PI * 2);
        ctx.arc(3.5, -14.5, 1.0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (opts.screamMouth !== false) {
        ctx.fillStyle = opts.eyeColor || '#090d16';
        ctx.beginPath();
        ctx.ellipse(0, -8.2, opts.screamMouth ? 3.0 : 2.3, opts.screamMouth ? 3.8 : 2.9, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (opts.conductorCap) {
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = opts.capTrim || '#eab308';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-8, -28, 16, 7, 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = opts.capTrim || '#eab308';
        ctx.fillRect(-9, -22, 18, 2.5);
      }

      ctx.restore();
    }

    drawSingleEnemy(ctx, e, state) {
      const bob = Math.sin(state.elapsed * 3.8 + e.x * 0.03) * 3.5;
      ctx.save();
      ctx.translate(e.x, e.y + bob);

      if (e.type === 'silent_passenger') {
        this.drawDrapedGhost(ctx, {
          seed: 0.4,
          scale: 1.24,
          topColor: '#f8fafc',
          midColor: '#cbd5e1',
          bottomColor: '#94a3b8',
          outlineColor: '#0f172a',
          auraColor: e.alertState === 'investigate' ? 'rgba(250, 204, 21, 0.36)' : 'rgba(226, 232, 240, 0.3)',
          eyeColor: '#090d16',
          pupilColor: e.alertState === 'investigate' ? '#facc15' : null
        }, state.elapsed);
        if (e.alertState === 'investigate') {
          ctx.fillStyle = '#facc15';
          ctx.font = 'bold 13px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('?!', 0, -34);
        }
      } else if (e.type === 'corridor_wraith') {
        const isH = e.activeReality === 'haunted';
        this.drawDrapedGhost(ctx, {
          seed: 1.7,
          scale: 1.18,
          topColor: isH ? '#e0f2fe' : '#fef9c3',
          midColor: isH ? '#7dd3fc' : '#fbbf24',
          bottomColor: isH ? '#0284c7' : '#d97706',
          outlineColor: isH ? '#082f49' : '#451a03',
          auraColor: isH ? 'rgba(56, 189, 248, 0.38)' : 'rgba(245, 158, 11, 0.34)',
          eyeColor: '#090d16',
          pupilColor: isH ? '#ffffff' : '#fef08a'
        }, state.elapsed);
      } else if (e.type === 'stalker') {
        this.drawDrapedGhost(ctx, {
          seed: 2.5,
          scale: 1.26,
          topColor: '#e2e8f0',
          midColor: '#64748b',
          bottomColor: '#1e293b',
          outlineColor: '#020617',
          auraColor: e.lunging ? 'rgba(239, 68, 68, 0.45)' : 'rgba(203, 213, 225, 0.28)',
          eyeColor: '#020617',
          pupilColor: e.lunging ? '#ef4444' : '#f8fafc'
        }, state.elapsed);
      } else if (e.type === 'screamer') {
        if (e.chargingShriek > 0) {
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 26 + (1 - e.chargingShriek) * 30, 0, Math.PI * 2);
          ctx.stroke();
        }
        this.drawDrapedGhost(ctx, {
          seed: 3.9,
          scale: 1.2,
          topColor: '#fee2e2',
          midColor: '#ef4444',
          bottomColor: '#991b1b',
          outlineColor: '#2a0606',
          auraColor: 'rgba(239, 68, 68, 0.42)',
          eyeColor: '#140303',
          pupilColor: '#fef2f2',
          screamMouth: true
        }, state.elapsed * 1.4);
      } else if (e.type === 'shadow') {
        this.drawDrapedGhost(ctx, {
          seed: 5.1,
          scale: 1.22,
          topColor: '#475569',
          midColor: '#1e293b',
          bottomColor: '#020617',
          outlineColor: e.burning ? '#38bdf8' : '#000000',
          foldColor: e.burning ? 'rgba(56, 189, 248, 0.6)' : 'rgba(148, 163, 184, 0.35)',
          auraColor: e.burning ? 'rgba(56, 189, 248, 0.45)' : 'rgba(220, 38, 38, 0.28)',
          eyeColor: '#000000',
          pupilColor: e.burning ? '#38bdf8' : '#ef4444'
        }, state.elapsed * 1.2);
      } else if (e.type === 'phantom_conductor') {
        const phaseColor = state.bossPhase === 3 ? '#ef4444' : state.bossPhase === 2 ? '#f97316' : '#eab308';
        if (e.dashTelegraph > 0) {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 42, 0, Math.PI * 2);
          ctx.stroke();
        }
        this.drawDrapedGhost(ctx, {
          seed: 0.9,
          scale: 1.45,
          topColor: '#94a3b8',
          midColor: '#334155',
          bottomColor: '#0f172a',
          outlineColor: phaseColor,
          foldColor: `${phaseColor}99`,
          auraColor: `${phaseColor}55`,
          eyeColor: '#020617',
          pupilColor: phaseColor,
          conductorCap: true,
          capTrim: phaseColor
        }, state.elapsed * 1.1);
      }

      ctx.restore();
    }

    drawPlayer(ctx, state) {
      const p = state.player;
      const charId = p.character || 'survivor';
      const moving = Math.hypot(p.vx || 0, p.vy || 0) > 5;
      const wag = moving ? Math.sin(state.elapsed * 14) * 0.35 : Math.sin(state.elapsed * 3) * 0.12;

      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.hidden) ctx.globalAlpha = 0.38;
      if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 16) % 2 === 0) ctx.globalAlpha = 0.55;

      ctx.rotate(p.angle);

      if (charId === 'mouse') {
        // Long swishing pink tail
        ctx.strokeStyle = '#f9a8d4';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.quadraticCurveTo(-18, wag * 14, -24, -wag * 10);
        ctx.stroke();

        // Sleek grey mouse body
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Big round mouse ears with pink inside
        [-8, 8].forEach((ey) => {
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath();
          ctx.arc(2, ey, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f472b6';
          ctx.beginPath();
          ctx.arc(2.5, ey, 3.2, 0, Math.PI * 2);
          ctx.fill();
        });

        // Snout, eyes, pink nose & whiskers
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(8, -3, 1.6, 0, Math.PI * 2);
        ctx.arc(8, 3, 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f472b6';
        ctx.beginPath();
        ctx.arc(13, 0, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.7)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(11, -2); ctx.lineTo(14, -7);
        ctx.moveTo(11, 2); ctx.lineTo(14, 7);
        ctx.stroke();
      } else if (charId === 'bunny') {
        // Fluffy cottontail
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(-12, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // White rabbit body
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, 11.5, 10.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Long bunny ears swept back slightly
        [-5.5, 5.5].forEach((ey, idx) => {
          ctx.save();
          ctx.translate(-2, ey);
          ctx.rotate((idx === 0 ? -0.35 : 0.35) + wag * 0.25);
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#475569';
          ctx.beginPath();
          ctx.ellipse(-6, 0, 9.5, 3.6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fda4af';
          ctx.beginPath();
          ctx.ellipse(-6, 0, 6.2, 1.7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // Eyes & twitchy pink nose
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(6.5, -3.5, 1.7, 0, Math.PI * 2);
        ctx.arc(6.5, 3.5, 1.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(11.5, 0, 2.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (charId === 'cat') {
        // Curled black cat tail
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.quadraticCurveTo(-18, wag * 15, -21, -7 + wag * 8);
        ctx.stroke();

        // Midnight black cat body
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 11.5, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Pointed cat ears
        [-6, 6].forEach((ey) => {
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.moveTo(-2, ey * 0.6);
          ctx.lineTo(-6, ey * 1.8);
          ctx.lineTo(5, ey * 1.15);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        });

        // Glowing emerald cat eyes & whiskers
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(7, -3.3, 1.9, 0, Math.PI * 2);
        ctx.arc(7, 3.3, 1.9, 0, Math.PI * 2);
        ctx.fill();
      } else if (charId === 'fox') {
        // Bushy white-tipped fox tail
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.ellipse(-15, wag * 5, 8.5, 4.2, wag * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(-21, wag * 7, 3.2, 0, Math.PI * 2);
        ctx.fill();

        // Russet fox body
        ctx.fillStyle = '#ea580c';
        ctx.strokeStyle = '#431407';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Pointed fox ears
        [-6, 6].forEach((ey) => {
          ctx.fillStyle = '#c2410c';
          ctx.beginPath();
          ctx.moveTo(-1, ey * 0.65);
          ctx.lineTo(-6, ey * 1.85);
          ctx.lineTo(5, ey * 1.2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        });

        // White cheek snout & dark nose
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.arc(9, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(13, 0, 2, 0, Math.PI * 2);
        ctx.arc(6.5, -3.2, 1.6, 0, Math.PI * 2);
        ctx.arc(6.5, 3.2, 1.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Classic Trenchcoat Survivor
        ctx.fillStyle = '#1e3a5f';
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(-1, 0, 10, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f1f5f9';
        ctx.beginPath();
        ctx.arc(9, 6, 3.2, 0, Math.PI * 2);
        ctx.arc(9, -6, 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(1, 0, 7.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-1, 0, 6.2, Math.PI * 0.55, Math.PI * 1.45);
        ctx.fill();
      }

      if (state.levelConfig.hasFlashlight) {
        ctx.fillStyle = p.flashlightOn ? '#fde047' : '#64748b';
        ctx.fillRect(10, 4, 7, 4);
      }

      ctx.restore();

      // Panel / Station repair progress ring
      if (state.interactProgress > 0) {
        ctx.save();
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.interactProgress);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawParticles(ctx) {
      for (const p of this.particles) {
        ctx.fillStyle = `rgba(226, 232, 240, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawLighting(ctx, vw, vh, camX, camY, state) {
      if (this.lightCanvas.width !== vw || this.lightCanvas.height !== vh) {
        this.lightCanvas.width = vw;
        this.lightCanvas.height = vh;
      }
      const lctx = this.lightCtx;
      const TILE = window.GhostTrain.TILE;
      const darkness = state.reality === 'haunted'
        ? Math.max(0.55, state.levelConfig.ambientDarkness)
        : state.levelConfig.ambientDarkness;

      lctx.globalCompositeOperation = 'source-over';
      lctx.clearRect(0, 0, vw, vh);
      lctx.fillStyle = state.reality === 'haunted'
        ? `rgba(4, 12, 24, ${darkness})`
        : `rgba(4, 5, 9, ${darkness})`;
      lctx.fillRect(0, 0, vw, vh);

      // Cut out lights
      lctx.globalCompositeOperation = 'destination-out';

      // Soft personal awareness halo
      const px = state.player.x - camX;
      const py = state.player.y - camY;
      const haloR = state.levelConfig.hasFlashlight ? 95 : 155;
      const haloGrad = lctx.createRadialGradient(px, py, 14, px, py, haloR);
      haloGrad.addColorStop(0, 'rgba(0,0,0,0.92)');
      haloGrad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = haloGrad;
      lctx.beginPath();
      lctx.arc(px, py, haloR, 0, Math.PI * 2);
      lctx.fill();

      // Flickering ceiling lights
      for (const fl of state.levelConfig.flickerLights || []) {
        let on = true;
        if (fl.flicker) {
          const wave = Math.sin(state.elapsed * 9 + fl.col * 3) + Math.sin(state.elapsed * 23 + fl.row);
          if (wave < -1.1) on = false;
        }
        if (!on) continue;
        const lx = fl.col * TILE - camX;
        const ly = fl.row * TILE - camY;
        const g = lctx.createRadialGradient(lx, ly, 12, lx, ly, fl.radius);
        g.addColorStop(0, 'rgba(0,0,0,0.88)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = g;
        lctx.beginPath();
        lctx.arc(lx, ly, fl.radius, 0, Math.PI * 2);
        lctx.fill();
      }

      // Subtle emissive cutouts for key landmarks (panels, stations, mirrors, clock, exit, items)
      const cutLandmarkGlow = (wx, wy, rad = 54, strength = 0.62) => {
        const lx = wx - camX;
        const ly = wy - camY;
        const g = lctx.createRadialGradient(lx, ly, 4, lx, ly, rad);
        g.addColorStop(0, `rgba(0,0,0,${strength})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = g;
        lctx.beginPath();
        lctx.arc(lx, ly, rad, 0, Math.PI * 2);
        lctx.fill();
      };

      for (const pan of state.panels) cutLandmarkGlow(pan.col * TILE, pan.row * TILE, 64, 0.72);
      for (const st of state.stations) cutLandmarkGlow(st.col * TILE, st.row * TILE, 72, 0.78);
      for (const m of state.mirrors) cutLandmarkGlow(m.col * TILE, m.row * TILE, 58, 0.65);
      if (state.clockPuzzle) cutLandmarkGlow(state.clockPuzzle.col * TILE, state.clockPuzzle.row * TILE, 66, 0.7);
      if (state.secretAltar && state.stationsDone >= 3) cutLandmarkGlow(state.secretAltar.col * TILE, state.secretAltar.row * TILE, 78, 0.85);
      if (state.levelConfig.exitDoor) cutLandmarkGlow((state.levelConfig.exitDoor.col + 0.5) * TILE, (state.levelConfig.exitDoor.row + 0.5) * TILE, 68, 0.75);
      for (const it of state.items) {
        if (!it.collected) cutLandmarkGlow(it.col * TILE, it.row * TILE, 42, 0.55);
      }
      // Subtle ghostly shimmer around visible enemies so 👻 silhouettes pop in dark rooms
      for (const e of state.enemies) {
        if (e.vanished) continue;
        if (e.activeReality && e.activeReality !== state.reality) continue;
        cutLandmarkGlow(e.x, e.y, 46, 0.48);
      }

      // Active Flashlight Cone (Level 3 & 4)
      if (state.levelConfig.hasFlashlight && state.player.flashlightOn && state.player.battery > 0) {
        const coneLen = 290;
        const spread = 0.48;
        const ang = state.player.angle;
        const fg = lctx.createRadialGradient(px, py, 12, px, py, coneLen);
        fg.addColorStop(0, 'rgba(0,0,0,1)');
        fg.addColorStop(0.75, 'rgba(0,0,0,0.92)');
        fg.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = fg;
        lctx.beginPath();
        lctx.moveTo(px, py);
        lctx.arc(px, py, coneLen, ang - spread, ang + spread);
        lctx.closePath();
        lctx.fill();
      }

      ctx.drawImage(this.lightCanvas, 0, 0);

      // Warm/tinted light bloom pass
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const fl of state.levelConfig.flickerLights || []) {
        if (fl.flicker && Math.sin(state.elapsed * 9 + fl.col * 3) + Math.sin(state.elapsed * 23 + fl.row) < -1.1) continue;
        const lx = fl.col * TILE - camX;
        const ly = fl.row * TILE - camY;
        const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, fl.radius * 0.75);
        g.addColorStop(0, fl.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lx, ly, fl.radius * 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  window.GhostTrain.vfx = new VFXRenderer();
})();
