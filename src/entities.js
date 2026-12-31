// TAIVAS SHIELD — Simulation Entities (F/A-18 Hornet, Kh-101 Missiles, Towers, Projectiles, FX)

import {
  WIDTH,
  PLAY_Y_MIN,
  PLAY_Y_MAX,
  TOWER_SPECS,
  MISSILE_TYPES,
  AIRBASE,
} from './config.js';

export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// ============================================================================
// Finnish F/A-18C Hornet (Player & QRA Wingman)
// ============================================================================
export class Hornet {
  constructor(x, y, { isWingman = false, callsign = 'HN-401' } = {}) {
    this.x = x;
    this.y = y;
    this.angle = 0; // facing East toward incoming Kh-101s!
    this.speed = 52;
    this.bank = 0; // -1 left, 0 level, +1 right
    this.isWingman = isWingman;
    this.callsign = callsign;

    this.maxHp = 100;
    this.hp = 100;
    this.invulnTimer = 0;
    this.respawnTimer = 0;
    this.alive = true;

    // Finite weapons — must fly over Pirkkala Airbase to reload!
    this.maxVulcanAmmo = 120;
    this.vulcanAmmo = this.maxVulcanAmmo;
    this.vulcanReloadAccum = 0;
    this.emptyClickCooldown = 0;

    this.vulcanCooldown = 0;
    this.sidewinderCooldown = 0;
    this.maxSidewinders = 6;
    this.sidewinders = this.maxSidewinders;
    this.sidewinderRegen = 0;

    this.afterburnerFuel = 1.0; // 0..1 — finite fuel, refuels at Pirkkala Airbase!
    this.boosting = false;
    this.muzzleFlash = 0;
    this.emptyAbCooldown = 0;

    // Kh-101 proximity damage tracking
    this.proximityDamageCooldown = 0;
    this.proximityAlert = false;

    // Radar Lock-On state (slow, skill-based lock!)
    this.lockTarget = null;
    this.lockProgress = 0; // 0..1 (must reach 1.0 for solid lock)
    this.lockSoundPlayed = false;
    this.inRadarBoost = false;

    // Airbase rearm feedback
    this.rearmBeepTimer = 0;
    this.wasNeedingService = false;

    // Wingman lifespan
    this.wingmanTimer = isWingman ? 19.0 : 0;
    this.contrailTimer = 0;
  }

  get needsAirbaseService() {
    return (
      this.hp < this.maxHp ||
      this.vulcanAmmo < this.maxVulcanAmmo ||
      this.sidewinders < this.maxSidewinders ||
      this.afterburnerFuel < 0.99
    );
  }

  updatePlayer(dt, input, game) {
    if (!this.alive) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.x = AIRBASE.x;
        this.y = AIRBASE.y;
        this.angle = 0;
        this.speed = 95;
        this.hp = this.maxHp;
        this.vulcanAmmo = this.maxVulcanAmmo;
        this.sidewinders = this.maxSidewinders;
        this.afterburnerFuel = 1.0;
        this.invulnTimer = 2.4;
        this.alive = true;
        game.spawnFloatingText(this.x, this.y - 16, 'QRA SCRAMBLE!', '#56e3ff');
        game.audio.wingman();
      }
      return;
    }

    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.vulcanCooldown > 0) this.vulcanCooldown -= dt;
    if (this.sidewinderCooldown > 0) this.sidewinderCooldown -= dt;
    if (this.muzzleFlash > 0) this.muzzleFlash -= dt;
    if (this.emptyClickCooldown > 0) this.emptyClickCooldown -= dt;
    if (this.emptyAbCooldown > 0) this.emptyAbCooldown -= dt;
    if (this.proximityDamageCooldown > 0) this.proximityDamageCooldown -= dt;

    // Keyboard flight: A / Left turns counter-clockwise, D / Right turns clockwise,
    // W / Up accelerates forward, S / Down airbrakes!
    const turnLeft = input.keys.has('KeyA') || input.keys.has('ArrowLeft');
    const turnRight = input.keys.has('KeyD') || input.keys.has('ArrowRight');
    const accel = input.keys.has('KeyW') || input.keys.has('ArrowUp');
    const brake = input.keys.has('KeyS') || input.keys.has('ArrowDown');
    const wantsBoost = input.keys.has('KeyQ') || input.keys.has('KeyC');
    const hasKeySteering = turnLeft || turnRight || accel || brake;

    // Finite Afterburner Fuel — NO passive midair refill, must refuel over Pirkkala Airbase!
    if (wantsBoost && this.afterburnerFuel > 0) {
      this.boosting = true;
      this.afterburnerFuel = Math.max(0, this.afterburnerFuel - dt * 0.22);
    } else {
      this.boosting = false;
      if (wantsBoost && this.afterburnerFuel <= 0 && this.emptyAbCooldown <= 0) {
        this.emptyAbCooldown = 1.0;
        game.audio.sell();
        game.spawnFloatingText(this.x, this.y - 16, 'AB EMPTY! REFUEL PIRKKALA', '#ffd166', 1.0);
      }
    }

    if (!hasKeySteering && game.mouseControlMode && !game.buildTowerType && input.mouseInside) {
      // Optional Mouse-Follow mode when toggled on
      const dx = input.mouseX - this.x;
      const dy = input.mouseY - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 14) {
        const desiredAngle = Math.atan2(dy, dx);
        const diff = wrapAngle(desiredAngle - this.angle);
        const maxTurn = 4.5 * dt;
        const turnDelta = clamp(diff, -maxTurn, maxTurn);
        this.angle = wrapAngle(this.angle + turnDelta);
        this.bank = turnDelta < -0.015 ? -1 : turnDelta > 0.015 ? 1 : 0;
        const targetSpd = this.boosting ? 220 : Math.min(155, 50 + dist * 0.85);
        this.speed += (targetSpd - this.speed) * Math.min(1, dt * 6);
      } else {
        this.bank = 0;
        this.speed += (42 - this.speed) * Math.min(1, dt * 5);
      }
    } else {
      // Primary Flight Model: A/D turn, W accelerate, S airbrake!
      const turnRate = this.boosting ? 3.2 : 3.85;
      let turnDir = 0;
      if (turnLeft) turnDir -= 1;
      if (turnRight) turnDir += 1;

      if (turnDir !== 0) {
        this.angle = wrapAngle(this.angle + turnDir * turnRate * dt);
        this.bank = turnDir;
      } else {
        this.bank = 0;
      }

      if (this.boosting) {
        this.speed = Math.min(225, this.speed + 360 * dt);
      } else if (accel) {
        this.speed = Math.min(158, this.speed + 260 * dt);
      } else if (brake) {
        this.speed = Math.max(24, this.speed - 210 * dt);
      } else {
        // Gentle coast back toward steady jet cruise speed
        const cruise = 48;
        if (this.speed > cruise) {
          this.speed = Math.max(cruise, this.speed - 115 * dt);
        } else {
          this.speed = Math.min(cruise, this.speed + 60 * dt);
        }
      }
    }

    // Airspace Boundary Auto-Turnback: if the Hornet flies to any edge of the screen,
    // smoothly bank & turn it back into Finnish airspace!
    const edgeMargin = 26;
    const vx = Math.cos(this.angle);
    const vy = Math.sin(this.angle);
    const headingOutLeft = this.x <= edgeMargin && vx < 0.25;
    const headingOutRight = this.x >= WIDTH - edgeMargin && vx > -0.25;
    const headingOutTop = this.y <= PLAY_Y_MIN + edgeMargin && vy < 0.25;
    const headingOutBottom = this.y >= PLAY_Y_MAX - edgeMargin && vy > -0.25;

    if (headingOutLeft || headingOutRight || headingOutTop || headingOutBottom) {
      const centerX = WIDTH * 0.5;
      const centerY = (PLAY_Y_MIN + PLAY_Y_MAX) * 0.5;
      const inwardAngle = Math.atan2(centerY - this.y, centerX - this.x);
      const diff = wrapAngle(inwardAngle - this.angle);
      const edgeTurn = clamp(diff, -8.5 * dt, 8.5 * dt);
      this.angle = wrapAngle(this.angle + edgeTurn);
      if (Math.abs(edgeTurn) > 0.005) {
        this.bank = edgeTurn < 0 ? -1 : 1;
      }
    }

    // Move & stay inside playable Finnish airspace
    const nextX = this.x + Math.cos(this.angle) * this.speed * dt;
    const nextY = this.y + Math.sin(this.angle) * this.speed * dt;
    this.x = clamp(nextX, 16, WIDTH - 16);
    this.y = clamp(nextY, PLAY_Y_MIN + 16, PLAY_Y_MAX - 16);

    // Check KEVA Radar Tower boost bubble
    this.inRadarBoost = false;
    for (const tower of game.towers) {
      if (tower.alive && tower.spec.radarBoost && Math.hypot(this.x - tower.x, this.y - tower.y) <= tower.effectiveRange) {
        this.inRadarBoost = true;
        break;
      }
    }

    // Pirkkala Airbase: ONLY place to reload Vulcan ammo, Sidewinders, Afterburner fuel & Hull!
    const overBase = Math.hypot(this.x - AIRBASE.x, this.y - AIRBASE.y) <= AIRBASE.radius;
    if (overBase) {
      const neededBefore = this.needsAirbaseService;
      let serviced = false;

      if (this.hp < this.maxHp) {
        this.hp = Math.min(this.maxHp, this.hp + 90 * dt);
        serviced = true;
      }
      if (this.vulcanAmmo < this.maxVulcanAmmo) {
        this.vulcanReloadAccum += dt * 185;
        const add = Math.floor(this.vulcanReloadAccum);
        if (add > 0) {
          this.vulcanReloadAccum -= add;
          this.vulcanAmmo = Math.min(this.maxVulcanAmmo, this.vulcanAmmo + add);
        }
        serviced = true;
      }
      if (this.sidewinders < this.maxSidewinders) {
        this.sidewinderRegen += dt * 8.5;
        while (this.sidewinderRegen >= 1 && this.sidewinders < this.maxSidewinders) {
          this.sidewinderRegen -= 1;
          this.sidewinders += 1;
        }
        serviced = true;
      }
      if (this.afterburnerFuel < 1.0) {
        this.afterburnerFuel = Math.min(1.0, this.afterburnerFuel + 1.35 * dt);
        serviced = true;
      }

      if (serviced) {
        this.wasNeedingService = true;
        this.rearmBeepTimer -= dt;
        if (this.rearmBeepTimer <= 0) {
          this.rearmBeepTimer = 0.48;
          game.audio.rearm();
          game.spawnFloatingText(this.x, this.y - 18, 'REFUEL & REARM', '#4ee47b', 0.8);
        }
      } else if (this.wasNeedingService && !neededBefore) {
        this.wasNeedingService = false;
        game.audio.build();
        game.spawnFloatingText(this.x, this.y - 18, 'FUEL, AMMO & HULL FULL!', '#56e3ff', 1.1);
      }
    } else {
      this.vulcanReloadAccum = 0;
      this.sidewinderRegen = 0;
    }

    // Update AIM-9X Radar Lock-On target (slower, tighter cone!)
    this._updateRadarLock(dt, game.missiles, game);

    // Firing: Ultra-short-range 20mm Vulcan Cannon (finite magazine!)
    const manualVulcan = input.keys.has('Space') || input.keys.has('KeyJ') || input.keys.has('KeyZ');
    const autoTarget = game.autoFire ? this._findForwardGunTarget(game.missiles, 68, 0.34) : null;
    if ((manualVulcan || autoTarget) && this.vulcanCooldown <= 0) {
      if (this.vulcanAmmo > 0) {
        this._fireVulcan(game, autoTarget || this._findForwardGunTarget(game.missiles, 72, 0.22));
      } else if (manualVulcan && this.emptyClickCooldown <= 0) {
        this.emptyClickCooldown = 0.85;
        game.audio.sell();
        game.spawnFloatingText(this.x, this.y - 16, 'OUT OF AMMO! RTB PIRKKALA', '#ff5964', 1.0);
      }
    }

    // Firing: AIM-9X Sidewinder Homing Missile (E key or Right-Click, requires FULL 100% radar lock!)
    const manualMissile = input.keys.has('KeyE') || input.fireMissileRequested;
    input.fireMissileRequested = false;

    if (manualMissile && this.sidewinderCooldown <= 0) {
      if (this.sidewinders <= 0) {
        if (this.emptyClickCooldown <= 0) {
          this.emptyClickCooldown = 0.9;
          game.audio.sell();
          game.spawnFloatingText(this.x, this.y - 16, 'NO AIM-9X! RTB PIRKKALA', '#ff5964', 1.0);
        }
      } else if (this.lockTarget && this.lockProgress >= 1.0) {
        this._fireSidewinder(game, this.lockTarget);
        this.lockProgress = 0;
        this.lockSoundPlayed = false;
      }
    }

    this._emitContrails(dt, game);
  }

  updateWingman(dt, game) {
    this.wingmanTimer -= dt;
    if (this.vulcanCooldown > 0) this.vulcanCooldown -= dt;
    if (this.sidewinderCooldown > 0) this.sidewinderCooldown -= dt;
    if (this.muzzleFlash > 0) this.muzzleFlash -= dt;

    if (this.wingmanTimer <= 0) {
      const dx = AIRBASE.x - this.x;
      const dy = AIRBASE.y - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 22) {
        this.alive = false;
        game.spawnFloatingText(AIRBASE.x, AIRBASE.y - 16, 'HN-412 RTB', '#56e3ff');
        return;
      }
      const desired = Math.atan2(dy, dx);
      this.angle = wrapAngle(this.angle + clamp(wrapAngle(desired - this.angle), -7 * dt, 7 * dt));
      this.x += Math.cos(this.angle) * 165 * dt;
      this.y += Math.sin(this.angle) * 165 * dt;
      this.boosting = false;
      this._emitContrails(dt, game);
      return;
    }

    let target = null;
    let bestScore = Infinity;
    for (const m of game.missiles) {
      if (!m.alive) continue;
      const score = m.x + Math.hypot(m.x - this.x, m.y - this.y) * 0.35;
      if (score < bestScore) {
        bestScore = score;
        target = m;
      }
    }

    let desiredAngle = this.angle;
    if (target) {
      const leadX = target.x + Math.cos(target.angle) * target.speed * 0.25;
      const leadY = target.y + Math.sin(target.angle) * target.speed * 0.25;
      desiredAngle = Math.atan2(leadY - this.y, leadX - this.x);
      this.boosting = Math.hypot(target.x - this.x, target.y - this.y) > 150;
    } else {
      const orbitAngle = game.time * 1.1;
      const ox = 330 + Math.cos(orbitAngle) * 85;
      const oy = 220 + Math.sin(orbitAngle) * 85;
      desiredAngle = Math.atan2(oy - this.y, ox - this.x);
      this.boosting = false;
    }

    const diff = wrapAngle(desiredAngle - this.angle);
    const turn = clamp(diff, -8.5 * dt, 8.5 * dt);
    this.angle = wrapAngle(this.angle + turn);
    this.bank = turn / dt < -1.1 ? -1 : turn / dt > 1.1 ? 1 : 0;
    const spd = this.boosting ? 175 : 132;
    this.x = clamp(this.x + Math.cos(this.angle) * spd * dt, 18, WIDTH - 18);
    this.y = clamp(this.y + Math.sin(this.angle) * spd * dt, PLAY_Y_MIN + 16, PLAY_Y_MAX - 16);

    if (target) {
      const dist = Math.hypot(target.x - this.x, target.y - this.y);
      const aimErr = Math.abs(wrapAngle(Math.atan2(target.y - this.y, target.x - this.x) - this.angle));
      if (dist < 70 && aimErr < 0.35 && this.vulcanCooldown <= 0) {
        this._fireVulcan(game, target);
      }
      if (dist < 175 && aimErr < 0.55 && this.sidewinderCooldown <= 0 && this.sidewinders > 0) {
        this._fireSidewinder(game, target);
      }
    }

    this._emitContrails(dt, game);
  }

  _updateRadarLock(dt, missiles, game) {
    // Tighter forward seeker cone (±30 deg) & slower lock acquisition (~1.9s normal, ~1.2s in KEVA radar)
    let best = null;
    let bestScore = Infinity;
    const maxRange = 195;
    const maxCone = 0.52;

    for (const m of missiles) {
      if (!m.alive) continue;
      const dx = m.x - this.x;
      const dy = m.y - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRange) continue;
      const err = Math.abs(wrapAngle(Math.atan2(dy, dx) - this.angle));
      if (err <= maxCone) {
        // Slightly favor keeping current target to prevent jittery target switching mid-lock
        const score = dist + err * 85 - (m === this.lockTarget ? 45 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = m;
        }
      }
    }

    if (best !== this.lockTarget) {
      this.lockTarget = best;
      this.lockProgress = 0;
      this.lockSoundPlayed = false;
    } else if (best) {
      const rate = this.inRadarBoost ? 1.64 : 1.04;
      this.lockProgress = Math.min(1, this.lockProgress + dt * rate);
      if (this.lockProgress >= 1 && !this.lockSoundPlayed && this.sidewinders > 0) {
        this.lockSoundPlayed = true;
        if (game && game.audio && game.audio.lockReady) {
          game.audio.lockReady();
        }
      }
    } else {
      this.lockProgress = Math.max(0, this.lockProgress - dt * 1.4);
      this.lockSoundPlayed = false;
    }
  }

  _findForwardGunTarget(missiles, maxDist, maxConeRad) {
    let best = null;
    let bestDist = maxDist;
    for (const m of missiles) {
      if (!m.alive) continue;
      const dx = m.x - this.x;
      const dy = m.y - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist > bestDist) continue;
      const err = Math.abs(wrapAngle(Math.atan2(dy, dx) - this.angle));
      if (err <= maxConeRad) {
        best = m;
        bestDist = dist;
      }
    }
    return best;
  }

  _fireVulcan(game, assistTarget) {
    if (!this.isWingman) {
      if (this.vulcanAmmo <= 0) return;
      this.vulcanAmmo = Math.max(0, this.vulcanAmmo - 1);
    }
    this.vulcanCooldown = 0.095;
    this.muzzleFlash = 0.055;

    let fireAngle = this.angle;
    if (assistTarget) {
      const dist = Math.hypot(assistTarget.x - this.x, assistTarget.y - this.y);
      const tFlight = dist / 355;
      const tx = assistTarget.x + Math.cos(assistTarget.angle) * assistTarget.speed * tFlight * 0.7;
      const ty = assistTarget.y + Math.sin(assistTarget.angle) * assistTarget.speed * tFlight * 0.7;
      const toTarget = Math.atan2(ty - this.y, tx - this.x);
      const delta = wrapAngle(toTarget - this.angle);
      fireAngle = this.angle + clamp(delta, -0.24, 0.24);
    }

    const nx = this.x + Math.cos(this.angle) * 14;
    const ny = this.y + Math.sin(this.angle) * 14;
    const spread = (Math.random() - 0.5) * 0.035;
    game.projectiles.push(
      new Projectile({
        x: nx,
        y: ny,
        angle: fireAngle + spread,
        speed: 330,
        damage: 1.08,
        kind: 'vulcan',
        owner: this.isWingman ? 'wingman' : 'player',
        life: 0.165, // close-in ~54px bullet travel (~68px from Hornet center)
      })
    );
    game.audio.vulcan();
  }

  _fireSidewinder(game, target) {
    this.sidewinderCooldown = 0.55;
    this.sidewinders = Math.max(0, this.sidewinders - 1);
    const side = this.sidewinders % 2 === 0 ? -1 : 1;
    const sx = this.x + Math.cos(this.angle + side * 1.4) * 10;
    const sy = this.y + Math.sin(this.angle + side * 1.4) * 10;

    game.projectiles.push(
      new Projectile({
        x: sx,
        y: sy,
        angle: this.angle + side * 0.14,
        speed: 265,
        damage: 4.4,
        kind: 'sidewinder',
        owner: this.isWingman ? 'wingman' : 'player',
        target,
        turnRate: 7.2,
        life: 2.3,
      })
    );
    game.audio.sidewinder();
  }

  _emitContrails(dt, game) {
    this.contrailTimer -= dt;
    if (this.contrailTimer > 0) return;
    this.contrailTimer = this.boosting ? 0.025 : 0.055;

    const bx = this.x - Math.cos(this.angle) * 13;
    const by = this.y - Math.sin(this.angle) * 13;
    const perpX = -Math.sin(this.angle) * 2.2;
    const perpY = Math.cos(this.angle) * 2.2;

    if (this.boosting) {
      game.particles.push(new Particle(bx + perpX, by + perpY, -Math.cos(this.angle) * 35, -Math.sin(this.angle) * 35, 0.24, '#56e3ff', 2));
      game.particles.push(new Particle(bx - perpX, by - perpY, -Math.cos(this.angle) * 35, -Math.sin(this.angle) * 35, 0.24, '#ffd166', 2));
    } else {
      game.particles.push(new Particle(bx, by, 0, 0, 0.42, 'rgba(220, 238, 255, 0.45)', 1));
    }
  }

  takeDamage(amount, game, { isProximity = false } = {}) {
    if (!this.alive || this.isWingman) return;
    if (!isProximity && this.invulnTimer > 0) return;
    if (isProximity && this.invulnTimer > 1.2) return; // keep fresh-scramble spawn protection

    this.hp -= amount;
    if (!isProximity) this.invulnTimer = 0.65;
    game.shake = Math.max(game.shake, isProximity ? 2.5 : 4.5);

    if (isProximity) {
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * Math.PI * 2;
        game.particles.push(new Particle(this.x, this.y, Math.cos(a) * 48, Math.sin(a) * 48, 0.28, '#ff784f', 2));
      }
      game.audio.flak();
      game.spawnFloatingText(this.x, this.y - 16, `TOO CLOSE -${amount}`, '#ff5964', 0.75);
    } else {
      game.spawnExplosion(this.x, this.y, false);
    }

    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      this.respawnTimer = 2.2;
      game.spawnExplosion(this.x, this.y, true);
      game.spawnFloatingText(this.x, this.y - 12, 'EJECT! SCRAMBLING SPARE', '#ff5964', 1.4);
      game.audio.explosion(true);
    }
  }
}

// ============================================================================
// Ground Air-Defence Tower (Compact Limited Range, Destroyed in 1 Kh-101 Hit!)
// ============================================================================
export class DefenseTower {
  constructor(x, y, type) {
    this.x = Math.round(x);
    this.y = Math.round(y);
    this.type = type;
    this.spec = TOWER_SPECS[type];
    this.level = 1;
    this.totalSpent = this.spec.cost;
    this.alive = true;

    this.turretAngle = 0; // faces East by default
    this.cooldown = 0.25;
    this.muzzleFlash = 0;
    this.kills = 0;
    this.radarSpin = 0;
  }

  get effectiveRange() {
    return Math.round(this.spec.range * (1 + (this.level - 1) * 0.1));
  }

  get effectiveFireRate() {
    return this.spec.fireRate * Math.pow(0.85, this.level - 1);
  }

  get effectiveDamage() {
    return this.spec.damage * (1 + (this.level - 1) * 0.24);
  }

  get upgradeCost() {
    if (this.level >= this.spec.maxLevel) return null;
    return this.spec.upgradeCosts[this.level - 1];
  }

  get sellValue() {
    return Math.round(this.totalSpent * 0.75);
  }

  upgrade() {
    const cost = this.upgradeCost;
    if (cost === null) return false;
    this.level += 1;
    this.totalSpent += cost;
    return true;
  }

  update(dt, game) {
    if (!this.alive) return;
    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.muzzleFlash > 0) this.muzzleFlash -= dt;

    if (this.type === 'radar') {
      this.radarSpin = wrapAngle(this.radarSpin + dt * 2.1);
      this.turretAngle = this.radarSpin;
    }

    // Find best Kh-101 inside our STRICT COMPACT RANGE (prioritize threats aimed at us or furthest West!)
    let target = null;
    let bestScore = Infinity;
    const range = this.effectiveRange;

    for (const m of game.missiles) {
      if (!m.alive || m.x > WIDTH + 4) continue;
      const d = Math.hypot(m.x - this.x, m.y - this.y);
      const allowedRange = (m.spec.stealth && !m.radarIlluminated) ? range * 0.72 : range;
      if (d > allowedRange) continue;

      const aimingAtMe = m.targetKind === 'tower' && m.targetTower === this ? -140 : 0;
      const score = m.x + d * 0.25 + aimingAtMe;
      if (score < bestScore) {
        bestScore = score;
        target = m;
      }
    }

    if (!target) return;

    const aimAngle = Math.atan2(target.y - this.y, target.x - this.x);
    if (this.type !== 'radar') {
      const diff = wrapAngle(aimAngle - this.turretAngle);
      this.turretAngle = wrapAngle(this.turretAngle + clamp(diff, -7.5 * dt, 7.5 * dt));
    }

    if (this.cooldown <= 0) {
      if (this.type === 'flak') {
        const dist = Math.hypot(target.x - this.x, target.y - this.y);
        const tHit = dist / this.spec.projectileSpeed;
        const lx = target.x + Math.cos(target.angle) * target.speed * tHit;
        const ly = target.y + Math.sin(target.angle) * target.speed * tHit;
        const leadAngle = Math.atan2(ly - this.y, lx - this.x);

        const muzzleX = this.x + Math.cos(leadAngle) * 11;
        const muzzleY = this.y + Math.sin(leadAngle) * 11;
        game.projectiles.push(
          new Projectile({
            x: muzzleX,
            y: muzzleY,
            angle: leadAngle + (Math.random() - 0.5) * 0.06,
            speed: this.spec.projectileSpeed,
            damage: this.effectiveDamage,
            kind: 'flak',
            owner: 'tower',
            sourceTower: this,
            life: (range + 14) / this.spec.projectileSpeed,
          })
        );
        this.muzzleFlash = 0.08;
        this.cooldown = this.effectiveFireRate;
        game.audio.flak();
      } else {
        game.projectiles.push(
          new Projectile({
            x: this.x + Math.cos(aimAngle) * 6,
            y: this.y + Math.sin(aimAngle) * 6,
            angle: aimAngle,
            speed: this.spec.projectileSpeed,
            damage: this.effectiveDamage,
            kind: this.spec.projectileType,
            owner: 'tower',
            sourceTower: this,
            target,
            turnRate: this.type === 'radar' ? 6.2 : 5.4,
            maxDistFromOrigin: range * 1.15,
            originX: this.x,
            originY: this.y,
            life: 2.0,
          })
        );
        this.muzzleFlash = 0.14;
        this.cooldown = this.effectiveFireRate;
        game.audio.sam();
      }
    }
  }
}

// ============================================================================
// Incoming Kh-101 Cruise Missile (Always from East, Points & Hits Target!)
// ============================================================================
export class Kh101Missile {
  constructor({ type, y, targetCity, targetTower = null, speedMult = 1, hpMult = 1 }) {
    this.type = type;
    this.spec = MISSILE_TYPES[type] || MISSILE_TYPES.standard;
    this.x = WIDTH + 12;
    this.y = y;

    this.targetCity = targetCity;
    this.targetTower = targetTower;
    this.targetKind = targetTower ? 'tower' : 'city';

    this.maxHp = this.spec.hp * hpMult;
    this.hp = this.maxHp;
    this.speed = this.spec.speed * speedMult;
    this.flaresLeft = this.spec.flares;
    this.alive = true;
    this.radarIlluminated = false;
    this.hitFlash = 0;

    // Build cruise path waypoints ending right on target (city or tower)
    this.waypoints = [];
    const dest = this.currentTarget;
    if (this.spec.dogleg && this.targetKind === 'city') {
      const midX = Math.max(dest.x + 70, 385 + Math.random() * 110);
      const shiftY = (Math.random() < 0.5 ? -1 : 1) * (54 + Math.random() * 48);
      const midY = clamp(y + shiftY, PLAY_Y_MIN + 28, PLAY_Y_MAX - 28);
      this.waypoints.push({ x: midX, y: midY });
    }
    this.waypoints.push({ x: dest.x, y: dest.y });
    this.wpIndex = 0;

    // Point nose IMMEDIATELY toward the first waypoint / target from frame 1!
    const firstWp = this.waypoints[0];
    this.angle = Math.atan2(firstWp.y - this.y, firstWp.x - this.x);
    this.trailTimer = 0;
  }

  get currentTarget() {
    if (this.targetKind === 'tower' && this.targetTower && this.targetTower.alive) {
      return this.targetTower;
    }
    return this.targetCity;
  }

  _reacquireTarget(game) {
    // If targeting a destroyed/scrapped tower, switch immediately to nearest living Finnish city
    if (this.targetKind === 'tower' && (!this.targetTower || !this.targetTower.alive)) {
      this.targetKind = 'city';
      this.targetTower = null;
      const living = game.cities.filter((c) => c.hp > 0);
      if (living.length > 0) {
        living.sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y));
        this.targetCity = living[0];
      }
      this.waypoints = [{ x: this.targetCity.x, y: this.targetCity.y }];
      this.wpIndex = 0;
      return;
    }

    // If targeting a fallen city, switch immediately to nearest living Finnish city
    if (this.targetKind === 'city' && this.targetCity.hp <= 0) {
      const living = game.cities.filter((c) => c.hp > 0);
      if (living.length > 0) {
        living.sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y));
        this.targetCity = living[0];
        this.waypoints = [{ x: this.targetCity.x, y: this.targetCity.y }];
        this.wpIndex = 0;
      }
    }
  }

  update(dt, game) {
    if (!this.alive) return;
    if (this.hitFlash > 0) this.hitFlash -= dt;

    this._reacquireTarget(game);

    // Keep final waypoint locked onto target coordinates
    const dest = this.currentTarget;
    this.waypoints[this.waypoints.length - 1] = { x: dest.x, y: dest.y };

    // Check if illuminated by any KEVA Radar tower
    this.radarIlluminated = false;
    for (const t of game.towers) {
      if (t.alive && t.spec.radarBoost && Math.hypot(this.x - t.x, this.y - t.y) <= t.effectiveRange + 35) {
        this.radarIlluminated = true;
        break;
      }
    }

    // Steer crisply toward active waypoint so nose points accurately & NEVER misses/orbits target!
    const wp = this.waypoints[this.wpIndex];
    const dx = wp.x - this.x;
    const dy = wp.y - this.y;
    const dist = Math.hypot(dx, dy);

    if (this.wpIndex < this.waypoints.length - 1 && dist < 24) {
      this.wpIndex += 1;
    }

    const activeWp = this.waypoints[this.wpIndex];
    const desiredAngle = Math.atan2(activeWp.y - this.y, activeWp.x - this.x);
    const isFinalLeg = this.wpIndex === this.waypoints.length - 1;
    const distToDest = Math.hypot(dest.x - this.x, dest.y - this.y);

    if (isFinalLeg && distToDest < 60) {
      // Terminal homing lock straight onto target center — guaranteed clean impact!
      this.angle = desiredAngle;
    } else {
      const diff = wrapAngle(desiredAngle - this.angle);
      this.angle = wrapAngle(this.angle + clamp(diff, -5.8 * dt, 5.8 * dt));
    }

    this.x += Math.cos(this.angle) * this.speed * dt;
    this.y += Math.sin(this.angle) * this.speed * dt;

    // Contrail smoke pixels
    this.trailTimer -= dt;
    if (this.trailTimer <= 0) {
      this.trailTimer = 0.08;
      const tailX = this.x - Math.cos(this.angle) * 10;
      const tailY = this.y - Math.sin(this.angle) * 10;
      game.particles.push(
        new Particle(
          tailX,
          tailY,
          (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 6,
          0.45,
          this.spec.stealth ? 'rgba(130, 120, 195, 0.35)' : 'rgba(215, 224, 236, 0.52)',
          this.spec.heavy ? 2 : 1
        )
      );
    }

    // 1. Check direct impact against ANY living defence tower (ONE HIT DESTROYS THE TURRET!)
    for (const tower of game.towers) {
      if (!tower.alive) continue;
      if (Math.hypot(this.x - tower.x, this.y - tower.y) < 15) {
        this.alive = false;
        game.onTowerHit(tower, this);
        return;
      }
    }

    // 2. Check impact against target city (Oulu, Kuopio, Tampere, Helsinki)
    if (this.targetKind === 'city' && Math.hypot(this.x - this.targetCity.x, this.y - this.targetCity.y) < 19) {
      this.alive = false;
      game.onCityHit(this.targetCity, this);
    }
  }

  popFlares(game) {
    if (this.flaresLeft <= 0) return false;
    this.flaresLeft -= 1;
    game.audio.flare();
    game.spawnFloatingText(this.x, this.y - 12, 'ECM FLARES!', '#ffd166');
    for (let i = 0; i < 6; i++) {
      const a = this.angle + Math.PI + (Math.random() - 0.5) * 1.4;
      const spd = 25 + Math.random() * 40;
      game.particles.push(new Particle(this.x, this.y, Math.cos(a) * spd, Math.sin(a) * spd, 0.75, '#fff3a8', 2));
    }
    return true;
  }
}

// ============================================================================
// Projectiles (Vulcan, Flak, Sidewinder, NASAMS SAM, KEVA Long-SAM)
// ============================================================================
export class Projectile {
  constructor(opts) {
    this.x = opts.x;
    this.y = opts.y;
    this.angle = opts.angle;
    this.speed = opts.speed;
    this.damage = opts.damage;
    this.kind = opts.kind;
    this.owner = opts.owner;
    this.sourceTower = opts.sourceTower || null;
    this.target = opts.target || null;
    this.turnRate = opts.turnRate || 0;
    this.life = opts.life || 1.5;
    this.maxDistFromOrigin = opts.maxDistFromOrigin || 0;
    this.originX = opts.originX || opts.x;
    this.originY = opts.originY || opts.y;
    this.alive = true;
    this.spoofed = false;
    this.smokeTimer = 0;
  }

  get isHoming() {
    return this.kind === 'sidewinder' || this.kind === 'sam' || this.kind === 'longsam';
  }

  update(dt, game) {
    if (!this.alive) return;
    this.life -= dt;
    if (this.life <= 0) {
      this.alive = false;
      return;
    }

    if (this.isHoming && !this.spoofed) {
      if (!this.target || !this.target.alive) {
        let next = null;
        let best = 90;
        for (const m of game.missiles) {
          if (!m.alive) continue;
          const d = Math.hypot(m.x - this.x, m.y - this.y);
          if (d < best) {
            best = d;
            next = m;
          }
        }
        this.target = next;
      }

      if (this.target && this.target.alive) {
        const d = Math.hypot(this.target.x - this.x, this.target.y - this.y);
        if (this.owner === 'tower' && d < 36 && this.target.flaresLeft > 0) {
          if (this.target.popFlares(game)) {
            this.spoofed = true;
            this.target = null;
            this.angle += (Math.random() < 0.5 ? -1 : 1) * 0.85;
            this.life = Math.min(this.life, 0.45);
          }
        } else {
          const desired = Math.atan2(this.target.y - this.y, this.target.x - this.x);
          const diff = wrapAngle(desired - this.angle);
          this.angle = wrapAngle(this.angle + clamp(diff, -this.turnRate * dt, this.turnRate * dt));
        }
      }
    }

    this.x += Math.cos(this.angle) * this.speed * dt;
    this.y += Math.sin(this.angle) * this.speed * dt;

    if (this.maxDistFromOrigin > 0) {
      if (Math.hypot(this.x - this.originX, this.y - this.originY) > this.maxDistFromOrigin) {
        this.alive = false;
        game.particles.push(new Particle(this.x, this.y, 0, 0, 0.3, '#8fa6bd', 2));
        return;
      }
    }

    if (this.x < -10 || this.x > WIDTH + 20 || this.y < PLAY_Y_MIN - 10 || this.y > PLAY_Y_MAX + 10) {
      this.alive = false;
      return;
    }

    if (this.isHoming) {
      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0) {
        this.smokeTimer = 0.032;
        const col =
          this.kind === 'sidewinder'
            ? '#a8f0ff'
            : this.kind === 'longsam'
              ? '#98ffbf'
              : '#eef5ff';
        game.particles.push(new Particle(this.x, this.y, 0, 0, 0.36, col, 2));
      }
    }

    const hitRadius = this.isHoming ? 12 : 10;
    for (const m of game.missiles) {
      if (!m.alive) continue;
      if (Math.hypot(m.x - this.x, m.y - this.y) <= hitRadius + (m.spec.heavy ? 3 : 0)) {
        this.alive = false;
        game.damageMissile(m, this.damage, this.owner, this.sourceTower);
        return;
      }
    }
  }
}

// ============================================================================
// Crisp Amiga Pixel Particles & Floating Score Popups
// ============================================================================
export class Particle {
  constructor(x, y, vx, vy, life, color, size = 2) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.life = life;
    this.maxLife = life;
    this.color = color;
    this.size = size;
  }

  update(dt) {
    this.life -= dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.96;
    this.vy *= 0.96;
  }
}

export class FloatingText {
  constructor(x, y, text, color = '#ffd166', life = 1.05) {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.life = life;
    this.maxLife = life;
  }

  update(dt) {
    this.life -= dt;
    this.y -= 16 * dt;
  }
}
