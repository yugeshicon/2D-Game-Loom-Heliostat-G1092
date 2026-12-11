# G1092 : Loom Heliostat

## 1. Project Overview

Loom Heliostat is a 2D solar simulation game set inside sunlit tapestry weaving lofts. Players must control mirror mounts along shuttle-weft rails, adjust mirror angles, and guide sunlight onto moving dye-collectors. Keep all collectors illuminated from dawn to dusk while avoiding EMP switch locks, tangled warp threads, and skylight shadow bands.

## 2. Game Levels

| Level | Name | Difficulty |
|---|---|---|
| 1 | Dawn Calibration | Introduction |
| 2 | High Noon Weave | Intermediate |
| 3 | Twilight Crucible | Advanced |

## 3. Main Features

- Interactive heliostat mirror movement.
- Adjustable mirror angles and sunlight reflection.
- Three progressive game levels.
- Moving solar dye-collectors.
- Multiple mirror nodes and shuttle-weft rails.
- EMP switch-lock challenges.
- Tangled warp thread obstacles.
- Skylight shadow bands in Level 3.
- Solar time and collector thermal reserve tracking.
- Illumination percentage and star rewards.
- Level progression and automatic progress saving.
- Sound effects using Web Audio API.

## 4. Game Controls

| Key / Input | Action |
|---|---|
| 1 / 2 / 3 / Tab | Select Heliostat Node |
| A / D or ← / → | Move Mirror Left / Right |
| W / S or ↑ / ↓ | Tilt Mirror Angle |
| Space / P / Esc | Pause / Resume |
| R | Restart Level |
| Mouse Click / Drag | Select and move mirror mounts |
| Touch | Select and control mirror mounts |

**Mobile:** Use touch controls to select mirror nodes, move mounts along the rails, and adjust mirror angles.

## 5. Technologies Used

- HTML5
- CSS3
- JavaScript (ES6+)
- HTML5 Canvas
- Web Audio API
- Browser Local Storage

## 6. Project Structure

```text
G1092 - Loom Heliostat/
│
├── index.html
│
├── css/
│   ├── tokens.css
│   ├── layout.css
│   └── components.css
│
├── js/
│   ├── audio.js
│   ├── engine.js
│   ├── levels.js
│   ├── main.js
│   ├── renderer.js
│   ├── state.js
│   └── ui.js
│
└── README.md
```

## 7. How to Run

1. Download or clone the project.
2. Extract the project folder.
3. Open the folder in Visual Studio Code.
4. Run `index.html` using the Live Server extension.
5. The game will open in your browser.

## 8. Progress Saving

Player progress is automatically saved using browser Local Storage, including unlocked levels, completed levels, best illumination percentages, star rewards, and audio preferences.

**Note:** Clearing browser site data may delete saved progress.

## 9. Project Information

| Category | Details |
|---|---|
| Project Name | Loom Heliostat |
| Project Code | G1092 |
| Game Type | 2D Solar Simulation Game |
| Number of Levels | 3 |
| Platform | Web Browser |
| Technologies | HTML, CSS, JavaScript |

---

*Guide the sunlight. Control the mirrors. Illuminate the loom.*