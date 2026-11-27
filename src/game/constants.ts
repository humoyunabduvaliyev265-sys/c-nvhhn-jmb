import type { CharacterConfig, Difficulty, FighterId, Settings, StageConfig, StageId } from './types';

export const LOGICAL_WIDTH = 1280;
export const LOGICAL_HEIGHT = 720;
export const FIXED_TIMESTEP = 1 / 60;
export const MAX_DELTA_TIME = 0.05;
export const MAX_DPR = 2;

export const STAGE_LEFT = 74;
export const STAGE_RIGHT = 1726;
export const STAGE_WIDTH = 1800;
export const GROUND_Y = 598;
export const GRAVITY = 2350;
export const PUSHBOX_HALF_WIDTH = 34;
export const MAX_JUGGLE_HITS = 3;
export const ROUND_TIME_SECONDS = 99;
export const FINISH_TIME_SECONDS = 5;
export const THROW_TECH_WINDOW_FRAMES = 10;
export const MAX_METER = 100;
export const INPUT_BUFFER_FRAMES = 10;

export const CHARACTERS: Record<FighterId, CharacterConfig> = {
  ash_viper: {
    id: 'ash_viper',
    name: 'Ash Viper',
    title: 'Infernal Shinobi',
    element: 'Flame',
    maxHealth: 1000,
    walkSpeed: 315,
    jumpVelocity: -920,
    damageMultiplier: 1.0,
    specialCost: 25,
    scale: 1.0,
    playable: true,
    palette: {
      primary: '#b91c1c',
      secondary: '#1c1917',
      accent: '#f97316',
      skin: '#d6a47e',
      glow: '#fb923c',
      cloth: '#dc2626',
    },
    stats: { speed: 8, power: 7, defense: 6, special: 9 },
    specialNames: {
      special1: 'Flame Spear',
      special2: 'Ember Dive Kick',
      ultimate: 'Inferno Cyclone',
      finisher: 'Cinder Nova',
    },
  },
  frost_reaper: {
    id: 'frost_reaper',
    name: 'Frost Reaper',
    title: 'Glacial Ronin',
    element: 'Frost',
    maxHealth: 1040,
    walkSpeed: 285,
    jumpVelocity: -890,
    damageMultiplier: 1.02,
    specialCost: 25,
    scale: 1.02,
    playable: true,
    palette: {
      primary: '#0284c7',
      secondary: '#0f172a',
      accent: '#38bdf8',
      skin: '#cbd5e1',
      glow: '#7dd3fc',
      cloth: '#0369a1',
    },
    stats: { speed: 7, power: 7, defense: 8, special: 9 },
    specialNames: {
      special1: 'Ice Blast',
      special2: 'Glacier Slide',
      ultimate: 'Absolute Zero',
      finisher: 'Cryo Shatter',
    },
  },
  iron_titan: {
    id: 'iron_titan',
    name: 'Iron Titan',
    title: 'Forge Colossus',
    element: 'Steel',
    maxHealth: 1240,
    walkSpeed: 225,
    jumpVelocity: -820,
    damageMultiplier: 1.18,
    specialCost: 30,
    scale: 1.16,
    playable: true,
    palette: {
      primary: '#78716c',
      secondary: '#292524',
      accent: '#f59e0b',
      skin: '#8c7a6b',
      glow: '#fbbf24',
      cloth: '#92400e',
    },
    stats: { speed: 4, power: 10, defense: 10, special: 7 },
    specialNames: {
      special1: 'Ground Slam',
      special2: 'Titan Crush',
      ultimate: 'Tectonic Breaker',
      finisher: 'Meteor Annihilation',
    },
  },
  shadow_fang: {
    id: 'shadow_fang',
    name: 'Shadow Fang',
    title: 'Eclipse Assassin',
    element: 'Shadow',
    maxHealth: 940,
    walkSpeed: 360,
    jumpVelocity: -955,
    damageMultiplier: 0.96,
    specialCost: 25,
    scale: 0.98,
    playable: true,
    palette: {
      primary: '#6d28d9',
      secondary: '#09090b',
      accent: '#c084fc',
      skin: '#b8b2c4',
      glow: '#a855f7',
      cloth: '#5b21b6',
    },
    stats: { speed: 10, power: 7, defense: 5, special: 9 },
    stats_note: undefined,
    specialNames: {
      special1: 'Teleport Strike',
      special2: 'Shadow Blades',
      ultimate: 'Void Onslaught',
      finisher: 'Abyssal Eclipse',
    },
  } as CharacterConfig,
  dark_overlord: {
    id: 'dark_overlord',
    name: 'Dark Overlord',
    title: 'Ruler of the Pit',
    element: 'Obsidian',
    maxHealth: 1550,
    walkSpeed: 255,
    jumpVelocity: -860,
    damageMultiplier: 1.24,
    specialCost: 25,
    scale: 1.4,
    playable: false,
    palette: {
      primary: '#881337',
      secondary: '#110912',
      accent: '#fb7185',
      skin: '#6b5e68',
      glow: '#f43f5e',
      cloth: '#4c0519',
    },
    stats: { speed: 6, power: 10, defense: 10, special: 10 },
    specialNames: {
      special1: 'Dread Bolt',
      special2: 'Abyssal Tremor',
      ultimate: 'Crown Cataclysm',
      finisher: 'Sovereign Erasure',
    },
  },
};

export const PLAYABLE_FIGHTERS: FighterId[] = [
  'ash_viper',
  'frost_reaper',
  'iron_titan',
  'shadow_fang',
];

export const ARCADE_LADDER: FighterId[] = [
  'ash_viper',
  'frost_reaper',
  'shadow_fang',
  'iron_titan',
  'dark_overlord',
];

export const STAGES: Record<StageId, StageConfig> = {
  temple: {
    id: 'temple',
    name: 'Ruined Blood Temple',
    subtitle: 'Crimson Sanctuary of Fallen Warriors',
    skyTop: '#160409',
    skyBottom: '#6a121b',
    fogColor: 'rgba(185, 36, 42, 0.16)',
    floorColor: '#221719',
    accentColor: '#f97316',
  },
  fortress: {
    id: 'fortress',
    name: 'Frozen Mountain Fortress',
    subtitle: 'Glacial Bastion Above the Abyss',
    skyTop: '#061121',
    skyBottom: '#1c4268',
    fogColor: 'rgba(148, 210, 255, 0.14)',
    floorColor: '#192634',
    accentColor: '#38bdf8',
  },
  cavern: {
    id: 'cavern',
    name: 'Shadow-Realm Cavern',
    subtitle: 'Emerald Mist & Smoldering Pillars',
    skyTop: '#040b09',
    skyBottom: '#0f2d24',
    fogColor: 'rgba(42, 200, 130, 0.14)',
    floorColor: '#131d19',
    accentColor: '#10b981',
  },
};

export const DIFFICULTY_TUNING: Record<
  Difficulty,
  {
    reactionFrames: number;
    blockChance: number;
    comboChance: number;
    aggression: number;
    antiAirChance: number;
    specialChance: number;
    throwTechChance: number;
  }
> = {
  easy: {
    reactionFrames: 24,
    blockChance: 0.22,
    comboChance: 0.25,
    aggression: 0.42,
    antiAirChance: 0.18,
    specialChance: 0.22,
    throwTechChance: 0.08,
  },
  normal: {
    reactionFrames: 14,
    blockChance: 0.48,
    comboChance: 0.58,
    aggression: 0.65,
    antiAirChance: 0.45,
    specialChance: 0.48,
    throwTechChance: 0.28,
  },
  hard: {
    reactionFrames: 8,
    blockChance: 0.72,
    comboChance: 0.84,
    aggression: 0.82,
    antiAirChance: 0.72,
    specialChance: 0.68,
    throwTechChance: 0.52,
  },
};

export const DEFAULT_SETTINGS: Settings = {
  muted: false,
  musicVolume: 0.45,
  sfxVolume: 0.75,
  buttonSize: 1.0,
  buttonOpacity: 0.68,
  swapTouchSides: false,
  showTouchControls: 'auto',
  debugHitboxes: false,
};
