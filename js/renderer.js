/* ==========================================================================
   2D Tapestry Weaving Loft Renderer — G1092: Loom Heliostat
   Renders sunlit clerestory, shuttle-weft rails, mirror mounts, beams,
   tangled warp snarls, moving dye-vat collectors, and EMP coils.
   ========================================================================== */

(function (global) {
  'use strict';

  const NS = (global.LoomHeliostat = global.LoomHeliostat || {});
  const ROOF_Y = 28;
  const FLOOR_Y = 472;

  function lerpRgb(a, b, t) {
    const r = Math.round(a[0] + (b[0] - a[0]) * t);
    const g = Math.round(a[1] + (b[1] - a[1]) * t);
    const bl = Math.round(a[2] + (b[2] - a[2]) * t);
    return `rgb(${r}, ${g}, ${bl})`;
  }

  function skyTint(p) {
    const dawn = [88, 52, 62];
    const noon = [64, 92, 126];
    const dusk = [54, 34, 74];
    if (p < 0.5) return lerpRgb(dawn, noon, p * 2);
    return lerpRgb(noon, dusk, (p - 0.5) * 2);
  }

  class LoftRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.dpr = 1;
      this.resize();
    }

    resize() {
      const WORLD = NS.WORLD || { WIDTH: 960, HEIGHT: 540 };
      const dpr = Math.min(2, global.devicePixelRatio || 1);
      this.dpr = dpr;
      this.canvas.width = WORLD.WIDTH * dpr;
      this.canvas.height = WORLD.HEIGHT * dpr;
    }

    render(sim, level) {
      if (!sim || !level) return;
      const WORLD = NS.WORLD;
      const W = WORLD.WIDTH;
      const H = WORLD.HEIGHT;
      const ctx = this.ctx;

      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      this._drawLoftBackdrop(ctx, sim, W, H);
      this._drawSkylightShadows(ctx, sim, W);
      this._drawDust(ctx, sim);
      this._drawRails(ctx, sim);
      this._drawBeams(ctx, sim);
      this._drawWarps(ctx, sim);
      this._drawMounts(ctx, sim);
      this._drawFloorAndCollectors(ctx, sim, W, H);

      if (sim.emp.enabled) {
        this._drawEmpCoil(ctx, sim, level, W);
      }

      this._drawParticles(ctx, sim);
      ctx.restore();
    }

    _drawLoftBackdrop(ctx, sim, W, H) {
      const wall = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
      wall.addColorStop(0, '#201610');
      wall.addColorStop(0.55, '#2b1e16');
      wall.addColorStop(1, '#1a120d');
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, W, FLOOR_Y);

      // Clerestory Sky Ribbon
      ctx.fillStyle = skyTint(sim.dayProgress);
      ctx.fillRect(34, 4, W - 68, ROOF_Y);

      // Moving Sun Orb along top clerestory
      const sunX = 110 + sim.dayProgress * (W - 220);
      const sunY = 20 - Math.sin(sim.dayProgress * Math.PI) * 9;
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, 30);
      sunGlow.addColorStop(0, '#fef9c3');
      sunGlow.addColorStop(0.45, 'rgba(251, 191, 36, 0.72)');
      sunGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
      ctx.fill();

      // Decorative Wall Tapestries
      const tapestries = [
        { x: 48, w: 66, h: 175, fill: '#6b2528', trim: '#d4a34c' },
        { x: 447, w: 66, h: 155, fill: '#2a3d66', trim: '#d4a34c' },
        { x: 846, w: 66, h: 175, fill: '#6b2528', trim: '#d4a34c' }
      ];
      for (const t of tapestries) {
        ctx.save();
        ctx.globalAlpha = 0.32;
        ctx.fillStyle = t.fill;
        ctx.fillRect(t.x, 76, t.w, t.h);
        ctx.strokeStyle = t.trim;
        ctx.lineWidth = 2;
        ctx.strokeRect(t.x + 5, 81, t.w - 10, t.h - 10);
        ctx.beginPath();
        ctx.moveTo(t.x + t.w * 0.5, 108);
        ctx.lineTo(t.x + t.w - 14, 152);
        ctx.lineTo(t.x + t.w * 0.5, 196);
        ctx.lineTo(t.x + 14, 152);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }

      // Loft Timber Pillars & Sash
      ctx.fillStyle = '#38251a';
      ctx.fillRect(0, 0, W, 8);
      ctx.fillRect(0, 0, 20, H);
      ctx.fillRect(W - 20, 0, 20, H);
      ctx.fillStyle = '#2d1e15';
      ctx.fillRect(20, ROOF_Y - 3, W - 40, 7);

      ctx.fillStyle = 'rgba(18, 12, 8, 0.42)';
      for (let rx = 160; rx < W - 80; rx += 160) {
        ctx.fillRect(rx - 5, ROOF_Y + 2, 10, FLOOR_Y - ROOF_Y);
      }
    }

    _drawSkylightShadows(ctx, sim, W) {
      // Soft ambient sun wash
      const shift = (FLOOR_Y - ROOF_Y) * Math.tan(sim.sunAngle);
      const wash = ctx.createLinearGradient(W * 0.5, ROOF_Y, W * 0.5 + shift * 0.4, FLOOR_Y);
      wash.addColorStop(0, 'rgba(253, 224, 71, 0.13)');
      wash.addColorStop(1, 'rgba(251, 191, 36, 0.01)');
      ctx.fillStyle = wash;
      ctx.fillRect(20, ROOF_Y, W - 40, FLOOR_Y - ROOF_Y);

      // Level 3 Vaulted Shadow Columns
      for (const sh of sim.skylightShadows) {
        const half = sh.width * 0.5;
        const tx1 = sh.ceilingX - half;
        const tx2 = sh.ceilingX + half;
        const bx1 = tx1 + shift;
        const bx2 = tx2 + shift;

        // Roof beam cap
        ctx.fillStyle = '#473022';
        ctx.fillRect(tx1, ROOF_Y - 5, sh.width, 11);

        // Cast shadow band
        ctx.fillStyle = 'rgba(10, 7, 5, 0.55)';
        ctx.beginPath();
        ctx.moveTo(tx1, ROOF_Y + 4);
        ctx.lineTo(tx2, ROOF_Y + 4);
        ctx.lineTo(bx2, FLOOR_Y);
        ctx.lineTo(bx1, FLOOR_Y);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 224, 150, 0.12)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    _drawDust(ctx, sim) {
      for (const d of sim.dustMotes) {
        ctx.fillStyle = `rgba(254, 243, 199, ${d.alpha})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawRails(ctx, sim) {
      for (const m of sim.mounts) {
        // Oak backing rail
        ctx.strokeStyle = '#4b3425';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(m.minX - 16, m.railY);
        ctx.lineTo(m.maxX + 16, m.railY);
        ctx.stroke();

        // Brass weft track
        ctx.strokeStyle = '#c89b3c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(m.minX - 12, m.railY);
        ctx.lineTo(m.maxX + 12, m.railY);
        ctx.stroke();

        // Notch ticks
        ctx.strokeStyle = 'rgba(254, 240, 180, 0.28)';
        ctx.lineWidth = 1.5;
        for (let tx = m.minX; tx <= m.maxX; tx += 48) {
          ctx.beginPath();
          ctx.moveTo(tx, m.railY - 5);
          ctx.lineTo(tx, m.railY + 5);
          ctx.stroke();
        }

        // End stops
        ctx.fillStyle = '#e5b85c';
        ctx.beginPath();
        ctx.arc(m.minX - 12, m.railY, 4.5, 0, Math.PI * 2);
        ctx.arc(m.maxX + 12, m.railY, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawBeams(ctx, sim) {
      for (const m of sim.mounts) {
        const b = m.beam;
        if (!b) continue;

        if (b.shaded) {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
          ctx.lineWidth = 4;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(b.ox, b.oy);
          ctx.lineTo(b.ex, b.ey);
          ctx.stroke();
          ctx.setLineDash([]);
          continue;
        }

        // Incoming sun shaft onto mirror
        const sunTopX = m.x - (m.railY - ROOF_Y) * Math.tan(sim.sunAngle);
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.22)';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(sunTopX, ROOF_Y + 2);
        ctx.lineTo(m.x, m.railY - 8);
        ctx.stroke();

        const isHit = Boolean(b.hitCollector);
        const isWarp = b.blockedByWarp;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = isWarp
          ? 'rgba(248, 113, 113, 0.28)'
          : isHit
            ? 'rgba(253, 224, 71, 0.36)'
            : 'rgba(245, 158, 11, 0.22)';
        ctx.lineWidth = isHit ? 18 : 13;
        ctx.beginPath();
        ctx.moveTo(b.ox, b.oy);
        ctx.lineTo(b.ex, b.ey);
        ctx.stroke();

        ctx.strokeStyle = isWarp ? 'rgba(252, 165, 165, 0.85)' : isHit ? '#fef9c3' : 'rgba(253, 224, 71, 0.85)';
        ctx.lineWidth = isHit ? 5 : 3.5;
        ctx.beginPath();
        ctx.moveTo(b.ox, b.oy);
        ctx.lineTo(b.ex, b.ey);
        ctx.stroke();

        if (isHit) {
          ctx.fillStyle = 'rgba(254, 249, 195, 0.8)';
          ctx.beginPath();
          ctx.arc(b.ex, b.ey, 8, 0, Math.PI * 2);
          ctx.fill();
        } else if (isWarp) {
          ctx.strokeStyle = '#fca5a5';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(b.ex, b.ey, 9, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    _drawWarps(ctx, sim) {
      for (const w of sim.warps) {
        ctx.save();
        ctx.translate(w.x, w.y);

        const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, w.radius + 10);
        aura.addColorStop(0, w.hitFlash > 0 ? 'rgba(248, 113, 113, 0.55)' : 'rgba(248, 113, 113, 0.24)');
        aura.addColorStop(1, 'rgba(248, 113, 113, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, w.radius + 10, 0, Math.PI * 2);
        ctx.fill();

        // Hanging warp guide strings
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.32)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-6, -w.y + ROOF_Y);
        ctx.lineTo(-2, -6);
        ctx.moveTo(6, -w.y + ROOF_Y);
        ctx.lineTo(2, -6);
        ctx.stroke();

        // Tangled loops
        const rot = sim.elapsed * 0.9;
        for (let i = 0; i < 4; i++) {
          ctx.save();
          ctx.rotate(rot + (i * Math.PI) / 4);
          ctx.strokeStyle = i % 2 === 0 ? '#f87171' : '#fdba74';
          ctx.lineWidth = 2.3;
          ctx.beginPath();
          ctx.ellipse(0, 0, w.radius * 0.85, w.radius * 0.42, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        ctx.fillStyle = '#991b1b';
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _drawMounts(ctx, sim) {
      for (const m of sim.mounts) {
        const isSelected = m.id === sim.selectedMountId;
        ctx.save();
        ctx.translate(m.x, m.railY);

        if (isSelected) {
          ctx.strokeStyle = '#fde68a';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(0, 0, 29, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Carriage
        ctx.fillStyle = m.snagged ? '#991b1b' : '#523827';
        ctx.strokeStyle = isSelected ? '#fde68a' : m.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-18, -11, 36, 22, 6);
        ctx.fill();
        ctx.stroke();

        // Mirror plate rotated by tilt
        ctx.save();
        ctx.rotate(m.tilt);
        ctx.fillStyle = '#c89b3c';
        ctx.fillRect(-20, -4, 40, 8);
        ctx.fillStyle = m.shaded ? '#64748b' : '#fef3c7';
        ctx.fillRect(-18, -2, 36, 5);
        ctx.restore();

        // Node badge
        ctx.fillStyle = isSelected ? m.color : '#261a12';
        ctx.strokeStyle = m.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, -21, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isSelected ? '#1a120c' : '#fef3c7';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(m.id + 1), 0, -20.5);

        if (m.shaded) {
          ctx.fillStyle = '#cbd5e1';
          ctx.font = 'bold 10px sans-serif';
          ctx.fillText('SHADED', 0, 24);
        } else if (m.snagged) {
          ctx.fillStyle = '#fca5a5';
          ctx.font = 'bold 10px sans-serif';
          ctx.fillText('SNAG!', 0, 24);
        }

        ctx.restore();
      }
    }

    _drawFloorAndCollectors(ctx, sim, W, H) {
      ctx.fillStyle = '#291c14';
      ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
      ctx.strokeStyle = '#8b683c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, FLOOR_Y);
      ctx.lineTo(W, FLOOR_Y);
      ctx.stroke();

      for (const c of sim.collectors) {
        ctx.strokeStyle = 'rgba(200, 155, 60, 0.34)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(c.minX, c.y + 18);
        ctx.lineTo(c.maxX, c.y + 18);
        ctx.stroke();
      }

      for (const c of sim.collectors) {
        ctx.save();
        ctx.translate(c.x, c.y);

        if (c.hitCount > 0) {
          const glow = ctx.createRadialGradient(0, -12, 6, 0, -12, 48);
          glow.addColorStop(0, c.glow || 'rgba(253, 224, 71, 0.55)');
          glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(0, -12, 48, 0, Math.PI * 2);
          ctx.fill();
        }

        // Wheels
        ctx.fillStyle = '#c89b3c';
        ctx.beginPath();
        ctx.arc(-16, 17, 5, 0, Math.PI * 2);
        ctx.arc(16, 17, 5, 0, Math.PI * 2);
        ctx.fill();

        // Chassis
        ctx.fillStyle = '#38251a';
        ctx.strokeStyle = c.hitCount > 0 ? '#fde68a' : c.reserve < 28 ? '#f87171' : '#c89b3c';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-24, -4, 48, 20, 6);
        ctx.fill();
        ctx.stroke();

        // Receiver Dome
        ctx.fillStyle = c.hitCount > 0 ? '#fef08a' : c.accent;
        ctx.beginPath();
        ctx.arc(0, -12, 18, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Reserve gauge
        const pct = Math.max(0, Math.min(1, c.reserve / 100));
        ctx.fillStyle = 'rgba(15, 10, 7, 0.85)';
        ctx.fillRect(-20, 2, 40, 7);
        ctx.fillStyle = pct > 0.55 ? '#34d399' : pct > 0.28 ? '#fbbf24' : '#f87171';
        ctx.fillRect(-19, 3, 38 * pct, 5);

        ctx.fillStyle = '#f6eedc';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(c.name, 0, 36);
        ctx.restore();
      }
    }

    _drawEmpCoil(ctx, sim, level, W) {
      const cx = W * 0.5;
      const cy = 48;
      const emp = sim.emp;
      const ratio = 1 - Math.max(0, Math.min(1, emp.countdown / level.emp.interval));

      ctx.save();
      ctx.translate(cx, cy);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = emp.warningActive ? '#a5f3fc' : '#38bdf8';
      ctx.lineWidth = emp.warningActive ? 4 : 3;
      ctx.beginPath();
      ctx.arc(0, 0, 19, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = emp.warningActive ? '#38bdf8' : '#0f293a';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = emp.warningActive ? '#082f49' : '#bae6fd';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚡', 0, 1);
      ctx.restore();

      if (emp.pulseWave > 0) {
        const radius = (1 - emp.pulseWave) * 560;
        ctx.save();
        ctx.strokeStyle = `rgba(56, 189, 248, ${emp.pulseWave * 0.78})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawParticles(ctx, sim) {
      for (const p of sim.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  NS.LoftRenderer = LoftRenderer;
})(window);
