/* ==========================================================================
   Game State & Progression Management — G1092: Loom Heliostat
   Handles screen state, level unlocking, stars, high scores, and persistence
   ========================================================================== */

(function (global) {
  'use strict';

  const STORAGE_KEY = 'g1092_loom_heliostat_save_v1';

  const defaultSave = () => ({
    unlockedLevel: 1,
    muted: false,
    tutorialDismissed: false,
    levels: {
      1: { completed: false, stars: 0, bestIllumination: 0, bestMinReserve: 0 },
      2: { completed: false, stars: 0, bestIllumination: 0, bestMinReserve: 0 },
      3: { completed: false, stars: 0, bestIllumination: 0, bestMinReserve: 0 }
    }
  });

  function loadSave() {
    const base = defaultSave();
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;

      const unlocked = Number(parsed.unlockedLevel);
      base.unlockedLevel = Number.isFinite(unlocked) ? Math.min(3, Math.max(1, Math.floor(unlocked))) : 1;
      base.muted = Boolean(parsed.muted);
      base.tutorialDismissed = Boolean(parsed.tutorialDismissed);

      if (parsed.levels && typeof parsed.levels === 'object') {
        [1, 2, 3].forEach((id) => {
          const rec = parsed.levels[id];
          if (rec && typeof rec === 'object') {
            base.levels[id] = {
              completed: Boolean(rec.completed),
              stars: Math.min(3, Math.max(0, Number(rec.stars) || 0)),
              bestIllumination: Math.min(100, Math.max(0, Number(rec.bestIllumination) || 0)),
              bestMinReserve: Math.min(100, Math.max(0, Number(rec.bestMinReserve) || 0))
            };
          }
        });
      }

      // Enforce monotonic unlock rule based on completions
      if (base.levels[1].completed && base.unlockedLevel < 2) base.unlockedLevel = 2;
      if (base.levels[2].completed && base.unlockedLevel < 3) base.unlockedLevel = 3;
      return base;
    } catch (_err) {
      return base;
    }
  }

  function persistSave(data) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_err) {
      // Ignore storage quota or private-mode errors gracefully
    }
  }

  const saveData = loadSave();

  const appState = {
    screen: 'menu', // 'menu' | 'levels' | 'instructions' | 'game'
    previousScreen: 'menu',
    playStatus: 'idle', // 'idle' | 'playing' | 'paused' | 'complete' | 'gameover' | 'victory'
    currentLevelId: 1
  };

  const State = {
    getScreen() {
      return appState.screen;
    },
    getPreviousScreen() {
      return appState.previousScreen;
    },
    setScreen(nextScreen) {
      if (appState.screen !== nextScreen) {
        appState.previousScreen = appState.screen;
        appState.screen = nextScreen;
      }
    },
    getPlayStatus() {
      return appState.playStatus;
    },
    setPlayStatus(status) {
      appState.playStatus = status;
    },
    getCurrentLevelId() {
      return appState.currentLevelId;
    },
    setCurrentLevelId(levelId) {
      const id = Number(levelId);
      if (this.isLevelUnlocked(id)) {
        appState.currentLevelId = id;
        return true;
      }
      return false;
    },
    isLevelUnlocked(levelId) {
      const id = Number(levelId);
      return Number.isInteger(id) && id >= 1 && id <= 3 && id <= saveData.unlockedLevel;
    },
    getUnlockedLevel() {
      return saveData.unlockedLevel;
    },
    getHighestPlayableLevel() {
      return saveData.unlockedLevel;
    },
    getLevelRecord(levelId) {
      return saveData.levels[levelId] || { completed: false, stars: 0, bestIllumination: 0, bestMinReserve: 0 };
    },
    getTotalStars() {
      return [1, 2, 3].reduce((acc, id) => acc + (saveData.levels[id]?.stars || 0), 0);
    },
    getCompletedCount() {
      return [1, 2, 3].filter((id) => saveData.levels[id]?.completed).length;
    },
    isAllCompleted() {
      return this.getCompletedCount() === 3;
    },
    isMuted() {
      return saveData.muted;
    },
    setMuted(muted) {
      saveData.muted = Boolean(muted);
      persistSave(saveData);
    },
    isTutorialDismissed() {
      return saveData.tutorialDismissed;
    },
    dismissTutorial() {
      saveData.tutorialDismissed = true;
      persistSave(saveData);
    },
    recordLevelCompletion(levelId, stats) {
      const id = Number(levelId);
      if (![1, 2, 3].includes(id)) return { newlyUnlocked: null };

      const prev = saveData.levels[id];
      const stars = Math.min(3, Math.max(1, Number(stats.stars) || 1));
      const illumination = Math.round(Math.min(100, Math.max(0, Number(stats.illuminationPct) || 0)));
      const minReserve = Math.round(Math.min(100, Math.max(0, Number(stats.minReservePct) || 0)));

      saveData.levels[id] = {
        completed: true,
        stars: Math.max(prev.stars, stars),
        bestIllumination: Math.max(prev.bestIllumination, illumination),
        bestMinReserve: Math.max(prev.bestMinReserve, minReserve)
      };

      let newlyUnlocked = null;
      if (id < 3 && saveData.unlockedLevel < id + 1) {
        saveData.unlockedLevel = id + 1;
        newlyUnlocked = id + 1;
      }

      persistSave(saveData);
      return { newlyUnlocked };
    },
    resetProgress() {
      const fresh = defaultSave();
      fresh.muted = saveData.muted;
      saveData.unlockedLevel = fresh.unlockedLevel;
      saveData.tutorialDismissed = false;
      saveData.levels = fresh.levels;
      appState.currentLevelId = 1;
      persistSave(saveData);
    }
  };

  global.LoomHeliostat = global.LoomHeliostat || {};
  global.LoomHeliostat.State = State;
})(window);
