// TAIVAS SHIELD — Deterministic Pixel-Art Map of Finland & Atmospheric FX

import { WIDTH, HEIGHT, PLAY_Y_MIN, PLAY_Y_MAX, EAST_BORDER_X, CITIES, AIRBASE, THEMES } from './config.js';

// Deterministic fast hash noise for authentic pixel-art coastlines, lakes & pine forests
function hash2(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothNoise(x, y, scale) {
  const sx = x / scale;
  const sy = y / scale;
  const ix = Math.floor(sx);
  const iy = Math.floor(sy);
  const fx = sx - ix;
  const fy = sy - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy;
}

function fbm(x, y) {
  return (
    smoothNoise(x, y, 42) * 0.56 +
    smoothNoise(x + 117, y + 73, 20) * 0.28 +
    smoothNoise(x + 31, y + 211, 9) * 0.16
  );
}

// Compute eastern border X at a given Y (gently organic Karelia frontier line on 640x480 4:3 map)
export function getEastBorderX(y) {
  return Math.round(
    EAST_BORDER_X +
    Math.sin(y * 0.019) * 10 +
    Math.cos(y * 0.048) * 5 -
    (y > 325 ? (y - 325) * 0.22 : 0)
  );
}

// Sculpt recognizable Southern & Central Finland on 640x480 4:3 canvas:
// - Gulf of Bothnia on the northwest/west edge
// - Archipelago Sea & islands in the southwest
// - Gulf of Finland along the southern coast below Helsinki
// - Iconic Lakeland interior (Saimaa, Päijänne, Kallavesi, Näsijärvi, Oulujärvi)
// - Mainland Finland stretching cleanly to the Eastern Karelia frontier
function evaluateTerrain(x, y) {
  const n = fbm(x, y);

  // West coastline (Gulf of Bothnia curving east near Oulu, bulging west around Vaasa/Pori/Turku)
  const westCoast =
    82 +
    Math.sin((y - 40) * 0.016) * 28 +
    (y < 145 ? (145 - y) * 0.52 : 0) +
    (n - 0.5) * 34;

  // South coastline (Gulf of Finland beneath Helsinki/Kotka)
  const southCoast =
    404 +
    Math.sin((x - 170) * 0.016) * 11 -
    (x < 190 ? (190 - x) * 0.16 : 0) +
    (x > 420 ? (x - 420) * 0.09 : 0) +
    (n - 0.5) * 24;

  let isLand = x > westCoast && y < southCoast;

  // Southwest Archipelago islets (Åland / Turku archipelago feel!)
  if (!isLand && x > 22 && x < 175 && y > 325 && y < PLAY_Y_MAX - 2) {
    const islandNoise = smoothNoise(x, y, 13) * 0.65 + smoothNoise(x + 90, y + 40, 6) * 0.35;
    if (islandNoise > 0.63) isLand = true;
  }

  // Ensure key cities and Pirkkala Airbase always sit firmly on mainland Finland
  for (const city of CITIES) {
    const d = Math.hypot(x - city.x, y - city.y);
    if (d < 30) isLand = true;
  }
  if (Math.hypot(x - AIRBASE.x, y - AIRBASE.y) < 42) {
    isLand = true;
  }

  // Iconic Finnish Lakes (carved inside mainland, keeping generous build corridors!)
  let isLake = false;
  if (isLand) {
    const lakes = [
      { cx: 452, cy: 296, rx: 34, ry: 24, rot: -0.35 }, // Lake Saimaa south
      { cx: 468, cy: 224, rx: 25, ry: 22, rot: 0.25 },  // Lake Saimaa north
      { cx: 306, cy: 304, rx: 15, ry: 42, rot: 0.12 },  // Lake Päijänne
      { cx: 384, cy: 158, rx: 20, ry: 16, rot: -0.2 },  // Lake Kallavesi (near Kuopio)
      { cx: 226, cy: 240, rx: 13, ry: 15, rot: 0.1 },   // Lake Näsijärvi (north of Tampere)
      { cx: 326, cy: 86, rx: 24, ry: 15, rot: -0.15 },  // Lake Oulujärvi
    ];
    for (const lk of lakes) {
      const dx = x - lk.cx;
      const dy = y - lk.cy;
      const c = Math.cos(lk.rot);
      const s = Math.sin(lk.rot);
      const rx = (dx * c - dy * s) / lk.rx;
      const ry = (dx * s + dy * c) / lk.ry;
      const dist = rx * rx + ry * ry + (n - 0.5) * 0.55;
      if (dist < 0.85) {
        isLake = true;
        break;
      }
    }
    // Never flood cities or airbase
    for (const city of CITIES) {
      if (Math.hypot(x - city.x, y - city.y) < 25) isLake = false;
    }
    if (Math.hypot(x - AIRBASE.x, y - AIRBASE.y) < 38) isLake = false;
  }

  const water = !isLand || isLake;
  const elevation = n;
  return { water, isLake, elevation };
}

// Draw a crisp Amiga-style 2-3 tone pixel conifer tree
function drawPineTree(ctx, x, y, theme, big = false) {
  const px = Math.round(x);
  const py = Math.round(y);
  // Subtle trunk / ground shadow
  ctx.fillStyle = theme.treeDark;
  ctx.fillRect(px, py + (big ? 5 : 4), 2, 1);

  if (big) {
    ctx.fillStyle = theme.treeDark;
    ctx.fillRect(px - 2, py + 3, 5, 2);
    ctx.fillRect(px - 1, py + 1, 3, 2);
    ctx.fillStyle = theme.treeMid;
    ctx.fillRect(px - 1, py + 2, 3, 2);
    ctx.fillRect(px, py, 2, 2);
    ctx.fillStyle = theme.treeTop;
    ctx.fillRect(px, py, 1, 2);
    ctx.fillRect(px - 1, py + 2, 1, 1);
  } else {
    ctx.fillStyle = theme.treeDark;
    ctx.fillRect(px - 1, py + 2, 3, 2);
    ctx.fillStyle = theme.treeMid;
    ctx.fillRect(px - 1, py + 1, 2, 2);
    ctx.fillRect(px, py, 1, 1);
    ctx.fillStyle = theme.treeTop;
    ctx.fillRect(px, py, 1, 1);
  }
}

// Draw subtle Finnish highway ribbon between two points
function drawHighway(ctx, x1, y1, x2, y2, color) {
  const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1));
  ctx.fillStyle = color;
  for (let i = 0; i <= steps; i += 2) {
    const t = i / steps;
    const x = Math.round(x1 + (x2 - x1) * t + Math.sin(t * Math.PI) * 5);
    const y = Math.round(y1 + (y2 - y1) * t);
    ctx.fillRect(x, y, 1, 1);
  }
}

export class FinlandMap {
  constructor() {
    this.terrainGrid = new Uint8Array(WIDTH * HEIGHT); // 0 = water, 1 = Finnish land, 2 = eastern frontier
    this.elevationGrid = new Float32Array(WIDTH * HEIGHT);
    this.buildMask = new Uint8Array(WIDTH * HEIGHT); // 1 = valid tower spot
    this.themeCanvases = [];
    this.shimmerPoints = [];
    this.clouds = [];
    this.snowflakes = [];

    this._generateGeography();
    for (let i = 0; i < THEMES.length; i++) {
      this.themeCanvases.push(this._renderThemeCanvas(THEMES[i]));
    }
    this._initAtmosphere();
  }

  _generateGeography() {
    // 1. Evaluate base land/water/border masks
    for (let y = PLAY_Y_MIN; y < PLAY_Y_MAX; y++) {
      const borderX = getEastBorderX(y);
      for (let x = 0; x < WIDTH; x++) {
        const idx = y * WIDTH + x;
        const t = evaluateTerrain(x, y);
        this.elevationGrid[idx] = t.elevation;
        if (t.water) {
          this.terrainGrid[idx] = 0;
        } else if (x >= borderX) {
          this.terrainGrid[idx] = 2; // East of border (hostile approach taiga)
        } else {
          this.terrainGrid[idx] = 1; // Defended Finnish territory
        }
      }
    }

    // 2. Compute clean tower buildability mask (must have solid 5px land footing inside Finland, clear of cities/airbase)
    for (let y = PLAY_Y_MIN + 12; y < PLAY_Y_MAX - 12; y++) {
      const borderX = getEastBorderX(y);
      for (let x = 14; x < borderX - 10; x++) {
        const idx = y * WIDTH + x;
        if (this.terrainGrid[idx] !== 1) continue;

        // Require small footprint on solid land
        let solid = true;
        for (let oy = -5; oy <= 5 && solid; oy += 5) {
          for (let ox = -5; ox <= 5; ox += 5) {
            if (this.terrainGrid[(y + oy) * WIDTH + (x + ox)] !== 1) {
              solid = false;
              break;
            }
          }
        }
        if (!solid) continue;

        // Keep clear of cities & Pirkkala Airbase
        let blocked = false;
        for (const city of CITIES) {
          if (Math.hypot(x - city.x, y - city.y) < 27) {
            blocked = true;
            break;
          }
        }
        if (!blocked && Math.hypot(x - AIRBASE.x, y - AIRBASE.y) < 36) {
          blocked = true;
        }
        if (!blocked) {
          this.buildMask[idx] = 1;
        }
      }
    }

    // 3. Pick deterministic water shimmer coordinates
    for (let y = PLAY_Y_MIN + 4; y < PLAY_Y_MAX - 4; y += 6) {
      for (let x = 6; x < WIDTH - 6; x += 12) {
        if (this.terrainGrid[y * WIDTH + x] === 0 && hash2(x * 3, y * 7) > 0.62) {
          this.shimmerPoints.push({
            x,
            y,
            phase: hash2(x, y) * Math.PI * 2,
            len: hash2(y, x) > 0.5 ? 4 : 2,
          });
        }
      }
    }
  }

  _renderThemeCanvas(theme) {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    // Fill full background water first
    ctx.fillStyle = theme.waterDeep;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Precompute coast distance approximation via fast pixel pass
    for (let y = PLAY_Y_MIN; y < PLAY_Y_MAX; y++) {
      const borderX = getEastBorderX(y);
      for (let x = 0; x < WIDTH; x++) {
        const idx = y * WIDTH + x;
        const type = this.terrainGrid[idx];
        const elev = this.elevationGrid[idx];
        const checker = (x + y) & 1;

        if (type === 0) {
          // Check nearby land for Amiga coastal shelf / shallow water dither
          let nearLand = false;
          let veryNear = false;
          for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && nx < WIDTH && ny >= PLAY_Y_MIN && ny < PLAY_Y_MAX) {
              if (this.terrainGrid[ny * WIDTH + nx] !== 0) veryNear = true;
            }
          }
          if (!veryNear) {
            for (const [dx, dy] of [[-6, 0], [6, 0], [0, -6], [0, 6], [-4, -4], [4, 4]]) {
              const nx = x + dx;
              const ny = y + dy;
              if (nx >= 0 && nx < WIDTH && ny >= PLAY_Y_MIN && ny < PLAY_Y_MAX) {
                if (this.terrainGrid[ny * WIDTH + nx] !== 0) {
                  nearLand = true;
                  break;
                }
              }
            }
          }

          if (veryNear) {
            ctx.fillStyle = checker ? theme.waterShallow : theme.waterMid;
          } else if (nearLand) {
            ctx.fillStyle = theme.waterMid;
          } else {
            ctx.fillStyle = ((x + y * 2) % 7 === 0 && elev > 0.56) ? theme.waterMid : theme.waterDeep;
          }
          ctx.fillRect(x, y, 1, 1);
        } else {
          // Land pixel with Bayer-like Amiga dithering for elevation contours
          let col = theme.landBase;
          if (elev > 0.64) {
            col = checker ? theme.landRidge : theme.landLight;
          } else if (elev > 0.51) {
            col = theme.landLight;
          } else if (elev > 0.42) {
            col = checker ? theme.landMid : theme.landBase;
          } else {
            col = theme.landMid;
          }
          // Slightly darken eastern buffer beyond Finnish border for clear tactical readability
          if (type === 2) {
            col = elev > 0.55 ? theme.treeMid : theme.treeDark;
          }
          ctx.fillStyle = col;
          ctx.fillRect(x, y, 1, 1);

          // Crisp 1px coastline edge
          if (y + 1 < PLAY_Y_MAX && this.terrainGrid[(y + 1) * WIDTH + x] === 0) {
            ctx.fillStyle = '#182433';
            ctx.fillRect(x, y, 1, 1);
          }
        }

        // Subtle tactical radar grid every 48px
        if (x % 48 === 0 || y % 48 === 0) {
          if (x < borderX) {
            ctx.fillStyle = 'rgba(130, 190, 255, 0.05)';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    }

    // Subtle Finnish highways connecting cities
    const roadColor = theme.snow ? 'rgba(65, 82, 102, 0.55)' : 'rgba(210, 195, 145, 0.36)';
    const byId = Object.fromEntries(CITIES.map((c) => [c.id, c]));
    drawHighway(ctx, byId.helsinki.x, byId.helsinki.y, byId.tampere.x, byId.tampere.y, roadColor);
    drawHighway(ctx, byId.tampere.x, byId.tampere.y, byId.oulu.x, byId.oulu.y, roadColor);
    drawHighway(ctx, byId.tampere.x, byId.tampere.y, byId.kuopio.x, byId.kuopio.y, roadColor);
    drawHighway(ctx, byId.helsinki.x, byId.helsinki.y, byId.kuopio.x, byId.kuopio.y, roadColor);
    drawHighway(ctx, byId.kuopio.x, byId.kuopio.y, byId.oulu.x, byId.oulu.y, roadColor);
    drawHighway(ctx, byId.tampere.x, byId.tampere.y, AIRBASE.x, AIRBASE.y, roadColor);

    // Scatter lush pixel-art pine & spruce forests across Finland
    for (let y = PLAY_Y_MIN + 4; y < PLAY_Y_MAX - 8; y += 5) {
      for (let x = 8; x < WIDTH - 4; x += 6) {
        const jx = x + Math.floor(hash2(x, y) * 5) - 2;
        const jy = y + Math.floor(hash2(y + 13, x) * 4) - 2;
        if (jx < 2 || jx >= WIDTH - 3 || jy < PLAY_Y_MIN + 2 || jy >= PLAY_Y_MAX - 6) continue;
        const t = this.terrainGrid[jy * WIDTH + jx];
        if (t === 0) continue;

        // Avoid cluttering right over cities or airbase
        let clear = true;
        for (const city of CITIES) {
          if (Math.hypot(jx - city.x, jy - city.y) < 28) clear = false;
        }
        if (Math.hypot(jx - AIRBASE.x, jy - AIRBASE.y) < 38) clear = false;
        if (!clear) continue;

        const density = hash2(jx * 17, jy * 29);
        if (density > (t === 2 ? 0.32 : 0.48)) {
          drawPineTree(ctx, jx, jy, theme, density > 0.78);
        }
      }
    }

    // Crisp Eastern Frontier dashed tactical border line (Karelia line)
    for (let y = PLAY_Y_MIN + 2; y < PLAY_Y_MAX - 2; y += 2) {
      const bx = getEastBorderX(y);
      if (Math.floor(y / 6) % 2 === 0) {
        ctx.fillStyle = theme.borderGlow;
        ctx.fillRect(bx, y, 2, 2);
      } else {
        ctx.fillStyle = 'rgba(255, 220, 210, 0.35)';
        ctx.fillRect(bx, y, 1, 2);
      }
    }

    // Faint warm/cool Copper atmosphere tint
    if (theme.skyTint) {
      ctx.fillStyle = theme.skyTint;
      ctx.fillRect(0, PLAY_Y_MIN, WIDTH, PLAY_Y_MAX - PLAY_Y_MIN);
    }

    return canvas;
  }

  _initAtmosphere() {
    for (let i = 0; i < 8; i++) {
      this.clouds.push({
        x: i * 95 + 25,
        y: PLAY_Y_MIN + 24 + ((i * 57) % (PLAY_Y_MAX - PLAY_Y_MIN - 60)),
        w: 44 + (i % 3) * 18,
        h: 16 + (i % 2) * 8,
        speed: 4.5 + (i % 3) * 2.2,
      });
    }
    for (let i = 0; i < 72; i++) {
      this.snowflakes.push({
        x: hash2(i, 11) * WIDTH,
        y: PLAY_Y_MIN + hash2(i, 23) * (PLAY_Y_MAX - PLAY_Y_MIN),
        speedY: 14 + hash2(i, 37) * 16,
        speedX: -8 - hash2(i, 51) * 10,
      });
    }
  }

  isBuildable(x, y, existingTowers = []) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= WIDTH || iy < PLAY_Y_MIN || iy >= PLAY_Y_MAX) return false;
    if (this.buildMask[iy * WIDTH + ix] !== 1) return false;

    // Prevent towers overlapping each other
    for (const t of existingTowers) {
      if (Math.hypot(ix - t.x, iy - t.y) < 25) return false;
    }
    return true;
  }

  updateAtmosphere(dt) {
    for (const cl of this.clouds) {
      cl.x -= cl.speed * dt;
      if (cl.x + cl.w < -20) {
        cl.x = WIDTH + 25;
      }
    }
    for (const sf of this.snowflakes) {
      sf.x += sf.speedX * dt;
      sf.y += sf.speedY * dt;
      if (sf.y > PLAY_Y_MAX) sf.y = PLAY_Y_MIN;
      if (sf.x < 0) sf.x = WIDTH;
    }
  }

  drawBase(ctx, themeIndex, time) {
    const theme = THEMES[themeIndex % THEMES.length];
    ctx.drawImage(this.themeCanvases[themeIndex % this.themeCanvases.length], 0, 0);

    // Classic Amiga color-cycled water shimmer pixels
    ctx.fillStyle = theme.waterShimmer;
    for (let i = 0; i < this.shimmerPoints.length; i++) {
      const p = this.shimmerPoints[i];
      const wave = Math.sin(time * 2.4 + p.phase);
      if (wave > 0.58) {
        const shift = Math.round(Math.sin(time + p.phase));
        ctx.fillRect(p.x + shift, p.y, p.len, 1);
      }
    }

    // Subtle drifting cloud shadows in daylight / dusk
    if (!theme.aurora && !theme.snow) {
      ctx.fillStyle = 'rgba(8, 16, 30, 0.11)';
      for (const cl of this.clouds) {
        const cx = Math.round(cl.x);
        const cy = Math.round(cl.y);
        ctx.fillRect(cx + 6, cy, cl.w - 12, cl.h);
        ctx.fillRect(cx, cy + 4, cl.w, cl.h - 7);
      }
    }
  }

  // Drawn above units for Arctic Aurora curtains & Winter snowfall!
  drawWeatherOverlay(ctx, themeIndex, time) {
    const theme = THEMES[themeIndex % THEMES.length];
    if (theme.aurora) {
      // Shimmering pixel-stepped Aurora Borealis across northern Finland!
      for (let x = 0; x < WIDTH; x += 4) {
        const wave1 = Math.sin(x * 0.018 + time * 1.1) * 16 + Math.cos(x * 0.042 - time * 0.7) * 8;
        const baseY = PLAY_Y_MIN + 26 + Math.round(wave1);
        const height = 22 + Math.round(Math.sin(x * 0.03 + time * 1.6) * 10);

        ctx.fillStyle = 'rgba(54, 240, 175, 0.14)';
        ctx.fillRect(x, baseY, 4, height);
        ctx.fillStyle = 'rgba(105, 255, 210, 0.18)';
        ctx.fillRect(x, baseY + 4, 4, Math.max(4, Math.floor(height * 0.45)));
        ctx.fillStyle = 'rgba(155, 92, 255, 0.10)';
        ctx.fillRect(x, baseY - 8, 4, 10);
      }
    } else if (theme.snow) {
      ctx.fillStyle = 'rgba(235, 246, 255, 0.65)';
      for (const sf of this.snowflakes) {
        ctx.fillRect(Math.round(sf.x), Math.round(sf.y), 1, 1);
      }
    }
  }
}
