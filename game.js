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
  });

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const titleScreen = document.getElementById("title-screen");
  const hud = document.getElementById("hud");
  const hudStatus = document.getElementById("hud-status");
  const startBtn = document.getElementById("start-btn");

  const state = {
    mode: GameState.TITLE,
    lastTime: 0,
    elapsed: 0,
    rafId: null,
  };

  // Input state for WASD + Arrow keys
  const keys = {
    up: false,
    down: false,
    left: false,
    right: false,
  };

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
    inRestricted: false,
  };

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

  function startGame() {
    if (state.mode === GameState.PLAYING) return;
    state.mode = GameState.PLAYING;
    titleScreen.classList.add("hidden");
    hud.classList.remove("hidden");
    hudStatus.textContent = "ACTIVE";
  }

  function handleKeyDown(event) {
    if (
      state.mode === GameState.TITLE &&
      (event.code === "Enter" || event.code === "Space")
    ) {
      event.preventDefault();
      startGame();
    }
  }

  function update(dt) {
    state.elapsed += dt;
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

  function drawHideTile(x, y) {
    // Recessed dark stealth alcove
    ctx.fillStyle = "#0e1722";
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

    // Inner shadow pad
    ctx.fillStyle = "rgba(30, 58, 95, 0.32)";
    ctx.fillRect(x + 3, y + 3, TILE_SIZE - 6, TILE_SIZE - 6);

    // Dashed teal stealth border
    ctx.save();
    ctx.strokeStyle = "rgba(45, 212, 191, 0.45)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(x + 3.5, y + 3.5, TILE_SIZE - 7, TILE_SIZE - 7);
    ctx.restore();

    // Subtle diamond marker in center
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
            drawHideTile(x, y);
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

  function render() {
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    drawFacility();
    drawArenaLegend();
  }

  // Expose arena helpers for upcoming player/guard modules
  window.GuardMemoryArena = {
    TILE_SIZE,
    GRID_COLS,
    GRID_ROWS,
    Tile,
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
    startBtn.addEventListener("click", startGame);

    render();
    state.rafId = requestAnimationFrame(loop);
  }

  init();
})();
