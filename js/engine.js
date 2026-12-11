/* ==========================================================================
   2D Simulation Engine — G1092: Loom Heliostat
   Ray optics, shuttle-weft tracking, EMP switch locks, warp thread hazards
   ========================================================================== */

(function (global) {
  'use strict';

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /**
   * Ray-circle intersection returning nearest positive entry distance t, or null.
   */
  function rayCircleHit(ox, oy, dx, dy, cx, cy, r) {
    const vx = cx - ox;
    const vy = cy - oy;
    const proj = vx * dx + vy * dy;
    if (proj <= 0) return null;
    const px = ox + proj * dx;
    const py = oy + proj * dy;
    const distSq = (px - cx) * (px - cx) + (py - cy) * (py - cy);
    if (distSq > r * r) return null;
    const offset = Math.sqrt(r * r - distSq);
    return Math.max(0, proj - offset);
  }

  /**
   * Computes solar clock time string (06:00 to 18:00) and phase label.
   */
  function formatSolarTime(progress) {
    const totalMinutes = Math.round(lerp(6 * 60, 18 * 60, clamp(progress, 0, 1)));
    const hrs = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    const clock = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
    let phase = 'Dawn';
    if (progress >= 0.85) phase = 'Dusk';
    else if (progress >= 0.62) phase = 'Afternoon';
    else if (progress >= 0.36) phase = 'High Noon';
    else if (progress >= 0.14) phase = 'Morning';
    return { clock, phase };
  }

  class HeliostatEngine {
    constructor(callbacks) {
      this.callbacks = callbacks || {};
      this.level = null;
      this.sim = null;
      this.rafId = null;
      this.lastTimestamp = 0;
      this.running = false;
      this.paused = false;

      // Input states (cleared reliably on pause/blur/reset)
      this.activeSwitches = new Set();
      this.dragTarget = null; // { mountId, mode: 'move' | 'tilt', targetX, targetTilt }
      this.lastBuzzTime = 0;
    }

    getWORLD() {
      return global.LoomHeliostat.WORLD;
    }

    loadLevel(levelConfig) {
      this.stop();
      this.level = levelConfig;
      this.activeSwitches.clear();
      this.dragTarget = null;

      const mounts = levelConfig.mounts.map((m) => ({
        id: m.id,
        label: m.label,
        color: m.color,
        railY: m.railY,
        minX: m.minX,
        maxX: m.maxX,
        x: m.startX,
        tilt: m.startTilt,
        shaded: false,
        snagged: false,
        beamBlockedByWarp: false,
        beam: null
      }));

      const collectors = levelConfig.collectors.map((c) => ({
        id: c.id,
        name: c.name,
        accent: c.accent,
        glow: c.glow,
        minX: c.minX,
        maxX: c.maxX,
        x: c.startX,
        y: this.getWORLD().COLLECTOR_Y,
        speed: c.speed,
        dir: c.speed >= 0 ? 1 : -1,
        baseSpeed: Math.abs(c.speed),
        reserve: c.startReserve,
        minReserveSeen: c.startReserve,
        drainRate: c.drainRate,
        chargeRate: c.chargeRate,
        pattern: c.pattern || 'sweep',
        hitCount: 0,
        litSeconds: 0,
        pulsePhase: Math.random() * Math.PI * 2
      }));

      const warps = levelConfig.warpThreads.map((w) => ({
        ...w,
        x: w.baseX,
        y: w.baseY,
        spin: Math.random() * Math.PI * 2,
        hitFlash: 0
      }));

      this.sim = {
        elapsed: 0,
        duration: levelConfig.duration,
        dayProgress: 0,
        sunAngle: levelConfig.sunSweep.startAngle,
        selectedMountId: 0,
        mounts,
        collectors,
        warps,
        skylightShadows: levelConfig.skylightShadows || [],
        emp: {
          enabled: levelConfig.emp.enabled,
          interval: levelConfig.emp.interval,
          warningWindow: levelConfig.emp.warningWindow,
          lockDuration: levelConfig.emp.lockDuration,
          countdown: levelConfig.emp.enabled ? levelConfig.emp.interval : 0,
          warningActive: false,
          pulseCount: 0,
          pulseWave: 0
        },
        lastUsedSwitchId: null,
        switchLocks: {}, // { switchId: remainingSeconds }
        lockedBuzzFlash: {}, // { switchId: remainingFlash }
        particles: [],
        dustMotes: this._createDustMotes(32),
        totalLitSamples: 0,
        totalCollectorSamples: 0,
        snagEvents: 0,
        empLocksTriggered: 0,
        bannerMessage: levelConfig.objectiveHint,
        bannerTone: 'normal',
        bannerTimer: 0
      };

      // Perform initial geometry update so first render is accurate
      this._updateSolarAndEntities(0);
      this._updateBeams();

      if (this.callbacks.onStateSync) {
        this.callbacks.onStateSync(this.sim, this.level);
      }
    }

    _createDustMotes(count) {
      const W = this.getWORLD();
      const motes = [];
      for (let i = 0; i < count; i += 1) {
        motes.push({
          x: Math.random() * W.WIDTH,
          y: 60 + Math.random() * (W.HEIGHT - 130),
          r: 1 + Math.random() * 1.8,
          vx: (Math.random() - 0.5) * 10,
          vy: (Math.random() - 0.5) * 6,
          alpha: 0.18 + Math.random() * 0.4
        });
      }
      return motes;
    }

    start() {
      if (!this.sim) return;
      this.running = true;
      this.paused = false;
      this.lastTimestamp = performance.now();
      const tick = (now) => {
        if (!this.running) return;
        const dt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1000));
        this.lastTimestamp = now;
        if (!this.paused) {
          this.step(dt);
        }
        if (this.callbacks.onRender) {
          this.callbacks.onRender(this.sim, this.level);
        }
        this.rafId = global.requestAnimationFrame(tick);
      };
      this.rafId = global.requestAnimationFrame(tick);
    }

    pause() {
      this.paused = true;
      this.clearAllInputs();
    }

    resume() {
      if (!this.running || !this.sim) return;
      this.paused = false;
      this.lastTimestamp = performance.now();
    }

    stop() {
      this.running = false;
      this.paused = false;
      this.clearAllInputs();
      if (this.rafId !== null) {
        global.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    clearAllInputs() {
      this.activeSwitches.clear();
      this.dragTarget = null;
    }

    selectMount(mountId) {
      if (!this.sim) return;
      const idx = Number(mountId);
      if (idx >= 0 && idx < this.sim.mounts.length) {
        this.sim.selectedMountId = idx;
      }
    }

    cycleMount() {
      if (!this.sim) return;
      this.sim.selectedMountId = (this.sim.selectedMountId + 1) % this.sim.mounts.length;
    }

    setSwitchPressed(switchId, isPressed) {
      if (!this.sim || this.paused || !this.running) return;
      if (isPressed) {
        this.activeSwitches.add(switchId);
        const match = /^m(\d+)-/.exec(switchId);
        if (match) {
          this.selectMount(Number(match[1]));
        }
        if ((this.sim.switchLocks[switchId] || 0) > 0) {
          this._triggerLockedFeedback(switchId);
        } else {
          this.sim.lastUsedSwitchId = switchId;
        }
      } else {
        this.activeSwitches.delete(switchId);
      }
    }

    setCanvasDrag(dragState) {
      if (!this.sim || this.paused || !this.running) {
        this.dragTarget = null;
        return;
      }
      this.dragTarget = dragState;
      if (dragState && typeof dragState.mountId === 'number') {
        this.selectMount(dragState.mountId);
      }
    }

    _triggerLockedFeedback(switchId) {
      if (!this.sim) return;
      this.sim.lockedBuzzFlash[switchId] = 0.28;
      const now = performance.now();
      if (now - this.lastBuzzTime > 260) {
        this.lastBuzzTime = now;
        if (global.LoomHeliostat.AudioFX) {
          global.LoomHeliostat.AudioFX.lockedBuzz();
        }
        this._setBanner('Switch EMP-locked! Use another node or direction.', 'alert', 2.0);
      }
    }

    _setBanner(text, tone, duration) {
      if (!this.sim) return;
      this.sim.bannerMessage = text;
      this.sim.bannerTone = tone || 'normal';
      this.sim.bannerTimer = duration || 2.5;
    }

    _isSwitchLocked(switchId) {
      return (this.sim.switchLocks[switchId] || 0) > 0;
    }

    _applyMountSwitch(mount, action, dt) {
      const W = this.getWORLD();
      const switchId = `m${mount.id}-${action}`;
      if (this._isSwitchLocked(switchId)) {
        this._triggerLockedFeedback(switchId);
        return;
      }

      this.sim.lastUsedSwitchId = switchId;
      const speedFactor = mount.snagged ? 0.42 : 1.0;

      if (action === 'left') {
        mount.x = clamp(mount.x - W.MOUNT_MOVE_SPEED * speedFactor * dt, mount.minX, mount.maxX);
      } else if (action === 'right') {
        mount.x = clamp(mount.x + W.MOUNT_MOVE_SPEED * speedFactor * dt, mount.minX, mount.maxX);
      } else if (action === 'tilt-ccw') {
        mount.tilt = clamp(mount.tilt - W.MOUNT_TILT_SPEED * dt, W.MOUNT_TILT_MIN, W.MOUNT_TILT_MAX);
      } else if (action === 'tilt-cw') {
        mount.tilt = clamp(mount.tilt + W.MOUNT_TILT_SPEED * dt, W.MOUNT_TILT_MIN, W.MOUNT_TILT_MAX);
      }
    }

    step(dt) {
      if (!this.sim || !this.level) return;
      const sim = this.sim;

      sim.elapsed = Math.min(sim.duration, sim.elapsed + dt);
      sim.dayProgress = clamp(sim.elapsed / sim.duration, 0, 1);

      // Update switch lock countdowns & flash timers
      Object.keys(sim.switchLocks).forEach((key) => {
        sim.switchLocks[key] = Math.max(0, sim.switchLocks[key] - dt);
        if (sim.switchLocks[key] === 0) delete sim.switchLocks[key];
      });
      Object.keys(sim.lockedBuzzFlash).forEach((key) => {
        sim.lockedBuzzFlash[key] = Math.max(0, sim.lockedBuzzFlash[key] - dt);
        if (sim.lockedBuzzFlash[key] === 0) delete sim.lockedBuzzFlash[key];
      });

      if (sim.bannerTimer > 0) {
        sim.bannerTimer = Math.max(0, sim.bannerTimer - dt);
        if (sim.bannerTimer === 0) {
          sim.bannerMessage = this.level.objectiveHint;
          sim.bannerTone = 'normal';
        }
      }

      // Apply held switch controls
      this.activeSwitches.forEach((switchId) => {
        const match = /^m(\d+)-(left|right|tilt-ccw|tilt-cw)$/.exec(switchId);
        if (!match) return;
        const mount = sim.mounts[Number(match[1])];
        if (mount) {
          this._applyMountSwitch(mount, match[2], dt);
        }
      });

      // Apply canvas pointer dragging through the exact same switch rules
      if (this.dragTarget) {
        const mount = sim.mounts[this.dragTarget.mountId];
        if (mount) {
          if (this.dragTarget.mode === 'move') {
            const dx = this.dragTarget.targetX - mount.x;
            if (Math.abs(dx) > 4) {
              this._applyMountSwitch(mount, dx < 0 ? 'left' : 'right', dt);
            }
          } else if (this.dragTarget.mode === 'tilt') {
            const dTilt = this.dragTarget.targetTilt - mount.tilt;
            if (Math.abs(dTilt) > 0.025) {
              this._applyMountSwitch(mount, dTilt < 0 ? 'tilt-ccw' : 'tilt-cw', dt);
            }
          }
        }
      }

      // Move sun, collectors, warp threads, and check snags/shade
      this._updateSolarAndEntities(dt);

      // Update EMP pulses (Levels 2 & 3)
      this._updateEmp(dt);

      // Trace rays & update collector reserves
      this._updateBeams();
      this._updateCollectorReserves(dt);
      this._updateParticles(dt);

      // Check Lose condition first
      const failedCollector = sim.collectors.find((c) => c.reserve <= 0);
      if (failedCollector) {
        this.stop();
        if (global.LoomHeliostat.AudioFX) {
          global.LoomHeliostat.AudioFX.gameOver();
        }
        if (this.callbacks.onGameOver) {
          this.callbacks.onGameOver(this._buildSummary(failedCollector));
        }
        return;
      }

      // Check Win condition (Dusk reached)
      if (sim.dayProgress >= 1) {
        this.stop();
        if (global.LoomHeliostat.AudioFX) {
          global.LoomHeliostat.AudioFX.levelWin();
        }
        if (this.callbacks.onLevelComplete) {
          this.callbacks.onLevelComplete(this._buildSummary(null));
        }
        return;
      }

      if (this.callbacks.onHudUpdate) {
        this.callbacks.onHudUpdate(sim, this.level);
      }
    }

    _updateSolarAndEntities(dt) {
      const sim = this.sim;
      const W = this.getWORLD();
      sim.sunAngle = lerp(this.level.sunSweep.startAngle, this.level.sunSweep.endAngle, sim.dayProgress);

      const sunDirX = Math.sin(sim.sunAngle);
      const sunDirY = Math.cos(sim.sunAngle);

      // Update tangled warp threads
      sim.warps.forEach((w) => {
        w.x = w.baseX + Math.sin(sim.elapsed * w.freq + w.phase) * w.ampX;
        w.y = w.baseY + Math.cos(sim.elapsed * w.freq * 0.85 + w.phase) * w.ampY;
        w.spin += dt * 1.4;
        w.hitFlash = Math.max(0, (w.hitFlash || 0) - dt * 2.5);
      });

      // Update mount shade & warp-snag states
      sim.mounts.forEach((m) => {
        let shaded = false;
        if (sim.skylightShadows.length > 0) {
          const ceilingX = m.x - ((m.railY - 48) / sunDirY) * sunDirX;
          shaded = sim.skylightShadows.some(
            (band) => Math.abs(ceilingX - band.ceilingX) < band.width * 0.5
          );
        }
        m.shaded = shaded;

        const wasSnagged = m.snagged;
        m.snagged = sim.warps.some((w) => {
          const dx = m.x - w.x;
          const dy = m.railY - w.y;
          const hitR = W.MOUNT_RADIUS + w.radius * 0.82;
          return dx * dx + dy * dy <= hitR * hitR;
        });

        if (m.snagged && !wasSnagged) {
          sim.snagEvents += 1;
          if (global.LoomHeliostat.AudioFX) {
            global.LoomHeliostat.AudioFX.snag();
          }
          this._setBanner(`${m.label} snagged in tangled warp threads! Slide clear.`, 'warn', 2.2);
        }
      });

      // Update moving collectors
      sim.collectors.forEach((c, idx) => {
        c.pulsePhase += dt * 3.5;
        let speedScale = 1.0;
        if (c.pattern === 'cadence') {
          speedScale = 0.72 + 0.45 * Math.abs(Math.sin(sim.elapsed * 0.65 + idx * 1.4));
        }
        c.x += c.dir * c.baseSpeed * speedScale * dt;
        if (c.x <= c.minX) {
          c.x = c.minX;
          c.dir = 1;
        } else if (c.x >= c.maxX) {
          c.x = c.maxX;
          c.dir = -1;
        }
      });
    }

    _updateEmp(dt) {
      const sim = this.sim;
      const emp = sim.emp;

      if (emp.pulseWave > 0) {
        emp.pulseWave = Math.max(0, emp.pulseWave - dt * 1.45);
      }

      if (!emp.enabled) return;

      emp.countdown -= dt;
      emp.warningActive = emp.countdown <= emp.warningWindow;

      if (emp.countdown <= 0) {
        emp.countdown = emp.interval;
        emp.warningActive = false;
        emp.pulseCount += 1;
        emp.pulseWave = 1.0;

        if (global.LoomHeliostat.AudioFX) {
          global.LoomHeliostat.AudioFX.empPulse();
        }

        if (sim.lastUsedSwitchId) {
          sim.switchLocks[sim.lastUsedSwitchId] = emp.lockDuration;
          sim.empLocksTriggered += 1;
          const readable = this._formatSwitchName(sim.lastUsedSwitchId);
          this._setBanner(`EMP Surge! ${readable} locked for ${emp.lockDuration.toFixed(1)}s.`, 'alert', 2.8);
        } else {
          this._setBanner('EMP Surge discharged — no active switch locked.', 'alert', 2.2);
        }
      }
    }

    _formatSwitchName(switchId) {
      const match = /^m(\d+)-(left|right|tilt-ccw|tilt-cw)$/.exec(switchId);
      if (!match) return switchId;
      const nodeNum = Number(match[1]) + 1;
      const labels = {
        left: 'Slide ◀',
        right: 'Slide ▶',
        'tilt-ccw': 'Tilt ↺',
        'tilt-cw': 'Tilt ↻'
      };
      return `Node ${nodeNum} ${labels[match[2]]}`;
    }

    _updateBeams() {
      const sim = this.sim;
      const W = this.getWORLD();

      sim.collectors.forEach((c) => {
        c.hitCount = 0;
      });

      sim.mounts.forEach((m) => {
        m.beamBlockedByWarp = false;
        const outAngle = clamp(sim.sunAngle * 0.85 + m.tilt * 1.65, -1.16, 1.16);
        const dx = Math.sin(outAngle);
        const dy = Math.cos(outAngle);

        if (m.shaded) {
          m.beam = {
            ox: m.x,
            oy: m.railY,
            ex: m.x + dx * 68,
            ey: m.railY + dy * 68,
            shaded: true,
            blockedByWarp: false,
            hitCollector: false,
            angle: outAngle
          };
          return;
        }

        if (m.snagged) {
          m.beam = null;
          return;
        }

        let tMax = (472 - m.railY) / Math.max(0.05, dy);
        if (dx < -0.001) tMax = Math.min(tMax, (24 - m.x) / dx);
        if (dx > 0.001) tMax = Math.min(tMax, (W.WIDTH - 24 - m.x) / dx);

        let warpHitT = null;
        let hitWarp = null;
        sim.warps.forEach((w) => {
          const t = rayCircleHit(m.x, m.railY, dx, dy, w.x, w.y, w.radius * 0.92);
          if (t !== null && t < tMax && (warpHitT === null || t < warpHitT)) {
            warpHitT = t;
            hitWarp = w;
          }
        });

        if (warpHitT !== null) {
          m.beamBlockedByWarp = true;
          if (hitWarp) hitWarp.hitFlash = 0.25;
          const endX = m.x + dx * warpHitT;
          const endY = m.railY + dy * warpHitT;
          m.beam = {
            ox: m.x,
            oy: m.railY,
            ex: endX,
            ey: endY,
            shaded: false,
            blockedByWarp: true,
            hitCollector: false,
            angle: outAngle
          };
          if (Math.random() < 0.32) {
            this._spawnParticle(endX, endY, '#c084fc', 45);
          }
          return;
        }

        let nearestCollector = null;
        let nearestT = tMax;
        sim.collectors.forEach((c) => {
          const t = rayCircleHit(m.x, m.railY, dx, dy, c.x, c.y - 6, W.COLLECTOR_HIT_RADIUS);
          if (t !== null && t <= nearestT) {
            nearestT = t;
            nearestCollector = c;
          }
        });

        if (nearestCollector) {
          nearestCollector.hitCount += 1;
          const endX = m.x + dx * nearestT;
          const endY = m.railY + dy * nearestT;
          m.beam = {
            ox: m.x,
            oy: m.railY,
            ex: endX,
            ey: endY,
            shaded: false,
            blockedByWarp: false,
            hitCollector: true,
            angle: outAngle
          };
          if (Math.random() < 0.35) {
            this._spawnParticle(endX, endY, '#fde047', 38);
          }
        } else {
          m.beam = {
            ox: m.x,
            oy: m.railY,
            ex: m.x + dx * tMax,
            ey: m.railY + dy * tMax,
            shaded: false,
            blockedByWarp: false,
            hitCollector: false,
            angle: outAngle
          };
        }
      });
    }

    _updateCollectorReserves(dt) {
      const sim = this.sim;
      const graceScale = sim.elapsed < 2.0 ? 0.35 : 1.0;

      sim.collectors.forEach((c) => {
        sim.totalCollectorSamples += dt;
        if (c.hitCount > 0) {
          sim.totalLitSamples += dt;
          c.litSeconds += dt;
          const multiBeamBonus = c.hitCount > 1 ? 1.32 : 1.0;
          c.reserve = clamp(c.reserve + c.chargeRate * multiBeamBonus * dt, 0, 100);
        } else {
          c.reserve = clamp(c.reserve - c.drainRate * graceScale * dt, 0, 100);
        }
        c.minReserveSeen = Math.min(c.minReserveSeen, c.reserve);
      });
    }

    _spawnParticle(x, y, color, speed) {
      if (this.sim.particles.length > 90) return;
      const a = Math.random() * Math.PI * 2;
      const s = (0.35 + Math.random() * 0.65) * speed;
      this.sim.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 12,
        life: 0.45 + Math.random() * 0.3,
        maxLife: 0.75,
        color,
        r: 1.8 + Math.random() * 2.2
      });
    }

    _updateParticles(dt) {
      const sim = this.sim;
      const W = this.getWORLD();
      for (let i = sim.particles.length - 1; i >= 0; i -= 1) {
        const p = sim.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) sim.particles.splice(i, 1);
      }

      sim.dustMotes.forEach((d) => {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.x < 10) d.x = W.WIDTH - 10;
        if (d.x > W.WIDTH - 10) d.x = 10;
        if (d.y < 55) d.y = W.HEIGHT - 80;
        if (d.y > W.HEIGHT - 80) d.y = 55;
      });
    }

    _buildSummary(failedCollector) {
      const sim = this.sim;
      const illuminationPct =
        sim.totalCollectorSamples > 0
          ? Math.round((sim.totalLitSamples / sim.totalCollectorSamples) * 100)
          : 0;
      const avgReserve =
        sim.collectors.reduce((acc, c) => acc + c.reserve, 0) / Math.max(1, sim.collectors.length);
      const minReservePct = Math.round(
        Math.min(...sim.collectors.map((c) => Math.max(0, c.minReserveSeen)))
      );

      let stars = 1;
      if (!failedCollector) {
        if (illuminationPct >= 82 && avgReserve >= 62) stars = 3;
        else if (illuminationPct >= 66 && avgReserve >= 42) stars = 2;
      } else {
        stars = 0;
      }

      return {
        levelId: this.level.id,
        levelName: this.level.name,
        won: !failedCollector,
        failedCollectorName: failedCollector ? failedCollector.name : null,
        dayProgressPct: Math.round(sim.dayProgress * 100),
        illuminationPct,
        avgReservePct: Math.round(avgReserve),
        minReservePct,
        snagEvents: sim.snagEvents,
        empLocksTriggered: sim.empLocksTriggered,
        stars
      };
    }
  }

  global.LoomHeliostat = global.LoomHeliostat || {};
  global.LoomHeliostat.HeliostatEngine = HeliostatEngine;
  global.LoomHeliostat.formatSolarTime = formatSolarTime;
  global.LoomHeliostat.rayCircleHit = rayCircleHit;
})(window);
