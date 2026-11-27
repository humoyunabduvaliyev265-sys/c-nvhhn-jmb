export type FighterId =
  | 'ash_viper'
  | 'frost_reaper'
  | 'iron_titan'
  | 'shadow_fang'
  | 'dark_overlord';

export type StageId = 'temple' | 'fortress' | 'cavern';

export type GameMode = 'arcade' | 'versus' | 'training';

export type Difficulty = 'easy' | 'normal' | 'hard';

export type GameScreen =
  | 'menu'
  | 'select'
  | 'fight'
  | 'pause'
  | 'result';

export type RoundPhase =
  | 'intro'
  | 'fight'
  | 'ko'
  | 'finish'
  | 'victory'
  | 'roundEnd';

export type FighterState =
  | 'idle'
  | 'walkFwd'
  | 'walkBack'
  | 'crouch'
  | 'jump'
  | 'blockStand'
  | 'blockCrouch'
  | 'attack'
  | 'hitHigh'
  | 'hitLow'
  | 'juggle'
  | 'knockdown'
  | 'getup'
  | 'dizzy'
  | 'frozen'
  | 'victory'
  | 'defeat'
  | 'throwTech';

export type MoveId =
  | 'lightPunch'
  | 'heavyPunch'
  | 'uppercut'
  | 'lightKick'
  | 'heavyKick'
  | 'lowSweep'
  | 'throwAttempt'
  | 'airKick'
  | 'special1'
  | 'special2'
  | 'enhancedSpecial1'
  | 'ultimate'
  | 'finisher';

export type HitLevel = 'high' | 'mid' | 'low' | 'unblockable';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MoveData {
  id: MoveId;
  name: string;
  notation: string;
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  chipDamage: number;
  hitstun: number;
  blockstun: number;
  knockbackX: number;
  knockbackY: number;
  hitLevel: HitLevel;
  hitbox: Rect;
  cancelInto: MoveId[];
  meterGain: number;
  meterCost: number;
  isArmor?: boolean;
  isLauncher?: boolean;
  isSweep?: boolean;
  isProjectile?: boolean;
  isPull?: boolean;
  isFreeze?: boolean;
  isSlide?: boolean;
  isTeleport?: boolean;
  isGrab?: boolean;
  isDiveKick?: boolean;
  isSlam?: boolean;
  isFinisher?: boolean;
  isUltimate?: boolean;
  lungeSpeed?: number;
}

export interface CharacterConfig {
  id: FighterId;
  name: string;
  title: string;
  element: string;
  maxHealth: number;
  walkSpeed: number;
  jumpVelocity: number;
  damageMultiplier: number;
  specialCost: number;
  scale: number;
  playable: boolean;
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    skin: string;
    glow: string;
    cloth: string;
  };
  stats: {
    speed: number;
    power: number;
    defense: number;
    special: number;
  };
  specialNames: {
    special1: string;
    special2: string;
    ultimate: string;
    finisher: string;
  };
}

export interface StageConfig {
  id: StageId;
  name: string;
  subtitle: string;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  floorColor: string;
  accentColor: string;
}

export interface InputSnapshot {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  lp: boolean;
  hp: boolean;
  lk: boolean;
  hk: boolean;
  block: boolean;
  special: boolean;
}

export type InputAction = 'lp' | 'hp' | 'lk' | 'hk' | 'block' | 'special' | 'up' | 'down';

export interface Settings {
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
  buttonSize: number;
  buttonOpacity: number;
  swapTouchSides: boolean;
  showTouchControls: 'auto' | 'always' | 'off';
  debugHitboxes: boolean;
}

export interface FighterStats {
  damageDealt: number;
  longestCombo: number;
  perfectBlocks: number;
  specialsUsed: number;
}

export interface BestRecords {
  arcadeWins: number;
  highestCombo: number;
  flawlessRounds: number;
  fastestWinSeconds: number | null;
}

export interface MatchResult {
  winnerIndex: 0 | 1 | -1;
  winnerName: string;
  loserName: string;
  flawless: boolean;
  p1Stats: FighterStats;
  p2Stats: FighterStats;
  durationSeconds: number;
  mode: GameMode;
  arcadeCleared: boolean;
}
