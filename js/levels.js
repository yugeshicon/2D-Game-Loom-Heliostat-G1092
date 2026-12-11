/* ==========================================================================
   Level Definitions — G1092: Loom Heliostat
   Three distinct progressive stages inside sunlit tapestry weaving lofts
   ========================================================================== */

(function (global) {
  'use strict';

  const WORLD = {
    WIDTH: 960,
    HEIGHT: 540,
    COLLECTOR_Y: 446,
    MOUNT_MOVE_SPEED: 225, // px/sec along weft shuttle rail
    MOUNT_TILT_SPEED: 1.45, // rad/sec mirror tilt rate
    MOUNT_TILT_MIN: -0.78,
    MOUNT_TILT_MAX: 0.78,
    MOUNT_RADIUS: 22,
    COLLECTOR_HIT_RADIUS: 34
  };

  const LEVELS = [
    {
      id: 1,
      code: 'Stage 01',
      name: 'Dawn Calibration',
      difficulty: 'Introduction',
      summary:
        'Learn shuttle-weft heliostat tracking across a two-node mirror array. Keep the moving Amber collector lit from dawn until dusk with clear loft airways.',
      objectiveHint: 'Track the moving Amber collector all day using Node 1 & Node 2.',
      duration: 48, // seconds
      sunSweep: { startAngle: 0.36, endAngle: -0.36 },
      tags: ['2 Heliostat Nodes', '1 Moving Collector', 'No EMP • No Warp Snarls'],
      tutorialSteps: [
        'Welcome to the Dawn Loft! Slide mirrors along weft rails (A/D or ◀/▶) and tilt angles (W/S or ↺/↻) to aim sunbeams onto the moving Amber collector.',
        'Switch between Node 1 and Node 2 (keys 1 / 2 or Tab) as the sun arcs overhead so the collector never cools down!'
      ],
      mounts: [
        {
          id: 0,
          label: 'Node 1',
          color: '#fbbf24',
          railY: 162,
          minX: 110,
          maxX: 520,
          startX: 250,
          startTilt: 0.1
        },
        {
          id: 1,
          label: 'Node 2',
          color: '#f59e0b',
          railY: 226,
          minX: 430,
          maxX: 850,
          startX: 670,
          startTilt: -0.22
        }
      ],
      collectors: [
        {
          id: 'amber',
          name: 'Amber Dye Vat',
          accent: '#f59e0b',
          glow: 'rgba(245, 158, 11, 0.5)',
          minX: 170,
          maxX: 790,
          startX: 440,
          speed: 64,
          startReserve: 85,
          drainRate: 8.5,
          chargeRate: 23,
          pattern: 'sweep'
        }
      ],
      emp: {
        enabled: false,
        interval: 0,
        warningWindow: 0,
        lockDuration: 0
      },
      warpThreads: [],
      skylightShadows: []
    },
    {
      id: 2,
      code: 'Stage 02',
      name: 'High Noon Weave',
      difficulty: 'Intermediate',
      summary:
        'Operate a three-node heliostat array to sustain two moving dye-collectors while periodic EMP surges lock your most recently used switch and tangled warp threads patrol the loft.',
      objectiveHint: 'Sustain 2 collectors! Pivot nodes when EMP locks your last switch; avoid warp snarls.',
      duration: 62,
      sunSweep: { startAngle: 0.44, endAngle: -0.44 },
      tags: ['3 Heliostat Nodes', '2 Moving Collectors', 'EMP Locks • 2 Warp Snarls'],
      tutorialSteps: [
        'EMP Coils active! Every 9s an EMP locks your most recently used switch for 4s—pivot to another node or tilt/slide axis!',
        'Watch out for swaying Tangled Warp Threads: they scatter sunbeams and snag mirror mounts on contact.'
      ],
      mounts: [
        {
          id: 0,
          label: 'Node 1',
          color: '#fbbf24',
          railY: 144,
          minX: 90,
          maxX: 460,
          startX: 220,
          startTilt: 0.06
        },
        {
          id: 1,
          label: 'Node 2',
          color: '#38bdf8',
          railY: 202,
          minX: 280,
          maxX: 680,
          startX: 480,
          startTilt: 0.0
        },
        {
          id: 2,
          label: 'Node 3',
          color: '#fb7185',
          railY: 256,
          minX: 490,
          maxX: 870,
          startX: 710,
          startTilt: -0.14
        }
      ],
      collectors: [
        {
          id: 'crimson',
          name: 'Crimson Vat',
          accent: '#fb7185',
          glow: 'rgba(251, 113, 133, 0.5)',
          minX: 130,
          maxX: 520,
          startX: 260,
          speed: 78,
          startReserve: 82,
          drainRate: 10.5,
          chargeRate: 24,
          pattern: 'sweep'
        },
        {
          id: 'indigo',
          name: 'Indigo Vat',
          accent: '#818cf8',
          glow: 'rgba(129, 140, 248, 0.5)',
          minX: 440,
          maxX: 830,
          startX: 690,
          speed: -88,
          startReserve: 82,
          drainRate: 10.5,
          chargeRate: 24,
          pattern: 'sweep'
        }
      ],
      emp: {
        enabled: true,
        interval: 9.0,
        warningWindow: 2.5,
        lockDuration: 4.0
      },
      warpThreads: [
        {
          id: 'warp-mid-1',
          baseX: 480,
          baseY: 325,
          ampX: 165,
          ampY: 18,
          freq: 0.62,
          phase: 0.2,
          radius: 24
        },
        {
          id: 'warp-rail-2',
          baseX: 480,
          baseY: 202,
          ampX: 135,
          ampY: 0,
          freq: 0.48,
          phase: 2.1,
          radius: 21
        }
      ],
      skylightShadows: []
    },
    {
      id: 3,
      code: 'Stage 03',
      name: 'Twilight Crucible',
      difficulty: 'Advanced',
      summary:
        'Master the grand vaulted loom through steep twilight angles, skylight shadow beams, rapid EMP switch locks, four dynamic warp snarls, and agile full-width collectors.',
      objectiveHint: 'Keep mounts inside sunlit skylight windows, dodge 4 warp snarls, and outsmart rapid EMP surges.',
      duration: 72,
      sunSweep: { startAngle: 0.52, endAngle: -0.52 },
      tags: ['3 Nodes • Skylight Beams', '2 Full-Track Collectors', 'Rapid EMP • 4 Warp Snarls'],
      tutorialSteps: [
        'Vaulted roof beams cast drifting shadow bands—slide mounts into bright sunlit skylight bays!',
        'Collectors now roam across the full bench width. Bait EMP locks onto expendable switches before high-urgency moves.'
      ],
      mounts: [
        {
          id: 0,
          label: 'Node 1',
          color: '#fbbf24',
          railY: 140,
          minX: 85,
          maxX: 500,
          startX: 215,
          startTilt: 0.05
        },
        {
          id: 1,
          label: 'Node 2',
          color: '#38bdf8',
          railY: 198,
          minX: 250,
          maxX: 710,
          startX: 480,
          startTilt: -0.04
        },
        {
          id: 2,
          label: 'Node 3',
          color: '#fb7185',
          railY: 256,
          minX: 455,
          maxX: 875,
          startX: 735,
          startTilt: -0.15
        }
      ],
      collectors: [
        {
          id: 'crimson',
          name: 'Solaris Crimson',
          accent: '#fb7185',
          glow: 'rgba(251, 113, 133, 0.55)',
          minX: 120,
          maxX: 840,
          startX: 240,
          speed: 96,
          startReserve: 80,
          drainRate: 11.8,
          chargeRate: 25,
          pattern: 'cadence'
        },
        {
          id: 'indigo',
          name: 'Astral Indigo',
          accent: '#818cf8',
          glow: 'rgba(129, 140, 248, 0.55)',
          minX: 120,
          maxX: 840,
          startX: 720,
          speed: -104,
          startReserve: 80,
          drainRate: 11.8,
          chargeRate: 25,
          pattern: 'cadence'
        }
      ],
      emp: {
        enabled: true,
        interval: 6.8,
        warningWindow: 2.2,
        lockDuration: 4.5
      },
      warpThreads: [
        {
          id: 'warp-r1',
          baseX: 300,
          baseY: 140,
          ampX: 120,
          ampY: 0,
          freq: 0.54,
          phase: 0.0,
          radius: 20
        },
        {
          id: 'warp-r3',
          baseX: 660,
          baseY: 256,
          ampX: 130,
          ampY: 0,
          freq: 0.6,
          phase: 1.7,
          radius: 20
        },
        {
          id: 'warp-air-1',
          baseX: 350,
          baseY: 328,
          ampX: 150,
          ampY: 22,
          freq: 0.72,
          phase: 0.9,
          radius: 24
        },
        {
          id: 'warp-air-2',
          baseX: 620,
          baseY: 355,
          ampX: 155,
          ampY: -20,
          freq: 0.68,
          phase: 2.6,
          radius: 24
        }
      ],
      skylightShadows: [
        { ceilingX: 335, width: 64 },
        { ceilingX: 625, width: 64 }
      ]
    }
  ];

  function getLevelById(id) {
    return LEVELS.find((lvl) => lvl.id === Number(id)) || LEVELS[0];
  }

  global.LoomHeliostat = global.LoomHeliostat || {};
  global.LoomHeliostat.WORLD = WORLD;
  global.LoomHeliostat.LEVELS = LEVELS;
  global.LoomHeliostat.getLevelById = getLevelById;
})(window);
