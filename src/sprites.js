// TAIVAS SHIELD — Amiga-Style Pixel Art Sprite Atlas & Bitmap Font Engine

const DIR_COUNT = 32;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Convert hex string '#rrggbb' to [r, g, b]
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Add a crisp 1px dark Amiga outline around non-transparent pixels in an ImageData buffer
function applyPixelOutline(ctx, w, h, outlineHex = '#09101d') {
  const img = ctx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(img.data);
  const dst = img.data;
  const [or, og, ob] = hexToRgb(outlineHex);

  const isOpaque = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return src[(y * w + x) * 4 + 3] > 140;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (src[idx + 3] <= 140) {
        if (isOpaque(x - 1, y) || isOpaque(x + 1, y) || isOpaque(x, y - 1) || isOpaque(x, y + 1)) {
          dst[idx] = or;
          dst[idx + 1] = og;
          dst[idx + 2] = ob;
          dst[idx + 3] = 255;
        } else {
          dst[idx + 3] = 0;
        }
      } else {
        dst[idx + 3] = 255; // snap alpha to crisp opaque pixel
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

// Helper to draw a rotated polygon onto pixel buffer with nearest-pixel crispness
function fillPoly(ctx, pts, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

// Generate F/A-18C Hornet sprite at a specific heading angle and bank tilt (-1, 0, 1)
function renderHornetFrame(angle, bank, isWingman = false) {
  const size = 38;
  const cx = size / 2;
  const cy = size / 2;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;

  // Bank squeezes one wing slightly & brightens the raised wing for authentic Amiga 3D roll feel
  const leftScale = bank < 0 ? 0.72 : bank > 0 ? 1.08 : 1.0;
  const rightScale = bank > 0 ? 0.72 : bank < 0 ? 1.08 : 1.0;

  const hullLight = isWingman ? '#b5d6ea' : '#c6d6e6';
  const hullMid = isWingman ? '#7ea3bd' : '#8da2b8';
  const hullDark = isWingman ? '#4c6d85' : '#586c82';
  const tailStripe = isWingman ? '#56e3ff' : '#0055cc';

  const rot = (lx, ly) => {
    const sy = ly < 0 ? ly * leftScale : ly * rightScale;
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    return [cx + lx * ca - sy * sa, cy + lx * sa + sy * ca];
  };

  // Horizontal stabilators (rear)
  fillPoly(ctx, [
    rot(-9, -2), rot(-13.5, -6.2), rot(-15.5, -5.8), rot(-13, -1.5),
  ], hullDark);
  fillPoly(ctx, [
    rot(-9, 2), rot(-13.5, 6.2), rot(-15.5, 5.8), rot(-13, 1.5),
  ], hullMid);

  // Main wings (classic F/A-18 straight-ish swept trapezoid + wingtip AIM-9 rails)
  fillPoly(ctx, [
    rot(3.5, -2.5), rot(-2.5, -13.5), rot(-6.8, -13.2), rot(-7.5, -2.5),
  ], bank < 0 ? hullMid : hullLight);
  fillPoly(ctx, [
    rot(3.5, 2.5), rot(-2.5, 13.5), rot(-6.8, 13.2), rot(-7.5, 2.5),
  ], bank > 0 ? hullMid : hullDark);

  // Wingtip Sidewinder rails
  fillPoly(ctx, [
    rot(-1.2, -13.6), rot(-7.6, -13.6), rot(-7.6, -12.4), rot(-1.2, -12.4),
  ], '#d8e4f0');
  fillPoly(ctx, [
    rot(-1.2, 13.6), rot(-7.6, 13.6), rot(-7.6, 12.4), rot(-1.2, 12.4),
  ], '#b8c8d8');

  // Leading Edge Extensions (LEX) — unmistakable F/A-18 silhouette
  fillPoly(ctx, [
    rot(9.5, -1.6), rot(3, -4.4), rot(-2, -3.5), rot(5, -1.2),
  ], hullLight);
  fillPoly(ctx, [
    rot(9.5, 1.6), rot(3, 4.4), rot(-2, 3.5), rot(5, 1.2),
  ], hullMid);

  // Main fuselage + sharp radome nose
  fillPoly(ctx, [
    rot(15.5, 0),
    rot(10, -2.1),
    rot(-11.5, -2.6),
    rot(-13.5, -1.8),
    rot(-13.5, 1.8),
    rot(-11.5, 2.6),
    rot(10, 2.1),
  ], hullMid);

  // Top fuselage spine highlight
  fillPoly(ctx, [
    rot(12, 0),
    rot(4, -1.2),
    rot(-10, -1.2),
    rot(-10, 0.3),
    rot(4, 0.3),
  ], hullLight);

  // Radome nose cone tip
  fillPoly(ctx, [
    rot(16.2, 0), rot(12.2, -1.2), rot(12.2, 1.2),
  ], '#dde9f5');

  // Twin engine exhaust nozzles
  fillPoly(ctx, [rot(-12.2, -2.0), rot(-14.6, -2.0), rot(-14.6, -0.5), rot(-12.2, -0.5)], '#2b3545');
  fillPoly(ctx, [rot(-12.2, 0.5), rot(-14.6, 0.5), rot(-14.6, 2.0), rot(-12.2, 2.0)], '#2b3545');

  // Finnish Air Force roundels on wings (white-blue-white dots)
  const drawRoundel = (lx, ly) => {
    const [rx, ry] = rot(lx, ly);
    ctx.fillStyle = '#f2f7ff';
    ctx.fillRect(Math.round(rx) - 1, Math.round(ry) - 1, 3, 3);
    ctx.fillStyle = '#0047ab';
    ctx.fillRect(Math.round(rx), Math.round(ry), 1, 1);
  };
  drawRoundel(-3.6, -8.5);
  drawRoundel(-3.6, 8.5);

  // Twin canted vertical tail fins (iconic Hornet feature)
  fillPoly(ctx, [
    rot(-6.0, -2.0), rot(-11.8, -4.4), rot(-12.6, -3.2), rot(-7.5, -1.2),
  ], '#34465e');
  fillPoly(ctx, [
    rot(-6.0, 2.0), rot(-11.8, 4.4), rot(-12.6, 3.2), rot(-7.5, 1.2),
  ], '#29384d');

  // Finnish blue / Wingman cyan fin flash pixels
  const [f1x, f1y] = rot(-9.6, -3.2);
  const [f2x, f2y] = rot(-9.6, 3.2);
  ctx.fillStyle = tailStripe;
  ctx.fillRect(Math.round(f1x), Math.round(f1y), 2, 2);
  ctx.fillRect(Math.round(f2x), Math.round(f2y), 2, 2);

  // Bubble cockpit canopy (deep blue glass + crisp cyan glint)
  fillPoly(ctx, [
    rot(9.2, 0), rot(6.5, -1.4), rot(2.2, -1.2), rot(1.5, 0), rot(2.2, 1.2), rot(6.5, 1.4),
  ], '#193b6b');
  const [gx, gy] = rot(6.8, -0.4);
  ctx.fillStyle = '#8ef0ff';
  ctx.fillRect(Math.round(gx), Math.round(gy), 2, 1);

  applyPixelOutline(ctx, size, size, '#09111f');
  return c;
}

// Generate Kh-101 Cruise Missile sprite at a specific heading angle
function renderKh101Frame(angle, variant = 'standard') {
  const isHeavy = variant === 'heavy';
  const size = isHeavy ? 34 : 26;
  const cx = size / 2;
  const cy = size / 2;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;

  const palettes = {
    standard: { bodyHi: '#d4dce6', bodyLo: '#8c99ab', wing: '#b4c0cf', accent: '#e63946', nose: '#eef4fa' },
    dogleg: { bodyHi: '#d0d8e0', bodyLo: '#7e8ca0', wing: '#f4a236', accent: '#e6552e', nose: '#ffe29a' },
    stealth: { bodyHi: '#626f82', bodyLo: '#364152', wing: '#4a576b', accent: '#8e6cff', nose: '#8596ad' },
    flare: { bodyHi: '#e3e8ef', bodyLo: '#909fb3', wing: '#ced7e2', accent: '#ffd166', nose: '#ff6b4a' },
    heavy: { bodyHi: '#adb8c7', bodyLo: '#5a6678', wing: '#8795a8', accent: '#ff384c', nose: '#ffd166' },
  };
  const pal = palettes[variant] || palettes.standard;
  const sc = isHeavy ? 1.28 : 1.0;

  const rot = (lx, ly) => {
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    return [cx + lx * sc * ca - ly * sc * sa, cy + lx * sc * sa + ly * sc * ca];
  };

  // Long swept mid-body Kh-101 cruise wings
  fillPoly(ctx, [
    rot(1.5, -1.2), rot(-3.0, -9.2), rot(-5.2, -8.8), rot(-2.2, -1.2),
  ], pal.wing);
  fillPoly(ctx, [
    rot(1.5, 1.2), rot(-3.0, 9.2), rot(-5.2, 8.8), rot(-2.2, 1.2),
  ], pal.bodyLo);

  // Rear tail fins
  fillPoly(ctx, [
    rot(-6.8, -1.0), rot(-9.8, -4.4), rot(-11.0, -4.0), rot(-9.2, -0.8),
  ], pal.accent);
  fillPoly(ctx, [
    rot(-6.8, 1.0), rot(-9.8, 4.4), rot(-11.0, 4.0), rot(-9.2, 0.8),
  ], pal.accent);

  // Faceted chined stealth fuselage
  fillPoly(ctx, [
    rot(10.8, 0),
    rot(6.2, -1.7),
    rot(-8.8, -1.6),
    rot(-10.6, -0.8),
    rot(-10.6, 0.8),
    rot(-8.8, 1.6),
    rot(6.2, 1.7),
  ], pal.bodyLo);

  // Upper highlight facet
  fillPoly(ctx, [
    rot(10.4, 0),
    rot(5.8, -1.1),
    rot(-8.4, -1.0),
    rot(-8.4, 0.2),
    rot(5.8, 0.2),
  ], pal.bodyHi);

  // Red/gold warhead band & nose tip
  fillPoly(ctx, [rot(7.4, -1.2), rot(5.4, -1.4), rot(5.4, 1.4), rot(7.4, 1.2)], pal.accent);
  const [nx, ny] = rot(9.6, 0);
  ctx.fillStyle = pal.nose;
  ctx.fillRect(Math.round(nx), Math.round(ny), 2, 1);

  // Recessed engine glow pixel at tail
  const [ex, ey] = rot(-10.2, 0);
  ctx.fillStyle = '#ff9933';
  ctx.fillRect(Math.round(ex), Math.round(ey), 2, 2);

  applyPixelOutline(ctx, size, size, '#0c101b');
  return c;
}

// Tower Bases (26x26 pixel art concrete revetments & sandbags)
function renderTowerBase(type) {
  const size = 26;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;

  // Ground shadow
  ctx.fillStyle = 'rgba(8, 14, 24, 0.5)';
  ctx.fillRect(4, 21, 19, 3);
  ctx.fillRect(6, 20, 17, 4);

  // Octagonal concrete foundation
  ctx.fillStyle = '#333f52';
  ctx.fillRect(5, 3, 16, 20);
  ctx.fillRect(3, 5, 20, 16);

  ctx.fillStyle = '#5a6b82';
  ctx.fillRect(6, 4, 14, 17);
  ctx.fillRect(4, 6, 18, 13);

  // Top-left Amiga bevel highlight
  ctx.fillStyle = '#8fa4bf';
  ctx.fillRect(6, 4, 14, 1);
  ctx.fillRect(4, 6, 1, 13);
  ctx.fillRect(5, 5, 1, 1);

  // Inner recessed dark pit
  ctx.fillStyle = '#202a3b';
  ctx.fillRect(7, 7, 12, 12);
  ctx.fillStyle = '#2f3d54';
  ctx.fillRect(8, 8, 10, 10);

  if (type === 'flak') {
    // Sandbag olive corners
    ctx.fillStyle = '#8a7a54';
    ctx.fillRect(4, 4, 4, 2);
    ctx.fillRect(18, 4, 4, 2);
    ctx.fillRect(4, 19, 4, 2);
    ctx.fillRect(18, 19, 4, 2);
    ctx.fillStyle = '#b8a574';
    ctx.fillRect(5, 4, 2, 1);
    ctx.fillRect(19, 4, 2, 1);
  } else if (type === 'nasams') {
    // Hazard yellow-black corner pads
    ctx.fillStyle = '#f4b426';
    ctx.fillRect(5, 5, 3, 2);
    ctx.fillRect(18, 5, 3, 2);
    ctx.fillRect(5, 19, 3, 2);
    ctx.fillRect(18, 19, 3, 2);
    // Olive comms box
    ctx.fillStyle = '#3b5e3c';
    ctx.fillRect(4, 10, 3, 6);
    ctx.fillStyle = '#5c8c58';
    ctx.fillRect(4, 10, 2, 2);
  } else if (type === 'radar') {
    // High-tech Finnish blue-white & green command accents
    ctx.fillStyle = '#0047ab';
    ctx.fillRect(6, 5, 14, 2);
    ctx.fillStyle = '#e8f4ff';
    ctx.fillRect(10, 5, 6, 2);
    // Status LEDs
    ctx.fillStyle = '#4ee47b';
    ctx.fillRect(5, 18, 2, 2);
    ctx.fillStyle = '#56e3ff';
    ctx.fillRect(19, 18, 2, 2);
  }

  applyPixelOutline(ctx, size, size, '#0b121f');
  return c;
}

// Rotating Tower Turret Sprite (26x26) at heading angle
function renderTowerTurret(type, angle) {
  const size = 26;
  const cx = size / 2;
  const cy = size / 2;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;

  const rot = (lx, ly) => {
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    return [cx + lx * ca - ly * sa, cy + lx * sa + ly * ca];
  };

  if (type === 'flak') {
    // Twin 23mm barrels
    fillPoly(ctx, [rot(2, -2.5), rot(10.5, -2.5), rot(10.5, -1.2), rot(2, -1.2)], '#b8c7d9');
    fillPoly(ctx, [rot(2, 1.2), rot(10.5, 1.2), rot(10.5, 2.5), rot(2, 2.5)], '#8d9fb5');
    // Armored turret housing
    fillPoly(ctx, [rot(4, -3.8), rot(-5, -4.4), rot(-6, 4.4), rot(4, 3.8)], '#4a6b48');
    fillPoly(ctx, [rot(3, -3.2), rot(-4, -3.6), rot(-4, 0), rot(3, 0)], '#6a9464');
    // Muzzle tips
    const [m1x, m1y] = rot(10.8, -1.8);
    const [m2x, m2y] = rot(10.8, 1.8);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(Math.round(m1x), Math.round(m1y), 1, 1);
    ctx.fillRect(Math.round(m2x), Math.round(m2y), 1, 1);
  } else if (type === 'nasams') {
    // 6-tube boxy NASAMS canister launcher
    fillPoly(ctx, [rot(6.5, -4.6), rot(-6.5, -4.6), rot(-6.5, 4.6), rot(6.5, 4.6)], '#486646');
    fillPoly(ctx, [rot(6.5, -4.6), rot(-6.5, -4.6), rot(-6.5, -0.5), rot(6.5, -0.5)], '#688f62');
    // White missile canister nose caps
    for (const wy of [-3.0, 0, 3.0]) {
      const [mx, my] = rot(6.2, wy);
      ctx.fillStyle = '#e8f4ff';
      ctx.fillRect(Math.round(mx) - 1, Math.round(my), 2, 1);
    }
    // Side stripe
    fillPoly(ctx, [rot(2, -4.6), rot(-1, -4.6), rot(-1, 4.6), rot(2, 4.6)], '#2a3d2b');
  } else if (type === 'radar') {
    // Curved parabolic radar reflector dish + feed horn
    fillPoly(ctx, [
      rot(-2, -6.5), rot(-4.5, -4.0), rot(-5.2, 0), rot(-4.5, 4.0), rot(-2, 6.5),
      rot(-0.5, 5.2), rot(-2.2, 0), rot(-0.5, -5.2),
    ], '#d8e9fa');
    fillPoly(ctx, [
      rot(-2, -6.5), rot(-4.5, -4.0), rot(-5.2, 0), rot(-2.2, 0), rot(-0.5, -5.2),
    ], '#f5fbff');
    // Feed arm + emitter
    fillPoly(ctx, [rot(-2, -0.8), rot(5.5, -0.8), rot(5.5, 0.8), rot(-2, 0.8)], '#4d6685');
    const [fx, fy] = rot(6.0, 0);
    ctx.fillStyle = '#56e3ff';
    ctx.fillRect(Math.round(fx) - 1, Math.round(fy) - 1, 2, 2);
  }

  applyPixelOutline(ctx, size, size, '#09101d');
  return c;
}

// Hand-crafted pixel-art Finnish Cities & Landmarks (44x34)
function renderCitySprite(landmark, damagedLevel = 0, nightLights = false) {
  const w = 44;
  const h = 34;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;

  const isRuined = damagedLevel >= 2;
  const isDamaged = damagedLevel === 1;

  // Base urban concrete / street footprint
  ctx.fillStyle = 'rgba(10, 16, 26, 0.45)';
  ctx.fillRect(4, 24, 36, 7);
  ctx.fillStyle = isRuined ? '#3b3c42' : '#566375';
  ctx.fillRect(5, 22, 34, 7);
  ctx.fillStyle = isRuined ? '#4c494d' : '#738296';
  ctx.fillRect(7, 23, 30, 5);

  const winColor = nightLights && !isRuined ? '#ffe078' : '#2a405e';

  if (landmark === 'helsinki') {
    // Harbor pier & buildings
    ctx.fillStyle = isRuined ? '#4a4346' : '#c9b393';
    ctx.fillRect(6, 17, 9, 8);
    ctx.fillStyle = isRuined ? '#523b3b' : '#b85c4b';
    ctx.fillRect(6, 15, 9, 2);

    ctx.fillStyle = isRuined ? '#47454d' : '#d6c3a3';
    ctx.fillRect(29, 16, 9, 9);
    ctx.fillStyle = isRuined ? '#3f4a45' : '#4a8575';
    ctx.fillRect(29, 14, 9, 2);

    // Iconic white Helsinki Cathedral (Tuomiokirkko) in the center!
    if (!isRuined) {
      // Steps
      ctx.fillStyle = '#adb9c9';
      ctx.fillRect(15, 21, 14, 4);
      // Neoclassical white facade
      ctx.fillStyle = '#eef5ff';
      ctx.fillRect(16, 13, 12, 9);
      ctx.fillStyle = '#c2d1e6';
      ctx.fillRect(25, 13, 3, 9);
      // Columns
      ctx.fillStyle = '#9aaec7';
      ctx.fillRect(18, 15, 1, 6);
      ctx.fillRect(21, 15, 1, 6);
      ctx.fillRect(24, 15, 1, 6);
      // Green copper central dome + side domes
      ctx.fillStyle = '#3da37d';
      ctx.fillRect(19, 7, 6, 6);
      ctx.fillRect(20, 5, 4, 2);
      ctx.fillRect(16, 10, 3, 3);
      ctx.fillRect(25, 10, 3, 3);
      ctx.fillStyle = '#73dbad';
      ctx.fillRect(20, 7, 2, 4);
      // Golden spire
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(21, 3, 2, 2);
    } else {
      ctx.fillStyle = '#6c727d';
      ctx.fillRect(16, 17, 12, 7);
      ctx.fillStyle = '#3c4047';
      ctx.fillRect(19, 14, 5, 4);
    }
  } else if (landmark === 'tampere') {
    // Red-brick Finlayson/Tampella mills & tall smokestacks
    ctx.fillStyle = isRuined ? '#544140' : '#a8473b';
    ctx.fillRect(7, 14, 14, 11);
    ctx.fillStyle = isRuined ? '#664a48' : '#c95c4d';
    ctx.fillRect(7, 14, 10, 9);
    // Sawtooth industrial roof
    ctx.fillStyle = '#404c5e';
    ctx.fillRect(7, 12, 14, 2);
    // Tall brick chimney
    if (!isRuined) {
      ctx.fillStyle = '#8f3930';
      ctx.fillRect(22, 5, 4, 19);
      ctx.fillStyle = '#c45b4d';
      ctx.fillRect(22, 5, 2, 19);
      ctx.fillStyle = '#d4dde8';
      ctx.fillRect(22, 4, 4, 1);
    }
    // Modern Näsinneula-inspired tower silhouette
    ctx.fillStyle = isRuined ? '#5e6673' : '#cfdbe8';
    ctx.fillRect(30, 8, 3, 17);
    if (!isRuined) {
      ctx.fillStyle = '#56e3ff';
      ctx.fillRect(28, 7, 7, 3);
      ctx.fillStyle = '#eef6ff';
      ctx.fillRect(31, 3, 1, 4);
    }
  } else if (landmark === 'kuopio') {
    // Forested Puijo hill
    ctx.fillStyle = '#255939';
    ctx.fillRect(8, 18, 28, 8);
    ctx.fillRect(12, 15, 20, 4);
    ctx.fillStyle = '#37784a';
    ctx.fillRect(14, 15, 14, 5);
    // Red Nordic cottages
    ctx.fillStyle = '#b84239';
    ctx.fillRect(8, 20, 6, 5);
    ctx.fillRect(30, 20, 6, 5);
    ctx.fillStyle = '#e8eef5';
    ctx.fillRect(8, 19, 6, 1);
    ctx.fillRect(30, 19, 6, 1);
    // Iconic slender white Puijo Tower
    if (!isRuined) {
      ctx.fillStyle = '#dce8f5';
      ctx.fillRect(20, 6, 4, 16);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(20, 6, 2, 16);
      // Revolving deck
      ctx.fillStyle = '#40608a';
      ctx.fillRect(17, 6, 10, 3);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(18, 7, 8, 1);
      // Antenna
      ctx.fillStyle = '#ff5964';
      ctx.fillRect(21, 2, 2, 4);
    }
  } else {
    // Oulu — northern harbor, tech center & waterfront market hall
    ctx.fillStyle = isRuined ? '#4b5059' : '#d1b98c';
    ctx.fillRect(7, 16, 11, 9);
    ctx.fillStyle = isRuined ? '#3b3e47' : '#a8443a';
    ctx.fillRect(6, 14, 13, 2);
    // White northern silos / modern glass tech building
    ctx.fillStyle = isRuined ? '#525963' : '#cfdced';
    ctx.fillRect(20, 10, 9, 15);
    ctx.fillStyle = isRuined ? '#404852' : '#5089c7';
    ctx.fillRect(21, 12, 7, 9);
    ctx.fillStyle = isRuined ? '#494e57' : '#b8c8db';
    ctx.fillRect(31, 14, 7, 11);
    ctx.fillStyle = '#56e3ff';
    if (!isRuined) ctx.fillRect(33, 10, 2, 4);
  }

  // Lit windows
  ctx.fillStyle = winColor;
  for (let x = 8; x <= 35; x += 4) {
    if (x >= 16 && x <= 26) continue;
    ctx.fillRect(x, 19, 2, 2);
  }

  // Damage scorch marks / glowing fires
  if (isDamaged || isRuined) {
    ctx.fillStyle = '#1b1d24';
    ctx.fillRect(12, 18, 5, 4);
    ctx.fillRect(26, 19, 6, 4);
    ctx.fillStyle = '#ff6b35';
    ctx.fillRect(14, 19, 2, 2);
    ctx.fillRect(28, 20, 2, 2);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(14, 18, 1, 1);
  }

  applyPixelOutline(ctx, w, h, '#0a101d');
  return c;
}

// Pirkkala QRA Airbase sprite (60x42)
function renderAirbaseSprite() {
  const w = 62;
  const h = 42;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;

  // Cleared gravel apron
  ctx.fillStyle = '#384654';
  ctx.fillRect(4, 6, 54, 30);
  ctx.fillStyle = '#4c5c6e';
  ctx.fillRect(5, 7, 52, 28);

  // Main tarmac runway (diagonal-ish horizontal strip)
  ctx.fillStyle = '#1e2530';
  ctx.fillRect(4, 17, 54, 12);
  ctx.fillStyle = '#2a3342';
  ctx.fillRect(4, 18, 54, 10);

  // White threshold piano keys
  ctx.fillStyle = '#e8f1fa';
  for (let y = 19; y <= 26; y += 2) {
    ctx.fillRect(6, y, 4, 1);
    ctx.fillRect(52, y, 4, 1);
  }
  // Center runway dashes
  for (let x = 14; x <= 46; x += 6) {
    ctx.fillRect(x, 22, 3, 1);
  }

  // Hardened Aircraft Shelters (top apron)
  for (const hx of [10, 24, 38]) {
    ctx.fillStyle = '#324d3b';
    ctx.fillRect(hx, 8, 10, 7);
    ctx.fillStyle = '#4c7356';
    ctx.fillRect(hx + 1, 9, 8, 4);
    ctx.fillStyle = '#151c24';
    ctx.fillRect(hx + 3, 13, 4, 2);
  }

  // ATC Control Tower (bottom left)
  ctx.fillStyle = '#9db0c7';
  ctx.fillRect(10, 29, 7, 8);
  ctx.fillStyle = '#56e3ff';
  ctx.fillRect(9, 29, 9, 3);
  ctx.fillStyle = '#e8f4ff';
  ctx.fillRect(10, 29, 4, 1);

  // Finnish roundel painted on apron
  ctx.fillStyle = '#eef5ff';
  ctx.fillRect(28, 30, 5, 5);
  ctx.fillStyle = '#0047ab';
  ctx.fillRect(29, 31, 3, 3);
  ctx.fillStyle = '#eef5ff';
  ctx.fillRect(30, 32, 1, 1);

  // Parked QRA standby Hornet silhouette on bottom-right pad
  ctx.fillStyle = '#8fa6bd';
  ctx.fillRect(42, 31, 7, 2);
  ctx.fillRect(44, 29, 2, 6);
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(47, 31, 1, 1);

  applyPixelOutline(ctx, w, h, '#09101d');
  return c;
}

// ============================================================================
// Crisp 5x7 Amiga Bitmap Pixel Font (100% deterministic, zero blur!)
// ============================================================================
const FONT_5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ':': ['00000', '00100', '00100', '00000', '00100', '00100', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '00100', '00100', '01000'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '?': ['01110', '10001', '00001', '00110', '00100', '00000', '00100'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  '[': ['01110', '01000', '01000', '01000', '01000', '01000', '01110'],
  ']': ['01110', '00010', '00010', '00010', '00010', '00010', '01110'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '>': ['10000', '01000', '00100', '00010', '00100', '01000', '10000'],
  '<': ['00001', '00010', '00100', '01000', '00100', '00010', '00001'],
  '\'': ['00100', '00100', '00000', '00000', '00000', '00000', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

export function measurePixelText(text, scale = 1) {
  if (!text) return 0;
  return (text.length * 6 - 1) * scale;
}

export function drawPixelText(ctx, text, x, y, {
  color = '#eef6ff',
  shadow = '#09101d',
  scale = 1,
  align = 'left',
  copperColors = null,
} = {}) {
  const str = String(text).toUpperCase();
  const totalW = measurePixelText(str, scale);
  let startX = Math.round(x);
  if (align === 'center') startX = Math.round(x - totalW / 2);
  else if (align === 'right') startX = Math.round(x - totalW);
  const startY = Math.round(y);

  for (let i = 0; i < str.length; i++) {
    const glyph = FONT_5X7[str[i]] || FONT_5X7[' '];
    const gx = startX + i * 6 * scale;
    for (let row = 0; row < 7; row++) {
      const line = glyph[row];
      for (let col = 0; col < 5; col++) {
        if (line[col] === '1') {
          if (shadow) {
            ctx.fillStyle = shadow;
            ctx.fillRect(gx + col * scale + scale, startY + row * scale + scale, scale, scale);
          }
          ctx.fillStyle = copperColors ? copperColors[row % copperColors.length] : color;
          ctx.fillRect(gx + col * scale, startY + row * scale, scale, scale);
        }
      }
    }
  }
}

export function angleToDirIndex(angle) {
  const norm = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return Math.round((norm / (Math.PI * 2)) * DIR_COUNT) % DIR_COUNT;
}

export function buildSpriteAtlas() {
  const hornetPlayer = { left: [], level: [], right: [] };
  const hornetWingman = { left: [], level: [], right: [] };
  const kh101 = { standard: [], dogleg: [], stealth: [], flare: [], heavy: [] };
  const turrets = { flak: [], nasams: [], radar: [] };

  for (let i = 0; i < DIR_COUNT; i++) {
    const angle = (i / DIR_COUNT) * Math.PI * 2;
    hornetPlayer.left.push(renderHornetFrame(angle, -1, false));
    hornetPlayer.level.push(renderHornetFrame(angle, 0, false));
    hornetPlayer.right.push(renderHornetFrame(angle, 1, false));

    hornetWingman.left.push(renderHornetFrame(angle, -1, true));
    hornetWingman.level.push(renderHornetFrame(angle, 0, true));
    hornetWingman.right.push(renderHornetFrame(angle, 1, true));

    for (const variant of Object.keys(kh101)) {
      kh101[variant].push(renderKh101Frame(angle, variant));
    }
    for (const t of Object.keys(turrets)) {
      turrets[t].push(renderTowerTurret(t, angle));
    }
  }

  const towerBases = {
    flak: renderTowerBase('flak'),
    nasams: renderTowerBase('nasams'),
    radar: renderTowerBase('radar'),
  };

  const cities = {};
  for (const lm of ['helsinki', 'tampere', 'kuopio', 'oulu']) {
    cities[lm] = {
      day: [0, 1, 2].map((d) => renderCitySprite(lm, d, false)),
      night: [0, 1, 2].map((d) => renderCitySprite(lm, d, true)),
    };
  }

  const airbase = renderAirbaseSprite();

  return {
    DIR_COUNT,
    hornetPlayer,
    hornetWingman,
    kh101,
    towerBases,
    turrets,
    cities,
    airbase,
  };
}
