// TAIVAS SHIELD — Game Configuration, Amiga Palette & Campaign Balance

export const WIDTH = 640;
export const HEIGHT = 480;
export const HUD_TOP = 20;
export const HUD_BOTTOM = 42;
export const PLAY_Y_MIN = HUD_TOP;
export const PLAY_Y_MAX = HEIGHT - HUD_BOTTOM; // 438
export const EAST_BORDER_X = 588;

export const DIFFICULTY = {
  cadet: {
    label: 'CADET',
    startCredits: 270,
    speedMult: 0.92,
    hpMult: 1.0,
    spawnGapMult: 1.12,
    scoreMult: 1.0,
    creditRewardMult: 1.1,
    cityMaxHp: 4,
  },
  ace: {
    label: 'ACE',
    startCredits: 210,
    speedMult: 1.12,
    hpMult: 1.0,
    spawnGapMult: 0.88,
    scoreMult: 1.5,
    creditRewardMult: 1.0,
    cityMaxHp: 3,
  },
};

export const TOWER_SPECS = {
  flak: {
    id: 'flak',
    name: 'MARKS-23 AA',
    shortName: 'AA-23',
    cost: 70,
    range: 52,
    fireRate: 0.36, // seconds between twin bursts
    damage: 0.88,
    projectileSpeed: 280,
    projectileType: 'flak',
    maxLevel: 3,
    upgradeCosts: [65, 110],
    color: '#ffd166',
    desc: 'Tight-range rapid twin autocannon. Close-in city guard.',
  },
  nasams: {
    id: 'nasams',
    name: 'ITO-05 NASAMS',
    shortName: 'NASAMS',
    cost: 100,
    range: 74,
    fireRate: 1.95,
    damage: 1.95,
    projectileSpeed: 195,
    projectileType: 'sam',
    maxLevel: 3,
    upgradeCosts: [90, 145],
    color: '#56e3ff',
    desc: 'Compact-range homing SAM battery. Protect it from resilient Kh-101s.',
  },
  radar: {
    id: 'radar',
    name: 'KEVA RADAR SAM',
    shortName: 'KEVA',
    cost: 160,
    range: 96,
    fireRate: 2.55,
    damage: 2.75,
    projectileSpeed: 225,
    projectileType: 'longsam',
    maxLevel: 3,
    upgradeCosts: [130, 195],
    color: '#6df59b',
    radarBoost: true, // reveals stealth Kh-101 & speeds F/A-18 Sidewinder lock
    desc: 'Medium-range SAM + radar dome. Reveals stealth missiles & boosts F/A-18 lock.',
  },
};

export const MISSILE_TYPES = {
  standard: {
    id: 'standard',
    label: 'KH-101',
    hp: 3.6,
    speed: 42,
    score: 130,
    credits: 18,
    stealth: false,
    flares: 0,
    dogleg: false,
    heavy: false,
  },
  dogleg: {
    id: 'dogleg',
    label: 'KH-101 DOGLEG',
    hp: 4.0,
    speed: 45,
    score: 160,
    credits: 22,
    stealth: false,
    flares: 0,
    dogleg: true,
    heavy: false,
  },
  stealth: {
    id: 'stealth',
    label: 'KH-101 STEALTH',
    hp: 3.3,
    speed: 49,
    score: 190,
    credits: 25,
    stealth: true, // towers need 72% range unless inside a KEVA radar bubble
    flares: 0,
    dogleg: false,
    heavy: false,
  },
  flare: {
    id: 'flare',
    label: 'KH-101 ECM',
    hp: 4.5,
    speed: 44,
    score: 220,
    credits: 28,
    stealth: false,
    flares: 1, // spoofs 1 homing SAM shot with magnesium decoy flares
    dogleg: true,
    heavy: false,
  },
  heavy: {
    id: 'heavy',
    label: 'KH-101 COMMAND',
    hp: 7.5,
    speed: 35,
    score: 380,
    credits: 48,
    stealth: false,
    flares: 1,
    dogleg: false,
    heavy: true,
  },
};

// Defended Finnish Cities & Pirkkala Airbase on the 640x480 4:3 tactical map
// West = Left, East = Right, North = Top, South (Gulf of Finland) = Bottom
export const CITIES = [
  {
    id: 'oulu',
    name: 'OULU',
    x: 206,
    y: 86,
    landmark: 'oulu',
    region: 'NORTH',
  },
  {
    id: 'kuopio',
    name: 'KUOPIO',
    x: 358,
    y: 186,
    landmark: 'kuopio',
    region: 'LAKELAND',
  },
  {
    id: 'tampere',
    name: 'TAMPERE',
    x: 192,
    y: 274,
    landmark: 'tampere',
    region: 'WEST',
  },
  {
    id: 'helsinki',
    name: 'HELSINKI',
    x: 258,
    y: 388,
    landmark: 'helsinki',
    region: 'SOUTH COAST',
  },
];

export const AIRBASE = {
  id: 'pirkkala',
  name: 'PIRKKALA AB',
  x: 112,
  y: 304,
  radius: 48,
};

export const PICKUP_TYPES = [
  {
    id: 'lavrov',
    mapLabel: 'APOLOGY',
    bannerTitle: 'RECEIVE APOLOGY FROM LAVROV!',
    color: '#ffd166',
    accent: '#56e3ff',
  },
  {
    id: 'sms',
    mapLabel: '112 SMS',
    bannerTitle: 'SUPPRESS EMERGENCY WARNING SMS!',
    color: '#4ee47b',
    accent: '#ffd166',
  },
];

export const THEMES = [
  {
    id: 'day',
    name: 'NORDIC DAYLIGHT',
    waterDeep: '#103568',
    waterMid: '#184b8c',
    waterShallow: '#286ab5',
    waterShimmer: '#5da4e8',
    landBase: '#2d633d',
    landMid: '#377647',
    landLight: '#498b55',
    landRidge: '#6a7c6e',
    treeDark: '#1b3d29',
    treeMid: '#245234',
    treeTop: '#357345',
    borderGlow: '#ff6670',
    skyTint: null,
    aurora: false,
    snow: false,
    cityLights: false,
  },
  {
    id: 'dusk',
    name: 'KARELIA DUSK',
    waterDeep: '#17234d',
    waterMid: '#29356e',
    waterShallow: '#484a85',
    waterShimmer: '#e0895c',
    landBase: '#2d4739',
    landMid: '#3c5942',
    landLight: '#5c6b49',
    landRidge: '#7c6b64',
    treeDark: '#182b26',
    treeMid: '#243e31',
    treeTop: '#45593c',
    borderGlow: '#ff7066',
    skyTint: 'rgba(255, 130, 62, 0.08)',
    aurora: false,
    snow: false,
    cityLights: true,
  },
  {
    id: 'aurora',
    name: 'ARCTIC AURORA',
    waterDeep: '#091630',
    waterMid: '#11254d',
    waterShallow: '#1b3a6b',
    waterShimmer: '#48d9b8',
    landBase: '#18332f',
    landMid: '#1f423a',
    landLight: '#2a5649',
    landRidge: '#425963',
    treeDark: '#0e2120',
    treeMid: '#15312c',
    treeTop: '#214a40',
    borderGlow: '#ff5268',
    skyTint: 'rgba(18, 42, 82, 0.14)',
    aurora: true,
    snow: false,
    cityLights: true,
  },
  {
    id: 'winter',
    name: 'WINTER DAWN',
    waterDeep: '#122c52',
    waterMid: '#1d4473',
    waterShallow: '#386a9c',
    waterShimmer: '#a8dcff',
    landBase: '#6f8799',
    landMid: '#8aa2b3',
    landLight: '#b8ccd9',
    landRidge: '#d7e5f0',
    treeDark: '#1f3b3b',
    treeMid: '#2f5452',
    treeTop: '#8db3ba',
    borderGlow: '#ff6470',
    skyTint: 'rgba(255, 200, 150, 0.06)',
    aurora: false,
    snow: true,
    cityLights: true,
  },
];

// 8 handcrafted campaign waves, followed by scalable Endless Alert waves
export const CAMPAIGN_WAVES = [
  {
    wave: 1,
    title: 'EASTERN PROBE',
    themeIndex: 0,
    brief: 'Small Kh-101 pairs crossing Karelia. Set border towers and intercept leakers with your F/A-18!',
    bonusCredits: 95,
    groups: [
      { delay: 1.5, type: 'standard', count: 2, interval: 2.8, lane: 'center' },
      { delay: 10.0, type: 'standard', count: 3, interval: 2.5, lane: 'south' },
      { delay: 20.5, type: 'standard', count: 3, interval: 2.4, lane: 'north' },
    ],
  },
  {
    wave: 2,
    title: 'LAKE CORRIDOR',
    themeIndex: 0,
    brief: 'Dogleg Kh-101s detected! They curve mid-flight to flank tower ranges.',
    bonusCredits: 115,
    groups: [
      { delay: 1.5, type: 'standard', count: 3, interval: 2.3, lane: 'center' },
      { delay: 9.5, type: 'dogleg', count: 3, interval: 2.5, lane: 'south' },
      { delay: 19.0, type: 'standard', count: 3, interval: 2.0, lane: 'north' },
      { delay: 26.5, type: 'dogleg', count: 3, interval: 2.3, lane: 'random' },
    ],
  },
  {
    wave: 3,
    title: 'KARELIA DUSK',
    themeIndex: 1,
    brief: 'Low-altitude STEALTH Kh-101s inbound! KEVA Radar towers reveal them early — or chase them in your Hornet.',
    bonusCredits: 135,
    groups: [
      { delay: 1.5, type: 'standard', count: 3, interval: 2.1, lane: 'south' },
      { delay: 9.0, type: 'stealth', count: 3, interval: 2.4, lane: 'center' },
      { delay: 18.0, type: 'dogleg', count: 4, interval: 2.0, lane: 'north' },
      { delay: 27.5, type: 'stealth', count: 3, interval: 2.1, lane: 'south' },
      { delay: 34.0, type: 'standard', count: 2, interval: 1.8, lane: 'center' },
    ],
  },
  {
    wave: 4,
    title: 'PINCER SALVO',
    themeIndex: 1,
    brief: 'Simultaneous north and south corridors! Use Afterburner [Q] to sprint between sectors.',
    bonusCredits: 155,
    groups: [
      { delay: 1.5, type: 'dogleg', count: 3, interval: 2.0, lane: 'north' },
      { delay: 2.5, type: 'standard', count: 3, interval: 2.1, lane: 'south' },
      { delay: 12.0, type: 'stealth', count: 4, interval: 2.0, lane: 'center' },
      { delay: 22.0, type: 'dogleg', count: 4, interval: 1.8, lane: 'south' },
      { delay: 23.0, type: 'stealth', count: 4, interval: 2.0, lane: 'north' },
    ],
  },
  {
    wave: 5,
    title: 'NORTHERN LIGHTS',
    themeIndex: 2,
    brief: 'Aurora alert! ECM Flare missiles and an armored Command Kh-101 entering from East.',
    bonusCredits: 180,
    groups: [
      { delay: 1.5, type: 'standard', count: 4, interval: 1.8, lane: 'center' },
      { delay: 10.5, type: 'flare', count: 3, interval: 2.4, lane: 'south' },
      { delay: 19.5, type: 'stealth', count: 4, interval: 1.9, lane: 'north' },
      { delay: 28.0, type: 'heavy', count: 1, interval: 1.0, lane: 'center' },
      { delay: 28.6, type: 'standard', count: 3, interval: 1.4, lane: 'center' },
      { delay: 36.0, type: 'flare', count: 3, interval: 2.0, lane: 'random' },
    ],
  },
  {
    wave: 6,
    title: 'MIDNIGHT BARRAGE',
    themeIndex: 2,
    brief: 'Heavy night wave under the Aurora. Keep Pirkkala Airbase in mind for instant Sidewinder reloads!',
    bonusCredits: 205,
    groups: [
      { delay: 1.5, type: 'stealth', count: 4, interval: 1.7, lane: 'south' },
      { delay: 3.0, type: 'dogleg', count: 4, interval: 1.8, lane: 'north' },
      { delay: 13.5, type: 'flare', count: 4, interval: 2.0, lane: 'center' },
      { delay: 23.0, type: 'heavy', count: 1, interval: 1.0, lane: 'south' },
      { delay: 24.0, type: 'stealth', count: 4, interval: 1.7, lane: 'north' },
      { delay: 33.5, type: 'heavy', count: 1, interval: 1.0, lane: 'north' },
      { delay: 34.5, type: 'dogleg', count: 4, interval: 1.6, lane: 'center' },
    ],
  },
  {
    wave: 7,
    title: 'WINTER DAWN',
    themeIndex: 3,
    brief: 'First frost over Lakeland. Multi-corridor saturation strike — scramble your Wingman [R] when ready!',
    bonusCredits: 230,
    groups: [
      { delay: 1.5, type: 'dogleg', count: 5, interval: 1.6, lane: 'center' },
      { delay: 3.2, type: 'stealth', count: 4, interval: 1.8, lane: 'south' },
      { delay: 12.5, type: 'flare', count: 5, interval: 1.8, lane: 'north' },
      { delay: 22.0, type: 'heavy', count: 2, interval: 3.2, lane: 'center' },
      { delay: 24.5, type: 'standard', count: 5, interval: 1.4, lane: 'south' },
      { delay: 34.0, type: 'stealth', count: 4, interval: 1.6, lane: 'north' },
      { delay: 36.0, type: 'flare', count: 3, interval: 1.8, lane: 'south' },
    ],
  },
  {
    wave: 8,
    title: 'OPERATION TAIVAS FINALE',
    themeIndex: 3,
    brief: 'Final massed Kh-101 assault! Hold Finland\'s skies against the 3-missile Command V-Salvo!',
    bonusCredits: 260,
    groups: [
      { delay: 1.5, type: 'stealth', count: 5, interval: 1.5, lane: 'north' },
      { delay: 2.5, type: 'dogleg', count: 5, interval: 1.5, lane: 'south' },
      { delay: 12.0, type: 'flare', count: 5, interval: 1.7, lane: 'center' },
      { delay: 21.5, type: 'heavy', count: 1, interval: 1.0, lane: 'north' },
      { delay: 22.5, type: 'heavy', count: 1, interval: 1.0, lane: 'south' },
      { delay: 23.5, type: 'stealth', count: 5, interval: 1.5, lane: 'center' },
      { delay: 34.0, type: 'heavy', count: 3, interval: 1.8, lane: 'center' },
      { delay: 36.0, type: 'flare', count: 5, interval: 1.5, lane: 'random' },
    ],
  },
];

export function getWaveDefinition(waveNum) {
  if (waveNum <= CAMPAIGN_WAVES.length) {
    return CAMPAIGN_WAVES[waveNum - 1];
  }
  // Endless Alert generator (Wave 9+)
  const extra = waveNum - CAMPAIGN_WAVES.length;
  const themeIndex = (waveNum - 1) % THEMES.length;
  const totalGroups = 6 + Math.min(4, Math.floor(extra / 2));
  const pool = ['standard', 'dogleg', 'stealth', 'flare'];
  const lanes = ['north', 'center', 'south', 'random'];
  const groups = [];
  let t = 1.5;
  for (let i = 0; i < totalGroups; i++) {
    const isHeavy = i === totalGroups - 2 || (extra >= 2 && i === 2);
    groups.push({
      delay: t,
      type: isHeavy ? 'heavy' : pool[(waveNum + i) % pool.length],
      count: isHeavy ? Math.min(4, 1 + Math.floor(extra / 2)) : 4 + Math.min(4, Math.floor(extra / 2)),
      interval: Math.max(1.05, 1.65 - extra * 0.06),
      lane: lanes[(waveNum + i) % lanes.length],
    });
    t += isHeavy ? 5.5 : 6.2;
  }
  return {
    wave: waveNum,
    title: `ENDLESS ALERT ${waveNum}`,
    themeIndex,
    brief: `Escalating eastern Kh-101 barrage — Wave ${waveNum}!`,
    bonusCredits: 240 + extra * 25,
    groups,
  };
}

export const DEFAULT_HIGH_SCORES = [
  { name: 'FIN', score: 18500, wave: 8 },
  { name: 'HN1', score: 13200, wave: 7 },
  { name: 'SIS', score: 9400, wave: 5 },
  { name: 'ACE', score: 5800, wave: 4 },
  { name: 'KAR', score: 2900, wave: 2 },
];
