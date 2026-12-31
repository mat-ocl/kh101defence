// TAIVAS SHIELD — Bootstrap, Input Manager, Native Modal Wiring & Main Loop

import { WIDTH, HEIGHT, TOWER_SPECS } from './config.js';
import { AmigaAudio } from './audio.js';
import { TaivasGame } from './game.js';

const canvas = document.getElementById('game-canvas');
const canvasShell = document.getElementById('canvas-shell');
const srStatus = document.getElementById('sr-status');

// Header buttons
const btnControlMode = document.getElementById('btn-control-mode');
const btnAutoFire = document.getElementById('btn-auto-fire');
const btnScanlines = document.getElementById('btn-scanlines');
const btnMusic = document.getElementById('btn-music');
const btnSfx = document.getElementById('btn-sfx');
const btnPause = document.getElementById('btn-pause');
const btnBriefing = document.getElementById('btn-briefing');

// Command deck buttons
const towerCards = Array.from(document.querySelectorAll('.tower-card'));
const btnCancelBuild = document.getElementById('btn-cancel-build');
const inspectorTitle = document.getElementById('inspector-title');
const inspectorInfo = document.getElementById('inspector-info');
const btnUpgradeTower = document.getElementById('btn-upgrade-tower');
const btnSellTower = document.getElementById('btn-sell-tower');
const btnWingman = document.getElementById('btn-wingman');
const btnRepairCity = document.getElementById('btn-repair-city');
const btnLaunchWave = document.getElementById('btn-launch-wave');

// Native <dialog> modals
const briefingDialog = document.getElementById('briefing-dialog');
const pauseDialog = document.getElementById('pause-dialog');
const volumeSlider = document.getElementById('volume-slider');
const difficultyRadios = Array.from(document.querySelectorAll('input[name="difficulty"]'));

const audio = new AmigaAudio();

const input = {
  keys: new Set(),
  mouseX: WIDTH / 2,
  mouseY: HEIGHT / 2,
  mouseInside: false,
  fireMissileRequested: false,
};

function syncCommandDeck(game) {
  const activePlay = game.mode === 'prep' || game.mode === 'wave';

  for (const card of towerCards) {
    const type = card.dataset.tower;
    const spec = TOWER_SPECS[type];
    card.disabled = !activePlay || game.credits < spec.cost;
    card.setAttribute('aria-pressed', String(game.buildTowerType === type));
  }

  btnCancelBuild.disabled = !game.buildTowerType && !game.selectedTower;

  // Selected Tower Inspector
  if (game.selectedTower) {
    const t = game.selectedTower;
    const upCost = t.upgradeCost;
    inspectorTitle.textContent = `${t.spec.name} · TIER ${t.level}`;
    inspectorInfo.textContent = `Range ${t.effectiveRange}m · Kills ${t.kills}`;

    btnUpgradeTower.hidden = false;
    if (upCost === null) {
      btnUpgradeTower.textContent = 'MAX TIER';
      btnUpgradeTower.disabled = true;
    } else {
      btnUpgradeTower.textContent = `UPGRADE (${upCost} CR)`;
      btnUpgradeTower.disabled = game.credits < upCost;
    }

    btnSellTower.hidden = false;
    btnSellTower.textContent = `SCRAP (+${t.sellValue} CR)`;
  } else if (game.buildTowerType) {
    const spec = TOWER_SPECS[game.buildTowerType];
    inspectorTitle.textContent = `DEPLOYING ${spec.name}`;
    inspectorInfo.textContent = spec.desc;
    btnUpgradeTower.hidden = true;
    btnSellTower.hidden = true;
  } else {
    inspectorTitle.textContent = 'SECTOR STATUS';
    inspectorInfo.textContent =
      game.mode === 'title'
        ? 'Select CADET or ACE and launch mission.'
        : 'Click [1][2][3] + map to deploy, or click a tower to upgrade.';
    btnUpgradeTower.hidden = true;
    btnSellTower.hidden = true;
  }

  // Wingman button
  const wingActive = Boolean(game.wingman && game.wingman.alive);
  const wingReady = activePlay && game.wingmanCharge >= 100 && !wingActive;
  btnWingman.disabled = !wingReady;
  btnWingman.textContent = wingActive
    ? 'HN-412 AIRBORNE'
    : wingReady
      ? 'SCRAMBLE WINGMAN [R]'
      : `WINGMAN [R] ${Math.round(game.wingmanCharge)}%`;

  // Repair city button (shown when a surviving city is damaged)
  const hasDamagedCity = activePlay && game.cities.some((c) => c.hp > 0 && c.hp < c.maxHp);
  btnRepairCity.hidden = !hasDamagedCity;
  btnRepairCity.disabled = !hasDamagedCity || game.credits < 80;

  // Primary Wave / Start button
  if (game.mode === 'title') {
    btnLaunchWave.textContent = 'START MISSION [ENTER]';
    btnLaunchWave.disabled = false;
  } else if (game.mode === 'prep') {
    btnLaunchWave.textContent = `LAUNCH WAVE ${game.waveNum} [ENTER]`;
    btnLaunchWave.disabled = false;
  } else if (game.mode === 'wave') {
    btnLaunchWave.textContent = `WAVE ${game.waveNum} IN PROGRESS`;
    btnLaunchWave.disabled = true;
  } else if (game.mode === 'victory') {
    btnLaunchWave.textContent = 'ENDLESS WAVE 9+';
    btnLaunchWave.disabled = false;
  } else {
    btnLaunchWave.textContent = 'RETRY MISSION';
    btnLaunchWave.disabled = false;
  }

  // Sync difficulty radios
  for (const r of difficultyRadios) {
    r.checked = r.value === game.difficultyKey;
  }
}

const game = new TaivasGame(canvas, audio, {
  onUiChange: syncCommandDeck,
  onAnnounce: (msg) => {
    srStatus.textContent = '';
    window.requestAnimationFrame(() => {
      srStatus.textContent = msg;
    });
  },
});

syncCommandDeck(game);

// ============================================================================
// Progressive Enhancement Light-Dismiss Fallback for <dialog closedby="any">
// (Per Modern Web Guidance for browsers without native closedBy support)
// ============================================================================
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dlg) => {
    const r = dlg.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dlg of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dlg.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dlg);
    });
    dlg.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dlg)) dlg.close();
    });
  }
}

function isAnyModalOpen() {
  return briefingDialog.open || pauseDialog.open;
}

function openBriefing() {
  if (briefingDialog.open) return;
  game.paused = true;
  audio.pauseMusic(true);
  briefingDialog.showModal();
}

function openPause() {
  if (pauseDialog.open) return;
  game.paused = true;
  audio.pauseMusic(true);
  pauseDialog.showModal();
}

briefingDialog.addEventListener('close', () => {
  briefingDialog.returnValue = '';
  if (!pauseDialog.open) {
    game.paused = false;
    audio.pauseMusic(false);
    canvas.focus({ preventScroll: true });
  }
});

pauseDialog.addEventListener('close', () => {
  const choice = pauseDialog.returnValue;
  pauseDialog.returnValue = '';
  game.paused = false;
  audio.pauseMusic(false);
  if (choice === 'restart') {
    game.startNewMission();
  }
  canvas.focus({ preventScroll: true });
});

// ============================================================================
// Header & Command Deck Controls
// ============================================================================
btnControlMode.addEventListener('click', () => {
  audio.unlock();
  game.mouseControlMode = !game.mouseControlMode;
  btnControlMode.setAttribute('aria-pressed', String(game.mouseControlMode));
  btnControlMode.textContent = game.mouseControlMode ? 'CTRL: MOUSE' : 'CTRL: KEYBOARD';
  canvas.focus({ preventScroll: true });
});

btnAutoFire.addEventListener('click', () => {
  audio.unlock();
  game.autoFire = !game.autoFire;
  btnAutoFire.setAttribute('aria-pressed', String(game.autoFire));
  btnAutoFire.textContent = game.autoFire ? 'AUTO-GUN: ON' : 'AUTO-GUN: OFF';
  canvas.focus({ preventScroll: true });
});

btnScanlines.addEventListener('click', () => {
  const on = canvasShell.classList.toggle('crt-on');
  btnScanlines.setAttribute('aria-pressed', String(on));
  btnScanlines.textContent = on ? 'CRT: ON' : 'CRT: OFF';
});

btnMusic.addEventListener('click', () => {
  audio.unlock();
  const next = !audio.musicEnabled;
  audio.setMusicEnabled(next);
  btnMusic.setAttribute('aria-pressed', String(next));
  btnMusic.textContent = next ? 'MUSIC: ON' : 'MUSIC: OFF';
});

btnSfx.addEventListener('click', () => {
  audio.unlock();
  const next = !audio.sfxEnabled;
  audio.setSfxEnabled(next);
  btnSfx.setAttribute('aria-pressed', String(next));
  btnSfx.textContent = next ? 'SFX: ON' : 'SFX: OFF';
});

btnPause.addEventListener('click', openPause);
btnBriefing.addEventListener('click', openBriefing);

volumeSlider.addEventListener('input', () => {
  audio.unlock();
  audio.setVolume(Number(volumeSlider.value) / 100);
});

for (const radio of difficultyRadios) {
  radio.addEventListener('change', () => {
    if (radio.checked) game.setDifficulty(radio.value);
  });
}

for (const card of towerCards) {
  card.addEventListener('click', () => {
    audio.unlock();
    game.selectBuildTower(card.dataset.tower);
    canvas.focus({ preventScroll: true });
  });
}

btnCancelBuild.addEventListener('click', () => {
  game.cancelBuildOrSelect();
  canvas.focus({ preventScroll: true });
});

btnUpgradeTower.addEventListener('click', () => {
  game.upgradeSelectedTower();
  canvas.focus({ preventScroll: true });
});

btnSellTower.addEventListener('click', () => {
  game.sellSelectedTower();
  canvas.focus({ preventScroll: true });
});

btnWingman.addEventListener('click', () => {
  game.scrambleWingman();
  canvas.focus({ preventScroll: true });
});

btnRepairCity.addEventListener('click', () => {
  game.repairDamagedCity();
  canvas.focus({ preventScroll: true });
});

btnLaunchWave.addEventListener('click', () => {
  if (game.mode === 'victory') game.continueEndless();
  else if (game.mode === 'gameover') game.startNewMission();
  else game.launchNextWave();
  canvas.focus({ preventScroll: true });
});

// ============================================================================
// Pointer & Keyboard Input Handling
// ============================================================================
function mapPointerToCanvas(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * WIDTH,
    y: ((clientY - rect.top) / rect.height) * HEIGHT,
  };
}

canvas.addEventListener('pointermove', (e) => {
  const pt = mapPointerToCanvas(e.clientX, e.clientY);
  input.mouseX = pt.x;
  input.mouseY = pt.y;
  input.mouseInside = true;
});

canvas.addEventListener('pointerleave', () => {
  input.mouseInside = false;
});

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  canvas.focus({ preventScroll: true });
  const pt = mapPointerToCanvas(e.clientX, e.clientY);
  input.mouseX = pt.x;
  input.mouseY = pt.y;
  input.mouseInside = true;

  if (e.button === 2) {
    // Right-click cancels tower placement OR fires AIM-9X Sidewinder!
    if (game.buildTowerType) {
      game.cancelBuildOrSelect();
    } else {
      input.fireMissileRequested = true;
    }
    return;
  }

  if (e.button === 0) {
    game.handleCanvasClick(pt.x, pt.y);
  }
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

const GAME_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD',
]);

window.addEventListener('keydown', (e) => {
  if (isAnyModalOpen()) {
    if (e.code === 'KeyP' && pauseDialog.open) {
      e.preventDefault();
      pauseDialog.close('resume');
    }
    return;
  }

  // Handle arcade callsign entry on Victory/Game Over first
  if (game.handleCallsignKey(e.key)) {
    e.preventDefault();
    return;
  }

  if (GAME_KEYS.has(e.code)) {
    e.preventDefault();
  }

  input.keys.add(e.code);

  if (e.repeat) return;

  if (e.code === 'Digit1') game.selectBuildTower('flak');
  else if (e.code === 'Digit2') game.selectBuildTower('nasams');
  else if (e.code === 'Digit3') game.selectBuildTower('radar');
  else if (e.code === 'Escape') game.cancelBuildOrSelect();
  else if (e.code === 'KeyR') game.scrambleWingman();
  else if (e.code === 'KeyP') openPause();
  else if (e.code === 'KeyH') openBriefing();
  else if (e.code === 'KeyM') btnControlMode.click();
  else if (e.code === 'Enter') {
    if (game.mode === 'title' || game.mode === 'prep') {
      game.launchNextWave();
    }
  } else if (e.code === 'Space' && game.mode === 'title') {
    game.startNewMission();
  }
});

window.addEventListener('keyup', (e) => {
  input.keys.delete(e.code);
});

window.addEventListener('blur', () => {
  input.keys.clear();
});

// ============================================================================
// Efficient Background Processing (Modern Web Guidance)
// Pause simulation loop cleanly when canvas is skipped/off-screen or tab hidden
// ============================================================================
let rafId = null;
let lastTime = 0;
let isVisible = true;
let uiSyncTimer = 0;

function tick(now) {
  if (!isVisible) {
    rafId = null;
    return;
  }
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  game.update(dt, input);
  game.render(input);

  // Periodic light HUD button sync (credits / wingman gauge during wave)
  uiSyncTimer += dt;
  if (uiSyncTimer >= 0.2) {
    uiSyncTimer = 0;
    syncCommandDeck(game);
  }

  rafId = window.requestAnimationFrame(tick);
}

function startLoop() {
  if (rafId !== null) return;
  lastTime = performance.now();
  rafId = window.requestAnimationFrame(tick);
}

function stopLoop() {
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    isVisible = false;
    stopLoop();
    audio.pauseMusic(true);
  } else {
    isVisible = true;
    if (!isAnyModalOpen()) audio.pauseMusic(false);
    startLoop();
  }
});

if ('contentVisibility' in document.documentElement.style) {
  canvasShell.addEventListener('contentvisibilityautostatechange', (e) => {
    isVisible = !e.skipped && !document.hidden;
    if (isVisible) startLoop();
    else stopLoop();
  });
} else {
  const observer = new IntersectionObserver((entries) => {
    isVisible = entries[0].isIntersecting && !document.hidden;
    if (isVisible) startLoop();
    else stopLoop();
  });
  observer.observe(canvasShell);
}

startLoop();
