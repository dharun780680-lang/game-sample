(() => {
  "use strict";

  // Fixed logical resolution (16:9 single-screen playfield)
  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;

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

  function drawBackground() {
    // Deep base gradient
    const bg = ctx.createRadialGradient(
      LOGICAL_WIDTH * 0.5,
      LOGICAL_HEIGHT * 0.5,
      40,
      LOGICAL_WIDTH * 0.5,
      LOGICAL_HEIGHT * 0.5,
      LOGICAL_WIDTH * 0.65
    );
    bg.addColorStop(0, "#152233");
    bg.addColorStop(1, "#0b111b");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Subtle tactical grid
    const gridSize = 48;
    ctx.save();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.06)";
    ctx.lineWidth = 1;

    ctx.beginPath();
    for (let x = gridSize; x < LOGICAL_WIDTH; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, LOGICAL_HEIGHT);
    }
    for (let y = gridSize; y < LOGICAL_HEIGHT; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(LOGICAL_WIDTH, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawStandbyBeacon() {
    const cx = LOGICAL_WIDTH / 2;
    const cy = LOGICAL_HEIGHT / 2;
    const pulse = (Math.sin(state.elapsed * 2.4) + 1) * 0.5;

    ctx.save();
    // Outer ring
    ctx.strokeStyle = `rgba(56, 189, 248, ${0.18 + pulse * 0.25})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 72 + pulse * 14, 0, Math.PI * 2);
    ctx.stroke();

    // Inner core
    ctx.fillStyle = `rgba(56, 189, 248, ${0.08 + pulse * 0.1})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fill();

    // Playfield ready label when active
    if (state.mode === GameState.PLAYING) {
      ctx.fillStyle = "#e6eef8";
      ctx.font = "600 18px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("G0845 INITIALIZED", cx, cy - 8);

      ctx.fillStyle = "#8fa3b8";
      ctx.font = "400 13px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText("Arena ready — add gameplay modules here.", cx, cy + 16);
    }
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    drawBackground();
    drawStandbyBeacon();
  }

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
