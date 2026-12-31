// TAIVAS SHIELD — Core Arcade Simulation & Amiga 4:3 (640x480) Renderer

import {
  WIDTH,
  HEIGHT,
  HUD_TOP,
  HUD_BOTTOM,
  PLAY_Y_MIN,
  PLAY_Y_MAX,
  DIFFICULTY,
  TOWER_SPECS,
  CITIES,
  AIRBASE,
  PICKUP_TYPES,
  THEMES,
  CAMPAIGN_WAVES,
  DEFAULT_HIGH_SCORES,
  getWaveDefinition,
} from './config.js';
import { buildSpriteAtlas, drawPixelText, angleToDirIndex } from './sprites.js';
import { FinlandMap, getEastBorderX } from './map.js';
import { Hornet, DefenseTower, Kh101Missile, Particle, FloatingText, clamp } from './entities.js';

const STORAGE_KEY = 'taivas_shield_highscores_v1';

const COPPER_TITLE = ['#ffffff', '#a8f0ff', '#56d2ff', '#4596f5', '#2a6ad6', '#88c9ff', '#e8f6ff'];
const COPPER_GOLD = ['#fff9d6', '#ffe382', '#ffc645', '#f49b2a', '#d96f1e', '#f7b748', '#fff2b0'];

export class TaivasGame {
  constructor(canvas, audio, hooks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.audio = audio;
    this.hooks = hooks;

    this.atlas = buildSpriteAtlas();
    this.map = new FinlandMap();

    this.difficultyKey = 'cadet';
    this.autoFire = true;
    this.mouseControlMode = false;

    this.mode = 'title'; // 'title' | 'prep' | 'wave' | 'victory' | 'gameover'
    this.paused = false;
    this.time = 0;
    this.shake = 0;

    this.highScores = this._loadHighScores();
    this.callsign = 'FIN';
    this.scoreSubmitted = false;
    this.qualifiesForHighScore = false;

    this.canvasButtons = [];

    this.buildTowerType = null;
    this.selectedTower = null;
    this.waveClearBanner = null;
    this.pickupBanner = null;
    this.easternWarnings = [];
    this.pickups = [];
    this.pickupSpawnTimer = 36;
    this._cityTargetCursor = 0;

    this._initDemoState();
  }

  get diff() {
    return DIFFICULTY[this.difficultyKey] || DIFFICULTY.cadet;
  }

  _loadHighScores() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return DEFAULT_HIGH_SCORES.map((s) => ({ ...s }));
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed.slice(0, 5);
    } catch {
      // ignore storage errors
    }
    return DEFAULT_HIGH_SCORES.map((s) => ({ ...s }));
  }

  _saveHighScore(name, score, wave) {
    const clean = (name || 'FIN').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3).padEnd(3, 'X');
    this.highScores.push({ name: clean, score: Math.round(score), wave });
    this.highScores.sort((a, b) => b.score - a.score);
    this.highScores = this.highScores.slice(0, 5);
    this.scoreSubmitted = true;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.highScores));
    } catch {
      // ignore storage errors
    }
  }

  _initDemoState() {
    this.themeIndex = 0;
    this.waveNum = 1;
    this.waveDef = getWaveDefinition(1);
    this.credits = this.diff.startCredits;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.wingmanCharge = 0;
    this.jetKills = 0;
    this.towerKills = 0;
    this.endlessMode = false;
    this._cityTargetCursor = 0;

    this.cities = CITIES.map((c) => ({
      ...c,
      hp: this.diff.cityMaxHp,
      maxHp: this.diff.cityMaxHp,
      hitFlash: 0,
    }));
    this.towers = [];
    this.missiles = [];
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.easternWarnings = [];
    this.pickups = [];
    this.pickupSpawnTimer = 36 + Math.random() * 24;
    this.pickupBanner = null;
    this.spawnQueue = [];
    this.waveElapsed = 0;
    this.waveTotalMissiles = 0;
    this.waveSpawned = 0;
    this.waveDestroyed = 0;

    this.player = new Hornet(220, 230, { callsign: 'HN-401' });
    this.wingman = null;
    this.buildTowerType = null;
    this.selectedTower = null;
    this.waveClearBanner = null;
  }

  startNewMission() {
    this.audio.unlock();
    this._initDemoState();
    this.mode = 'prep';
    this.paused = false;
    this.scoreSubmitted = false;
    this.qualifiesForHighScore = false;
    this.player.x = AIRBASE.x + 28;
    this.player.y = AIRBASE.y - 8;
    this.player.angle = -0.1;
    this.audio.setCombatIntensity(false);
    this.audio.build();
    this._notifyUi();
    this._announce('Mission started. Wave 1 Eastern Probe ready. Place defence towers on Finnish land and launch wave when ready.');
  }

  setDifficulty(key) {
    if (DIFFICULTY[key]) {
      this.difficultyKey = key;
      if (this.mode === 'title') {
        this.credits = this.diff.startCredits;
      }
      this._notifyUi();
    }
  }

  selectBuildTower(type) {
    if (this.mode !== 'prep' && this.mode !== 'wave') return;
    if (this.buildTowerType === type) {
      this.buildTowerType = null;
    } else {
      this.buildTowerType = type;
      this.selectedTower = null;
    }
    this._notifyUi();
  }

  cancelBuildOrSelect() {
    this.buildTowerType = null;
    this.selectedTower = null;
    this._notifyUi();
  }

  launchNextWave() {
    this.audio.unlock();
    if (this.mode === 'title') {
      this.startNewMission();
      return;
    }
    if (this.mode !== 'prep') return;

    this.waveDef = getWaveDefinition(this.waveNum);
    this.themeIndex = this.waveDef.themeIndex;
    this.mode = 'wave';
    this.waveElapsed = 0;
    this.waveSpawned = 0;
    this.waveDestroyed = 0;
    this.waveClearBanner = null;
    this.easternWarnings = [];

    // Build flat spawn schedule from wave groups, cleanly covering ALL 4 Finnish cities!
    this.spawnQueue = [];
    for (const grp of this.waveDef.groups) {
      for (let i = 0; i < grp.count; i++) {
        const spawnTime = grp.delay + i * grp.interval * this.diff.spawnGapMult;
        const laneY = this._pickLaneY(grp.lane);
        this.spawnQueue.push({
          time: spawnTime,
          warned: false,
          spawned: false,
          type: grp.type,
          lane: grp.lane,
          y: laneY,
        });
      }
    }
    this.spawnQueue.sort((a, b) => a.time - b.time);
    this.waveTotalMissiles = this.spawnQueue.length;

    this.audio.setCombatIntensity(true);
    this.audio.radarAlert();
    this.spawnFloatingText(WIDTH / 2, PLAY_Y_MIN + 28, `WAVE ${this.waveNum}: ${this.waveDef.title}`, '#ffd166', 1.7);
    this._notifyUi();
    this._announce(`Wave ${this.waveNum}, ${this.waveDef.title}, launched. ${this.waveTotalMissiles} Kh-101 cruise missiles approaching from the East.`);
  }

  continueEndless() {
    if (this.mode !== 'victory') return;
    this.endlessMode = true;
    this.waveNum = CAMPAIGN_WAVES.length + 1;
    this.waveDef = getWaveDefinition(this.waveNum);
    this.themeIndex = this.waveDef.themeIndex;
    this.mode = 'prep';
    this.scoreSubmitted = false;
    this.audio.setCombatIntensity(false);
    this._notifyUi();
    this._announce('Continuing into Endless Alert mode. Prepare for Wave 9.');
  }

  _pickLaneY(lane) {
    if (lane === 'north') return PLAY_Y_MIN + 24 + Math.random() * 110;
    if (lane === 'center') return PLAY_Y_MIN + 138 + Math.random() * 135;
    if (lane === 'south') return PLAY_Y_MIN + 278 + Math.random() * 115;
    return PLAY_Y_MIN + 26 + Math.random() * (PLAY_Y_MAX - PLAY_Y_MIN - 52);
  }

  // Ensures balanced attacks against ALL surviving cities (Oulu, Kuopio, Tampere, Helsinki)
  // AND assigns SEAD strikes against active defence towers so towers face real peril!
  _pickMissionTarget(spawnY) {
    const livingCities = this.cities.filter((c) => c.hp > 0);
    const fallbackCity = livingCities.length > 0
      ? livingCities[this._cityTargetCursor % livingCities.length]
      : this.cities[0];

    const livingTowers = this.towers.filter((t) => t.alive);

    // ~32% of incoming Kh-101s actively target a player turret when turrets are deployed!
    if (livingTowers.length > 0 && Math.random() < 0.32) {
      // Favor easternmost / nearby-Y turrets so approaches look clean and dangerous
      const sortedTowers = [...livingTowers].sort((a, b) => {
        const scoreA = Math.abs(a.y - spawnY) - a.x * 0.45;
        const scoreB = Math.abs(b.y - spawnY) - b.x * 0.45;
        return scoreA - scoreB;
      });
      const chosenTower = sortedTowers[Math.random() < 0.7 ? 0 : Math.floor(Math.random() * sortedTowers.length)];
      return { targetCity: fallbackCity, targetTower: chosenTower };
    }

    // Rotate cleanly across all 4 cities (Oulu, Kuopio, Tampere, Helsinki)
    this._cityTargetCursor += 1;
    return { targetCity: fallbackCity, targetTower: null };
  }

  scrambleWingman() {
    if (this.mode !== 'wave' && this.mode !== 'prep') return false;
    if (this.wingman && this.wingman.alive) return false;
    if (this.wingmanCharge < 100) return false;

    this.audio.unlock();
    this.wingmanCharge = 0;
    this.wingman = new Hornet(AIRBASE.x, AIRBASE.y, { isWingman: true, callsign: 'HN-412' });
    this.wingman.angle = 0;
    this.wingman.speed = 145;
    this.audio.wingman();
    this.spawnFloatingText(AIRBASE.x + 12, AIRBASE.y - 18, 'WINGMAN HN-412 SCRAMBLED!', '#56e3ff', 1.8);
    this._notifyUi();
    this._announce('Wingman F/A-18 Hornet HN-412 scrambled from Pirkkala Airbase.');
    return true;
  }

  upgradeSelectedTower() {
    if (!this.selectedTower || !this.selectedTower.alive) return false;
    const cost = this.selectedTower.upgradeCost;
    if (cost === null || this.credits < cost) return false;
    this.audio.unlock();
    this.credits -= cost;
    this.selectedTower.upgrade();
    this.audio.upgrade();
    this.spawnFloatingText(this.selectedTower.x, this.selectedTower.y - 14, `TIER ${this.selectedTower.level}!`, '#ffd166');
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      this.particles.push(new Particle(this.selectedTower.x, this.selectedTower.y, Math.cos(a) * 42, Math.sin(a) * 42, 0.4, '#ffd166', 2));
    }
    this._notifyUi();
    return true;
  }

  sellSelectedTower() {
    if (!this.selectedTower || !this.selectedTower.alive) return false;
    this.audio.unlock();
    const refund = this.selectedTower.sellValue;
    this.credits += refund;
    const tx = this.selectedTower.x;
    const ty = this.selectedTower.y;
    this.selectedTower.alive = false;
    this.towers = this.towers.filter((t) => t.alive);
    this.selectedTower = null;
    this.audio.sell();
    this.spawnFloatingText(tx, ty - 10, `+${refund} CR`, '#ffd166');
    this._notifyUi();
    return true;
  }

  repairDamagedCity() {
    const cost = 80;
    if (this.credits < cost) return false;
    const damaged = this.cities
      .filter((c) => c.hp > 0 && c.hp < c.maxHp)
      .sort((a, b) => a.hp - b.hp);
    if (damaged.length === 0) return false;

    this.audio.unlock();
    const city = damaged[0];
    this.credits -= cost;
    city.hp = Math.min(city.maxHp, city.hp + 1);
    this.audio.upgrade();
    this.spawnFloatingText(city.x, city.y - 18, `${city.name} REPAIRED!`, '#4ee47b', 1.3);
    this._notifyUi();
    return true;
  }

  handleCanvasClick(x, y) {
    this.audio.unlock();

    for (const btn of this.canvasButtons) {
      if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
        btn.action();
        return;
      }
    }

    if (this.mode !== 'prep' && this.mode !== 'wave') return;
    if (y < PLAY_Y_MIN || y > PLAY_Y_MAX) return;

    if (this.buildTowerType) {
      const spec = TOWER_SPECS[this.buildTowerType];
      if (!spec) return;
      if (this.credits < spec.cost) {
        this.spawnFloatingText(x, y - 10, 'NEED MORE CREDITS', '#ff5964');
        this.audio.sell();
        return;
      }
      if (!this.map.isBuildable(x, y, this.towers)) {
        this.spawnFloatingText(x, y - 10, 'FINNISH LAND ONLY', '#ff5964');
        this.audio.sell();
        return;
      }
      const tower = new DefenseTower(x, y, this.buildTowerType);
      this.towers.push(tower);
      this.credits -= spec.cost;
      this.selectedTower = tower;
      if (this.credits < spec.cost) {
        this.buildTowerType = null;
      }
      this.audio.build();
      this.spawnFloatingText(tower.x, tower.y - 14, `${spec.shortName} ONLINE`, '#4ee47b');
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        this.particles.push(new Particle(tower.x, tower.y, Math.cos(a) * 32, Math.sin(a) * 32, 0.35, spec.color, 2));
      }
      this._notifyUi();
      return;
    }

    let hit = null;
    for (const t of this.towers) {
      if (t.alive && Math.hypot(x - t.x, y - t.y) <= 15) {
        hit = t;
        break;
      }
    }
    this.selectedTower = hit;
    this._notifyUi();
  }

  handleCallsignKey(key) {
    if ((this.mode !== 'victory' && this.mode !== 'gameover') || !this.qualifiesForHighScore || this.scoreSubmitted) {
      return false;
    }
    if (key === 'Backspace') {
      this.callsign = this.callsign.slice(0, -1);
      return true;
    }
    if (key === 'Enter') {
      this._saveHighScore(this.callsign || 'FIN', this.score, this.waveNum);
      this.audio.upgrade();
      return true;
    }
    if (/^[a-zA-Z0-9]$/.test(key) && this.callsign.length < 3) {
      this.callsign += key.toUpperCase();
      this.audio.rearm();
      return true;
    }
    return false;
  }

  // ============================================================================
  // Combat Events
  // ============================================================================
  damageMissile(missile, dmg, owner, sourceTower) {
    if (!missile.alive) return;
    missile.hp -= dmg;
    missile.hitFlash = 0.1;

    for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2;
      this.particles.push(new Particle(missile.x, missile.y, Math.cos(a) * 55, Math.sin(a) * 55, 0.25, '#ffd166', 2));
    }

    if (missile.hp <= 0) {
      missile.alive = false;
      this.waveDestroyed += 1;
      const isJetKill = owner === 'player' || owner === 'wingman';

      if (isJetKill) {
        this.jetKills += 1;
        this.combo = this.comboTimer > 0 ? Math.min(5, this.combo + 1) : 1;
        this.comboTimer = 4.2;
        if (owner === 'player') {
          this.wingmanCharge = Math.min(100, this.wingmanCharge + 14);
        }
      } else {
        this.towerKills += 1;
        if (sourceTower) sourceTower.kills += 1;
      }

      const comboMult = isJetKill ? 1 + (this.combo - 1) * 0.25 : 1;
      const pts = Math.round(missile.spec.score * this.diff.scoreMult * comboMult);
      const cr = Math.round((missile.spec.credits + (isJetKill ? 10 : 0)) * this.diff.creditRewardMult);
      this.score += pts;
      this.credits += cr;

      this.spawnExplosion(missile.x, missile.y, missile.spec.heavy);
      this.audio.explosion(missile.spec.heavy);
      this.shake = Math.max(this.shake, missile.spec.heavy ? 5.5 : 2.2);

      const label = isJetKill && this.combo >= 2 ? `+${pts} X${this.combo}!` : `+${pts}`;
      this.spawnFloatingText(missile.x, missile.y - 10, label, isJetKill ? '#56e3ff' : '#ffd166');
      this._notifyUi();
    }
  }

  // ONE HIT DESTROYS A DEFENCE TOWER!
  onTowerHit(tower, missile) {
    if (!tower.alive) return;
    tower.alive = false;
    this.waveDestroyed += 1;
    if (this.selectedTower === tower) {
      this.selectedTower = null;
    }
    this.towers = this.towers.filter((t) => t.alive);
    this.shake = Math.max(this.shake, 7);
    this.spawnExplosion(tower.x, tower.y, true);
    this.audio.cityHit();
    this.spawnFloatingText(tower.x, tower.y - 16, `${tower.spec.shortName} DESTROYED!`, '#ff5964', 1.6);
    this._announce(`${tower.spec.name} turret was destroyed by a Kh-101 cruise missile!`);
    this._notifyUi();
  }

  onCityHit(city, missile) {
    this.waveDestroyed += 1;
    const dmg = missile.spec.heavy ? 2 : 1;
    city.hp = Math.max(0, city.hp - dmg);
    city.hitFlash = 0.7;
    this.combo = 0;
    this.comboTimer = 0;
    this.shake = Math.max(this.shake, 8.5);
    this.spawnExplosion(city.x, city.y, true);
    this.audio.cityHit();

    if (city.hp <= 0) {
      this.spawnFloatingText(city.x, city.y - 18, `${city.name} FALLEN!`, '#ff5964', 2.0);
      this._announce(`Warning! ${city.name} has been destroyed!`);
    } else {
      this.spawnFloatingText(city.x, city.y - 18, `${city.name} HIT! -${dmg}`, '#ff784f', 1.5);
      this._announce(`${city.name} took a Kh-101 hit! ${city.hp} green bars remaining.`);
    }

    const remainingCities = this.cities.filter((c) => c.hp > 0).length;
    if (remainingCities === 0) {
      this._triggerEndScreen('gameover');
    }
    this._notifyUi();
  }

  spawnExplosion(x, y, big = false) {
    const count = big ? 28 : 14;
    const palette = ['#fff8c8', '#ffd166', '#ff8c38', '#e63946', '#7a2232', '#4c5466'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (big ? 28 : 18) + Math.random() * (big ? 95 : 58);
      const col = palette[Math.floor(Math.random() * palette.length)];
      this.particles.push(
        new Particle(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 0.25 + Math.random() * (big ? 0.55 : 0.35), col, big && i < 10 ? 3 : 2)
      );
    }
  }

  spawnFloatingText(x, y, text, color = '#ffd166', life = 1.05) {
    this.floatingTexts.push(new FloatingText(x, y, text, color, life));
  }

  _spawnRarePickup() {
    // Pick a valid mainland spot over Finland well inside screen bounds
    let px = 310;
    let py = 230;
    for (let tries = 0; tries < 40; tries++) {
      const cx = 110 + Math.random() * 410;
      const cy = PLAY_Y_MIN + 42 + Math.random() * (PLAY_Y_MAX - PLAY_Y_MIN - 84);
      if (this.map.isBuildable(cx, cy, this.towers)) {
        px = Math.round(cx);
        py = Math.round(cy);
        break;
      }
    }
    const spec = PICKUP_TYPES[Math.floor(Math.random() * PICKUP_TYPES.length)];
    this.pickups.push({
      x: px,
      y: py,
      spec,
      life: 24.0,
      maxLife: 24.0,
      alive: true,
    });
    this.audio.radarAlert();
    this.spawnFloatingText(px, py - 14, `PICKUP: ${spec.mapLabel}`, spec.color, 1.5);
    this._announce(`Rare pickup appeared on map: ${spec.bannerTitle}`);
  }

  collectPickup(pickup) {
    if (!pickup.alive) return;
    pickup.alive = false;
    this.audio.pickup();

    // Heal the closest damaged city (hp < maxHp) by +1 green bar!
    const damaged = this.cities
      .filter((c) => c.hp < c.maxHp)
      .sort((a, b) => Math.hypot(a.x - pickup.x, a.y - pickup.y) - Math.hypot(b.x - pickup.x, b.y - pickup.y));

    let subText = '';
    if (damaged.length > 0) {
      const city = damaged[0];
      city.hp = Math.min(city.maxHp, city.hp + 1);
      subText = `${city.name} HEALED +1 BAR (${city.hp}/${city.maxHp})`;
      this.spawnFloatingText(city.x, city.y - 22, `${city.name} +1 HP!`, '#4ee47b', 1.6);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        this.particles.push(new Particle(city.x, city.y, Math.cos(a) * 48, Math.sin(a) * 48, 0.55, '#4ee47b', 2));
      }
    } else {
      this.credits += 40;
      this.score += Math.round(400 * this.diff.scoreMult);
      subText = 'ALL CITIES FULL! +40 CR & +400 PTS';
    }

    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.particles.push(new Particle(pickup.x, pickup.y, Math.cos(a) * 45, Math.sin(a) * 45, 0.45, pickup.spec.color, 2));
    }

    this.pickupBanner = {
      title: pickup.spec.bannerTitle,
      sub: subText,
      color: pickup.spec.color,
      timer: 3.4,
    };
    this._announce(`${pickup.spec.bannerTitle} ${subText}`);
    this._notifyUi();
  }

  _triggerEndScreen(nextMode) {
    this.mode = nextMode;
    this.buildTowerType = null;
    this.selectedTower = null;
    this.audio.setCombatIntensity(false);
    if (nextMode === 'victory') {
      this.audio.waveClear();
      this._announce(`Victory! All 8 waves defeated with score ${this.score}.`);
    } else {
      this.audio.gameOver();
      this._announce(`Mission failed on wave ${this.waveNum}. Final score ${this.score}.`);
    }
    const lowestTop = this.highScores.length < 5 ? 0 : this.highScores[this.highScores.length - 1].score;
    this.qualifiesForHighScore = this.score > lowestTop;
    this.scoreSubmitted = false;
    this._notifyUi();
  }

  _completeWave() {
    const survivingCities = this.cities.filter((c) => c.hp > 0).length;
    const cityBonus = survivingCities * 250;
    const waveBonusCr = Math.round(this.waveDef.bonusCredits * this.diff.creditRewardMult);

    this.score += Math.round(cityBonus * this.diff.scoreMult);
    this.credits += waveBonusCr;
    this.audio.waveClear();
    this.audio.setCombatIntensity(false);

    if (!this.endlessMode && this.waveNum === CAMPAIGN_WAVES.length) {
      this._triggerEndScreen('victory');
      return;
    }

    this.waveClearBanner = {
      wave: this.waveNum,
      title: this.waveDef.title,
      bonusCr: waveBonusCr,
      cityBonus: Math.round(cityBonus * this.diff.scoreMult),
      timer: 3.8,
    };

    this.waveNum += 1;
    this.waveDef = getWaveDefinition(this.waveNum);
    this.themeIndex = this.waveDef.themeIndex;
    this.mode = 'prep';
    this._notifyUi();
    this._announce(`Wave cleared! Earned ${waveBonusCr} credits. Prepare for Wave ${this.waveNum}: ${this.waveDef.title}.`);
  }

  // ============================================================================
  // Main Fixed-Timestep Simulation Update
  // ============================================================================
  update(dt, input) {
    if (this.paused) return;
    this.time += dt;
    this.map.updateAtmosphere(dt);

    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 20);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.waveClearBanner) {
      this.waveClearBanner.timer -= dt;
      if (this.waveClearBanner.timer <= 0) this.waveClearBanner = null;
    }
    if (this.pickupBanner) {
      this.pickupBanner.timer -= dt;
      if (this.pickupBanner.timer <= 0) this.pickupBanner = null;
    }

    // Live title-screen patrol demo across 640x480 Finland skies
    if (this.mode === 'title') {
      const patrolAngle = this.time * 0.55;
      const px = 315 + Math.cos(patrolAngle) * 155;
      const py = 230 + Math.sin(patrolAngle * 1.4) * 110;
      this.player.angle = Math.atan2(py - this.player.y, px - this.player.x);
      this.player.x = px;
      this.player.y = py;
      this.player.bank = Math.sin(patrolAngle * 1.4) > 0.35 ? 1 : Math.sin(patrolAngle * 1.4) < -0.35 ? -1 : 0;
      this.player._emitContrails(dt, this);
      this._updateParticlesAndTexts(dt);
      return;
    }

    if (this.mode === 'victory' || this.mode === 'gameover') {
      this._updateParticlesAndTexts(dt);
      return;
    }

    this.player.updatePlayer(dt, input, this);
    if (this.wingman && this.wingman.alive) {
      this.wingman.updateWingman(dt, this);
    }

    for (const c of this.cities) {
      if (c.hitFlash > 0) c.hitFlash -= dt;
    }

    if (this.mode === 'wave') {
      this.waveElapsed += dt;
      for (const item of this.spawnQueue) {
        if (!item.warned && this.waveElapsed >= item.time - 1.8) {
          item.warned = true;
          const { targetCity, targetTower } = this._pickMissionTarget(item.y);
          item.targetCity = targetCity;
          item.targetTower = targetTower;
          const targetY = targetTower ? targetTower.y : targetCity.y;
          item.entryY = clamp(targetY + (Math.random() - 0.5) * 90, PLAY_Y_MIN + 26, PLAY_Y_MAX - 26);
          this.easternWarnings.push({ y: item.entryY, timer: 1.8, maxTimer: 1.8, type: item.type });
        }
        if (!item.spawned && this.waveElapsed >= item.time) {
          item.spawned = true;
          this.waveSpawned += 1;
          const livingTower = item.targetTower && item.targetTower.alive ? item.targetTower : null;
          let city = item.targetCity;
          if (!city || city.hp <= 0) {
            const living = this.cities.filter((c) => c.hp > 0);
            city = living.length > 0 ? living[0] : this.cities[0];
          }
          this.missiles.push(
            new Kh101Missile({
              type: item.type,
              y: item.entryY ?? item.y,
              targetCity: city,
              targetTower: livingTower,
              speedMult: this.diff.speedMult * (1 + (this.waveNum - 1) * 0.024),
              hpMult: this.diff.hpMult,
            })
          );
        }
      }
    }

    for (let i = this.easternWarnings.length - 1; i >= 0; i--) {
      this.easternWarnings[i].timer -= dt;
      if (this.easternWarnings[i].timer <= 0) this.easternWarnings.splice(i, 1);
    }

    for (const tower of this.towers) {
      tower.update(dt, this);
    }

    // Update Kh-101 missiles + Fighter Proximity & Collision Hull Damage!
    this.player.proximityAlert = false;
    for (const m of this.missiles) {
      m.update(dt, this);
      if (m.alive && this.player.alive) {
        const d = Math.hypot(m.x - this.player.x, m.y - this.player.y);
        if (d < 13) {
          // Direct crash: destroys missile & deals heavy hull damage
          this.damageMissile(m, 99, 'player', null);
          this.player.takeDamage(38, this);
        } else if (d < 30) {
          // Flying too close to an active Kh-101 strips Hornet hull integrity!
          this.player.proximityAlert = true;
          if (this.player.proximityDamageCooldown <= 0) {
            this.player.proximityDamageCooldown = 0.42;
            this.player.takeDamage(16, this, { isProximity: true });
          }
        }
      }
    }
    this.missiles = this.missiles.filter((m) => m.alive);
    this.towers = this.towers.filter((t) => t.alive);

    // Rare map pickups ("Receive apology from Lavrov" / "Suppress emergency warning SMS")
    if (this.mode === 'wave') {
      this.pickupSpawnTimer -= dt;
      if (this.pickupSpawnTimer <= 0) {
        if (this.pickups.length === 0) {
          this._spawnRarePickup();
        }
        // Rare cadence: 44-76 seconds between pickups
        this.pickupSpawnTimer = 44 + Math.random() * 32;
      }
    }

    for (const p of this.pickups) {
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        continue;
      }
      if (this.player.alive && Math.hypot(this.player.x - p.x, this.player.y - p.y) <= 24) {
        this.collectPickup(p);
      }
    }
    this.pickups = this.pickups.filter((p) => p.alive);

    for (const p of this.projectiles) {
      p.update(dt, this);
    }
    this.projectiles = this.projectiles.filter((p) => p.alive);

    this._updateParticlesAndTexts(dt);

    if (
      this.mode === 'wave' &&
      this.waveSpawned >= this.waveTotalMissiles &&
      this.missiles.length === 0
    ) {
      this._completeWave();
    }
  }

  _updateParticlesAndTexts(dt) {
    for (const p of this.particles) p.update(dt);
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const ft of this.floatingTexts) ft.update(dt);
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);
  }

  // ============================================================================
  // Amiga Crisp Pixel Renderer (640 x 480)
  // ============================================================================
  render(input) {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    this.canvasButtons = [];

    ctx.save();
    if (this.shake > 0.2) {
      const sx = Math.round((Math.random() - 0.5) * this.shake * 2);
      const sy = Math.round((Math.random() - 0.5) * this.shake * 2);
      ctx.translate(sx, sy);
    }

    this.map.drawBase(ctx, this.themeIndex, this.time);
    this._drawAirbase(ctx);
    this._drawCities(ctx);
    this._drawTowerRanges(ctx, input);
    this._drawTowers(ctx);

    if (this.buildTowerType && input.mouseInside && input.mouseY >= PLAY_Y_MIN && input.mouseY <= PLAY_Y_MAX) {
      this._drawBuildPreview(ctx, input.mouseX, input.mouseY);
    }

    this._drawParticles(ctx);
    this._drawPickups(ctx);
    this._drawMissiles(ctx);
    this._drawEasternWarnings(ctx);
    this._drawProjectiles(ctx);

    this._drawHornet(ctx, this.player, true);
    if (this.wingman && this.wingman.alive) {
      this._drawHornet(ctx, this.wingman, false);
    }

    this.map.drawWeatherOverlay(ctx, this.themeIndex, this.time);

    for (const ft of this.floatingTexts) {
      drawPixelText(ctx, ft.text, ft.x, ft.y, { color: ft.color, align: 'center' });
    }

    ctx.restore();

    if (this.mode !== 'title') {
      this._drawAmigaHud(ctx);
    }

    if (this.mode === 'title') {
      this._drawTitleScreen(ctx);
    } else if (this.mode === 'prep') {
      this._drawPrepOverlay(ctx);
    } else if (this.mode === 'victory' || this.mode === 'gameover') {
      this._drawEndScreen(ctx);
    }

    if (this.waveClearBanner && this.mode === 'prep') {
      this._drawWaveClearToast(ctx);
    }
    if (this.pickupBanner && (this.mode === 'wave' || this.mode === 'prep')) {
      this._drawPickupBanner(ctx);
    }
  }

  _drawAirbase(ctx) {
    const spr = this.atlas.airbase;
    ctx.drawImage(spr, Math.round(AIRBASE.x - spr.width / 2), Math.round(AIRBASE.y - spr.height / 2));

    if (Math.floor(this.time * 4) % 2 === 0) {
      ctx.fillStyle = '#4ee47b';
      ctx.fillRect(AIRBASE.x - 18, AIRBASE.y + 8, 2, 2);
    }

    const lowOnAnything =
      (this.mode === 'wave' || this.mode === 'prep') &&
      this.player.needsAirbaseService;

    if (lowOnAnything) {
      const urgent =
        this.player.vulcanAmmo <= 25 ||
        this.player.hp <= 45 ||
        this.player.afterburnerFuel <= 0.12;
      ctx.strokeStyle =
        Math.floor(this.time * (urgent ? 8 : 5)) % 2 === 0
          ? 'rgba(78, 228, 123, 0.85)'
          : 'rgba(78, 228, 123, 0.32)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(AIRBASE.x, AIRBASE.y, AIRBASE.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      drawPixelText(ctx, urgent ? 'RTB REFUEL/REARM!' : 'REFUEL / REARM', AIRBASE.x, AIRBASE.y - 28, {
        color: urgent ? '#ffd166' : '#4ee47b',
        align: 'center',
      });
    }
    drawPixelText(ctx, 'PIRKKALA AB', AIRBASE.x, AIRBASE.y + 24, { color: '#8fd8ff', align: 'center' });
  }

  _drawCities(ctx) {
    const theme = THEMES[this.themeIndex % THEMES.length];
    const modeKey = theme.cityLights ? 'night' : 'day';

    for (const c of this.cities) {
      const dmgIdx = c.hp <= 0 ? 2 : c.hp <= Math.ceil(c.maxHp / 2) ? 1 : 0;
      const spr = this.atlas.cities[c.landmark][modeKey][dmgIdx];
      const dx = Math.round(c.x - spr.width / 2);
      const dy = Math.round(c.y - spr.height / 2);

      if (c.hitFlash > 0 && Math.floor(this.time * 24) % 2 === 0) {
        ctx.fillStyle = 'rgba(255, 90, 80, 0.65)';
        ctx.fillRect(dx, dy, spr.width, spr.height);
      }
      ctx.drawImage(spr, dx, dy);

      const labelColor = c.hp <= 0 ? '#9e6a70' : c.hp === 1 ? '#ff7c70' : '#eef6ff';
      drawPixelText(ctx, c.name, c.x, c.y + 16, { color: labelColor, align: 'center' });

      // Crisp Green Integrity Bars directly below each Finnish city
      const pipW = 7;
      const gap = 2;
      const totalW = c.maxHp * pipW + (c.maxHp - 1) * gap;
      const startX = Math.round(c.x - totalW / 2);
      const py = c.y + 25;
      ctx.fillStyle = '#070d18';
      ctx.fillRect(startX - 2, py - 1, totalW + 4, 6);
      for (let i = 0; i < c.maxHp; i++) {
        ctx.fillStyle = i < c.hp ? (c.hp === 1 ? '#ff5964' : '#4ee47b') : '#232e42';
        ctx.fillRect(startX + i * (pipW + gap), py, pipW, 4);
      }
    }
  }

  _drawTowerRanges(ctx, input) {
    for (const t of this.towers) {
      const isSelected = t === this.selectedTower;
      const isHovered = input.mouseInside && Math.hypot(input.mouseX - t.x, input.mouseY - t.y) < 18;
      const r = t.effectiveRange;

      if (t.type === 'radar') {
        ctx.save();
        ctx.fillStyle = 'rgba(109, 245, 155, 0.08)';
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.arc(t.x, t.y, r, t.radarSpin - 0.35, t.radarSpin);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      const emphasize = isSelected || isHovered || Boolean(this.buildTowerType);
      ctx.save();
      ctx.strokeStyle = isSelected
        ? t.spec.color
        : emphasize
          ? 'rgba(145, 220, 255, 0.48)'
          : 'rgba(130, 200, 245, 0.24)';
      ctx.lineWidth = 1;
      ctx.setLineDash(isSelected ? [4, 2] : [2, 4]);
      ctx.beginPath();
      ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawTowers(ctx) {
    for (const t of this.towers) {
      const base = this.atlas.towerBases[t.type];
      const dir = angleToDirIndex(t.turretAngle);
      const turret = this.atlas.turrets[t.type][dir];
      const bx = Math.round(t.x - base.width / 2);
      const by = Math.round(t.y - base.height / 2);

      ctx.drawImage(base, bx, by);
      ctx.drawImage(turret, bx, by);

      if (t.muzzleFlash > 0) {
        const fx = Math.round(t.x + Math.cos(t.turretAngle) * 11);
        const fy = Math.round(t.y + Math.sin(t.turretAngle) * 11);
        ctx.fillStyle = '#fff5b8';
        ctx.fillRect(fx - 2, fy - 2, 4, 4);
      }

      if (t === this.selectedTower) {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 1, by - 1, base.width + 2, base.height + 2);
      }

      if (t.level > 1) {
        for (let i = 0; i < t.level; i++) {
          ctx.fillStyle = '#09101d';
          ctx.fillRect(t.x - 6 + i * 5 - 1, by - 4, 5, 4);
          ctx.fillStyle = t.level === 3 ? '#56e3ff' : '#ffd166';
          ctx.fillRect(t.x - 6 + i * 5, by - 3, 3, 2);
        }
      }
    }
  }

  _drawBuildPreview(ctx, mx, my) {
    const spec = TOWER_SPECS[this.buildTowerType];
    if (!spec) return;
    const valid = this.map.isBuildable(mx, my, this.towers) && this.credits >= spec.cost;
    const ix = Math.round(mx);
    const iy = Math.round(my);

    ctx.save();
    ctx.fillStyle = valid ? 'rgba(78, 228, 123, 0.12)' : 'rgba(255, 89, 100, 0.14)';
    ctx.beginPath();
    ctx.arc(ix, iy, spec.range, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = valid ? '#4ee47b' : '#ff5964';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(ix, iy, spec.range, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.globalAlpha = 0.78;
    const base = this.atlas.towerBases[this.buildTowerType];
    const turret = this.atlas.turrets[this.buildTowerType][0];
    ctx.drawImage(base, ix - Math.floor(base.width / 2), iy - Math.floor(base.height / 2));
    ctx.drawImage(turret, ix - Math.floor(turret.width / 2), iy - Math.floor(turret.height / 2));
    ctx.restore();

    drawPixelText(
      ctx,
      valid ? `${spec.shortName} (${spec.cost} CR)` : this.credits < spec.cost ? 'INSUFFICIENT CR' : 'INVALID TERRAIN',
      ix,
      iy - 18,
      { color: valid ? '#4ee47b' : '#ff5964', align: 'center' }
    );
  }

  _drawMissiles(ctx) {
    for (const m of this.missiles) {
      const dir = angleToDirIndex(m.angle);
      const frames = this.atlas.kh101[m.type] || this.atlas.kh101.standard;
      const spr = frames[dir];
      const mx = Math.round(m.x);
      const my = Math.round(m.y);

      // Subtle dashed trajectory line pointing straight at target (city or turret!)
      const activeWp = m.waypoints[m.wpIndex] || m.currentTarget;
      ctx.save();
      ctx.strokeStyle =
        m.targetKind === 'tower'
          ? 'rgba(255, 115, 70, 0.32)'
          : 'rgba(255, 95, 110, 0.22)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 5]);
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(Math.round(activeWp.x), Math.round(activeWp.y));
      ctx.stroke();
      ctx.restore();

      // Proximity danger warning aura if player Hornet flies close!
      if (this.player.alive) {
        const distPlayer = Math.hypot(m.x - this.player.x, m.y - this.player.y);
        if (distPlayer < 46) {
          ctx.save();
          ctx.strokeStyle = distPlayer < 30 ? 'rgba(255, 65, 80, 0.85)' : 'rgba(255, 165, 70, 0.42)';
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 2]);
          ctx.beginPath();
          ctx.arc(mx, my, 30, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Ground drop shadow
      ctx.fillStyle = 'rgba(5, 10, 20, 0.4)';
      ctx.fillRect(mx - 4 + 5, my + 8, 9, 3);

      ctx.save();
      if (m.spec.stealth && !m.radarIlluminated) {
        ctx.globalAlpha = 0.72;
      }
      ctx.drawImage(spr, mx - Math.floor(spr.width / 2), my - Math.floor(spr.height / 2));
      ctx.restore();

      if (m.hitFlash > 0) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(mx - 3, my - 3, 6, 6);
      }

      const boxCol =
        m.targetKind === 'tower'
          ? '#ff9f43'
          : m.spec.heavy
            ? '#ff384c'
            : m.spec.stealth
              ? '#b48cff'
              : '#ff6b6b';
      ctx.fillStyle = boxCol;
      const r = m.spec.heavy ? 11 : 8;
      ctx.fillRect(mx - r, my - r, 3, 1);
      ctx.fillRect(mx - r, my - r, 1, 3);
      ctx.fillRect(mx + r - 2, my - r, 3, 1);
      ctx.fillRect(mx + r, my - r, 1, 3);
      ctx.fillRect(mx - r, my + r, 3, 1);
      ctx.fillRect(mx - r, my + r - 2, 1, 3);
      ctx.fillRect(mx + r - 2, my + r, 3, 1);
      ctx.fillRect(mx + r, my + r - 2, 1, 3);

      // Resilient Kh-101 HP bar
      const bw = m.spec.heavy ? 18 : 14;
      const bx = mx - Math.floor(bw / 2);
      const by = my - r - 4;
      ctx.fillStyle = '#09101d';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
      ctx.fillStyle = '#ff5964';
      ctx.fillRect(bx, by, Math.max(1, Math.round((m.hp / m.maxHp) * bw)), 2);
    }
  }

  _drawEasternWarnings(ctx) {
    for (const w of this.easternWarnings) {
      const pulse = Math.floor(this.time * 10) % 2 === 0;
      const bx = Math.min(WIDTH - 18, getEastBorderX(w.y) + 12);
      const wy = Math.round(w.y);
      const col = w.type === 'heavy' ? '#ff384c' : w.type === 'stealth' ? '#b48cff' : '#ffd166';

      if (pulse) {
        ctx.fillStyle = 'rgba(255, 65, 80, 0.25)';
        ctx.fillRect(bx - 18, wy - 7, 34, 13);
        drawPixelText(ctx, '<< KH', bx, wy - 4, { color: col, align: 'center' });
      }
    }
  }

  _drawProjectiles(ctx) {
    for (const p of this.projectiles) {
      const px = Math.round(p.x);
      const py = Math.round(p.y);
      if (p.kind === 'vulcan' || p.kind === 'flak') {
        const tx = Math.round(p.x - Math.cos(p.angle) * 6);
        const ty = Math.round(p.y - Math.sin(p.angle) * 6);
        ctx.strokeStyle = p.kind === 'vulcan' ? '#ffdf78' : '#ffaa44';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - 1, py - 1, 2, 2);
      } else {
        const tx = Math.round(p.x - Math.cos(p.angle) * 5);
        const ty = Math.round(p.y - Math.sin(p.angle) * 5);
        ctx.strokeStyle = p.kind === 'sidewinder' ? '#eef8ff' : p.kind === 'longsam' ? '#7dffb2' : '#d8ebff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.fillStyle = '#ff9f43';
        ctx.fillRect(tx - 1, ty - 1, 2, 2);
      }
    }
  }

  _drawHornet(ctx, jet, isPlayer) {
    if (!jet.alive) return;
    if (jet.invulnTimer > 0 && Math.floor(this.time * 18) % 2 === 0) return;

    const dir = angleToDirIndex(jet.angle);
    const set = isPlayer ? this.atlas.hornetPlayer : this.atlas.hornetWingman;
    const bankKey = jet.bank < 0 ? 'left' : jet.bank > 0 ? 'right' : 'level';
    const spr = set[bankKey][dir];
    const jx = Math.round(jet.x);
    const jy = Math.round(jet.y);

    // Drop shadow
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.drawImage(spr, jx - Math.floor(spr.width / 2) + 8, jy - Math.floor(spr.height / 2) + 12);
    ctx.restore();

    // Red proximity alert ring around Hornet if flying too close to a Kh-101!
    if (isPlayer && jet.proximityAlert) {
      ctx.strokeStyle = '#ff5964';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(jx, jy, 17, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Engine afterburner / throttle glow
    const bx = jx - Math.cos(jet.angle) * 14;
    const by = jy - Math.sin(jet.angle) * 14;
    const thrustLen = jet.boosting ? 8 + Math.round(Math.sin(this.time * 40) * 2) : jet.speed > 100 ? 5 : 2;
    ctx.strokeStyle = jet.boosting ? '#56e3ff' : '#ffad42';
    ctx.lineWidth = jet.boosting ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(Math.round(bx), Math.round(by));
    ctx.lineTo(Math.round(bx - Math.cos(jet.angle) * thrustLen), Math.round(by - Math.sin(jet.angle) * thrustLen));
    ctx.stroke();

    ctx.drawImage(spr, jx - Math.floor(spr.width / 2), jy - Math.floor(spr.height / 2));

    if (jet.muzzleFlash > 0) {
      const fx = Math.round(jet.x + Math.cos(jet.angle) * 15);
      const fy = Math.round(jet.y + Math.sin(jet.angle) * 15);
      ctx.fillStyle = '#fff5b0';
      ctx.fillRect(fx - 2, fy - 2, 4, 4);
    }

    if (isPlayer && (this.mode === 'wave' || this.mode === 'prep')) {
      const gx = Math.round(jet.x + Math.cos(jet.angle) * 26);
      const gy = Math.round(jet.y + Math.sin(jet.angle) * 26);
      ctx.fillStyle = jet.vulcanAmmo > 0 ? 'rgba(86, 227, 255, 0.6)' : 'rgba(255, 89, 100, 0.6)';
      ctx.fillRect(gx - 2, gy, 5, 1);
      ctx.fillRect(gx, gy - 2, 1, 5);

      if (jet.vulcanAmmo === 0 && Math.floor(this.time * 4) % 2 === 0) {
        drawPixelText(ctx, 'NO AMMO - PIRKKALA', jx, jy - 22, { color: '#ff5964', align: 'center' });
      }

      if (jet.lockTarget && jet.lockTarget.alive && jet.sidewinders > 0 && jet.lockProgress > 0.02) {
        const tx = Math.round(jet.lockTarget.x);
        const ty = Math.round(jet.lockTarget.y);
        const locked = jet.lockProgress >= 1.0;
        const radius = Math.round(22 - jet.lockProgress * 10);

        // Progress arc around target showing slow lock-on buildup
        ctx.save();
        ctx.strokeStyle = locked ? '#4ee47b' : '#ffd166';
        ctx.lineWidth = locked ? 2 : 1;
        ctx.beginPath();
        ctx.arc(tx, ty, radius + 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * jet.lockProgress);
        ctx.stroke();

        // Shrinking diamond seeker reticle
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tx, ty - radius);
        ctx.lineTo(tx + radius, ty);
        ctx.lineTo(tx, ty + radius);
        ctx.lineTo(tx - radius, ty);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();

        if (locked) {
          drawPixelText(ctx, 'LOCK! [E]', tx, ty - radius - 11, { color: '#4ee47b', align: 'center' });
        } else {
          drawPixelText(ctx, `LOCK ${Math.round(jet.lockProgress * 100)}%`, tx, ty - radius - 11, {
            color: '#ffd166',
            align: 'center',
          });
        }
      }
    } else if (!isPlayer) {
      drawPixelText(ctx, 'HN-412', jx, jy - 19, { color: '#56e3ff', align: 'center' });
    }
  }

  _drawPickups(ctx) {
    for (const p of this.pickups) {
      // Blink rapidly in final 5 seconds before despawn
      if (p.life < 5 && Math.floor(this.time * 10) % 2 === 0) continue;

      const bob = Math.round(Math.sin(this.time * 4.2 + p.x) * 2);
      const px = Math.round(p.x);
      const py = Math.round(p.y + bob);

      // Pulsing radar pickup halo
      const haloR = 12 + Math.round(Math.sin(this.time * 6) * 2);
      ctx.save();
      ctx.strokeStyle = p.spec.color;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.arc(px, py, haloR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      if (p.spec.id === 'lavrov') {
        // Pixel-art sealed diplomatic apology envelope with red wax seal!
        ctx.fillStyle = '#09101d';
        ctx.fillRect(px - 8, py - 6, 16, 12);
        ctx.fillStyle = '#eef5ff';
        ctx.fillRect(px - 7, py - 5, 14, 10);
        ctx.fillStyle = '#b4c5db';
        ctx.fillRect(px - 6, py - 4, 12, 1);
        ctx.fillRect(px - 4, py - 2, 8, 1);
        ctx.fillRect(px - 2, py, 4, 1);
        // Red diplomatic wax seal
        ctx.fillStyle = '#e63946';
        ctx.fillRect(px - 2, py - 1, 4, 4);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(px - 1, py, 2, 2);
      } else {
        // Pixel-art classic Finnish Nokia-style mobile phone with glowing green SMS screen!
        ctx.fillStyle = '#09101d';
        ctx.fillRect(px - 5, py - 8, 10, 16);
        ctx.fillStyle = '#3c4c66';
        ctx.fillRect(px - 4, py - 7, 8, 14);
        ctx.fillStyle = '#5a7094';
        ctx.fillRect(px - 4, py - 7, 7, 1);
        // Glowing green monochrome LCD screen
        ctx.fillStyle = '#7cf59b';
        ctx.fillRect(px - 3, py - 5, 6, 5);
        // Tiny blinking alert pixel on screen
        if (Math.floor(this.time * 6) % 2 === 0) {
          ctx.fillStyle = '#0f2b1c';
          ctx.fillRect(px - 1, py - 4, 2, 3);
        }
        // Keypad dots
        ctx.fillStyle = '#cfdced';
        ctx.fillRect(px - 3, py + 1, 1, 1);
        ctx.fillRect(px, py + 1, 1, 1);
        ctx.fillRect(px + 2, py + 1, 1, 1);
        ctx.fillRect(px - 3, py + 3, 1, 1);
        ctx.fillRect(px, py + 3, 1, 1);
        ctx.fillRect(px + 2, py + 3, 1, 1);
      }

      drawPixelText(ctx, p.spec.mapLabel, px, py + 12, { color: p.spec.color, align: 'center' });
    }
  }

  _drawPickupBanner(ctx) {
    const b = this.pickupBanner;
    const w = 368;
    const h = 42;
    const x = Math.round((WIDTH - w) / 2);
    const y = PLAY_Y_MIN + 10;
    this._drawBevelPanel(ctx, x, y, w, h, 'rgba(16, 30, 44, 0.94)', b.color, '#070c14');
    drawPixelText(ctx, b.title, WIDTH / 2, y + 8, { color: b.color, align: 'center' });
    drawPixelText(ctx, b.sub, WIDTH / 2, y + 23, { color: '#eef6ff', align: 'center' });
  }

  _drawParticles(ctx) {
    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
    }
  }

  // ============================================================================
  // Amiga Metallic Bevelled HUD Bars (Top 20px + Bottom 42px)
  // ============================================================================
  _drawBevelPanel(ctx, x, y, w, h, bg = '#1e2a3f', hi = '#7c96bf', lo = '#090f1a') {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = hi;
    ctx.fillRect(x, y, w, 1);
    ctx.fillRect(x, y, 1, h);
    ctx.fillStyle = lo;
    ctx.fillRect(x, y + h - 1, w, 1);
    ctx.fillRect(x + w - 1, y, 1, h);
  }

  _drawAmigaHud(ctx) {
    // --- TOP TELEMETRY BAR ---
    this._drawBevelPanel(ctx, 0, 0, WIDTH, HUD_TOP, '#1c273b', '#7b95bf', '#090e18');
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(1, 2, WIDTH - 2, 7);

    const scoreStr = String(Math.round(this.score)).padStart(6, '0');
    drawPixelText(ctx, `SCORE ${scoreStr}`, 8, 6, { color: '#eef6ff' });

    const waveMaxLabel = this.endlessMode ? `${this.waveNum}+` : `${this.waveNum}/${CAMPAIGN_WAVES.length}`;
    drawPixelText(ctx, `WAVE ${waveMaxLabel} ${this.waveDef.title}`, 122, 6, { color: '#ffd166' });

    drawPixelText(ctx, `CR:${this.credits}`, 376, 6, { color: '#4ee47b' });

    const leftCount = Math.max(0, this.waveTotalMissiles - this.waveDestroyed);
    const threatLabel = this.mode === 'wave' ? `KH-101:${leftCount}` : 'PREP PHASE';
    drawPixelText(ctx, threatLabel, 456, 6, { color: this.mode === 'wave' ? '#ff6b6b' : '#56e3ff' });

    const livingCities = this.cities.filter((c) => c.hp > 0).length;
    drawPixelText(ctx, `CITIES ${livingCities}/${this.cities.length}`, WIDTH - 8, 6, {
      color: livingCities <= 1 ? '#ff5964' : '#eef6ff',
      align: 'right',
    });

    // --- BOTTOM AMIGA INSTRUMENT PANEL ---
    const by = HEIGHT - HUD_BOTTOM;
    this._drawBevelPanel(ctx, 0, by, WIDTH, HUD_BOTTOM, '#1a2436', '#7b95bf', '#080c14');

    // Left Instrument Block: F/A-18C HN-401 Status (Hull, Vulcan Ammo, Afterburner, AIM-9X)
    this._drawBevelPanel(ctx, 4, by + 3, 240, HUD_BOTTOM - 6, '#121a28', '#3c4e6e', '#070a12');
    drawPixelText(ctx, 'F/A-18 HN-401', 10, by + 6, { color: '#56e3ff' });
    if (this.player.inRadarBoost) {
      drawPixelText(ctx, 'RADAR+', 102, by + 6, { color: '#4ee47b' });
    }
    if (this.combo >= 2) {
      drawPixelText(ctx, `X${this.combo}!`, 154, by + 6, { color: '#ffd166' });
    }

    // Hull integrity bar
    drawPixelText(ctx, 'HULL', 10, by + 17, { color: this.player.proximityAlert ? '#ff5964' : '#9eb3d4' });
    ctx.fillStyle = '#090e18';
    ctx.fillRect(38, by + 17, 62, 6);
    ctx.fillStyle = this.player.hp > 40 ? '#4ee47b' : '#ff5964';
    ctx.fillRect(39, by + 18, Math.round((this.player.hp / this.player.maxHp) * 60), 4);

    // Afterburner fuel bar (finite — refuel at Pirkkala AB!)
    const abLow = this.player.afterburnerFuel <= 0.2;
    drawPixelText(ctx, 'AB', 10, by + 28, { color: this.player.afterburnerFuel <= 0.01 ? '#ff5964' : abLow ? '#ffd166' : '#9eb3d4' });
    ctx.fillStyle = '#090e18';
    ctx.fillRect(38, by + 28, 62, 6);
    ctx.fillStyle = this.player.boosting ? '#56e3ff' : abLow ? '#f49d37' : '#3a8be0';
    ctx.fillRect(39, by + 29, Math.round(this.player.afterburnerFuel * 60), 4);

    // Finite 20mm Vulcan Ammo Bar + Count!
    const lowAmmo = this.player.vulcanAmmo <= 25;
    drawPixelText(ctx, `GUN ${String(this.player.vulcanAmmo).padStart(3, '0')}`, 110, by + 17, {
      color: this.player.vulcanAmmo === 0 ? '#ff5964' : lowAmmo ? '#ffd166' : '#eef6ff',
    });
    ctx.fillStyle = '#090e18';
    ctx.fillRect(160, by + 17, 76, 6);
    ctx.fillStyle = this.player.vulcanAmmo === 0 ? '#ff5964' : lowAmmo ? '#f49d37' : '#ffd166';
    ctx.fillRect(161, by + 18, Math.round((this.player.vulcanAmmo / this.player.maxVulcanAmmo) * 74), 4);

    // Finite AIM-9X Sidewinders (6 crisp missiles)
    drawPixelText(ctx, 'AIM-9X', 110, by + 28, { color: this.player.sidewinders === 0 ? '#ff5964' : '#56e3ff' });
    for (let i = 0; i < this.player.maxSidewinders; i++) {
      const sx = 154 + i * 14;
      const sy = by + 28;
      ctx.fillStyle = '#090e18';
      ctx.fillRect(sx, sy, 12, 6);
      if (i < this.player.sidewinders) {
        ctx.fillStyle = '#eef6ff';
        ctx.fillRect(sx + 1, sy + 2, 8, 2);
        ctx.fillStyle = '#ff5964';
        ctx.fillRect(sx + 9, sy + 2, 2, 2);
      } else if (i === this.player.sidewinders && this.player.sidewinderRegen > 0) {
        ctx.fillStyle = '#4ee47b';
        ctx.fillRect(sx + 1, sy + 2, Math.round(this.player.sidewinderRegen * 10), 2);
      }
    }

    // Center Instrument Block: OULU, KUOPIO, TAMPERE, HELSINKI Green Bars!
    this._drawBevelPanel(ctx, 248, by + 3, 232, HUD_BOTTOM - 6, '#121a28', '#3c4e6e', '#070a12');
    drawPixelText(ctx, 'FINLAND CITIES', 364, by + 6, { color: '#9eb3d4', align: 'center' });

    const colW = 56;
    for (let i = 0; i < this.cities.length; i++) {
      const c = this.cities[i];
      const cx = 254 + i * colW;
      const cy = by + 17;
      const nameCol = c.hp <= 0 ? '#785058' : c.hp === 1 ? '#ff6b6b' : '#e8f4ff';
      drawPixelText(ctx, c.name.slice(0, 6), cx, cy, { color: nameCol });
      for (let p = 0; p < c.maxHp; p++) {
        ctx.fillStyle = p < c.hp ? (c.hp === 1 ? '#ff5964' : '#4ee47b') : '#242f42';
        ctx.fillRect(cx + p * 11, cy + 11, 9, 5);
      }
    }

    // Right Instrument Block: QRA Wingman & Kill Tally
    this._drawBevelPanel(ctx, 484, by + 3, 152, HUD_BOTTOM - 6, '#121a28', '#3c4e6e', '#070a12');
    const wingReady = this.wingmanCharge >= 100 && !(this.wingman && this.wingman.alive);
    const wingActive = Boolean(this.wingman && this.wingman.alive);
    drawPixelText(
      ctx,
      wingActive ? 'HN-412 ON STATION' : wingReady ? 'WINGMAN READY [R]!' : `WINGMAN ${Math.round(this.wingmanCharge)}%`,
      490,
      by + 6,
      { color: wingActive ? '#56e3ff' : wingReady ? (Math.floor(this.time * 6) % 2 === 0 ? '#4ee47b' : '#ffffff') : '#9eb3d4' }
    );

    ctx.fillStyle = '#090e18';
    ctx.fillRect(490, by + 17, 140, 6);
    ctx.fillStyle = wingActive ? '#56e3ff' : wingReady ? '#4ee47b' : '#3a8be0';
    const wFill = wingActive ? Math.max(0, this.wingman.wingmanTimer / 19) : this.wingmanCharge / 100;
    ctx.fillRect(491, by + 18, Math.round(wFill * 138), 4);

    drawPixelText(ctx, `F18:${this.jetKills}  SAM:${this.towerKills}`, 490, by + 28, { color: '#ffd166' });
  }

  _drawPrepOverlay(ctx) {
    const w = 456;
    const h = 36;
    const x = Math.round((WIDTH - w) / 2);
    const y = PLAY_Y_MIN + 8;
    this._drawBevelPanel(ctx, x, y, w, h, 'rgba(18, 28, 46, 0.9)', '#79a4df', '#090e18');

    drawPixelText(ctx, `PREPARE WAVE ${this.waveNum}: ${this.waveDef.title}`, WIDTH / 2, y + 6, {
      color: '#ffd166',
      align: 'center',
    });

    const tip =
      this.towers.length === 0
        ? 'PRESS [1][2][3] + CLICK LAND FOR TOWERS, A/D TURN + W THRUST, [ENTER] START'
        : this.waveDef.brief.slice(0, 72);
    drawPixelText(ctx, tip, WIDTH / 2, y + 20, { color: '#d6eaff', align: 'center' });

    if (Math.floor(this.time * 3) % 2 === 0) {
      for (const ay of [86, 186, 282, 386]) {
        drawPixelText(ctx, '<< EAST', WIDTH - 8, ay, { color: 'rgba(255, 107, 107, 0.85)', align: 'right' });
      }
    }
  }

  _drawWaveClearToast(ctx) {
    const b = this.waveClearBanner;
    const w = 300;
    const h = 46;
    const x = Math.round((WIDTH - w) / 2);
    const y = PLAY_Y_MIN + 56;
    this._drawBevelPanel(ctx, x, y, w, h, 'rgba(15, 38, 36, 0.94)', '#5ef0a0', '#071712');
    drawPixelText(ctx, `WAVE ${b.wave} CLEARED!`, WIDTH / 2, y + 8, {
      scale: 2,
      copperColors: COPPER_GOLD,
      align: 'center',
    });
    drawPixelText(ctx, `BONUS +${b.bonusCr} CR   CITY SHIELD +${b.cityBonus} PTS`, WIDTH / 2, y + 29, {
      color: '#c9ffe0',
      align: 'center',
    });
  }

  // ============================================================================
  // Amiga 1200 4:3 Title Screen & Victory / Game Over Screens
  // ============================================================================
  _drawCanvasButton(ctx, x, y, w, h, label, bg, hi, action, textCol = '#ffffff') {
    this._drawBevelPanel(ctx, x, y, w, h, bg, hi, '#080c14');
    drawPixelText(ctx, label, x + w / 2, y + Math.floor((h - 7) / 2), { color: textCol, align: 'center' });
    this.canvasButtons.push({ x, y, w, h, action });
  }

  _drawTitleScreen(ctx) {
    ctx.fillStyle = 'rgba(7, 13, 25, 0.62)';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const barY = 44;
    const copperBars = ['#0a1e47', '#0e3478', '#1554b3', '#3888e0', '#8cd4ff', '#3888e0', '#1554b3', '#0e3478'];
    for (let i = 0; i < copperBars.length; i++) {
      ctx.fillStyle = copperBars[i];
      ctx.fillRect(0, barY + i * 2, WIDTH, 2);
      ctx.fillRect(0, 132 + i * 2, WIDTH, 2);
    }

    drawPixelText(ctx, 'TAIVAS SHIELD', WIDTH / 2, 68, {
      scale: 4,
      copperColors: COPPER_TITLE,
      shadow: '#060c18',
      align: 'center',
    });
    drawPixelText(ctx, 'FINLAND AIR DEFENCE // KH-101 INTERCEPT', WIDTH / 2, 108, {
      scale: 1,
      color: '#ffd166',
      align: 'center',
    });

    // Left Panel: Mission Card & Flight Rules
    this._drawBevelPanel(ctx, 28, 174, 344, 214, 'rgba(20, 30, 48, 0.92)', '#80a3d4', '#080d17');
    drawPixelText(ctx, 'DEFEND FINNISH SKIES FROM EASTERN KH-101 SALVOS', 40, 188, { color: '#56e3ff' });
    drawPixelText(ctx, '1. PLACE SHORT-RANGE SAM & AA TOWERS ON LAND', 40, 208, { color: '#e6f0ff' });
    drawPixelText(ctx, '2. FLY F/A-18: [A]/[D] TURN, [W] ACCELERATE!', 40, 224, { color: '#e6f0ff' });
    drawPixelText(ctx, '3. PROTECT TOWERS (1 HIT DESTROYS A TURRET!)', 40, 240, { color: '#ffd166' });
    drawPixelText(ctx, '4. WATCH AMMO! RELOAD OVER PIRKKALA AIRBASE', 40, 256, { color: '#9ee8be' });
    drawPixelText(ctx, '5. DO NOT FLY TOO CLOSE TO KH-101 MISSILES', 40, 272, { color: '#ff8a8a' });

    drawPixelText(ctx, 'SELECT DIFFICULTY:', 40, 298, { color: '#ffd166' });
    this._drawCanvasButton(
      ctx,
      160,
      292,
      92,
      22,
      'CADET',
      this.difficultyKey === 'cadet' ? '#1e6e44' : '#26344d',
      this.difficultyKey === 'cadet' ? '#7ff5b0' : '#6c85ad',
      () => this.setDifficulty('cadet')
    );
    this._drawCanvasButton(
      ctx,
      260,
      292,
      98,
      22,
      'ACE 1.5X',
      this.difficultyKey === 'ace' ? '#9c4e18' : '#26344d',
      this.difficultyKey === 'ace' ? '#ffd166' : '#6c85ad',
      () => this.setDifficulty('ace')
    );

    const pulseHi = Math.floor(this.time * 4) % 2 === 0 ? '#a6ffc8' : '#58db8b';
    this._drawCanvasButton(
      ctx,
      78,
      334,
      240,
      34,
      '>> LAUNCH MISSION [ENTER] <<',
      '#1a8042',
      pulseHi,
      () => this.startNewMission(),
      '#ffffff'
    );

    // Right Panel: Classic Amiga Top Pilots High Score Table
    this._drawBevelPanel(ctx, 386, 174, 226, 214, 'rgba(20, 30, 48, 0.92)', '#80a3d4', '#080d17');
    drawPixelText(ctx, 'ILMAVOIMAT TOP PILOTS', 499, 188, { color: '#ffd166', align: 'center' });
    ctx.fillStyle = '#3d5378';
    ctx.fillRect(398, 202, 202, 1);

    for (let i = 0; i < this.highScores.length; i++) {
      const hs = this.highScores[i];
      const ry = 216 + i * 30;
      const col = i === 0 ? '#ffd166' : i === 1 ? '#56e3ff' : '#dce8f8';
      drawPixelText(ctx, `${i + 1}. ${hs.name}`, 404, ry, { color: col });
      drawPixelText(ctx, `W${hs.wave}`, 476, ry, { color: '#9eb3d4' });
      drawPixelText(ctx, String(hs.score).padStart(6, '0'), 594, ry, { color: col, align: 'right' });
    }

    drawPixelText(ctx, 'AMIGA 4:3 EDITION // [A]/[D] TURN · [W] THRUST · PIRKKALA REARM', WIDTH / 2, 434, {
      color: '#9eb3d4',
      align: 'center',
    });
  }

  _drawEndScreen(ctx) {
    ctx.fillStyle = 'rgba(6, 11, 22, 0.72)';
    ctx.fillRect(0, PLAY_Y_MIN, WIDTH, PLAY_Y_MAX - PLAY_Y_MIN);

    const w = 420;
    const h = 232;
    const x = Math.round((WIDTH - w) / 2);
    const y = Math.round((HEIGHT - h) / 2) - 10;
    const isWin = this.mode === 'victory';

    this._drawBevelPanel(ctx, x, y, w, h, '#192438', isWin ? '#6df59b' : '#ff7b85', '#070b14');

    drawPixelText(ctx, isWin ? 'FINLAND SKIES SECURED!' : 'DEFENCE GRID OVERRUN', WIDTH / 2, y + 16, {
      scale: 2,
      copperColors: isWin ? COPPER_GOLD : ['#ffffff', '#ffadb5', '#ff6e7a', '#e63946', '#b82534', '#ff7b85', '#ffd1d6'],
      align: 'center',
    });

    const surviving = this.cities.filter((c) => c.hp > 0).length;
    const rank =
      isWin && surviving === 4
        ? 'S-RANK: ILMAVOIMAT ACE'
        : isWin
          ? 'A-RANK: SKY GUARDIAN'
          : this.waveNum >= 5
            ? 'B-RANK: WING COMMANDER'
            : 'C-RANK: PATROL PILOT';

    drawPixelText(ctx, rank, WIDTH / 2, y + 40, { color: '#56e3ff', align: 'center' });

    drawPixelText(ctx, `FINAL SCORE: ${Math.round(this.score)}`, x + 28, y + 62, { color: '#ffd166' });
    drawPixelText(ctx, `WAVE REACHED: ${this.waveNum}`, x + 235, y + 62, { color: '#eef6ff' });
    drawPixelText(ctx, `F/A-18 KILLS: ${this.jetKills}`, x + 28, y + 78, { color: '#56e3ff' });
    drawPixelText(ctx, `TOWER KILLS:  ${this.towerKills}`, x + 235, y + 78, { color: '#4ee47b' });
    drawPixelText(ctx, `CITIES SAVED: ${surviving}/${this.cities.length}`, x + 28, y + 94, { color: '#eef6ff' });
    drawPixelText(ctx, `DIFFICULTY:   ${this.diff.label}`, x + 235, y + 94, { color: '#ffd166' });

    if (this.qualifiesForHighScore && !this.scoreSubmitted) {
      this._drawBevelPanel(ctx, x + 24, y + 116, w - 48, 42, '#101826', '#ffd166', '#060910');
      drawPixelText(ctx, 'NEW HIGH SCORE! TYPE 3-LETTER CALLSIGN:', x + 36, y + 124, { color: '#ffd166' });
      const cursor = Math.floor(this.time * 4) % 2 === 0 ? '_' : ' ';
      drawPixelText(ctx, `CALLSIGN: ${this.callsign}${this.callsign.length < 3 ? cursor : ''}`, x + 36, y + 139, {
        color: '#56e3ff',
      });
      this._drawCanvasButton(ctx, x + w - 114, y + 130, 78, 20, 'SAVE', '#1f7a44', '#7ff5b0', () => {
        this._saveHighScore(this.callsign || 'FIN', this.score, this.waveNum);
        this.audio.upgrade();
      });
    } else if (this.scoreSubmitted) {
      drawPixelText(ctx, `SCORE LOGGED UNDER CALLSIGN [${this.callsign || 'FIN'}]`, WIDTH / 2, y + 132, {
        color: '#4ee47b',
        align: 'center',
      });
    }

    if (isWin) {
      this._drawCanvasButton(ctx, x + 28, y + 180, 174, 30, 'ENDLESS WAVE 9+', '#1b7a94', '#7cf0ff', () => {
        this.continueEndless();
      });
      this._drawCanvasButton(ctx, x + 218, y + 180, 174, 30, 'NEW MISSION', '#1d7d43', '#7ff5b0', () => {
        this.startNewMission();
      });
    } else {
      this._drawCanvasButton(ctx, x + 28, y + 180, 174, 30, 'RETRY MISSION', '#1d7d43', '#7ff5b0', () => {
        this.startNewMission();
      });
      this._drawCanvasButton(ctx, x + 218, y + 180, 174, 30, 'TITLE SCREEN', '#344666', '#89a5cf', () => {
        this._initDemoState();
        this.mode = 'title';
        this._notifyUi();
      });
    }
  }

  _notifyUi() {
    if (this.hooks.onUiChange) this.hooks.onUiChange(this);
  }

  _announce(msg) {
    if (this.hooks.onAnnounce) this.hooks.onAnnounce(msg);
  }
}
