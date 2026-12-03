(function () {
  window.GhostTrain = window.GhostTrain || {};

  function createEnemyInstances(levelCfg) {
    const TILE = window.GhostTrain.TILE;
    return (levelCfg.enemies || []).map((cfg) => ({
      id: cfg.id,
      type: cfg.type,
      name: cfg.name,
      activeReality: cfg.activeReality || null,
      x: cfg.col * TILE,
      y: cfg.row * TILE,
      waypoints: (cfg.waypoints || []).map((w) => ({ x: w.col * TILE, y: w.row * TILE })),
      wpIndex: 0,
      alertState: 'patrol',
      targetX: cfg.col * TILE,
      targetY: cfg.row * TILE,
      investigateTimer: 0,
      pathTimer: 0,
      cachedStep: null,
      attackCooldown: 0,
      // Stalker
      vanished: false,
      vanishTimer: 0,
      teleportCooldown: 7 + Math.random() * 4,
      lunging: false,
      // Screamer
      chargingShriek: 0,
      shriekCooldown: 2,
      // Shadow
      burning: false,
      hissCooldown: 0,
      // Boss
      beamCooldown: 3.5,
      projCooldown: 2.6,
      dashCooldown: 4.5,
      dashTelegraph: 0,
      dashDirX: 0,
      dashDirY: 0,
      dashingTimer: 0
    }));
  }

  function isPointInFlashlight(state, tx, ty) {
    if (!state.levelConfig.hasFlashlight || !state.player.flashlightOn || state.player.battery <= 0) {
      return false;
    }
    const dx = tx - state.player.x;
    const dy = ty - state.player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 285) return false;
    const angTo = Math.atan2(dy, dx);
    let diff = angTo - state.player.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 0.5) return false;
    return window.GhostTrain.collision.hasLineOfSight(state, state.player.x, state.player.y, tx, ty);
  }

  function moveTowards(state, enemy, tx, ty, speed, dt) {
    const col = window.GhostTrain.collision;
    enemy.pathTimer -= dt;
    if (enemy.pathTimer <= 0 || !enemy.cachedStep) {
      enemy.pathTimer = 0.22;
      enemy.cachedStep = col.findNextStep(state, enemy.x, enemy.y, tx, ty);
    }
    const step = enemy.cachedStep || { x: tx, y: ty };
    const dx = step.x - enemy.x;
    const dy = step.y - enemy.y;
    const d = Math.hypot(dx, dy);
    if (d > 2) {
      const vx = (dx / d) * speed * dt;
      const vy = (dy / d) * speed * dt;
      col.moveCircleWithCollision(state, enemy, vx, vy, 13);
    }
  }

  function updateEnemies(state, dt, callbacks) {
    const col = window.GhostTrain.collision;
    const audio = window.GhostTrain.audio;
    const p = state.player;
    let closestThreat = 9999;

    for (const e of state.enemies) {
      if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      if (e.hissCooldown > 0) e.hissCooldown = Math.max(0, e.hissCooldown - dt);

      // Reality-bound enemies in Level 2
      if (e.activeReality && e.activeReality !== state.reality) {
        // Still patrol slowly in background, harmless
        const wp = e.waypoints[e.wpIndex];
        if (wp) {
          moveTowards(state, e, wp.x, wp.y, 48, dt);
          if (Math.hypot(wp.x - e.x, wp.y - e.y) < 18) {
            e.wpIndex = (e.wpIndex + 1) % e.waypoints.length;
          }
        }
        continue;
      }

      const distToPlayer = Math.hypot(p.x - e.x, p.y - e.y);
      if (!e.vanished) closestThreat = Math.min(closestThreat, distToPlayer);

      // Apply time manipulation multipliers
      let enemyTimeScale = 1;
      if (state.timeSlowed) enemyTimeScale = 0.35;
      else if (state.timeFrozen) enemyTimeScale = e.type === 'phantom_conductor' ? 0.45 : 0.08;
      const edt = dt * enemyTimeScale;

      if (e.type === 'silent_passenger') {
        // Blind: listens to sound waves
        for (const w of state.soundWaves) {
          if (!w.heardBy[e.id]) {
            const dSound = Math.hypot(w.x - e.x, w.y - e.y);
            if (dSound <= w.maxRadius) {
              w.heardBy[e.id] = true;
              e.alertState = 'investigate';
              e.targetX = w.x;
              e.targetY = w.y;
              e.investigateTimer = 2.4;
              e.pathTimer = 0;
              audio.playWhisper();
            }
          }
        }

        if (e.alertState === 'investigate') {
          const dT = Math.hypot(e.targetX - e.x, e.targetY - e.y);
          if (dT > 18) {
            moveTowards(state, e, e.targetX, e.targetY, 108, edt);
          } else {
            e.investigateTimer -= edt;
            if (e.investigateTimer <= 0) {
              e.alertState = 'patrol';
            }
          }
        } else if (e.waypoints.length) {
          const wp = e.waypoints[e.wpIndex];
          moveTowards(state, e, wp.x, wp.y, 68, edt);
          if (Math.hypot(wp.x - e.x, wp.y - e.y) < 18) {
            e.wpIndex = (e.wpIndex + 1) % e.waypoints.length;
          }
        }

        if (!p.hidden && distToPlayer < 26 && e.attackCooldown <= 0) {
          e.attackCooldown = 1.4;
          callbacks.damagePlayer(34, 'The Silent Passenger heard your movements and struck from the dark!');
        }
      } else if (e.type === 'corridor_wraith') {
        const seesPlayer = !p.hidden && distToPlayer < 230 && col.hasLineOfSight(state, e.x, e.y, p.x, p.y);
        if (seesPlayer) {
          moveTowards(state, e, p.x, p.y, 118, edt);
        } else if (e.waypoints.length) {
          const wp = e.waypoints[e.wpIndex];
          moveTowards(state, e, wp.x, wp.y, 82, edt);
          if (Math.hypot(wp.x - e.x, wp.y - e.y) < 18) {
            e.wpIndex = (e.wpIndex + 1) % e.waypoints.length;
          }
        }
        if (!p.hidden && distToPlayer < 26 && e.attackCooldown <= 0) {
          e.attackCooldown = 1.3;
          callbacks.damagePlayer(30, 'A Corridor Wraith tore through your reality!');
        }
      } else if (e.type === 'stalker') {
        if (e.vanished) {
          e.vanishTimer -= dt;
          if (e.vanishTimer <= 0) {
            const spot = col.findRandomOpenTile(state, 2, state.cols - 3, p, 220);
            if (spot) {
              e.x = spot.x;
              e.y = spot.y;
            }
            e.vanished = false;
            e.pathTimer = 0;
            audio.playWhisper();
          }
          continue;
        }

        e.teleportCooldown -= edt;
        if (e.teleportCooldown <= 0 && distToPlayer > 320) {
          e.teleportCooldown = 9 + Math.random() * 5;
          e.vanished = true;
          e.vanishTimer = 1.6;
          continue;
        }

        // Stalker lunges if player stops moving for too long
        const wasLunging = e.lunging;
        e.lunging = !p.hidden && p.idleTime > 1.75;
        if (e.lunging && !wasLunging) {
          audio.playHorrorStinger();
        }
        if (p.hidden) {
          const wp = e.waypoints[e.wpIndex];
          if (wp) {
            moveTowards(state, e, wp.x, wp.y, 75, edt);
            if (Math.hypot(wp.x - e.x, wp.y - e.y) < 18) e.wpIndex = (e.wpIndex + 1) % e.waypoints.length;
          }
        } else {
          const speed = e.lunging ? 172 : distToPlayer > 170 ? 104 : 62;
          moveTowards(state, e, p.x, p.y, speed, edt);
        }

        if (!p.hidden && distToPlayer < 25 && e.attackCooldown <= 0) {
          e.attackCooldown = 1.4;
          callbacks.damagePlayer(32, 'The Stalker caught you standing still!');
        }
      } else if (e.type === 'screamer') {
        if (e.shriekCooldown > 0) e.shriekCooldown = Math.max(0, e.shriekCooldown - edt);

        let alerted = false;
        for (const w of state.soundWaves) {
          if (Math.hypot(w.x - e.x, w.y - e.y) <= w.maxRadius) alerted = true;
        }
        const lit = isPointInFlashlight(state, e.x, e.y);
        const sees = !p.hidden && distToPlayer < 210 && col.hasLineOfSight(state, e.x, e.y, p.x, p.y);

        if (e.chargingShriek > 0) {
          if (p.hidden) {
            e.chargingShriek = 0;
          } else {
            e.chargingShriek -= edt;
            if (e.chargingShriek <= 0) {
              e.shriekCooldown = 7.5;
              audio.playScreamerShriek();
              callbacks.triggerScreamerEffect(e.x, e.y);
            }
          }
        } else if ((sees || lit || alerted) && e.shriekCooldown <= 0 && !p.hidden) {
          e.chargingShriek = 0.7;
          audio.playHorrorStinger();
          callbacks.toast('The Screamer inhales — take cover!');
        } else if (sees) {
          moveTowards(state, e, p.x, p.y, 112, edt);
        } else if (e.waypoints.length) {
          const wp = e.waypoints[e.wpIndex];
          moveTowards(state, e, wp.x, wp.y, 80, edt);
          if (Math.hypot(wp.x - e.x, wp.y - e.y) < 18) e.wpIndex = (e.wpIndex + 1) % e.waypoints.length;
        }

        if (!p.hidden && distToPlayer < 24 && e.attackCooldown <= 0) {
          e.attackCooldown = 1.5;
          callbacks.damagePlayer(24, 'The Screamer clawed you through the static!');
        }
      } else if (e.type === 'shadow') {
        const hitByBeam = isPointInFlashlight(state, e.x, e.y);
        e.burning = hitByBeam;

        if (hitByBeam) {
          if (e.hissCooldown <= 0) {
            e.hissCooldown = 1.2;
            audio.playShadowHiss();
          }
          // Flee away from beam
          const awayX = e.x + (e.x - p.x);
          const awayY = e.y + (e.y - p.y);
          moveTowards(state, e, awayX, awayY, 138, edt);
        } else {
          // Hunts aggressively when flashlight is off/empty in unlit darkness!
          const TILE = window.GhostTrain.TILE;
          let inLampLight = false;
          for (const fl of state.levelConfig.flickerLights || []) {
            if (Math.hypot(p.x - fl.col * TILE, p.y - fl.row * TILE) < fl.radius * 0.72) {
              inLampLight = true;
              break;
            }
          }
          const darkHunt = !p.hidden && !inLampLight && (!p.flashlightOn || p.battery <= 0);
          if (darkHunt) {
            moveTowards(state, e, p.x, p.y, 142, edt);
          } else if (e.waypoints.length) {
            const wp = e.waypoints[e.wpIndex];
            moveTowards(state, e, wp.x, wp.y, 88, edt);
            if (Math.hypot(wp.x - e.x, wp.y - e.y) < 18) e.wpIndex = (e.wpIndex + 1) % e.waypoints.length;
          }
        }

        if (!p.hidden && !hitByBeam && distToPlayer < 26 && e.attackCooldown <= 0) {
          e.attackCooldown = 1.25;
          callbacks.damagePlayer(35, 'The Shadow consumed you in the unlit carriage!');
        }
      } else if (e.type === 'phantom_conductor') {
        const phase = state.bossPhase;

        if (e.dashingTimer > 0) {
          e.dashingTimer -= edt;
          col.moveCircleWithCollision(state, e, e.dashDirX * 320 * edt, e.dashDirY * 320 * edt, 16);
        } else if (e.dashTelegraph > 0) {
          e.dashTelegraph -= edt;
          if (e.dashTelegraph <= 0) {
            const d = Math.max(1, Math.hypot(p.x - e.x, p.y - e.y));
            e.dashDirX = (p.x - e.x) / d;
            e.dashDirY = (p.y - e.y) / d;
            e.dashingTimer = 0.48;
            audio.playBossHorn();
          }
        } else {
          const bossSpeed = phase === 3 ? 132 : phase === 2 ? 116 : 90;
          moveTowards(state, e, p.x, p.y, bossSpeed, edt);

          // Phase 1+: Predictive Track Beams
          e.beamCooldown -= edt;
          if (e.beamCooldown <= 0) {
            e.beamCooldown = phase === 1 ? 3.8 : 4.6;
            const predX = p.x + p.vx * 0.55;
            const predY = p.y + p.vy * 0.55;
            const ang = Math.atan2(predY - e.y, predX - e.x);
            state.bossBeams.push({
              x1: e.x,
              y1: e.y,
              x2: e.x + Math.cos(ang) * 420,
              y2: e.y + Math.sin(ang) * 420,
              telegraph: 0.95,
              fireTimer: 0.3,
              firing: false,
              hitDealt: false
            });
          }

          // Phase 2+: Coal Ember Projectiles
          if (phase >= 2) {
            e.projCooldown -= edt;
            if (e.projCooldown <= 0) {
              e.projCooldown = phase === 3 ? 2.0 : 2.8;
              const baseAng = Math.atan2(p.y - e.y, p.x - e.x);
              const count = phase === 3 ? 3 : 1;
              for (let k = 0; k < count; k++) {
                const spread = count === 3 ? (k - 1) * 0.24 : 0;
                state.projectiles.push({
                  x: e.x,
                  y: e.y,
                  vx: Math.cos(baseAng + spread) * 210,
                  vy: Math.sin(baseAng + spread) * 210,
                  radius: 7,
                  life: 3.5
                });
              }
            }
          }

          // Phase 3: Phantom Dash
          if (phase >= 3) {
            e.dashCooldown -= edt;
            if (e.dashCooldown <= 0 && distToPlayer < 420) {
              e.dashCooldown = 4.6;
              e.dashTelegraph = 0.75;
            }
          }
        }

        if (distToPlayer < 29 && e.attackCooldown <= 0) {
          e.attackCooldown = 1.25;
          callbacks.damagePlayer(34, 'The Phantom Conductor struck you down!');
        }
      }
    }

    // Dynamic audio tension
    const tension = closestThreat < 120 ? 1 : closestThreat < 360 ? 1 - (closestThreat - 120) / 240 : 0.1;
    audio.setTension(tension);
  }

  window.GhostTrain.enemies = {
    createEnemyInstances,
    updateEnemies,
    isPointInFlashlight
  };
})();
