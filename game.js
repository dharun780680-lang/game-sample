(() => {
  "use strict";

  // Fixed logical resolution (16:9 single-screen playfield)
  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;

  // Tile grid: 32 x 18 @ 30px = exact 960 x 540 fit
  const TILE_SIZE = 30;
  const GRID_COLS = LOGICAL_WIDTH / TILE_SIZE; // 32
  const GRID_ROWS = LOGICAL_HEIGHT / TILE_SIZE; // 18

  const Tile = Object.freeze({
    FLOOR: 0,
    WALL: 1,
    OBSTACLE: 2,
    HIDE: 3,
    RESTRICTED: 4,
  });

  // Security Facility Map (32 cols x 18 rows)
  // # = WALL, . = FLOOR, X = OBSTACLE, H = HIDE, R = RESTRICTED
  const FACILITY_LAYOUT = [
    "################################",
    "#....H...#...H....#....H...#...#",
    "#.XX.....#........#..XXXX..#...#",
    "#.XX.....#..RRRR..#..XXXX..#...#",
    "#........#..R..R..#........#.H.#",
    "#..H.....#..R..R..###.##.###...#",
    "####..####..RRRR..#........#...#",
    "#.................#..X..X..##.##",
    "#..XX...##...##...#..RRRR......#",
    "#..XX...##...##...#..RRRR..H...#",
    "#.................#..X..X..##.##",
    "####..####..RRRR..#........#...#",
    "#..H.....#..R..R..###.##.###...#",
    "#........#..R..R..#........#.H.#",
    "#.X..X...#..RRRR..#..XX.XX.#...#",
    "#.X..X...#........#..XX.XX.#...#",
    "#....H...#...H....#....H...#...#",
    "################################",
  ];

  const TILE_CHAR_MAP = {
    ".": Tile.FLOOR,
    "#": Tile.WALL,
    X: Tile.OBSTACLE,
    H: Tile.HIDE,
    R: Tile.RESTRICTED,
  };

  const mapGrid = FACILITY_LAYOUT.map((row) =>
    row.split("").map((ch) => TILE_CHAR_MAP[ch] ?? Tile.FLOOR)
  );

  // Level 2: More complex interconnected security facility (32 x 18)
  const FACILITY_LAYOUT_L2 = [
    "################################",
    "#..H...#...H....#...H....#...H.#",
    "#.XX...#..XX....#.XX..XX.#..X..#",
    "#......#..RRRR..#.RRRR...#..X..#",
    "#..H...#..R..R..#..R..R..#.....#",
    "###..###..RRRR..##..##..###..###",
    "#.........#..#..........#......#",
    "#..XX..H..#..#..XX..XX..#..H...#",
    "#..XX.....#..#..RRRR....#..XX..#",
    "#.........#..#..RRRR....#..XX..#",
    "###..###..#..#..##..##..###..###",
    "#..H...#..RRRR..#........#.....#",
    "#.X..X.#..R..R..#.XX..XX.#..H..#",
    "#.X..X.#..R..R..#.XX..XX.#..X..#",
    "#......#..RRRR..#........#..X..#",
    "#..H...#...H....#...H....#.....#",
    "#......#........#........#...H.#",
    "################################",
  ];

  // Active environmental hazards (populated on Level 2)
  const hazards = [];
  const securityLights = [];
  const movingZones = [];
  const timedDoors = [];

  function buildHidingSpots() {
    hidingSpots.length = 0;
    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        if (mapGrid[row][col] === Tile.HIDE) {
          const type = HIDE_TYPES[hidingSpots.length % HIDE_TYPES.length];
          hidingSpots.push({
            col,
            row,
            x: (col + 0.5) * TILE_SIZE,
            y: (row + 0.5) * TILE_SIZE,
            type,
          });
        }
      }
    }
  }

  function loadLevel(levelNum) {
    const layout = levelNum === 2 ? FACILITY_LAYOUT_L2 : FACILITY_LAYOUT;
    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        mapGrid[row][col] = TILE_CHAR_MAP[layout[row][col]] ?? Tile.FLOOR;
      }
    }
    state.level = levelNum;
    buildHidingSpots();

    // Configure guards per level
    guards.length = 0;
    hazards.length = 0;
    securityLights.length = 0;
    movingZones.length = 0;
    timedDoors.length = 0;

    if (levelNum === 2) {
      guards.push(
        createGuard({
          id: "G-01",
          waypoints: [
            { x: 1.5, y: 6.5 },
            { x: 9.5, y: 6.5 },
          ],
          patrolSpeed: 68,
          visionRange: 145,
        }),
        createGuard({
          id: "G-02",
          waypoints: [
            { x: 16.5, y: 11.5 },
            { x: 24.5, y: 11.5 },
          ],
          patrolSpeed: 66,
          visionRange: 145,
        }),
        createGuard({
          id: "G-03",
          waypoints: [
            { x: 15.5, y: 6.5 },
            { x: 22.5, y: 6.5 },
            { x: 22.5, y: 9.5 },
            { x: 15.5, y: 9.5 },
          ],
          patrolSpeed: 60,
          loop: true,
        }),
        createGuard({
          id: "G-04",
          waypoints: [
            { x: 28.5, y: 4.5 },
            { x: 28.5, y: 15.5 },
          ],
          patrolSpeed: 64,
        })
      );

      // Cycling laser barriers
      hazards.push(
        { x1: 3 * TILE_SIZE, y1: 5.5 * TILE_SIZE, x2: 5 * TILE_SIZE, y2: 5.5 * TILE_SIZE, period: 3.4, phase: 0, active: false, cooldown: 0 },
        { x1: 16 * TILE_SIZE, y1: 5.5 * TILE_SIZE, x2: 18 * TILE_SIZE, y2: 5.5 * TILE_SIZE, period: 3.0, phase: 1.5, active: false, cooldown: 0 },
        { x1: 27 * TILE_SIZE, y1: 10.5 * TILE_SIZE, x2: 29 * TILE_SIZE, y2: 10.5 * TILE_SIZE, period: 2.8, phase: 0.7, active: false, cooldown: 0 }
      );

      // Rotating security lights (wall-occluded sweep cones)
      securityLights.push(
        { x: 10.5 * TILE_SIZE, y: 1.5 * TILE_SIZE, angle: 0.8, speed: 0.9, range: 115, halfAngle: 0.34, cooldown: 0 },
        { x: 24.5 * TILE_SIZE, y: 16.5 * TILE_SIZE, angle: -2.0, speed: -1.05, range: 120, halfAngle: 0.32, cooldown: 0 }
      );

      // Moving detection zones (sweeping floor scanners)
      movingZones.push(
        { x1: 19.5 * TILE_SIZE, y1: 8.5 * TILE_SIZE, x2: 24.5 * TILE_SIZE, y2: 8.5 * TILE_SIZE, radius: 22, speed: 0.55, phase: 0, x: 19.5 * TILE_SIZE, y: 8.5 * TILE_SIZE, cooldown: 0 },
        { x1: 2.5 * TILE_SIZE, y1: 14.5 * TILE_SIZE, x2: 6.5 * TILE_SIZE, y2: 14.5 * TILE_SIZE, radius: 20, speed: 0.65, phase: 1.2, x: 2.5 * TILE_SIZE, y: 14.5 * TILE_SIZE, cooldown: 0 }
      );

      // Timed doors (dynamically toggle mapGrid between FLOOR and WALL)
      timedDoors.push(
        { col: 16, row: 10, period: 5.0, phase: 0, isOpen: true },
        { col: 27, row: 5, period: 4.6, phase: 2.3, isOpen: true }
      );

      accessCard.x = 12.5 * TILE_SIZE;
      accessCard.y = 13.5 * TILE_SIZE;
      exitZone.x = 29.5 * TILE_SIZE;
      exitZone.y = 16.0 * TILE_SIZE;
    } else {
      guards.push(
        createGuard({
          id: "G-01",
          waypoints: [
            { x: 2.5, y: 7.5 },
            { x: 16.5, y: 7.5 },
          ],
          patrolSpeed: 58,
        })
      );

      accessCard.x = 13.5 * TILE_SIZE;
      accessCard.y = 13.5 * TILE_SIZE;
      exitZone.x = 29.5 * TILE_SIZE;
      exitZone.y = 15.5 * TILE_SIZE;
    }

    resetLevel();
  }

  function updateHazards(dt) {
    for (const h of hazards) {
      const cycle = ((state.elapsed + h.phase) % h.period) / h.period;
      h.active = cycle < 0.55;
      if (h.cooldown > 0) h.cooldown -= dt;

      if (!h.active || h.cooldown > 0) continue;

      // Check player proximity to active laser segment
      const minX = Math.min(h.x1, h.x2) - player.radius;
      const maxX = Math.max(h.x1, h.x2) + player.radius;
      const minY = Math.min(h.y1, h.y2) - player.radius;
      const maxY = Math.max(h.y1, h.y2) + player.radius;

      if (player.x >= minX && player.x <= maxX && player.y >= minY && player.y <= maxY) {
        h.cooldown = 1.6;
        adjustScore(SCORE_RULES.ALARM_PENALTY);
        emitSound(player.x, player.y, NOISE_LEVELS.SPRINT);
        showNotification(`LASER TRIPPED! (${SCORE_RULES.ALARM_PENALTY})`, "danger", 2.4);
      }
    }

    // Rotating security lights
    for (const light of securityLights) {
      light.angle = normalizeAngle(light.angle + light.speed * dt);
      if (light.cooldown > 0) light.cooldown -= dt;
      if (light.cooldown > 0 || player.isHidden) continue;

      const dx = player.x - light.x;
      const dy = player.y - light.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= light.range) {
        const diff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - light.angle));
        if (diff <= light.halfAngle && hasLineOfSight(light.x, light.y, player.x, player.y)) {
          light.cooldown = 2.0;
          adjustScore(SCORE_RULES.ALARM_PENALTY);
          emitSound(player.x, player.y, NOISE_LEVELS.SPRINT);
          alertNearbyGuards(null, player.x, player.y, 260);
          showNotification(`SECURITY LIGHT SPOTTED YOU! (${SCORE_RULES.ALARM_PENALTY})`, "danger", 2.2);
        }
      }
    }

    // Moving detection zones
    for (const zone of movingZones) {
      const t = (Math.sin(state.elapsed * zone.speed * Math.PI + zone.phase) + 1) * 0.5;
      zone.x = zone.x1 + (zone.x2 - zone.x1) * t;
      zone.y = zone.y1 + (zone.y2 - zone.y1) * t;
      if (zone.cooldown > 0) zone.cooldown -= dt;
      if (zone.cooldown > 0 || player.isHidden) continue;

      const dist = Math.hypot(player.x - zone.x, player.y - zone.y);
      if (dist <= zone.radius + player.radius * 0.5) {
        zone.cooldown = 1.8;
        adjustScore(SCORE_RULES.ALARM_PENALTY);
        emitSound(player.x, player.y, NOISE_LEVELS.SPRINT);
        showNotification(`SENSOR ZONE TRIGGERED! (${SCORE_RULES.ALARM_PENALTY})`, "danger", 2.0);
      }
    }

    // Timed doors (interact with player movement, guard vision & collisions)
    for (const door of timedDoors) {
      const cycle = ((state.elapsed + door.phase) % door.period) / door.period;
      const shouldOpen = cycle < 0.55;
      if (shouldOpen !== door.isOpen) {
        // Do not close a door directly on top of the player or a guard
        const cx = (door.col + 0.5) * TILE_SIZE;
        const cy = (door.row + 0.5) * TILE_SIZE;
        const entityInside =
          Math.hypot(player.x - cx, player.y - cy) < TILE_SIZE * 0.6 ||
          guards.some((g) => Math.hypot(g.x - cx, g.y - cy) < TILE_SIZE * 0.6);
        if (shouldOpen || !entityInside) {
          door.isOpen = shouldOpen;
          mapGrid[door.row][door.col] = shouldOpen ? Tile.FLOOR : Tile.WALL;
          AudioEngine.door(shouldOpen);
        }
      }
    }
  }

  function drawHazards() {
    // Rotating security light cones (wall-occluded)
    for (const light of securityLights) {
      const rays = 24;
      const start = light.angle - light.halfAngle;
      const step = (light.halfAngle * 2) / rays;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(light.x, light.y);
      for (let i = 0; i <= rays; i++) {
        const hit = castVisionRay(light.x, light.y, start + i * step, light.range);
        ctx.lineTo(hit.x, hit.y);
      }
      ctx.closePath();
      ctx.fillStyle = "rgba(250, 204, 21, 0.14)";
      ctx.fill();
      ctx.strokeStyle = "rgba(250, 204, 21, 0.3)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.arc(light.x, light.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Moving detection zones
    for (const zone of movingZones) {
      ctx.save();
      ctx.fillStyle = "rgba(249, 115, 22, 0.14)";
      ctx.strokeStyle = "rgba(251, 146, 60, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Timed door status frames
    for (const door of timedDoors) {
      const x = door.col * TILE_SIZE;
      const y = door.row * TILE_SIZE;
      ctx.save();
      ctx.strokeStyle = door.isOpen
        ? "rgba(45, 212, 191, 0.6)"
        : "rgba(248, 113, 113, 0.85)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      ctx.restore();
    }

    // Cycling laser barriers
    for (const h of hazards) {
      ctx.save();
      if (h.active) {
        ctx.strokeStyle = "rgba(239, 68, 68, 0.9)";
        ctx.lineWidth = 3;
        ctx.shadowColor = "#ef4444";
        ctx.shadowBlur = 10;
      } else {
        ctx.strokeStyle = "rgba(248, 113, 113, 0.25)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
      }
      ctx.beginPath();
      ctx.moveTo(h.x1, h.y1);
      ctx.lineTo(h.x2, h.y2);
      ctx.stroke();

      // Emitter nodes
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;
      ctx.fillStyle = h.active ? "#f87171" : "#64748b";
      ctx.beginPath();
      ctx.arc(h.x1, h.y1, 3.5, 0, Math.PI * 2);
      ctx.arc(h.x2, h.y2, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Subtle floor-stenciled room labels
  const ROOM_LABELS = [
    { text: "ENTRY WEST", x: 150, y: 120 },
    { text: "CORE NORTH", x: 420, y: 135 },
    { text: "CORE SOUTH", x: 420, y: 405 },
    { text: "SERVER BAY", x: 690, y: 270 },
    { text: "EAST WING", x: 870, y: 120 },
    { text: "STORAGE", x: 150, y: 420 },
  ];

  const GameState = Object.freeze({
    TITLE: "TITLE",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    COMPLETE: "COMPLETE",
    CAUGHT: "CAUGHT",
  });

  // Procedural Web Audio synthesizer (no external files required)
  const AudioEngine = (() => {
    let audioCtx = null;
    let muted = false;
    let bgmTimer = null;
    let bgmStep = 0;

    function ensureContext() {
      if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    }

    function playTone(freq, duration, type = "sine", volume = 0.05, endFreq = null) {
      if (muted) return;
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    function startMusic() {
      if (bgmTimer) return;
      const bassNotes = [55, 55, 65.41, 49, 55, 55, 73.42, 65.41];
      bgmTimer = setInterval(() => {
        if (muted || state.mode !== GameState.PLAYING) return;
        const note = bassNotes[bgmStep % bassNotes.length];
        playTone(note, 0.42, "triangle", 0.025);
        bgmStep++;
      }, 620);
    }

    return {
      isMuted: () => muted,
      toggleMute: () => {
        muted = !muted;
        return muted;
      },
      unlock: () => {
        ensureContext();
        startMusic();
      },
      footstep: (loudness = 1) => playTone(95 + loudness * 28, 0.06, "triangle", 0.02 + loudness * 0.015, 48),
      hide: () => playTone(260, 0.09, "sine", 0.035, 160),
      alert: () => {
        playTone(520, 0.12, "sawtooth", 0.04, 780);
      },
      door: (isOpen) => playTone(isOpen ? 120 : 180, 0.18, "square", 0.02, isOpen ? 200 : 95),
      pickup: () => {
        playTone(523.25, 0.12, "sine", 0.055);
        setTimeout(() => playTone(659.25, 0.12, "sine", 0.055), 80);
        setTimeout(() => playTone(783.99, 0.18, "sine", 0.06), 160);
      },
      victory: () => {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          setTimeout(() => playTone(f, 0.24, "triangle", 0.06), i * 110)
        );
      },
      defeat: () => {
        [240, 196, 146.8].forEach((f, i) =>
          setTimeout(() => playTone(f, 0.28, "sawtooth", 0.045, f * 0.8), i * 140)
        );
      },
    };
  })();

  const GuardState = Object.freeze({
    PATROL: "PATROL",
    ALERT: "ALERT",
    INVESTIGATE: "INVESTIGATE",
    SEARCH: "SEARCH",
    CHASE: "CHASE",
    RETURN: "RETURN",
  });

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const titleScreen = document.getElementById("title-screen");
  const hud = document.getElementById("hud");
  const hudLevel = document.getElementById("hud-level");
  const hudTimer = document.getElementById("hud-timer");
  const hudScore = document.getElementById("hud-score");
  const hudObjective = document.getElementById("hud-objective");
  const hudStatus = document.getElementById("hud-status");
  const stealthFill = document.getElementById("stealth-fill");
  const hudToast = document.getElementById("hud-toast");
  const startBtn = document.getElementById("start-btn");
  const levelCompleteScreen = document.getElementById("level-complete-screen");
  const completeStats = document.getElementById("complete-stats");
  const replayBtn = document.getElementById("replay-btn");
  const restartCompleteBtn = document.getElementById("restart-complete-btn");
  const caughtScreen = document.getElementById("caught-screen");
  const caughtStats = document.getElementById("caught-stats");
  const retryBtn = document.getElementById("retry-btn");
  const pauseScreen = document.getElementById("pause-screen");
  const resumeBtn = document.getElementById("resume-btn");
  const pauseRestartBtn = document.getElementById("pause-restart-btn");
  const pauseMenuBtn = document.getElementById("pause-menu-btn");
  const muteBtn = document.getElementById("mute-btn");
  const pauseBtn = document.getElementById("pause-btn");

  // Scoring & difficulty progression rules
  const SCORE_RULES = Object.freeze({
    CARD_COLLECT: 300,
    LEVEL_COMPLETE: 500,
    GHOST_BONUS: 300,
    SPEED_MAX_BONUS: 250,
    EFFECTIVE_HIDE_BONUS: 75,
    DETECTED_PENALTY: -100,
    ALARM_PENALTY: -50,
    CAUGHT_PENALTY: -150,
  });

  const DIFFICULTY = Object.freeze({
    1: { parTime: 45, searchDuration: 3.6, label: "STANDARD" },
    2: { parTime: 75, searchDuration: 4.5, label: "HIGH SECURITY" },
  });

  const state = {
    mode: GameState.TITLE,
    lastTime: 0,
    elapsed: 0,
    playTime: 0,
    score: 0,
    detections: 0,
    hideSaves: 0,
    level: 1,
    objectiveText: "TUTORIAL 1/4",
    tutorialStep: 0,
    tutorialDone: false,
    toastTimer: 0,
    rafId: null,
  };

  function adjustScore(delta) {
    state.score = Math.max(0, state.score + delta);
  }

  function showNotification(message, tone = "info", duration = 2.2) {
    if (!hudToast) return;
    hudToast.textContent = message;
    hudToast.className = `hud-toast toast-${tone}`;
    state.toastTimer = duration;
  }

  function formatTime(seconds) {
    const whole = Math.floor(seconds);
    const mins = String(Math.floor(whole / 60)).padStart(2, "0");
    const secs = String(whole % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  }

  function updateHud(dt) {
    state.playTime += dt;

    // Gentle score tick while staying undetected inside the facility
    const anyChasing = guards.some((g) => g.state === GuardState.CHASE);
    const anyInvestigating = guards.some(
      (g) =>
        g.state === GuardState.ALERT ||
        g.state === GuardState.INVESTIGATE ||
        g.state === GuardState.SEARCH
    );
    if (!anyChasing) {
      state.score += dt * (player.inRestricted ? 18 : 6);
    }

    if (hudLevel) hudLevel.textContent = String(state.level).padStart(2, "0");
    if (hudTimer) hudTimer.textContent = formatTime(state.playTime);
    if (hudScore) hudScore.textContent = String(Math.floor(state.score)).padStart(4, "0");
    if (hudObjective) hudObjective.textContent = state.objectiveText;

    // Detection status pill
    if (hudStatus) {
      if (anyChasing || player.revealed) {
        hudStatus.textContent = "DETECTED";
        hudStatus.className = "hud-pill status-danger";
      } else if (anyInvestigating) {
        hudStatus.textContent = "SEARCHING";
        hudStatus.className = "hud-pill status-caution";
      } else if (player.isHidden) {
        hudStatus.textContent = "HIDDEN";
        hudStatus.className = "hud-pill status-hidden";
      } else {
        hudStatus.textContent = "SAFE";
        hudStatus.className = "hud-pill status-safe";
      }
    }

    // Stealth meter (higher = more concealed / quieter)
    if (stealthFill) {
      let pct = 100;
      let barColor = "#2dd4bf";
      if (anyChasing || player.revealed) {
        pct = 12;
        barColor = "#ef4444";
      } else if (player.isHidden) {
        pct = 100;
        barColor = "#38bdf8";
      } else if (player.noiseLabel === "LOUD") {
        pct = 35;
        barColor = "#fb923c";
      } else if (player.noiseLabel === "WALK") {
        pct = 65;
        barColor = "#38bdf8";
      } else if (player.noiseLabel === "QUIET") {
        pct = 86;
        barColor = "#2dd4bf";
      }
      stealthFill.style.width = `${pct}%`;
      stealthFill.style.backgroundColor = barColor;
    }

    // Toast countdown
    if (state.toastTimer > 0) {
      state.toastTimer -= dt;
      if (state.toastTimer <= 0 && hudToast) {
        hudToast.classList.add("hidden");
      }
    }
  }

  // Input state for WASD + Arrow keys + Sneak (Shift) / Sprint (Space)
  const keys = {
    up: false,
    down: false,
    left: false,
    right: false,
    sneak: false,
    sprint: false,
  };

  // Noise profile settings for each player action
  const NOISE_LEVELS = Object.freeze({
    SNEAK: { radius: 42, interval: 0.55, color: "rgba(45, 212, 191, 0.45)", label: "QUIET" },
    WALK: { radius: 95, interval: 0.42, color: "rgba(56, 189, 248, 0.5)", label: "WALK" },
    SPRINT: { radius: 170, interval: 0.28, color: "rgba(251, 146, 60, 0.72)", label: "LOUD" },
    HIDE: { radius: 55, interval: 0, color: "rgba(148, 163, 184, 0.55)", label: "RUSTLE" },
  });

  // Active expanding sound ripples for visual feedback
  const soundRipples = [];

  function emitSound(x, y, profile) {
    if (!profile || profile.radius <= 0) return;

    soundRipples.push({
      x,
      y,
      radius: 8,
      maxRadius: profile.radius,
      color: profile.color,
      life: 0.55,
      maxLife: 0.55,
    });

    // Alert guards within hearing range (never interrupt an active visual chase)
    for (const guard of guards) {
      if (guard.state === GuardState.CHASE) continue;
      const dist = Math.hypot(guard.x - x, guard.y - y);
      if (dist <= profile.radius) {
        const wasIdle = guard.state === GuardState.PATROL || guard.state === GuardState.RETURN;
        rememberPlayerPosition(guard, x, y, "SOUND");
        guard.state = GuardState.ALERT;
        guard.stateTimer = 0.5;
        guard.pauseTimer = 0;
        if (wasIdle) {
          showNotification(`${guard.id} INVESTIGATING SOUND`, "info", 2.0);
        }
      }
    }
  }

  function updateSoundRipples(dt) {
    for (let i = soundRipples.length - 1; i >= 0; i--) {
      const r = soundRipples[i];
      r.life -= dt;
      if (r.life <= 0) {
        soundRipples.splice(i, 1);
        continue;
      }
      const progress = 1 - r.life / r.maxLife;
      r.radius = 8 + (r.maxRadius - 8) * progress;
    }
  }

  function drawSoundRipples() {
    ctx.save();
    for (const r of soundRipples) {
      const alpha = Math.max(0, r.life / r.maxLife);
      ctx.globalAlpha = alpha * 0.7;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Player spawns in the open corridor of Entry West (col 2, row 4)
  const player = {
    x: 2.5 * TILE_SIZE,
    y: 4.5 * TILE_SIZE,
    vx: 0,
    vy: 0,
    radius: 9,
    speed: 148,
    accel: 1400,
    friction: 1600,
    angle: 0, // facing right
    walkCycle: 0,
    isMoving: false,
    isHidden: false,
    isHidingInSpot: false,
    activeSpot: null,
    nearbySpot: null,
    revealed: false,
    inRestricted: false,
    noiseTimer: 0,
    noiseLabel: "SILENT",
  };

  // Build hiding spots from all H (Tile.HIDE) tiles: Lockers, Storage, Shadow Zones
  const HIDE_TYPES = ["LOCKER", "STORAGE", "SHADOW"];
  const hidingSpots = [];
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      if (mapGrid[row][col] === Tile.HIDE) {
        const type = HIDE_TYPES[hidingSpots.length % HIDE_TYPES.length];
        hidingSpots.push({
          col,
          row,
          x: (col + 0.5) * TILE_SIZE,
          y: (row + 0.5) * TILE_SIZE,
          type,
        });
      }
    }
  }

  function findNearbyHidingSpot(x, y, maxDist = TILE_SIZE * 0.85) {
    let best = null;
    let bestDist = maxDist;
    for (const spot of hidingSpots) {
      const d = Math.hypot(spot.x - x, spot.y - y);
      if (d <= bestDist) {
        best = spot;
        bestDist = d;
      }
    }
    return best;
  }

  function getHidingSpotAt(col, row) {
    return hidingSpots.find((s) => s.col === col && s.row === row) || null;
  }

  function toggleHidingSpot() {
    if (state.mode !== GameState.PLAYING) return;

    if (player.isHidingInSpot) {
      // Exit hiding spot with a subtle rustle sound
      emitSound(player.x, player.y, NOISE_LEVELS.HIDE);
      player.isHidingInSpot = false;
      player.isHidden = false;
      player.revealed = false;
      player.activeSpot = null;
      return;
    }

    const spot = findNearbyHidingSpot(player.x, player.y);
    if (!spot) return;

    // Reveal condition: if a guard is actively chasing and has direct sight right now,
    // the guard sees the player duck into the hiding spot!
    const seenEntering = guards.some(
      (g) => g.state === GuardState.CHASE && canGuardSeePlayer(g)
    );

    player.x = spot.x;
    player.y = spot.y;
    player.vx = 0;
    player.vy = 0;
    player.isMoving = false;
    player.isHidingInSpot = true;
    player.activeSpot = spot;
    player.revealed = seenEntering;
    player.isHidden = !seenEntering;
    emitSound(spot.x, spot.y, NOISE_LEVELS.HIDE);
    AudioEngine.hide();
    if (seenEntering) {
      showNotification("EXPOSED! GUARD SAW YOU HIDE", "danger", 2.4);
    } else {
      showNotification(`HIDDEN IN ${spot.type}`, "hidden", 1.8);
    }
  }

  // Configurable default settings for guard directional vision cones
  const VISION_DEFAULTS = Object.freeze({
    range: 140,
    angleDeg: 84, // total cone width in degrees (half-angle = 42 deg)
    rayCount: 44, // number of rays for smooth wall-occluded cones
    stepSize: 4, // ray-march precision in pixels
  });

  function createGuard({
    id,
    waypoints,
    patrolSpeed = 62,
    loop = false,
    startIndex = 0,
    visionRange = VISION_DEFAULTS.range,
    visionAngleDeg = VISION_DEFAULTS.angleDeg,
  }) {
    const start = waypoints[startIndex];
    const clampedAngleDeg = Math.max(20, Math.min(180, visionAngleDeg));
    return {
      id,
      x: start.x * TILE_SIZE,
      y: start.y * TILE_SIZE,
      radius: 9,
      angle: 0,
      walkCycle: 0,
      isMoving: false,
      state: GuardState.PATROL,
      waypoints: waypoints.map((pt) => ({ x: pt.x * TILE_SIZE, y: pt.y * TILE_SIZE })),
      waypointIndex: (startIndex + 1) % waypoints.length,
      patrolDir: 1,
      loop,
      patrolSpeed,
      investigateSpeed: patrolSpeed * 1.15,
      chaseSpeed: patrolSpeed * 1.65,
      visionRange,
      visionAngleDeg: clampedAngleDeg,
      visionHalfAngle: ((clampedAngleDeg * Math.PI) / 180) * 0.5,
      memory: {
        x: null,
        y: null,
        timestamp: 0,
        hasPosition: false,
        source: "VISUAL", // "VISUAL" | "SOUND"
      },
      targetX: null,
      targetY: null,
      investigatePhase: null, // "MOVING" | "SEARCHING" | null
      searchDuration: 4.0,
      baseSearchAngle: 0,
      stateTimer: 0,
      pauseTimer: 0,
    };
  }

  const guards = [
    createGuard({
      id: "G-01",
      waypoints: [
        { x: 2.5, y: 7.5 },
        { x: 16.5, y: 7.5 },
      ],
      patrolSpeed: 58,
    }),
  ];

  /**
   * Configure the canvas backing store for sharp HiDPI rendering
   * while keeping all drawing logic in the fixed 960x540 coordinate space.
   */
  function configureCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_WIDTH * dpr;
    canvas.height = LOGICAL_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function togglePause() {
    if (state.mode === GameState.PLAYING) {
      state.mode = GameState.PAUSED;
      pauseScreen?.classList.remove("hidden");
    } else if (state.mode === GameState.PAUSED) {
      state.mode = GameState.PLAYING;
      pauseScreen?.classList.add("hidden");
    }
  }

  function returnToTitle() {
    state.mode = GameState.TITLE;
    pauseScreen?.classList.add("hidden");
    levelCompleteScreen?.classList.add("hidden");
    caughtScreen?.classList.add("hidden");
    hud?.classList.add("hidden");
    titleScreen?.classList.remove("hidden");
  }

  function startGame() {
    if (state.mode === GameState.PLAYING) return;
    AudioEngine.unlock();
    state.mode = GameState.PLAYING;
    titleScreen.classList.add("hidden");
    pauseScreen?.classList.add("hidden");
    hud.classList.remove("hidden");
    state.tutorialStep = 0;
    state.objectiveText = "TUTORIAL 1/4";
    showNotification("LEVEL 1: AVOID THE GUARD'S VISION CONE", "info", 3.5);
  }

  function setKeyState(code, isPressed) {
    switch (code) {
      case "KeyW":
      case "ArrowUp":
        keys.up = isPressed;
        return true;
      case "KeyS":
      case "ArrowDown":
        keys.down = isPressed;
        return true;
      case "KeyA":
      case "ArrowLeft":
        keys.left = isPressed;
        return true;
      case "KeyD":
      case "ArrowRight":
        keys.right = isPressed;
        return true;
      case "ShiftLeft":
      case "ShiftRight":
        keys.sneak = isPressed;
        return true;
      case "Space":
        keys.sprint = isPressed;
        return true;
      default:
        return false;
    }
  }

  function handleKeyDown(event) {
    if (
      state.mode === GameState.TITLE &&
      (event.code === "Enter" || event.code === "Space")
    ) {
      event.preventDefault();
      startGame();
      return;
    }

    if (event.code === "Escape" || event.code === "KeyP") {
      event.preventDefault();
      togglePause();
      return;
    }

    if (event.code === "KeyM") {
      const isMuted = AudioEngine.toggleMute();
      if (muteBtn) muteBtn.textContent = isMuted ? "SFX OFF" : "SFX ON";
      return;
    }

    if (event.code === "KeyE" && !event.repeat) {
      event.preventDefault();
      toggleHidingSpot();
      return;
    }

    if (setKeyState(event.code, true)) {
      event.preventDefault();
    }
  }

  function handleKeyUp(event) {
    setKeyState(event.code, false);
  }

  function resetKeys() {
    keys.up = false;
    keys.down = false;
    keys.left = false;
    keys.right = false;
    keys.sneak = false;
    keys.sprint = false;
  }

  function updatePlayer(dt) {
    // If inside a hiding spot, hold position until player presses E to exit
    if (player.isHidingInSpot && player.activeSpot) {
      player.nearbySpot = player.activeSpot;
      player.isMoving = false;
      player.isHidden = !player.revealed;
      hudStatus.textContent = player.revealed
        ? "EXPOSED!"
        : `HIDDEN (${player.activeSpot.type})`;
      return;
    }

    let inputX = 0;
    let inputY = 0;
    if (keys.left) inputX -= 1;
    if (keys.right) inputX += 1;
    if (keys.up) inputY -= 1;
    if (keys.down) inputY += 1;

    // Adjust movement speed & noise profile based on Sneak (Shift) / Walk / Sprint (Space)
    let speedMultiplier = 1;
    let activeNoise = NOISE_LEVELS.WALK;
    if (keys.sneak) {
      speedMultiplier = 0.58;
      activeNoise = NOISE_LEVELS.SNEAK;
    } else if (keys.sprint) {
      speedMultiplier = 1.38;
      activeNoise = NOISE_LEVELS.SPRINT;
    }
    const maxMoveSpeed = player.speed * speedMultiplier;

    // Normalize diagonal input so diagonal speed matches cardinal speed
    const inputLen = Math.hypot(inputX, inputY);
    if (inputLen > 0) {
      inputX /= inputLen;
      inputY /= inputLen;
      player.vx += inputX * player.accel * dt;
      player.vy += inputY * player.accel * dt;

      // Clamp max velocity
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > maxMoveSpeed) {
        player.vx = (player.vx / speed) * maxMoveSpeed;
        player.vy = (player.vy / speed) * maxMoveSpeed;
      }
    } else {
      // Smooth deceleration
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > 0) {
        const drop = player.friction * dt;
        const nextSpeed = Math.max(0, speed - drop);
        const ratio = nextSpeed / speed;
        player.vx *= ratio;
        player.vy *= ratio;
      }
    }

    // Axis-separated movement for smooth wall sliding
    const nextX = player.x + player.vx * dt;
    if (!isPositionBlocked(nextX, player.y, player.radius)) {
      player.x = nextX;
    } else {
      player.vx = 0;
    }

    const nextY = player.y + player.vy * dt;
    if (!isPositionBlocked(player.x, nextY, player.radius)) {
      player.y = nextY;
    } else {
      player.vy = 0;
    }

    // Strict arena boundary clamp
    clampToArena(player, player.radius);

    // Directional facing & walk cycle animation
    const currentSpeed = Math.hypot(player.vx, player.vy);
    player.isMoving = currentSpeed > 8;
    if (player.isMoving) {
      const targetAngle = Math.atan2(player.vy, player.vx);
      let diff = targetAngle - player.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      player.angle += diff * Math.min(1, dt * 14);
      player.walkCycle += dt * (currentSpeed * 0.085);

      // Emit periodic footstep sound ripples based on movement action
      player.noiseLabel = activeNoise.label;
      player.noiseTimer -= dt;
      if (player.noiseTimer <= 0) {
        emitSound(player.x, player.y, activeNoise);
        AudioEngine.footstep(activeNoise === NOISE_LEVELS.SPRINT ? 1.4 : activeNoise === NOISE_LEVELS.SNEAK ? 0.35 : 0.8);
        player.noiseTimer = activeNoise.interval;
      }
    } else {
      player.noiseLabel = "SILENT";
      player.noiseTimer = 0.08;
    }

    // Check current tile status (hiding / restricted)
    const col = Math.floor(player.x / TILE_SIZE);
    const row = Math.floor(player.y / TILE_SIZE);
    const currentTile = getTileAt(col, row);
    player.nearbySpot = findNearbyHidingSpot(player.x, player.y);
    player.isHidden = false;
    player.revealed = false;
    player.inRestricted = currentTile === Tile.RESTRICTED;

    if (player.inRestricted) {
      hudStatus.textContent = "RESTRICTED";
    } else if (player.nearbySpot) {
      hudStatus.textContent = `NEAR ${player.nearbySpot.type}`;
    } else {
      hudStatus.textContent = "ACTIVE";
    }
  }

  function normalizeAngle(angle) {
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle < -Math.PI) angle += Math.PI * 2;
    return angle;
  }

  function rotateToward(current, target, rate, dt) {
    const diff = normalizeAngle(target - current);
    return current + diff * Math.min(1, dt * rate);
  }

  function hasLineOfSight(x1, y1, x2, y2) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.ceil(dist / 10);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x1 + (x2 - x1) * t;
      const sy = y1 + (y2 - y1) * t;
      const col = Math.floor(sx / TILE_SIZE);
      const row = Math.floor(sy / TILE_SIZE);
      if (isSolidTile(getTileAt(col, row))) {
        return false;
      }
    }
    return true;
  }

  function canGuardSeePlayer(guard) {
    if (player.isHidden) return false;
    const dx = player.x - guard.x;
    const dy = player.y - guard.y;
    const dist = Math.hypot(dx, dy);
    if (dist > guard.visionRange) return false;

    const angleToPlayer = Math.atan2(dy, dx);
    const diff = Math.abs(normalizeAngle(angleToPlayer - guard.angle));
    if (diff > guard.visionHalfAngle) return false;

    return hasLineOfSight(guard.x, guard.y, player.x, player.y);
  }

  function advanceGuardWaypoint(guard) {
    if (guard.loop) {
      guard.waypointIndex = (guard.waypointIndex + 1) % guard.waypoints.length;
    } else {
      const next = guard.waypointIndex + guard.patrolDir;
      if (next >= guard.waypoints.length || next < 0) {
        guard.patrolDir *= -1;
        guard.waypointIndex += guard.patrolDir;
      } else {
        guard.waypointIndex = next;
      }
    }
    guard.pauseTimer = 0.55;
  }

  function moveGuardToward(guard, tx, ty, speed, dt) {
    const dx = tx - guard.x;
    const dy = ty - guard.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 4) {
      guard.isMoving = false;
      return true;
    }

    const dirX = dx / dist;
    const dirY = dy / dist;
    const step = Math.min(dist, speed * dt);

    const prevX = guard.x;
    const prevY = guard.y;

    const nextX = guard.x + dirX * step;
    if (!isPositionBlocked(nextX, guard.y, guard.radius)) {
      guard.x = nextX;
    }

    const nextY = guard.y + dirY * step;
    if (!isPositionBlocked(guard.x, nextY, guard.radius)) {
      guard.y = nextY;
    }

    // Anti-stuck perpendicular slide if blocked by a wall or obstacle corner
    const moved = Math.hypot(guard.x - prevX, guard.y - prevY);
    if (moved < step * 0.2) {
      const perpX = -dirY * step;
      const perpY = dirX * step;
      if (!isPositionBlocked(guard.x + perpX, guard.y + perpY, guard.radius)) {
        guard.x += perpX;
        guard.y += perpY;
      } else if (!isPositionBlocked(guard.x - perpX, guard.y - perpY, guard.radius)) {
        guard.x -= perpX;
        guard.y -= perpY;
      }
    }

    clampToArena(guard, guard.radius);

    const targetAngle = Math.atan2(dirY, dirX);
    guard.angle = rotateToward(guard.angle, targetAngle, 10, dt);
    guard.isMoving = true;
    guard.walkCycle += dt * (speed * 0.085);
    return false;
  }

  function rememberPlayerPosition(guard, x, y, source = "VISUAL") {
    guard.memory.x = x;
    guard.memory.y = y;
    guard.memory.timestamp = state.elapsed;
    guard.memory.hasPosition = true;
    guard.memory.source = source;
    guard.targetX = x;
    guard.targetY = y;
  }

  function clearGuardMemory(guard) {
    guard.memory.x = null;
    guard.memory.y = null;
    guard.memory.timestamp = 0;
    guard.memory.hasPosition = false;
    guard.targetX = null;
    guard.targetY = null;
    guard.investigatePhase = null;
  }

  /**
   * Coordinates nearby patrolling guards to investigate a fresh alert position
   * without sharing stale data or overriding guards that already have a live chase.
   */
  function alertNearbyGuards(sourceGuard, x, y, radius = 240) {
    const alertAge = sourceGuard ? state.elapsed - sourceGuard.memory.timestamp : 0;
    if (alertAge > 1.0) return; // Never share outdated positions

    let alertedCount = 0;
    for (const guard of guards) {
      if (guard === sourceGuard) continue;
      if (guard.state !== GuardState.PATROL && guard.state !== GuardState.RETURN) continue;
      const dist = Math.hypot(guard.x - x, guard.y - y);
      if (dist <= radius) {
        rememberPlayerPosition(guard, x, y, "RADIO");
        guard.state = GuardState.ALERT;
        guard.stateTimer = 0.55;
        guard.pauseTimer = 0;
        alertedCount++;
      }
    }

    if (alertedCount > 0 && sourceGuard) {
      showNotification(`${sourceGuard.id} ALERTED NEARBY BACKUP`, "memory", 2.4);
    }
  }

  function updateGuards(dt) {
    for (const guard of guards) {
      const seesPlayer = canGuardSeePlayer(guard);

      if (seesPlayer) {
        const newlySpotted = guard.state !== GuardState.CHASE;
        rememberPlayerPosition(guard, player.x, player.y, "VISUAL");
        guard.state = GuardState.CHASE;
        guard.investigatePhase = null;
        guard.stateTimer = 0;
        guard.pauseTimer = 0;
        if (newlySpotted) {
          AudioEngine.alert();
          state.detections += 1;
          adjustScore(SCORE_RULES.DETECTED_PENALTY);
          alertNearbyGuards(guard, player.x, player.y, 240);
          if (state.level === 1 && state.tutorialStep < 1) {
            state.tutorialStep = 1;
            state.objectiveText = "TUTORIAL 2/4";
            showNotification(
              `SPOTTED! (${SCORE_RULES.DETECTED_PENALTY}) BREAK SIGHT OR PRESS E TO HIDE`,
              "danger",
              3.2
            );
          } else {
            showNotification(
              `${guard.id} DETECTED YOU! (${SCORE_RULES.DETECTED_PENALTY})`,
              "danger",
              2.2
            );
          }
        }
      } else if (guard.state === GuardState.CHASE) {
        // Player disappeared -> move to remembered last-known position
        guard.state = GuardState.INVESTIGATE;
        guard.investigatePhase = "MOVING";
        guard.stateTimer = guard.searchDuration;
        if (state.level === 1 && state.tutorialStep < 2) {
          state.tutorialStep = 2;
          state.objectiveText = "TUTORIAL 3/4";
          showNotification("GUARD REMEMBERS YOUR LAST POSITION — WAIT IT OUT", "memory", 3.4);
        } else {
          showNotification(`${guard.id} REMEMBERED LAST POSITION`, "memory", 2.4);
        }
      }

      switch (guard.state) {
        case GuardState.CHASE:
          moveGuardToward(guard, player.x, player.y, guard.chaseSpeed, dt);
          break;

        case GuardState.ALERT:
          // Brief reaction turn toward stimulus before moving to investigate
          guard.isMoving = false;
          if (guard.memory.hasPosition) {
            const targetAngle = Math.atan2(
              guard.memory.y - guard.y,
              guard.memory.x - guard.x
            );
            guard.angle = rotateToward(guard.angle, targetAngle, 9, dt);
          }
          guard.stateTimer -= dt;
          if (guard.stateTimer <= 0) {
            guard.state = GuardState.INVESTIGATE;
            guard.investigatePhase = "MOVING";
          }
          break;

        case GuardState.INVESTIGATE: {
          if (!guard.memory.hasPosition) {
            guard.state = GuardState.RETURN;
            break;
          }
          const reached = moveGuardToward(
            guard,
            guard.memory.x,
            guard.memory.y,
            guard.investigateSpeed,
            dt
          );
          if (reached) {
            guard.state = GuardState.SEARCH;
            guard.investigatePhase = "SEARCHING";
            guard.baseSearchAngle = guard.angle;
            guard.stateTimer = guard.searchDuration;
            guard.isMoving = false;
          }
          break;
        }

        case GuardState.SEARCH: {
          guard.isMoving = false;
          guard.stateTimer -= dt;
          const progress = 1 - Math.max(0, guard.stateTimer / guard.searchDuration);
          const sweepOffset = Math.sin(progress * Math.PI * 3) * (Math.PI * 0.55);
          guard.angle = rotateToward(guard.angle, guard.baseSearchAngle + sweepOffset, 6, dt);

          if (guard.stateTimer <= 0) {
            // Memory expired -> clear memory and smoothly return to patrol route
            clearGuardMemory(guard);
            guard.state = GuardState.RETURN;
            guard.pauseTimer = 0.2;
            if (player.isHidden) {
              state.hideSaves += 1;
              adjustScore(SCORE_RULES.EFFECTIVE_HIDE_BONUS);
              showNotification(
                `EVADED IN HIDING! (+${SCORE_RULES.EFFECTIVE_HIDE_BONUS})`,
                "hidden",
                2.4
              );
            }
            if (state.level === 1 && state.tutorialStep === 2 && !state.tutorialDone) {
              state.tutorialStep = 3;
              state.tutorialDone = true;
              state.objectiveText = "COMPLETE";
              adjustScore(250);
              showNotification("ESCAPED! GUARD FORGOT YOUR POSITION (+250)", "hidden", 3.6);
            }
          }
          break;
        }

        case GuardState.RETURN: {
          const wp = guard.waypoints[guard.waypointIndex];
          const reached = moveGuardToward(guard, wp.x, wp.y, guard.patrolSpeed, dt);
          if (reached) {
            guard.state = GuardState.PATROL;
            advanceGuardWaypoint(guard);
          }
          break;
        }

        case GuardState.PATROL:
        default:
          if (guard.pauseTimer > 0) {
            guard.pauseTimer -= dt;
            guard.isMoving = false;
          } else {
            const wp = guard.waypoints[guard.waypointIndex];
            const reached = moveGuardToward(guard, wp.x, wp.y, guard.patrolSpeed, dt);
            if (reached) {
              advanceGuardWaypoint(guard);
            }
          }
          break;
      }
    }
  }

  // Level 1 objectives: Security Access Card & Extraction Exit
  const accessCard = {
    x: 13.5 * TILE_SIZE,
    y: 13.5 * TILE_SIZE,
    radius: 10,
    collected: false,
  };

  const exitZone = {
    x: 29.5 * TILE_SIZE,
    y: 15.5 * TILE_SIZE,
    radius: 15,
  };

  function resetLevel() {
    player.x = 2.5 * TILE_SIZE;
    player.y = 4.5 * TILE_SIZE;
    player.vx = 0;
    player.vy = 0;
    player.angle = 0;
    player.isMoving = false;
    player.isHidden = false;
    player.isHidingInSpot = false;
    player.activeSpot = null;
    player.nearbySpot = null;
    player.revealed = false;
    player.noiseLabel = "SILENT";

    accessCard.collected = false;
    soundRipples.length = 0;

    for (const guard of guards) {
      const start = guard.waypoints[0];
      guard.x = start.x;
      guard.y = start.y;
      guard.angle = 0;
      guard.waypointIndex = 1 % guard.waypoints.length;
      guard.patrolDir = 1;
      guard.state = GuardState.PATROL;
      guard.stateTimer = 0;
      guard.pauseTimer = 0;
      clearGuardMemory(guard);
    }

    state.playTime = 0;
    state.score = 0;
    state.detections = 0;
    state.hideSaves = 0;
    state.tutorialStep = 0;
    state.tutorialDone = false;
    state.objectiveText = "GET CARD";
    state.mode = GameState.PLAYING;
    pauseScreen?.classList.add("hidden");
    levelCompleteScreen?.classList.add("hidden");
    caughtScreen?.classList.add("hidden");
    hud?.classList.remove("hidden");
    showNotification(
      `LEVEL ${state.level}: COLLECT THE ACCESS CARD`,
      "info",
      3.2
    );
  }

  function updateObjectives() {
    if (!accessCard.collected) {
      const dCard = Math.hypot(player.x - accessCard.x, player.y - accessCard.y);
      if (dCard <= player.radius + accessCard.radius + 4) {
        accessCard.collected = true;
        AudioEngine.pickup();
        adjustScore(SCORE_RULES.CARD_COLLECT);
        state.objectiveText = "REACH EXIT";
        showNotification(
          `ACCESS CARD ACQUIRED! (+${SCORE_RULES.CARD_COLLECT}) REACH EXIT`,
          "hidden",
          3.2
        );
      }
    } else {
      const dExit = Math.hypot(player.x - exitZone.x, player.y - exitZone.y);
      if (dExit <= player.radius + exitZone.radius + 2) {
        state.mode = GameState.COMPLETE;
        AudioEngine.victory();
        const diff = DIFFICULTY[state.level] || DIFFICULTY[1];
        const speedBonus = Math.round(
          Math.max(0, 1 - state.playTime / diff.parTime) * SCORE_RULES.SPEED_MAX_BONUS
        );
        const ghostBonus = state.detections === 0 ? SCORE_RULES.GHOST_BONUS : 0;
        adjustScore(SCORE_RULES.LEVEL_COMPLETE + speedBonus + ghostBonus);

        const rank =
          state.score >= 1200
            ? "S"
            : state.score >= 900
              ? "A"
              : state.score >= 600
                ? "B"
                : "C";

        if (completeStats) {
          completeStats.textContent = `Time: ${formatTime(state.playTime)} • Score: ${String(Math.floor(state.score)).padStart(4, "0")} • Detections: ${state.detections} • Rank: ${rank}`;
        }
        if (replayBtn) {
          replayBtn.textContent = state.level === 1 ? "Next Level" : "Play Again";
        }
        levelCompleteScreen.classList.remove("hidden");
        hud.classList.add("hidden");
        return;
      }
    }

    // Check if a chasing guard catches the player
    for (const guard of guards) {
      if (guard.state !== GuardState.CHASE) continue;
      if (player.isHidden && !player.revealed) continue;
      const dist = Math.hypot(player.x - guard.x, player.y - guard.y);
      if (dist <= player.radius + guard.radius + 3) {
        state.mode = GameState.CAUGHT;
        AudioEngine.defeat();
        adjustScore(SCORE_RULES.CAUGHT_PENALTY);
        if (caughtStats) {
          caughtStats.textContent = `Time: ${formatTime(state.playTime)} • Score: ${String(Math.floor(state.score)).padStart(4, "0")} • Detections: ${state.detections}`;
        }
        caughtScreen.classList.remove("hidden");
        hud.classList.add("hidden");
        return;
      }
    }
  }

  function drawObjectives() {
    const pulse = (Math.sin(state.elapsed * 3.8) + 1) * 0.5;

    // Exit extraction zone
    ctx.save();
    ctx.translate(exitZone.x, exitZone.y);
    const unlocked = accessCard.collected;
    ctx.fillStyle = unlocked
      ? `rgba(16, 185, 129, ${0.18 + pulse * 0.16})`
      : "rgba(239, 68, 68, 0.12)";
    ctx.strokeStyle = unlocked
      ? `rgba(52, 211, 153, ${0.65 + pulse * 0.3})`
      : "rgba(248, 113, 113, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, exitZone.radius + pulse * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = "700 8px ui-monospace, SFMono-Regular, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = unlocked ? "#6ee7b7" : "#fca5a5";
    ctx.fillText(unlocked ? "EXIT" : "LOCKED", 0, 0);
    ctx.restore();

    // Access Card collectible
    if (!accessCard.collected) {
      ctx.save();
      ctx.translate(accessCard.x, accessCard.y);

      ctx.strokeStyle = `rgba(56, 189, 248, ${0.35 + pulse * 0.4})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, accessCard.radius + 4 + pulse * 3, 0, Math.PI * 2);
      ctx.stroke();

      // Card silhouette
      ctx.fillStyle = "#38bdf8";
      ctx.strokeStyle = "#e0f2fe";
      ctx.lineWidth = 1.2;
      ctx.fillRect(-8, -5.5, 16, 11);
      ctx.strokeRect(-8, -5.5, 16, 11);
      // Card chip stripe
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(-5.5, -2.5, 4, 3);
      ctx.restore();
    }
  }

  function update(dt) {
    state.elapsed += dt;
    if (state.mode === GameState.PLAYING) {
      updatePlayer(dt);
      updateSoundRipples(dt);
      updateHazards(dt);
      updateGuards(dt);
      updateObjectives();
      updateHud(dt);
    }
  }

  function getTileAt(col, row) {
    if (col < 0 || row < 0 || col >= GRID_COLS || row >= GRID_ROWS) {
      return Tile.WALL; // Out of bounds is always solid
    }
    return mapGrid[row][col];
  }

  function isSolidTile(tile) {
    return tile === Tile.WALL || tile === Tile.OBSTACLE;
  }

  /**
   * Returns true if a circle centered at (x, y) with the given radius
   * leaves the playable arena bounds or overlaps a wall/obstacle tile.
   */
  function isPositionBlocked(x, y, radius = 10) {
    const minCol = Math.floor((x - radius) / TILE_SIZE);
    const maxCol = Math.floor((x + radius) / TILE_SIZE);
    const minRow = Math.floor((y - radius) / TILE_SIZE);
    const maxRow = Math.floor((y + radius) / TILE_SIZE);

    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        if (isSolidTile(getTileAt(col, row))) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Clamps an entity's center inside the outer perimeter walls.
   */
  function clampToArena(entity, radius = 10) {
    const minBound = TILE_SIZE + radius;
    const maxX = LOGICAL_WIDTH - TILE_SIZE - radius;
    const maxY = LOGICAL_HEIGHT - TILE_SIZE - radius;
    entity.x = Math.max(minBound, Math.min(maxX, entity.x));
    entity.y = Math.max(minBound, Math.min(maxY, entity.y));
    return entity;
  }

  function drawFloorTile(x, y, col, row) {
    const checker = (col + row) % 2 === 0;
    ctx.fillStyle = checker ? "#1a2432" : "#17202d";
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

    // Subtle tile seam
    ctx.strokeStyle = "rgba(120, 160, 200, 0.06)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
  }

  function drawRestrictedTile(x, y, pulse) {
    ctx.fillStyle = `rgba(127, 29, 29, ${0.42 + pulse * 0.14})`;
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

    // Diagonal hazard stripes
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, TILE_SIZE, TILE_SIZE);
    ctx.clip();
    ctx.strokeStyle = "rgba(248, 113, 113, 0.22)";
    ctx.lineWidth = 4;
    for (let i = -TILE_SIZE; i < TILE_SIZE * 2; i += 10) {
      ctx.beginPath();
      ctx.moveTo(x + i, y);
      ctx.lineTo(x + i - TILE_SIZE, y + TILE_SIZE);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = "rgba(248, 113, 113, 0.28)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
  }

  function drawHideTile(x, y, col, row) {
    const spot = getHidingSpotAt(col, row);
    const type = spot ? spot.type : "SHADOW";

    // Base recessed dark pad
    ctx.fillStyle = "#0e1722";
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

    if (type === "LOCKER") {
      // Metallic security locker alcove
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(x + 3, y + 3, TILE_SIZE - 6, TILE_SIZE - 6);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 3.5, y + 3.5, TILE_SIZE - 7, TILE_SIZE - 7);
      // Locker door slats & handle
      ctx.fillStyle = "rgba(148, 163, 184, 0.32)";
      ctx.fillRect(x + 7, y + 7, TILE_SIZE - 14, 2);
      ctx.fillRect(x + 7, y + 11, TILE_SIZE - 14, 2);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(x + TILE_SIZE - 9, y + 17, 2, 4);
    } else if (type === "STORAGE") {
      // Shadowed storage tarp / crate nook
      ctx.fillStyle = "rgba(30, 58, 95, 0.42)";
      ctx.fillRect(x + 3, y + 3, TILE_SIZE - 6, TILE_SIZE - 6);
      ctx.strokeStyle = "rgba(45, 212, 191, 0.5)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 3.5, y + 3.5, TILE_SIZE - 7, TILE_SIZE - 7);
      // Diagonal tarp fold
      ctx.strokeStyle = "rgba(45, 212, 191, 0.25)";
      ctx.beginPath();
      ctx.moveTo(x + 5, y + TILE_SIZE - 5);
      ctx.lineTo(x + TILE_SIZE - 5, y + 5);
      ctx.stroke();
    } else {
      // Shadow zone
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.fillRect(x + 3, y + 3, TILE_SIZE - 6, TILE_SIZE - 6);
      ctx.save();
      ctx.strokeStyle = "rgba(45, 212, 191, 0.45)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(x + 3.5, y + 3.5, TILE_SIZE - 7, TILE_SIZE - 7);
      ctx.restore();
      const cx = x + TILE_SIZE / 2;
      const cy = y + TILE_SIZE / 2;
      ctx.fillStyle = "rgba(45, 212, 191, 0.35)";
      ctx.beginPath();
      ctx.moveTo(cx, cy - 4);
      ctx.lineTo(cx + 4, cy);
      ctx.lineTo(cx, cy + 4);
      ctx.lineTo(cx - 4, cy);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawWallTile(x, y, col, row) {
    // Base wall body
    ctx.fillStyle = "#2b384c";
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

    // Top bevel highlight
    ctx.fillStyle = "#36465f";
    ctx.fillRect(x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 5);

    // South-facing wall rim for top-down depth
    ctx.fillStyle = "#1c2534";
    ctx.fillRect(x, y + TILE_SIZE - 4, TILE_SIZE, 4);

    // Outer perimeter subtle cyan security trim
    const isBorder =
      col === 0 || row === 0 || col === GRID_COLS - 1 || row === GRID_ROWS - 1;
    ctx.strokeStyle = isBorder
      ? "rgba(56, 189, 248, 0.25)"
      : "rgba(15, 23, 42, 0.55)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
  }

  function drawObstacleTile(x, y, col, row) {
    // Floor underneath obstacle
    drawFloorTile(x, y, col, row);

    // Drop shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
    ctx.fillRect(x + 5, y + 6, TILE_SIZE - 6, TILE_SIZE - 6);

    // Server rack / security crate body
    ctx.fillStyle = "#3b485b";
    ctx.fillRect(x + 3, y + 3, TILE_SIZE - 6, TILE_SIZE - 6);

    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 3.5, y + 3.5, TILE_SIZE - 7, TILE_SIZE - 7);

    // Rack vents / crate detail
    ctx.fillStyle = "#243041";
    ctx.fillRect(x + 6, y + 7, TILE_SIZE - 12, 4);
    ctx.fillRect(x + 6, y + 14, TILE_SIZE - 12, 4);

    // Blinking status LED on server bays
    const isBlinkOn = Math.sin(state.elapsed * 3.5 + col * 1.7 + row * 2.3) > 0.2;
    ctx.fillStyle = isBlinkOn ? "#38bdf8" : "#1e3a5f";
    ctx.fillRect(x + TILE_SIZE - 9, y + TILE_SIZE - 9, 3, 3);
  }

  function drawRoomLabels() {
    ctx.save();
    ctx.font = "600 9px ui-monospace, SFMono-Regular, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(148, 163, 184, 0.32)";

    for (const label of ROOM_LABELS) {
      ctx.fillText(label.text, label.x, label.y);
    }
    ctx.restore();
  }

  function drawArenaLegend() {
    if (state.mode !== GameState.PLAYING) return;

    const items = [
      { color: "#36465f", label: "WALL" },
      { color: "#64748b", label: "COVER" },
      { color: "#2dd4bf", label: "HIDE" },
      { color: "#ef4444", label: "RESTRICTED" },
    ];

    const startX = 42;
    const y = LOGICAL_HEIGHT - 15;

    ctx.save();
    ctx.font = "600 9px 'Segoe UI', system-ui, sans-serif";
    ctx.textBaseline = "middle";

    let cursorX = startX;
    for (const item of items) {
      ctx.fillStyle = item.color;
      ctx.fillRect(cursorX, y - 4, 8, 8);
      ctx.fillStyle = "rgba(226, 232, 240, 0.72)";
      ctx.fillText(item.label, cursorX + 12, y);
      cursorX += 24 + ctx.measureText(item.label).width;
    }
    ctx.restore();
  }

  function drawFacility() {
    const pulse = (Math.sin(state.elapsed * 2.6) + 1) * 0.5;

    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        const tile = mapGrid[row][col];
        const x = col * TILE_SIZE;
        const y = row * TILE_SIZE;

        switch (tile) {
          case Tile.WALL:
            drawWallTile(x, y, col, row);
            break;
          case Tile.OBSTACLE:
            drawObstacleTile(x, y, col, row);
            break;
          case Tile.HIDE:
            drawHideTile(x, y, col, row);
            break;
          case Tile.RESTRICTED:
            drawRestrictedTile(x, y, pulse);
            break;
          default:
            drawFloorTile(x, y, col, row);
            break;
        }
      }
    }

    drawRoomLabels();

    // Subtle ambient vignette around the arena edges
    const vignette = ctx.createRadialGradient(
      LOGICAL_WIDTH * 0.5,
      LOGICAL_HEIGHT * 0.5,
      LOGICAL_WIDTH * 0.25,
      LOGICAL_WIDTH * 0.5,
      LOGICAL_HEIGHT * 0.5,
      LOGICAL_WIDTH * 0.65
    );
    vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
    vignette.addColorStop(1, "rgba(5, 10, 18, 0.45)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  }

  function drawPlayer() {
    const stride = player.isMoving ? Math.sin(player.walkCycle) : 0;
    const bob = player.isMoving ? Math.abs(Math.sin(player.walkCycle)) * 0.6 : 0;

    ctx.save();
    ctx.translate(player.x, player.y);

    // Subtle ground shadow
    ctx.fillStyle = player.isHidden ? "rgba(0, 0, 0, 0.2)" : "rgba(0, 0, 0, 0.42)";
    ctx.beginPath();
    ctx.ellipse(0, 2, player.radius + 1, player.radius * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rotate sprite to face movement direction
    ctx.rotate(player.angle);
    if (player.isHidden) {
      ctx.globalAlpha = 0.58;
    }

    // Alternating feet (simple top-down walk cycle)
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(stride * 3.5, -5, 3, 0, Math.PI * 2);
    ctx.arc(-stride * 3.5, 5, 3, 0, Math.PI * 2);
    ctx.fill();

    // Shoulders / tactical suit torso
    ctx.fillStyle = player.isHidden ? "#2dd4bf" : "#0ea5e9";
    ctx.strokeStyle = "#082f49";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 6.5 + bob * 0.4, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Alternating slight shoulder/arm swing
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(1.5 - stride * 2, -7.2, 2.4, 0, Math.PI * 2);
    ctx.arc(1.5 + stride * 2, 7.2, 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Helmet / head
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.arc(1, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Forward-facing visor (shows exact facing direction clearly)
    ctx.fillStyle = player.inRestricted ? "#f87171" : "#0284c7";
    ctx.beginPath();
    ctx.arc(3.8, 0, 2.8, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.fill();

    ctx.restore();
  }

  function getGuardColors(guardState) {
    switch (guardState) {
      case GuardState.CHASE:
        return {
          body: "#dc2626",
          accent: "#f87171",
          cone: "rgba(239, 68, 68, 0.22)",
          stroke: "rgba(248, 113, 113, 0.45)",
          badge: "!",
        };
      case GuardState.ALERT:
        return {
          body: "#ea580c",
          accent: "#fb923c",
          cone: "rgba(251, 146, 60, 0.2)",
          stroke: "rgba(251, 146, 60, 0.4)",
          badge: "!?",
        };
      case GuardState.INVESTIGATE:
      case GuardState.SEARCH:
        return {
          body: "#d97706",
          accent: "#fbbf24",
          cone: "rgba(251, 191, 36, 0.18)",
          stroke: "rgba(251, 191, 36, 0.35)",
          badge: "?",
        };
      case GuardState.RETURN:
        return {
          body: "#334155",
          accent: "#94a3b8",
          cone: "rgba(148, 163, 184, 0.11)",
          stroke: "rgba(148, 163, 184, 0.24)",
          badge: "",
        };
      default:
        return {
          body: "#475569",
          accent: "#facc15",
          cone: "rgba(250, 204, 21, 0.11)",
          stroke: "rgba(250, 204, 21, 0.22)",
          badge: "",
        };
    }
  }

  /**
   * Casts a single vision ray from (originX, originY) along `angle` up to `maxRange`.
   * Stops cleanly at solid walls and obstacles for accurate line-of-sight occlusion.
   */
  function castVisionRay(originX, originY, angle, maxRange) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const step = VISION_DEFAULTS.stepSize;

    for (let dist = step; dist <= maxRange; dist += step) {
      const rx = originX + dx * dist;
      const ry = originY + dy * dist;
      const col = Math.floor(rx / TILE_SIZE);
      const row = Math.floor(ry / TILE_SIZE);
      if (isSolidTile(getTileAt(col, row))) {
        return { x: rx, y: ry, dist, hitWall: true };
      }
    }

    return {
      x: originX + dx * maxRange,
      y: originY + dy * maxRange,
      dist: maxRange,
      hitWall: false,
    };
  }

  function drawVisionCone(guard, colors) {
    const rays = VISION_DEFAULTS.rayCount;
    const startAngle = guard.angle - guard.visionHalfAngle;
    const angleStep = (guard.visionHalfAngle * 2) / rays;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(guard.x, guard.y);

    for (let i = 0; i <= rays; i++) {
      const rayAngle = startAngle + i * angleStep;
      const hit = castVisionRay(guard.x, guard.y, rayAngle, guard.visionRange);
      ctx.lineTo(hit.x, hit.y);
    }

    ctx.closePath();

    // Radial gradient makes dangerous zones near the guard stronger than outer edges
    const grad = ctx.createRadialGradient(
      guard.x,
      guard.y,
      6,
      guard.x,
      guard.y,
      guard.visionRange
    );
    grad.addColorStop(0, colors.cone);
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");

    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = colors.stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  function drawGuard(guard) {
    const colors = getGuardColors(guard.state);
    const stride = guard.isMoving ? Math.sin(guard.walkCycle) : 0;

    // Wall-occluded directional vision cone drawn in world space under the guard
    drawVisionCone(guard, colors);

    ctx.save();
    ctx.translate(guard.x, guard.y);
    ctx.rotate(guard.angle);

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
    ctx.beginPath();
    ctx.ellipse(0, 2, guard.radius + 1, guard.radius * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();

    // Alternating feet
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(stride * 3.2, -5, 2.8, 0, Math.PI * 2);
    ctx.arc(-stride * 3.2, 5, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Armored shoulders / torso
    ctx.fillStyle = colors.body;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Shoulder pads / arm swing
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.arc(1.2 - stride * 1.8, -7.5, 2.5, 0, Math.PI * 2);
    ctx.arc(1.2 + stride * 1.8, 7.5, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Security helmet
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(1, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Status visor facing forward
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.arc(3.9, 0, 2.7, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.fill();
    ctx.restore();

    // Floating state badge (? / ! / countdown ring) above guard
    if (colors.badge) {
      ctx.save();
      if (guard.state === GuardState.SEARCH) {
        const ratio = Math.max(0, guard.stateTimer / guard.searchDuration);
        ctx.strokeStyle = "rgba(251, 191, 36, 0.25)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(guard.x, guard.y, guard.radius + 5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = colors.accent;
        ctx.beginPath();
        ctx.arc(
          guard.x,
          guard.y,
          guard.radius + 5,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * ratio
        );
        ctx.stroke();
      }

      ctx.font = "800 13px ui-monospace, SFMono-Regular, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillStyle = colors.accent;
      ctx.fillText(colors.badge, guard.x, guard.y - guard.radius - 6);
      ctx.restore();
    }
  }

  function drawGuards() {
    for (const guard of guards) {
      drawGuard(guard);
    }
  }

  function drawMemoryMarkers() {
    const pulse = (Math.sin(state.elapsed * 4.2) + 1) * 0.5;

    for (const guard of guards) {
      if (!guard.memory.hasPosition) continue;

      const mx = guard.memory.x;
      const my = guard.memory.y;
      const isInvestigating =
        guard.state === GuardState.ALERT ||
        guard.state === GuardState.INVESTIGATE ||
        guard.state === GuardState.SEARCH;
      const source = guard.memory.source;
      const color = !isInvestigating
        ? `rgba(248, 113, 113, ${0.28 + pulse * 0.18})`
        : source === "SOUND"
          ? `rgba(56, 189, 248, ${0.42 + pulse * 0.25})`
          : source === "RADIO"
            ? `rgba(192, 132, 252, ${0.45 + pulse * 0.25})`
            : `rgba(251, 191, 36, ${0.42 + pulse * 0.25})`;

      ctx.save();

      // Subtle tether line from investigating guard to its remembered location
      if (isInvestigating) {
        ctx.strokeStyle =
          source === "SOUND"
            ? "rgba(56, 189, 248, 0.26)"
            : source === "RADIO"
              ? "rgba(192, 132, 252, 0.28)"
              : "rgba(251, 191, 36, 0.22)";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(guard.x, guard.y);
        ctx.lineTo(mx, my);
        ctx.stroke();
      }

      // Dashed outer ring marking the last known position
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(mx, my, 10 + pulse * 3, 0, Math.PI * 2);
      ctx.stroke();

      // Solid inner crosshair/diamond
      ctx.setLineDash([]);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(mx, my - 4);
      ctx.lineTo(mx + 4, my);
      ctx.lineTo(mx, my + 4);
      ctx.lineTo(mx - 4, my);
      ctx.closePath();
      ctx.fill();

      // Tiny guard ID label
      ctx.font = "600 8px ui-monospace, SFMono-Regular, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = color;
      ctx.fillText(guard.id, mx, my + 12);

      ctx.restore();
    }
  }

  function drawHidingPrompt() {
    if (!player.nearbySpot) return;
    const spot = player.nearbySpot;
    const label = player.isHidingInSpot ? "[E] EXIT" : `[E] ${spot.type}`;

    ctx.save();
    ctx.font = "700 9px ui-monospace, SFMono-Regular, Consolas, monospace";
    const width = ctx.measureText(label).width + 12;
    const px = spot.x - width / 2;
    const py = spot.y - TILE_SIZE * 0.5 - 18;

    ctx.fillStyle = "rgba(8, 15, 26, 0.88)";
    ctx.strokeStyle = player.revealed
      ? "rgba(248, 113, 113, 0.8)"
      : "rgba(45, 212, 191, 0.75)";
    ctx.lineWidth = 1;
    ctx.fillRect(px, py, width, 15);
    ctx.strokeRect(px, py, width, 15);

    ctx.fillStyle = player.revealed ? "#fca5a5" : "#5eead4";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, spot.x, py + 7.5);
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    drawFacility();
    if (state.mode !== GameState.TITLE) {
      drawObjectives();
      drawHazards();
      drawSoundRipples();
      drawMemoryMarkers();
      drawGuards();
      drawPlayer();
      if (state.mode === GameState.PLAYING) {
        drawHidingPrompt();
      }
    }
    drawArenaLegend();
  }

  // Expose arena helpers & entities for upcoming stealth/memory modules
  window.GuardMemoryArena = {
    TILE_SIZE,
    GRID_COLS,
    GRID_ROWS,
    Tile,
    GuardState,
    player,
    guards,
    getTileAt,
    isSolidTile,
    isPositionBlocked,
    clampToArena,
  };

  function loop(timestamp) {
    if (!state.lastTime) state.lastTime = timestamp;
    const dt = Math.min((timestamp - state.lastTime) / 1000, 0.05);
    state.lastTime = timestamp;

    update(dt);
    render();
    state.rafId = requestAnimationFrame(loop);
  }

  function init() {
    configureCanvas();
    window.addEventListener("resize", configureCanvas);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", resetKeys);
    startBtn.addEventListener("click", startGame);
    if (replayBtn) {
      replayBtn.addEventListener("click", () => {
        loadLevel(state.level === 1 ? 2 : 1);
      });
    }
    if (restartCompleteBtn) {
      restartCompleteBtn.addEventListener("click", () => loadLevel(state.level));
    }
    if (retryBtn) retryBtn.addEventListener("click", () => loadLevel(state.level));
    if (resumeBtn) resumeBtn.addEventListener("click", togglePause);
    if (pauseRestartBtn) pauseRestartBtn.addEventListener("click", () => loadLevel(state.level));
    if (pauseMenuBtn) pauseMenuBtn.addEventListener("click", returnToTitle);
    if (pauseBtn) pauseBtn.addEventListener("click", togglePause);
    if (muteBtn) {
      muteBtn.addEventListener("click", () => {
        const isMuted = AudioEngine.toggleMute();
        muteBtn.textContent = isMuted ? "SFX OFF" : "SFX ON";
      });
    }

    render();
    state.rafId = requestAnimationFrame(loop);
  }

  init();
})();
