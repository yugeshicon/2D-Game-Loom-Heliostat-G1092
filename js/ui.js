/* ==========================================================================
   UI Controller & Input Management — G1092: Loom Heliostat
   Manages screens, level selection, HUD updates, tactile switches, and modals
   ========================================================================== */

(function (global) {
  'use strict';

  class UIController {
    constructor(engine, renderer) {
      this.engine = engine;
      this.renderer = renderer;
      this.State = global.LoomHeliostat.State;
      this.AudioFX = global.LoomHeliostat.AudioFX;

      this.heldKeyActions = new Set(); // 'left' | 'right' | 'tilt-ccw' | 'tilt-cw'
      this.deckButtons = new Map(); // switchId -> button element
      this.nodeModules = new Map(); // mountId -> module element
      this.collectorEls = new Map(); // collectorId -> { root, bar, pct, state }
      this.resetConfirmTimer = null;
      this.resetArmed = false;
      this.canvasPointerId = null;

      this._cacheElements();
      this._bindEvents();
      this.syncAudioButtons();
      this.renderMenu();
    }

    _cacheElements() {
      const $ = (id) => document.getElementById(id);

      this.screens = {
        menu: $('screen-menu'),
        levels: $('screen-levels'),
        instructions: $('screen-instructions'),
        game: $('screen-game')
      };

      // Menu
      this.menuProgressStrip = $('menu-progress-strip');
      this.btnPlayContinue = $('btn-play-continue');
      this.btnPlayLabel = $('btn-play-label');
      this.btnOpenLevels = $('btn-open-levels');
      this.btnOpenInstructions = $('btn-open-instructions');
      this.btnToggleAudioMenu = $('btn-toggle-audio-menu');

      // Level Select
      this.btnLevelsBack = $('btn-levels-back');
      this.btnResetProgress = $('btn-reset-progress');
      this.levelCardsGrid = $('level-cards-grid');
      this.campaignSummary = $('campaign-summary');

      // Instructions
      this.btnInstructionsBack = $('btn-instructions-back');
      this.btnInstructionsPlay = $('btn-instructions-play');

      // HUD & Game
      this.canvas = $('game-canvas');
      this.hudLevelPill = $('hud-level-pill');
      this.hudLevelName = $('hud-level-name');
      this.hudObjectiveText = $('hud-objective-text');
      this.hudSolarTime = $('hud-solar-time');
      this.hudSolarPhase = $('hud-solar-phase');
      this.hudDayProgressbar = $('hud-day-progressbar');
      this.hudDayFill = $('hud-day-fill');
      this.hudIllumination = $('hud-illumination');
      this.hudEmpChip = $('hud-emp-chip');
      this.hudEmpTimer = $('hud-emp-timer');
      this.hudCollectors = $('hud-collectors');
      this.hudLiveBanner = $('hud-live-banner');
      this.switchDeckGrid = $('switch-deck-grid');
      this.tutorialCallout = $('tutorial-callout');
      this.tutorialCalloutText = $('tutorial-callout-text');
      this.btnDismissTutorial = $('btn-dismiss-tutorial');

      this.btnHudHelp = $('btn-hud-help');
      this.btnHudAudio = $('btn-hud-audio');
      this.btnHudRestart = $('btn-hud-restart');
      this.btnHudPause = $('btn-hud-pause');

      // Modals
      this.modalBackdrop = $('modal-backdrop');
      this.modals = {
        pause: $('modal-pause'),
        complete: $('modal-complete'),
        gameover: $('modal-gameover'),
        victory: $('modal-victory'),
        help: $('modal-help')
      };

      this.pauseStageInfo = $('pause-stage-info');
      this.btnResume = $('btn-resume');
      this.btnPauseRestart = $('btn-pause-restart');
      this.btnPauseLevels = $('btn-pause-levels');
      this.btnPauseMenu = $('btn-pause-menu');

      this.completeTitle = $('complete-title');
      this.completeStars = $('complete-stars');
      this.completeSummary = $('complete-summary');
      this.completeStats = $('complete-stats');
      this.unlockNotice = $('unlock-notice');
      this.unlockNoticeText = $('unlock-notice-text');
      this.btnNextLevel = $('btn-next-level');
      this.btnCompleteReplay = $('btn-complete-replay');
      this.btnCompleteLevels = $('btn-complete-levels');
      this.btnCompleteMenu = $('btn-complete-menu');

      this.gameoverReason = $('gameover-reason');
      this.gameoverStats = $('gameover-stats');
      this.btnRetryLevel = $('btn-retry-level');
      this.btnGameoverLevels = $('btn-gameover-levels');
      this.btnGameoverMenu = $('btn-gameover-menu');

      this.victoryTotalStars = $('victory-total-stars');
      this.victoryStats = $('victory-stats');
      this.btnVictoryReplay = $('btn-victory-replay');
      this.btnVictoryLevels = $('btn-victory-levels');
      this.btnVictoryMenu = $('btn-victory-menu');

      this.btnCloseHelp = $('btn-close-help');
    }

    _bindEvents() {
      // Menu navigation
      this.btnPlayContinue.addEventListener('click', () => {
        this.AudioFX.click();
        const targetId = this.State.getHighestPlayableLevel();
        this.launchLevel(targetId);
      });

      this.btnOpenLevels.addEventListener('click', () => {
        this.AudioFX.click();
        this.showScreen('levels');
      });

      this.btnOpenInstructions.addEventListener('click', () => {
        this.AudioFX.click();
        this.showScreen('instructions');
      });

      this.btnToggleAudioMenu.addEventListener('click', () => this.toggleMute());
      this.btnHudAudio.addEventListener('click', () => this.toggleMute());

      // Level Select
      this.btnLevelsBack.addEventListener('click', () => {
        this.AudioFX.click();
        this.showScreen('menu');
      });

      this.btnResetProgress.addEventListener('click', () => this._handleResetProgress());

      // Instructions
      this.btnInstructionsBack.addEventListener('click', () => {
        this.AudioFX.click();
        const prev = this.State.getPreviousScreen();
        this.showScreen(prev === 'levels' ? 'levels' : 'menu');
      });

      this.btnInstructionsPlay.addEventListener('click', () => {
        this.AudioFX.click();
        this.launchLevel(this.State.getHighestPlayableLevel());
      });

      // HUD buttons
      this.btnHudPause.addEventListener('click', () => this.pauseGame());
      this.btnHudRestart.addEventListener('click', () => {
        this.AudioFX.click();
        this.launchLevel(this.State.getCurrentLevelId());
      });
      this.btnHudHelp.addEventListener('click', () => this.openInGameHelp());
      this.btnDismissTutorial.addEventListener('click', () => {
        this.AudioFX.click();
        this.tutorialCallout.hidden = true;
        this.State.dismissTutorial();
      });

      // Pause Modal
      this.btnResume.addEventListener('click', () => this.resumeGame());
      this.btnPauseRestart.addEventListener('click', () => {
        this.AudioFX.click();
        this.launchLevel(this.State.getCurrentLevelId());
      });
      this.btnPauseLevels.addEventListener('click', () => {
        this.AudioFX.click();
        this.exitToScreen('levels');
      });
      this.btnPauseMenu.addEventListener('click', () => {
        this.AudioFX.click();
        this.exitToScreen('menu');
      });

      // Complete Modal
      this.btnNextLevel.addEventListener('click', () => {
        this.AudioFX.click();
        const nextId = this.State.getCurrentLevelId() + 1;
        if (this.State.isLevelUnlocked(nextId)) {
          this.launchLevel(nextId);
        }
      });
      this.btnCompleteReplay.addEventListener('click', () => {
        this.AudioFX.click();
        this.launchLevel(this.State.getCurrentLevelId());
      });
      this.btnCompleteLevels.addEventListener('click', () => {
        this.AudioFX.click();
        this.exitToScreen('levels');
      });
      this.btnCompleteMenu.addEventListener('click', () => {
        this.AudioFX.click();
        this.exitToScreen('menu');
      });

      // Game Over Modal
      this.btnRetryLevel.addEventListener('click', () => {
        this.AudioFX.click();
        this.launchLevel(this.State.getCurrentLevelId());
      });
      this.btnGameoverLevels.addEventListener('click', () => {
        this.AudioFX.click();
        this.exitToScreen('levels');
      });
      this.btnGameoverMenu.addEventListener('click', () => {
        this.AudioFX.click();
        this.exitToScreen('menu');
      });

      // Victory Modal
      this.btnVictoryReplay.addEventListener('click', () => {
        this.AudioFX.click();
        this.launchLevel(3);
      });
      this.btnVictoryLevels.addEventListener('click', () => {
        this.AudioFX.click();
        this.exitToScreen('levels');
      });
      this.btnVictoryMenu.addEventListener('click', () => {
        this.AudioFX.click();
        this.exitToScreen('menu');
      });

      // Help Modal
      this.btnCloseHelp.addEventListener('click', () => this.closeInGameHelp());

      // Keyboard controls
      global.addEventListener('keydown', (e) => this._onKeyDown(e));
      global.addEventListener('keyup', (e) => this._onKeyUp(e));
      global.addEventListener('blur', () => this._clearKeyInputs());

      // Canvas pointer/touch direct interaction
      this.canvas.addEventListener('pointerdown', (e) => this._onCanvasPointerDown(e));
      this.canvas.addEventListener('pointermove', (e) => this._onCanvasPointerMove(e));
      this.canvas.addEventListener('pointerup', (e) => this._onCanvasPointerUp(e));
      this.canvas.addEventListener('pointercancel', (e) => this._onCanvasPointerUp(e));
    }

    toggleMute() {
      const next = !this.State.isMuted();
      this.State.setMuted(next);
      this.AudioFX.setMuted(next);
      if (!next) this.AudioFX.click();
      this.syncAudioButtons();
    }

    syncAudioButtons() {
      const muted = this.State.isMuted();
      this.AudioFX.setMuted(muted);
      this.btnToggleAudioMenu.setAttribute('aria-pressed', String(muted));
      this.btnToggleAudioMenu.querySelector('.btn-icon').textContent = muted ? '🔇' : '🔊';
      this.btnToggleAudioMenu.querySelector('.audio-label').textContent = muted ? 'Sound: Off' : 'Sound: On';
      this.btnHudAudio.setAttribute('aria-pressed', String(muted));
      this.btnHudAudio.textContent = muted ? '🔇' : '🔊';
    }

    showScreen(name) {
      this.closeAllModals();
      this.State.setScreen(name);
      Object.entries(this.screens).forEach(([key, el]) => {
        const active = key === name;
        el.hidden = !active;
        el.classList.toggle('screen--active', active);
      });

      if (name === 'menu') this.renderMenu();
      if (name === 'levels') this.renderLevelSelect();
    }

    exitToScreen(name) {
      this.engine.stop();
      this._clearKeyInputs();
      this.State.setPlayStatus('idle');
      this.showScreen(name);
    }

    renderMenu() {
      const unlocked = this.State.getUnlockedLevel();
      const completed = this.State.getCompletedCount();
      const totalStars = this.State.getTotalStars();

      this.menuProgressStrip.innerHTML = `
        <span><strong>${completed} / 3</strong> Stages Completed</span>
        <span>•</span>
        <span><strong>${totalStars} / 9 ★</strong> Solar Stars</span>
        <span>•</span>
        <span>Highest Unlocked: <strong>Stage ${unlocked}</strong></span>
      `;

      if (completed === 3) {
        this.btnPlayLabel.textContent = 'Replay Stage 3 (All Complete)';
      } else if (unlocked > 1) {
        this.btnPlayLabel.textContent = `Continue to Stage ${unlocked}`;
      } else {
        this.btnPlayLabel.textContent = 'Begin Stage 1';
      }
    }

    renderLevelSelect() {
      const LEVELS = global.LoomHeliostat.LEVELS;
      this.levelCardsGrid.innerHTML = '';

      LEVELS.forEach((lvl) => {
        const unlocked = this.State.isLevelUnlocked(lvl.id);
        const rec = this.State.getLevelRecord(lvl.id);
        const starsStr = rec.completed
          ? '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars)
          : '☆☆☆';

        const card = document.createElement('article');
        card.className = `panel level-card ${unlocked ? '' : 'level-card--locked'}`;
        card.setAttribute('role', 'listitem');

        const statusBadge = !unlocked
          ? '<span class="badge badge--danger">🔒 Locked</span>'
          : rec.completed
          ? '<span class="badge badge--success">✓ Completed</span>'
          : '<span class="badge badge--gold">Unlocked</span>';

        const tagsHtml = lvl.tags.map((t) => `<span class="meta-tag">${t}</span>`).join('');

        card.innerHTML = `
          <div class="level-card-top">
            <span class="level-num">${lvl.code} • ${lvl.difficulty}</span>
            ${statusBadge}
          </div>
          <h3>${lvl.name}</h3>
          <p class="level-desc">${lvl.summary}</p>
          <div class="level-meta-tags">${tagsHtml}</div>
          <div class="level-card-stats">
            <span class="stars-inline" aria-label="${rec.stars} of 3 stars">${starsStr}</span>
            <span>${rec.completed ? `Best Lit: ${rec.bestIllumination}%` : `${lvl.duration}s Shift`}</span>
          </div>
        `;

        const actionBtn = document.createElement('button');
        actionBtn.type = 'button';
        actionBtn.className = unlocked ? 'btn btn--primary' : 'btn btn--secondary';
        if (!unlocked) {
          actionBtn.disabled = true;
          actionBtn.textContent = `Complete Stage ${lvl.id - 1} to Unlock`;
        } else {
          actionBtn.textContent = rec.completed ? `Replay ${lvl.code}` : `Launch ${lvl.code}`;
          actionBtn.addEventListener('click', () => {
            this.AudioFX.click();
            this.launchLevel(lvl.id);
          });
        }
        card.appendChild(actionBtn);
        this.levelCardsGrid.appendChild(card);
      });

      const totalStars = this.State.getTotalStars();
      const completed = this.State.getCompletedCount();
      this.campaignSummary.innerHTML = `
        <span><strong>Campaign Mastery:</strong> ${completed} of 3 Tapestry Lofts Illuminated</span>
        <span><strong>Total Stars Earned:</strong> ${totalStars} / 9 ★</span>
      `;
    }

    _handleResetProgress() {
      if (!this.resetArmed) {
        this.resetArmed = true;
        this.btnResetProgress.textContent = 'Confirm Reset?';
        clearTimeout(this.resetConfirmTimer);
        this.resetConfirmTimer = setTimeout(() => {
          this.resetArmed = false;
          this.btnResetProgress.textContent = 'Reset Progress';
        }, 3500);
        return;
      }

      clearTimeout(this.resetConfirmTimer);
      this.resetArmed = false;
      this.btnResetProgress.textContent = 'Reset Progress';
      this.State.resetProgress();
      this.AudioFX.click();
      this.renderLevelSelect();
      this.renderMenu();
    }

    launchLevel(levelId) {
      if (!this.State.setCurrentLevelId(levelId)) {
        return; // Prevent launching locked levels
      }

      const level = global.LoomHeliostat.getLevelById(levelId);
      this.showScreen('game');
      this.State.setPlayStatus('playing');
      this._clearKeyInputs();

      this.hudLevelPill.textContent = `Level ${level.id}`;
      this.hudLevelName.textContent = level.name;
      this.hudObjectiveText.textContent = level.objectiveHint;

      this.engine.loadLevel(level);
      this._buildCollectorMeters(this.engine.sim);
      this._buildSwitchDeck(this.engine.sim);
      this._setupTutorialCallout(level);

      this.renderer.resize();
      this.renderer.render(this.engine.sim, level);
      this.updateHud(this.engine.sim, level);
      this.engine.start();
    }

    _setupTutorialCallout(level) {
      if (this.State.isTutorialDismissed() && level.id === 1) {
        this.tutorialCallout.hidden = true;
        return;
      }
      if (level.tutorialSteps && level.tutorialSteps.length > 0) {
        this.tutorialCalloutText.textContent = level.tutorialSteps[0];
        this.tutorialCallout.hidden = false;
      } else {
        this.tutorialCallout.hidden = true;
      }
    }

    _buildCollectorMeters(sim) {
      this.hudCollectors.innerHTML = '';
      this.collectorEls.clear();

      sim.collectors.forEach((c) => {
        const el = document.createElement('div');
        el.className = 'collector-meter';
        el.innerHTML = `
          <div class="collector-meter-top">
            <span class="collector-name" style="color:${c.accent}">${c.name}</span>
            <span class="collector-pct">80%</span>
          </div>
          <div class="collector-bar-bg">
            <div class="collector-bar-fill" style="width:80%;background:${c.accent}"></div>
          </div>
        `;
        this.hudCollectors.appendChild(el);
        this.collectorEls.set(c.id, {
          root: el,
          pct: el.querySelector('.collector-pct'),
          bar: el.querySelector('.collector-bar-fill')
        });
      });
    }

    _buildSwitchDeck(sim) {
      this.switchDeckGrid.innerHTML = '';
      this.deckButtons.clear();
      this.nodeModules.clear();

      sim.mounts.forEach((m) => {
        const mod = document.createElement('div');
        mod.className = 'node-module';
        mod.dataset.mountId = String(m.id);

        const head = document.createElement('div');
        head.className = 'node-module-head';

        const selBtn = document.createElement('button');
        selBtn.type = 'button';
        selBtn.className = 'node-select-btn';
        selBtn.innerHTML = `<span style="color:${m.color}">●</span><span>${m.label} (Key ${m.id + 1})</span>`;
        selBtn.addEventListener('click', () => {
          this.AudioFX.selectNode();
          this.engine.selectMount(m.id);
          this._syncNodeSelection(this.engine.sim);
        });

        const statusTag = document.createElement('span');
        statusTag.className = 'node-status-tag';
        statusTag.textContent = 'Ready';

        head.appendChild(selBtn);
        head.appendChild(statusTag);
        mod.appendChild(head);

        const row = document.createElement('div');
        row.className = 'node-switches-row';

        const switchDefs = [
          { action: 'left', glyph: '◀', label: 'Slide L' },
          { action: 'right', glyph: '▶', label: 'Slide R' },
          { action: 'tilt-ccw', glyph: '↺', label: 'Aim L' },
          { action: 'tilt-cw', glyph: '↻', label: 'Aim R' }
        ];

        switchDefs.forEach((def) => {
          const switchId = `m${m.id}-${def.action}`;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'loom-switch';
          btn.dataset.switchId = switchId;
          btn.innerHTML = `
            <span class="loom-switch-glyph" aria-hidden="true">${def.glyph}</span>
            <span class="loom-switch-sub">${def.label}</span>
          `;

          const press = (e) => {
            e.preventDefault();
            if (btn.setPointerCapture && e.pointerId !== undefined) {
              try {
                btn.setPointerCapture(e.pointerId);
              } catch (_err) {
                // Ignore synthetic events without active pointerId
              }
            }
            this.engine.setSwitchPressed(switchId, true);
          };
          const release = () => {
            this.engine.setSwitchPressed(switchId, false);
          };

          btn.addEventListener('pointerdown', press);
          btn.addEventListener('pointerup', release);
          btn.addEventListener('pointercancel', release);
          btn.addEventListener('lostpointercapture', release);

          row.appendChild(btn);
          this.deckButtons.set(switchId, btn);
        });

        mod.appendChild(row);
        this.switchDeckGrid.appendChild(mod);
        this.nodeModules.set(m.id, { root: mod, statusTag });
      });
    }

    _syncNodeSelection(sim) {
      if (!sim) return;
      this.nodeModules.forEach((entry, id) => {
        entry.root.classList.toggle('is-selected', id === sim.selectedMountId);
      });
    }

    updateHud(sim, level) {
      if (!sim || !level) return;

      // Solar clock & bar
      const { clock, phase } = global.LoomHeliostat.formatSolarTime(sim.dayProgress);
      this.hudSolarTime.textContent = clock;
      this.hudSolarPhase.textContent = phase;
      const pct = Math.round(sim.dayProgress * 100);
      this.hudDayFill.style.width = `${pct}%`;
      this.hudDayProgressbar.setAttribute('aria-valuenow', String(pct));

      // Illumination metric
      const illumPct =
        sim.totalCollectorSamples > 0
          ? Math.round((sim.totalLitSamples / sim.totalCollectorSamples) * 100)
          : 100;
      this.hudIllumination.textContent = `${illumPct}%`;

      // EMP metric
      if (!sim.emp.enabled) {
        this.hudEmpTimer.textContent = 'Offline';
        this.hudEmpChip.classList.remove('is-warning');
      } else {
        this.hudEmpTimer.textContent = `${sim.emp.countdown.toFixed(1)}s`;
        this.hudEmpChip.classList.toggle('is-warning', sim.emp.warningActive);
      }

      // Tutorial step rotation on Level 1 & 2/3
      if (!this.tutorialCallout.hidden && level.tutorialSteps && level.tutorialSteps.length > 1) {
        if (sim.elapsed > 14 && sim.elapsed < 30) {
          this.tutorialCalloutText.textContent = level.tutorialSteps[1];
        } else if (sim.elapsed >= 32) {
          this.tutorialCallout.hidden = true;
        }
      }

      // Live banner
      this.hudLiveBanner.textContent = sim.bannerMessage;
      this.hudLiveBanner.className = 'live-banner';
      if (sim.bannerTone === 'alert') this.hudLiveBanner.classList.add('live-banner--alert');
      if (sim.bannerTone === 'warn') this.hudLiveBanner.classList.add('live-banner--warn');

      // Collector meters
      sim.collectors.forEach((c) => {
        const ui = this.collectorEls.get(c.id);
        if (!ui) return;
        const val = Math.max(0, Math.min(100, Math.round(c.reserve)));
        ui.pct.textContent = `${val}%${c.hitCount > 0 ? ' ☀' : ''}`;
        ui.bar.style.width = `${val}%`;
        ui.bar.style.background = val > 55 ? '#34d399' : val > 28 ? '#fbbf24' : '#f87171';
        ui.root.classList.toggle('is-lit', c.hitCount > 0);
        ui.root.classList.toggle('is-critical', val < 28);
      });

      // Switch deck states & node tags
      this._syncNodeSelection(sim);
      sim.mounts.forEach((m) => {
        const entry = this.nodeModules.get(m.id);
        if (!entry) return;
        entry.statusTag.className = 'node-status-tag';
        if (m.snagged) {
          entry.statusTag.textContent = 'Snagged!';
          entry.statusTag.classList.add('is-snagged');
        } else if (m.shaded) {
          entry.statusTag.textContent = 'Shaded';
          entry.statusTag.classList.add('is-shaded');
        } else if (m.beamBlockedByWarp) {
          entry.statusTag.textContent = 'Warp Blocked';
          entry.statusTag.classList.add('is-snagged');
        } else if (m.beam && m.beam.hitCollector) {
          entry.statusTag.textContent = 'Illuminating ☀';
        } else {
          entry.statusTag.textContent = 'Online';
        }
      });

      this.deckButtons.forEach((btn, switchId) => {
        const lockSec = sim.switchLocks[switchId] || 0;
        const isLocked = lockSec > 0;
        const isActive = this.engine.activeSwitches.has(switchId);
        const isTarget = sim.emp.enabled && !isLocked && sim.lastUsedSwitchId === switchId;
        const sub = btn.querySelector('.loom-switch-sub');

        btn.classList.toggle('is-locked', isLocked);
        btn.classList.toggle('is-active', !isLocked && isActive);
        btn.classList.toggle('is-emp-target', isTarget);

        if (isLocked) {
          sub.textContent = `🔒 ${lockSec.toFixed(1)}s`;
        } else {
          const action = switchId.split('-').slice(1).join('-');
          const defaultLabels = {
            left: 'Slide L',
            right: 'Slide R',
            'tilt-ccw': 'Aim L',
            'tilt-cw': 'Aim R'
          };
          sub.textContent = defaultLabels[action] || '';
        }
      });
    }

    // =======================================================================
    // Pause, Help, Completion, Game Over & Victory Modals
    // =======================================================================

    closeAllModals() {
      this.modalBackdrop.hidden = true;
      Object.values(this.modals).forEach((m) => {
        m.hidden = true;
      });
    }

    _openModal(modalKey) {
      this.closeAllModals();
      this.modalBackdrop.hidden = false;
      this.modals[modalKey].hidden = false;
    }

    pauseGame() {
      if (this.State.getScreen() !== 'game' || this.State.getPlayStatus() !== 'playing') return;
      this._clearKeyInputs();
      this.engine.pause();
      this.State.setPlayStatus('paused');
      const lvl = global.LoomHeliostat.getLevelById(this.State.getCurrentLevelId());
      this.pauseStageInfo.textContent = `${lvl.code} — ${lvl.name}`;
      this.AudioFX.click();
      this._openModal('pause');
      this.btnResume.focus();
    }

    resumeGame() {
      if (this.State.getPlayStatus() !== 'paused') return;
      this.closeAllModals();
      this.State.setPlayStatus('playing');
      this.AudioFX.click();
      this.engine.resume();
    }

    openInGameHelp() {
      if (this.State.getScreen() !== 'game') return;
      if (this.State.getPlayStatus() === 'playing') {
        this._clearKeyInputs();
        this.engine.pause();
        this.State.setPlayStatus('paused');
      }
      this.AudioFX.click();
      this._openModal('help');
      this.btnCloseHelp.focus();
    }

    closeInGameHelp() {
      this.closeAllModals();
      if (this.State.getScreen() === 'game' && this.State.getPlayStatus() === 'paused') {
        this.State.setPlayStatus('playing');
        this.engine.resume();
      }
    }

    handleLevelComplete(summary) {
      this._clearKeyInputs();
      const { newlyUnlocked } = this.State.recordLevelCompletion(summary.levelId, summary);

      if (summary.levelId === 3) {
        this.State.setPlayStatus('victory');
        this.showFinalVictory(summary);
        return;
      }

      this.State.setPlayStatus('complete');
      this.completeTitle.textContent = `${summary.levelName} Illuminated!`;
      this.completeStars.textContent = '★'.repeat(summary.stars) + '☆'.repeat(3 - summary.stars);
      this.completeSummary.textContent =
        'All moving dye-collectors remained radiant from dawn through dusk.';

      this.completeStats.innerHTML = `
        <div class="stat-box"><span class="stat-box-label">Illumination</span><span class="stat-box-val">${summary.illuminationPct}%</span></div>
        <div class="stat-box"><span class="stat-box-label">Lowest Reserve</span><span class="stat-box-val">${summary.minReservePct}%</span></div>
        <div class="stat-box"><span class="stat-box-label">EMP Locks Survived</span><span class="stat-box-val">${summary.empLocksTriggered}</span></div>
        <div class="stat-box"><span class="stat-box-label">Warp Snags</span><span class="stat-box-val">${summary.snagEvents}</span></div>
      `;

      if (newlyUnlocked) {
        const nextLvl = global.LoomHeliostat.getLevelById(newlyUnlocked);
        this.unlockNoticeText.textContent = `Stage ${newlyUnlocked} Unlocked: ${nextLvl.name}!`;
        this.unlockNotice.hidden = false;
      } else {
        this.unlockNotice.hidden = true;
      }

      const nextAvailable = this.State.isLevelUnlocked(summary.levelId + 1);
      this.btnNextLevel.hidden = !nextAvailable;
      if (nextAvailable) {
        this.btnNextLevel.textContent = `Continue to Stage ${summary.levelId + 1}`;
      }

      this._openModal('complete');
      this.btnNextLevel.focus();
    }

    showFinalVictory(lastSummary) {
      const totalStars = this.State.getTotalStars();
      this.victoryTotalStars.textContent = `${totalStars} / 9 ★`;

      const rows = [1, 2, 3].map((id) => {
        const lvl = global.LoomHeliostat.getLevelById(id);
        const rec = this.State.getLevelRecord(id);
        return `
          <div class="stat-box">
            <span class="stat-box-label">${lvl.code}: ${lvl.name}</span>
            <span class="stat-box-val">${'★'.repeat(rec.stars)}${'☆'.repeat(3 - rec.stars)} (${rec.bestIllumination}%)</span>
          </div>
        `;
      });
      rows.push(`
        <div class="stat-box">
          <span class="stat-box-label">Twilight Shift Lit</span>
          <span class="stat-box-val">${lastSummary.illuminationPct}%</span>
        </div>
      `);

      this.victoryStats.innerHTML = rows.join('');
      this._openModal('victory');
      this.btnVictoryReplay.focus();
    }

    handleGameOver(summary) {
      this._clearKeyInputs();
      this.State.setPlayStatus('gameover');

      this.gameoverReason.textContent = `${summary.failedCollectorName} cooled to 0% at ${summary.dayProgressPct}% through the solar day.`;
      this.gameoverStats.innerHTML = `
        <div class="stat-box"><span class="stat-box-label">Day Progress</span><span class="stat-box-val">${summary.dayProgressPct}%</span></div>
        <div class="stat-box"><span class="stat-box-label">Illumination</span><span class="stat-box-val">${summary.illuminationPct}%</span></div>
        <div class="stat-box"><span class="stat-box-label">EMP Locks</span><span class="stat-box-val">${summary.empLocksTriggered}</span></div>
        <div class="stat-box"><span class="stat-box-label">Warp Snags</span><span class="stat-box-val">${summary.snagEvents}</span></div>
      `;

      this._openModal('gameover');
      this.btnRetryLevel.focus();
    }

    // =======================================================================
    // Keyboard & Canvas Pointer Controls
    // =======================================================================

    _syncHeldSwitches() {
      const sim = this.engine.sim;
      if (!sim) return;
      const selectedId = sim.selectedMountId;
      // Clear previous keyboard-driven mount switches, then re-apply to selected node
      sim.mounts.forEach((m) => {
        ['left', 'right', 'tilt-ccw', 'tilt-cw'].forEach((act) => {
          this.engine.setSwitchPressed(`m${m.id}-${act}`, false);
        });
      });
      this.heldKeyActions.forEach((act) => {
        this.engine.setSwitchPressed(`m${selectedId}-${act}`, true);
      });
    }

    _clearKeyInputs() {
      this.heldKeyActions.clear();
      this.engine.clearAllInputs();
    }

    _mapKeyToAction(key) {
      const k = key.toLowerCase();
      if (k === 'a' || key === 'arrowleft') return 'left';
      if (k === 'd' || key === 'arrowright') return 'right';
      if (k === 'w' || key === 'arrowup') return 'tilt-ccw';
      if (k === 's' || key === 'arrowdown') return 'tilt-cw';
      return null;
    }

    _onKeyDown(e) {
      const screen = this.State.getScreen();
      const status = this.State.getPlayStatus();

      if (screen !== 'game') return;

      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (!this.modals.help.hidden) {
          this.closeInGameHelp();
        } else if (status === 'playing') {
          this.pauseGame();
        } else if (status === 'paused') {
          this.resumeGame();
        }
        return;
      }

      if (e.key === ' ' && (status === 'playing' || status === 'paused')) {
        e.preventDefault();
        if (status === 'playing') this.pauseGame();
        else this.resumeGame();
        return;
      }

      if (e.key.toLowerCase() === 'r' && status !== 'idle') {
        e.preventDefault();
        this.launchLevel(this.State.getCurrentLevelId());
        return;
      }

      if (status !== 'playing') return;

      if (e.key === 'Tab') {
        e.preventDefault();
        this.engine.cycleMount();
        this.AudioFX.selectNode();
        this._syncHeldSwitches();
        return;
      }

      if (['1', '2', '3'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (this.engine.sim && idx < this.engine.sim.mounts.length) {
          this.engine.selectMount(idx);
          this.AudioFX.selectNode();
          this._syncHeldSwitches();
        }
        return;
      }

      const action = this._mapKeyToAction(e.key);
      if (action) {
        e.preventDefault();
        if (!this.heldKeyActions.has(action)) {
          this.heldKeyActions.add(action);
          this._syncHeldSwitches();
        }
      }
    }

    _onKeyUp(e) {
      const action = this._mapKeyToAction(e.key);
      if (action && this.heldKeyActions.has(action)) {
        this.heldKeyActions.delete(action);
        if (this.State.getPlayStatus() === 'playing') {
          this._syncHeldSwitches();
        }
      }
    }

    _clientToWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const W = global.LoomHeliostat.WORLD.WIDTH;
      const H = global.LoomHeliostat.WORLD.HEIGHT;
      return {
        x: ((clientX - rect.left) / rect.width) * W,
        y: ((clientY - rect.top) / rect.height) * H
      };
    }

    _onCanvasPointerDown(e) {
      if (this.State.getPlayStatus() !== 'playing' || !this.engine.sim) return;
      const pt = this._clientToWorld(e.clientX, e.clientY);
      const sim = this.engine.sim;

      // Check if clicking near a heliostat mount first
      let nearest = null;
      let nearestDist = 48;
      sim.mounts.forEach((m) => {
        const d = Math.hypot(pt.x - m.x, pt.y - m.railY);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = m;
        }
      });

      this.canvasPointerId = e.pointerId;
      if (this.canvas.setPointerCapture) {
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch (_err) {
          // Ignore
        }
      }

      if (nearest) {
        this.AudioFX.selectNode();
        this.engine.setCanvasDrag({
          mountId: nearest.id,
          mode: 'move',
          targetX: pt.x
        });
        return;
      }

      // Check if clicking directly on a rail to slide selected/nearest rail mount
      let railMount = null;
      let railDist = 30;
      sim.mounts.forEach((m) => {
        const d = Math.abs(pt.y - m.railY);
        if (d < railDist && pt.x >= m.minX - 24 && pt.x <= m.maxX + 24) {
          railDist = d;
          railMount = m;
        }
      });

      if (railMount) {
        this.engine.setCanvasDrag({
          mountId: railMount.id,
          mode: 'move',
          targetX: pt.x
        });
        return;
      }

      // Otherwise clicking in lower loft aims the selected mount's mirror toward pointer
      const sel = sim.mounts[sim.selectedMountId];
      if (sel && pt.y > sel.railY + 20) {
        const desiredOut = Math.atan2(pt.x - sel.x, pt.y - sel.railY);
        const desiredTilt = (desiredOut - sim.sunAngle * 0.85) / 1.65;
        this.engine.setCanvasDrag({
          mountId: sel.id,
          mode: 'tilt',
          targetTilt: desiredTilt
        });
      }
    }

    _onCanvasPointerMove(e) {
      if (this.canvasPointerId !== e.pointerId || !this.engine.dragTarget || !this.engine.sim) return;
      const pt = this._clientToWorld(e.clientX, e.clientY);
      const drag = this.engine.dragTarget;
      const mount = this.engine.sim.mounts[drag.mountId];
      if (!mount) return;

      if (drag.mode === 'move') {
        drag.targetX = pt.x;
      } else if (drag.mode === 'tilt') {
        const desiredOut = Math.atan2(pt.x - mount.x, Math.max(40, pt.y - mount.railY));
        drag.targetTilt = (desiredOut - this.engine.sim.sunAngle * 0.85) / 1.65;
      }
    }

    _onCanvasPointerUp(e) {
      if (this.canvasPointerId === e.pointerId) {
        this.canvasPointerId = null;
        this.engine.setCanvasDrag(null);
      }
    }
  }

  global.LoomHeliostat = global.LoomHeliostat || {};
  global.LoomHeliostat.UIController = UIController;
})(window);
