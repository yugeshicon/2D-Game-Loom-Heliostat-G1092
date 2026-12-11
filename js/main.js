/* ==========================================================================
   Application Bootstrap — G1092: Loom Heliostat
   Connects Engine, Renderer, and UIController cleanly on DOMContentLoaded
   ========================================================================== */

(function (global) {
  'use strict';

  function boot() {
    const canvas = document.getElementById('game-canvas');
    if (!canvas) return;

    const renderer = new global.LoomHeliostat.LoftRenderer(canvas);
    let ui = null;

    const engine = new global.LoomHeliostat.HeliostatEngine({
      onRender: (sim, level) => {
        renderer.render(sim, level);
      },
      onHudUpdate: (sim, level) => {
        if (ui) ui.updateHud(sim, level);
      },
      onStateSync: (sim, level) => {
        renderer.render(sim, level);
        if (ui) ui.updateHud(sim, level);
      },
      onLevelComplete: (summary) => {
        if (ui) ui.handleLevelComplete(summary);
      },
      onGameOver: (summary) => {
        if (ui) ui.handleGameOver(summary);
      }
    });

    ui = new global.LoomHeliostat.UIController(engine, renderer);

    global.addEventListener('resize', () => {
      renderer.resize();
      if (engine.sim && engine.level) {
        renderer.render(engine.sim, engine.level);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
