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
    conveyorOffset: 0,
    mirrorAngle: 0,
    rheostatLevel: 0.62,
    rheostatEnabled: true,
    conveyorRunning: true,
    conveyorDirection: 1,
    sluiceOpenLevels: [0.65, 0.45, 0.8],
    selectedSluice: 0,
    hoverTarget: null,
    feedbackText: "",
    feedbackTimer: 0,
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

  function showFeedback(message) {
    state.feedbackText = message;
    state.feedbackTimer = 2.0;
  }

  function update(dt) {
    state.windPhase += dt * 1.8;
    if (state.conveyorRunning) {
      state.conveyorOffset = (state.conveyorOffset + dt * 42 * state.conveyorDirection + 24) % 24;
    }
    state.mirrorAngle += dt * 0.9;
    if (state.feedbackTimer > 0) {
      state.feedbackTimer = Math.max(0, state.feedbackTimer - dt);
    }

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

  function drawWaterChannels() {
    const channels = [
      { x1: 120, y1: 315, x2: 215, y2: 363 },
      { x1: 420, y1: 363, x2: 525, y2: 417 },
      { x1: 710, y1: 417, x2: 810, y2: 477 },
    ];

    for (const ch of channels) {
      // Stone channel walls
      ctx.strokeStyle = "#5b6f6a";
      ctx.lineWidth = 18;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(ch.x1, ch.y1);
      ctx.lineTo(ch.x2, ch.y2);
      ctx.stroke();

      // Flowing turquoise water
      ctx.strokeStyle = "#4fd1c5";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(ch.x1, ch.y1);
      ctx.lineTo(ch.x2, ch.y2);
      ctx.stroke();

      // Animated foam dashes
      ctx.save();
      ctx.strokeStyle = "rgba(230, 255, 250, 0.75)";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 12]);
      ctx.lineDashOffset = -state.conveyorOffset * 1.4;
      ctx.beginPath();
      ctx.moveTo(ch.x1, ch.y1);
      ctx.lineTo(ch.x2, ch.y2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawSluiceGates() {
    const gates = [
      { x: 155, y: 310, open: state.sluiceOpenLevels[0] },
      { x: 465, y: 358, open: state.sluiceOpenLevels[1] },
      { x: 750, y: 412, open: state.sluiceOpenLevels[2] },
    ];

    gates.forEach((gate, index) => {
      const isHovered = state.hoverTarget && state.hoverTarget.type === "sluice" && state.hoverTarget.index === index;

      // Timber frame posts
      ctx.fillStyle = "#6b4226";
      ctx.fillRect(gate.x - 16, gate.y - 26, 6, 38);
      ctx.fillRect(gate.x + 10, gate.y - 26, 6, 38);
      ctx.fillRect(gate.x - 18, gate.y - 30, 36, 7);

      if (isHovered || state.selectedSluice === index) {
        ctx.strokeStyle = isHovered ? "#fef08a" : "rgba(104, 211, 145, 0.7)";
        ctx.lineWidth = 2;
        ctx.strokeRect(gate.x - 20, gate.y - 33, 40, 48);
      }

      // Movable metal sluice plate
      const lift = gate.open * 16;
      ctx.fillStyle = "#d69e2e";
      ctx.fillRect(gate.x - 10, gate.y - 16 - lift * 0.4, 20, 20);
      ctx.strokeStyle = "#975a16";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(gate.x - 10, gate.y - 16 - lift * 0.4, 20, 20);

      // Gate status light
      ctx.fillStyle = gate.open > 0.5 ? "#68d391" : "#f6ad55";
      ctx.beginPath();
      ctx.arc(gate.x, gate.y - 26, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawConveyorBelts() {
    const belts = [
      { x: 255, y: 345, w: 120, h: 14 },
      { x: 565, y: 399, w: 120, h: 14 },
    ];

    belts.forEach((belt, index) => {
      const isHovered = state.hoverTarget && state.hoverTarget.type === "conveyor" && state.hoverTarget.index === index;

      // Belt body
      ctx.fillStyle = "#2d3748";
      ctx.beginPath();
      ctx.roundRect(belt.x, belt.y, belt.w, belt.h, 7);
      ctx.fill();

      if (isHovered) {
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Moving slats
      ctx.fillStyle = "#ecc94b";
      for (let sx = belt.x + 8 + (state.conveyorOffset % 16); sx < belt.x + belt.w - 8; sx += 16) {
        ctx.fillRect(sx, belt.y + 3, 6, belt.h - 6);
      }

      // End rollers
      ctx.fillStyle = "#a0aec0";
      ctx.beginPath();
      ctx.arc(belt.x + 7, belt.y + belt.h / 2, 5, 0, Math.PI * 2);
      ctx.arc(belt.x + belt.w - 7, belt.y + belt.h / 2, 5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawRheostatMechanisms() {
    const units = [
      { x: 64, y: 382 },
      { x: 860, y: 335 },
    ];

    units.forEach((unit, index) => {
      const isHovered = state.hoverTarget && state.hoverTarget.type === "rheostat" && state.hoverTarget.index === index;

      // Housing
      ctx.fillStyle = "#1a202c";
      ctx.fillRect(unit.x - 24, unit.y - 22, 48, 44);
      ctx.strokeStyle = isHovered ? "#fef08a" : "#ed8936";
      ctx.lineWidth = isHovered ? 3 : 2;
      ctx.strokeRect(unit.x - 24, unit.y - 22, 48, 44);

      // Resistor coil
      ctx.strokeStyle = "#cbd5e0";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const cx = unit.x - 15 + i * 5;
        const cy = unit.y + (i % 2 === 0 ? -7 : 7);
        if (i === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      }
      ctx.stroke();

      // Sliding wiper
      const wiperX = unit.x - 15 + state.rheostatLevel * 30;
      ctx.fillStyle = "#f56565";
      ctx.fillRect(wiperX - 3, unit.y - 14, 6, 28);

      // Power indicator
      ctx.fillStyle = state.rheostatEnabled ? "#48bb78" : "#718096";
      ctx.beginPath();
      ctx.arc(unit.x + 15, unit.y - 14, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawRotatingMirrors() {
    const mirrors = [
      { x: 320, y: 280, phase: 0 },
      { x: 635, y: 270, phase: 1.4 },
      { x: 830, y: 445, phase: 2.6 },
    ];

    for (const m of mirrors) {
      // Pedestal
      ctx.fillStyle = "#4a5568";
      ctx.fillRect(m.x - 3, m.y, 6, 24);
      ctx.fillRect(m.x - 10, m.y + 22, 20, 5);

      // Rotating reflective panel
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(Math.sin(state.mirrorAngle + m.phase) * 0.65);

      ctx.fillStyle = "#90cdf4";
      ctx.fillRect(-16, -5, 32, 10);
      ctx.strokeStyle = "#ebf8ff";
      ctx.lineWidth = 2;
      ctx.strokeRect(-16, -5, 32, 10);

      // Subtle sunbeam glint
      ctx.strokeStyle = "rgba(254, 240, 138, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(18, -32);
      ctx.stroke();

      ctx.restore();
    }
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
      ctx.fillStyle = "rgba(12, 24, 20, 0.65)";
      ctx.fillRect(18, 16, 330, 56);
      ctx.fillStyle = "#e8f3ec";
      ctx.font = "600 14px Segoe UI, sans-serif";
      ctx.fillText(`Sector ${state.selectedLevel} • Time: ${state.elapsed.toFixed(1)}s`, 30, 38);
      ctx.fillStyle = "#9eb7a8";
      ctx.font = "500 13px Segoe UI, sans-serif";
      const resPct = Math.round(state.rheostatLevel * 100);
      const convState = state.conveyorRunning ? (state.conveyorDirection > 0 ? "FWD" : "REV") : "STOP";
      ctx.fillText(`Rheostat: ${state.rheostatEnabled ? "ON" : "OFF"} (${resPct}%) • Conveyor: ${convState}`, 30, 59);

      if (state.feedbackTimer > 0 && state.feedbackText) {
        ctx.fillStyle = "rgba(16, 31, 26, 0.85)";
        ctx.fillRect(BASE_WIDTH / 2 - 170, 18, 340, 34);
        ctx.strokeStyle = "rgba(104, 211, 145, 0.6)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(BASE_WIDTH / 2 - 170, 18, 340, 34);
        ctx.textAlign = "center";
        ctx.fillStyle = "#fef08a";
        ctx.font = "600 14px Segoe UI, sans-serif";
        ctx.fillText(state.feedbackText, BASE_WIDTH / 2, 40);
        ctx.textAlign = "left";
      }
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
    drawWaterChannels();
    drawConveyorBelts();
    drawSluiceGates();
    drawRheostatMechanisms();
    drawRotatingMirrors();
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

  function getCanvasCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * BASE_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * BASE_HEIGHT,
    };
  }

  function hitTestInteractive(x, y) {
    const rheostats = [
      { x: 64, y: 382 },
      { x: 860, y: 335 },
    ];
    for (let i = 0; i < rheostats.length; i++) {
      const r = rheostats[i];
      if (x >= r.x - 24 && x <= r.x + 24 && y >= r.y - 22 && y <= r.y + 22) {
        return { type: "rheostat", index: i };
      }
    }

    const sluices = [
      { x: 155, y: 310 },
      { x: 465, y: 358 },
      { x: 750, y: 412 },
    ];
    for (let i = 0; i < sluices.length; i++) {
      const s = sluices[i];
      if (x >= s.x - 20 && x <= s.x + 20 && y >= s.y - 32 && y <= s.y + 15) {
        return { type: "sluice", index: i };
      }
    }

    const belts = [
      { x: 255, y: 345, w: 120, h: 14 },
      { x: 565, y: 399, w: 120, h: 14 },
    ];
    for (let i = 0; i < belts.length; i++) {
      const b = belts[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y - 6 && y <= b.y + b.h + 6) {
        return { type: "conveyor", index: i };
      }
    }

    return null;
  }

  function handleCanvasMouseMove(event) {
    if (state.mode !== GameState.PLAYING) {
      state.hoverTarget = null;
      canvas.style.cursor = "default";
      return;
    }
    const pos = getCanvasCoords(event);
    state.hoverTarget = hitTestInteractive(pos.x, pos.y);
    canvas.style.cursor = state.hoverTarget ? "pointer" : "default";
  }

  function handleCanvasClick(event) {
    if (state.mode !== GameState.PLAYING) {
      return;
    }
    const pos = getCanvasCoords(event);
    const hit = hitTestInteractive(pos.x, pos.y);
    if (!hit) {
      return;
    }

    if (hit.type === "rheostat") {
      state.rheostatEnabled = !state.rheostatEnabled;
      showFeedback(`Rheostat Switch ${state.rheostatEnabled ? "ON" : "OFF"}`);
    } else if (hit.type === "sluice") {
      state.selectedSluice = hit.index;
      const next = (state.sluiceOpenLevels[hit.index] + 0.25) % 1.05;
      state.sluiceOpenLevels[hit.index] = Number(Math.min(1, next).toFixed(2));
      showFeedback(`Sluice Gate ${hit.index + 1}: ${Math.round(state.sluiceOpenLevels[hit.index] * 100)}% Open`);
    } else if (hit.type === "conveyor") {
      state.conveyorRunning = !state.conveyorRunning;
      showFeedback(`Conveyor ${state.conveyorRunning ? "Started" : "Stopped"}`);
    }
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
    } else if (state.mode === GameState.PLAYING) {
      if (event.code === "ArrowRight" || event.code === "ArrowUp") {
        event.preventDefault();
        state.rheostatLevel = Math.min(1, Number((state.rheostatLevel + 0.08).toFixed(2)));
        showFeedback(`Rheostat Resistance: ${Math.round(state.rheostatLevel * 100)}%`);
      } else if (event.code === "ArrowLeft" || event.code === "ArrowDown") {
        event.preventDefault();
        state.rheostatLevel = Math.max(0, Number((state.rheostatLevel - 0.08).toFixed(2)));
        showFeedback(`Rheostat Resistance: ${Math.round(state.rheostatLevel * 100)}%`);
      } else if (event.code === "KeyC") {
        state.conveyorDirection *= -1;
        state.conveyorRunning = true;
        showFeedback(`Conveyor Direction: ${state.conveyorDirection > 0 ? "Forward" : "Reverse"}`);
      } else if (event.code === "KeyS") {
        const idx = state.selectedSluice;
        state.sluiceOpenLevels[idx] = state.sluiceOpenLevels[idx] > 0.5 ? 0.2 : 0.85;
        showFeedback(`Sluice Gate ${idx + 1}: ${Math.round(state.sluiceOpenLevels[idx] * 100)}% Open`);
      }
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
  canvas.addEventListener("mousemove", handleCanvasMouseMove);
  canvas.addEventListener("click", handleCanvasClick);
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("resize", resizeCanvas);

  initEnvironment();
  resizeCanvas();
  setGameState(GameState.MENU);
  requestAnimationFrame(gameLoop);
})();
