(() => {
  const BASE_WIDTH = 960;
  const BASE_HEIGHT = 540;

  const GameState = Object.freeze({
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    GAME_OVER: "GAME_OVER",
  });

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const stateLabel = document.getElementById("state-label");
  const pauseBtn = document.getElementById("pause-btn");
  const restartBtn = document.getElementById("restart-btn");
  const mainMenu = document.getElementById("main-menu");
  const menuPlayBtn = document.getElementById("menu-play-btn");
  const menuLevelsBtn = document.getElementById("menu-levels-btn");
  const menuInstructionsBtn = document.getElementById("menu-instructions-btn");
  const menuRestartBtn = document.getElementById("menu-restart-btn");
  const levelsPanel = document.getElementById("menu-panel-levels");
  const instructionsPanel = document.getElementById("menu-panel-instructions");
  const levelChips = document.querySelectorAll(".level-chip");

  const state = {
    mode: GameState.MENU,
    selectedLevel: 1,
    elapsed: 0,
    lastTimestamp: 0,
    windPhase: 0,
    raindrops: [],
    clouds: [],
  };

  function initEnvironment() {
    state.raindrops = Array.from({ length: 110 }, () => ({
      x: Math.random() * BASE_WIDTH,
      y: Math.random() * BASE_HEIGHT,
      len: 10 + Math.random() * 14,
      speed: 320 + Math.random() * 200,
    }));

    state.clouds = Array.from({ length: 5 }, (_, index) => ({
      x: index * 220 + Math.random() * 60,
      y: 44 + (index % 3) * 26,
      radius: 46 + (index % 2) * 18,
      speed: 8 + (index % 3) * 4,
    }));
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = BASE_WIDTH * dpr;
    canvas.height = BASE_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function setGameState(nextMode) {
    state.mode = nextMode;
    stateLabel.textContent = nextMode;

    const isMenu = nextMode === GameState.MENU;
    const isPlaying = nextMode === GameState.PLAYING;
    const isPaused = nextMode === GameState.PAUSED;
    mainMenu.classList.toggle("hidden", !isMenu);
    pauseBtn.disabled = !(isPlaying || isPaused);
    pauseBtn.textContent = isPaused ? "Resume" : "Pause";
    restartBtn.disabled = isMenu;
  }

  function startGame() {
    state.elapsed = 0;
    setGameState(GameState.PLAYING);
  }

  function resetToMenu() {
    state.elapsed = 0;
    levelsPanel.classList.add("hidden");
    instructionsPanel.classList.add("hidden");
    setGameState(GameState.MENU);
  }

  function togglePause() {
    if (state.mode === GameState.PLAYING) {
      setGameState(GameState.PAUSED);
    } else if (state.mode === GameState.PAUSED) {
      setGameState(GameState.PLAYING);
    }
  }

  function update(dt) {
    state.windPhase += dt * 1.8;

    for (const cloud of state.clouds) {
      cloud.x += cloud.speed * dt;
      if (cloud.x - cloud.radius * 2 > BASE_WIDTH) {
        cloud.x = -cloud.radius * 2;
      }
    }

    if (state.mode === GameState.PLAYING) {
      state.elapsed += dt;
    }

    const rainActive = state.mode === GameState.PLAYING || state.mode === GameState.MENU;
    if (rainActive) {
      for (const drop of state.raindrops) {
        drop.x -= 65 * dt;
        drop.y += drop.speed * dt;
        if (drop.y > BASE_HEIGHT) {
          drop.y = -drop.len;
          drop.x = Math.random() * (BASE_WIDTH + 120);
        }
      }
    }
  }

  function drawSkyAndHills() {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, BASE_HEIGHT * 0.65);
    skyGrad.addColorStop(0, "#243b42");
    skyGrad.addColorStop(0.55, "#466768");
    skyGrad.addColorStop(1, "#7b9c8d");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, BASE_WIDTH, BASE_HEIGHT);

    // Monsoon clouds
    ctx.fillStyle = "rgba(218, 232, 228, 0.22)";
    for (const cloud of state.clouds) {
      ctx.beginPath();
      ctx.arc(cloud.x, cloud.y, cloud.radius, 0, Math.PI * 2);
      ctx.arc(cloud.x + cloud.radius * 0.8, cloud.y + 6, cloud.radius * 0.78, 0, Math.PI * 2);
      ctx.arc(cloud.x - cloud.radius * 0.75, cloud.y + 10, cloud.radius * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant misty hills
    ctx.fillStyle = "#36564a";
    ctx.beginPath();
    ctx.moveTo(0, 290);
    ctx.quadraticCurveTo(180, 175, 390, 245);
    ctx.quadraticCurveTo(640, 150, 960, 250);
    ctx.lineTo(960, BASE_HEIGHT);
    ctx.lineTo(0, BASE_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Midground hillside slope
    ctx.fillStyle = "#2b4a39";
    ctx.beginPath();
    ctx.moveTo(0, 320);
    ctx.quadraticCurveTo(280, 240, 560, 295);
    ctx.quadraticCurveTo(790, 255, 960, 315);
    ctx.lineTo(960, BASE_HEIGHT);
    ctx.lineTo(0, BASE_HEIGHT);
    ctx.closePath();
    ctx.fill();
  }

  function drawPaddyTerraces() {
    const terraces = [
      { y: 315, height: 48, water: "#4f7c6b", bund: "#385b42", stalks: "#77b45c" },
      { y: 363, height: 54, water: "#487464", bund: "#31513a", stalks: "#6dad52" },
      { y: 417, height: 60, water: "#3f6a5b", bund: "#294732", stalks: "#63a34a" },
      { y: 477, height: 65, water: "#355d50", bund: "#223c2a", stalks: "#599842" },
    ];

    terraces.forEach((tier, tierIndex) => {
      // Flooded paddy water
      ctx.fillStyle = tier.water;
      ctx.fillRect(0, tier.y, BASE_WIDTH, tier.height);

      // Subtle water shimmer
      ctx.strokeStyle = "rgba(210, 240, 228, 0.16)";
      ctx.lineWidth = 1.5;
      for (let x = 24; x < BASE_WIDTH; x += 95) {
        const wave = Math.sin(state.windPhase + x * 0.02 + tierIndex) * 3;
        ctx.beginPath();
        ctx.moveTo(x, tier.y + tier.height * 0.45 + wave);
        ctx.lineTo(x + 36, tier.y + tier.height * 0.45 + wave);
        ctx.stroke();
      }

      // Earthen terrace bund
      ctx.fillStyle = tier.bund;
      ctx.fillRect(0, tier.y, BASE_WIDTH, 8);

      // Swaying rice stalks
      ctx.strokeStyle = tier.stalks;
      ctx.lineWidth = 2;
      const sway = Math.sin(state.windPhase + tierIndex * 0.7) * 5;
      for (let x = 16; x < BASE_WIDTH; x += 22) {
        const baseY = tier.y + tier.height - 6;
        ctx.beginPath();
        ctx.moveTo(x, baseY);
        ctx.quadraticCurveTo(x + sway * 0.5, baseY - 12, x + sway, baseY - 22);
        ctx.stroke();
      }
    });
  }

  function drawRain() {
    ctx.strokeStyle = "rgba(204, 232, 238, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const drop of state.raindrops) {
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x - 4, drop.y + drop.len);
    }
    ctx.stroke();
  }

  function drawOverlay() {
    if (state.mode === GameState.MENU) {
      return;
    }

    if (state.mode === GameState.PLAYING) {
      ctx.fillStyle = "rgba(12, 24, 20, 0.55)";
      ctx.fillRect(18, 16, 250, 44);
      ctx.fillStyle = "#e8f3ec";
      ctx.font = "600 15px Segoe UI, sans-serif";
      ctx.fillText(`Sector ${state.selectedLevel} • Time: ${state.elapsed.toFixed(1)}s`, 32, 43);
      return;
    }

    ctx.fillStyle = "rgba(10, 19, 16, 0.62)";
    ctx.fillRect(0, 0, BASE_WIDTH, BASE_HEIGHT);

    ctx.textAlign = "center";
    ctx.fillStyle = "#e8f3ec";
    ctx.font = "700 36px Segoe UI, sans-serif";

    if (state.mode === GameState.PAUSED) {
      ctx.fillText("Paused", BASE_WIDTH / 2, BASE_HEIGHT / 2 - 16);
      ctx.fillStyle = "#9eb7a8";
      ctx.font = "500 18px Segoe UI, sans-serif";
      ctx.fillText("Press P or Space to Resume", BASE_WIDTH / 2, BASE_HEIGHT / 2 + 20);
    } else if (state.mode === GameState.GAME_OVER) {
      ctx.fillText("Cycle Complete", BASE_WIDTH / 2, BASE_HEIGHT / 2 - 16);
      ctx.fillStyle = "#9eb7a8";
      ctx.font = "500 18px Segoe UI, sans-serif";
      ctx.fillText("Press R to Restart", BASE_WIDTH / 2, BASE_HEIGHT / 2 + 20);
    }

    ctx.textAlign = "left";
  }

  function render() {
    ctx.clearRect(0, 0, BASE_WIDTH, BASE_HEIGHT);
    drawSkyAndHills();
    drawPaddyTerraces();
    drawRain();
    drawOverlay();
  }

  function gameLoop(timestamp) {
    if (!state.lastTimestamp) {
      state.lastTimestamp = timestamp;
    }
    const dt = Math.min((timestamp - state.lastTimestamp) / 1000, 0.05);
    state.lastTimestamp = timestamp;

    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  function handleKeyDown(event) {
    if (event.code === "Space" || event.code === "Enter") {
      event.preventDefault();
      if (state.mode === GameState.MENU) {
        startGame();
      } else if (state.mode === GameState.PAUSED) {
        togglePause();
      }
    } else if (event.code === "KeyP") {
      togglePause();
    } else if (event.code === "KeyR" && state.mode !== GameState.MENU) {
      startGame();
    }
  }

  menuPlayBtn.addEventListener("click", startGame);
  menuLevelsBtn.addEventListener("click", () => {
    instructionsPanel.classList.add("hidden");
    levelsPanel.classList.toggle("hidden");
  });
  menuInstructionsBtn.addEventListener("click", () => {
    levelsPanel.classList.add("hidden");
    instructionsPanel.classList.toggle("hidden");
  });
  menuRestartBtn.addEventListener("click", resetToMenu);

  levelChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      levelChips.forEach((item) => item.classList.remove("active"));
      chip.classList.add("active");
      state.selectedLevel = Number(chip.dataset.level) || 1;
    });
  });

  pauseBtn.addEventListener("click", togglePause);
  restartBtn.addEventListener("click", startGame);
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("resize", resizeCanvas);

  initEnvironment();
  resizeCanvas();
  setGameState(GameState.MENU);
  requestAnimationFrame(gameLoop);
})();
