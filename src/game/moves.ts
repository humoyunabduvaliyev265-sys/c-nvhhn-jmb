import { CHARACTERS } from './constants';
import type { FighterId, MoveData, MoveId } from './types';

export const BASE_MOVES: Record<MoveId, MoveData> = {
  lightPunch: {
    id: 'lightPunch',
    name: 'Light Punch',
    notation: 'LP',
    startup: 5,
    active: 4,
    recovery: 9,
    damage: 42,
    chipDamage: 6,
    hitstun: 14,
    blockstun: 10,
    knockbackX: 140,
    knockbackY: 0,
    hitLevel: 'high',
    hitbox: { x: 26, y: -136, w: 68, h: 32 },
    cancelInto: ['heavyPunch', 'lightKick', 'uppercut', 'special1', 'special2', 'ultimate'],
    meterGain: 7,
    meterCost: 0,
    lungeSpeed: 90,
  },
  heavyPunch: {
    id: 'heavyPunch',
    name: 'Heavy Punch',
    notation: 'HP',
    startup: 10,
    active: 5,
    recovery: 16,
    damage: 86,
    chipDamage: 14,
    hitstun: 20,
    blockstun: 14,
    knockbackX: 250,
    knockbackY: 0,
    hitLevel: 'mid',
    hitbox: { x: 28, y: -140, w: 80, h: 42 },
    cancelInto: ['uppercut', 'heavyKick', 'lowSweep', 'special1', 'special2', 'ultimate'],
    meterGain: 12,
    meterCost: 0,
    lungeSpeed: 130,
  },
  uppercut: {
    id: 'uppercut',
    name: 'Rising Uppercut',
    notation: 'Down + HP',
    startup: 9,
    active: 6,
    recovery: 22,
    damage: 118,
    chipDamage: 20,
    hitstun: 34,
    blockstun: 16,
    knockbackX: 160,
    knockbackY: -690,
    hitLevel: 'high',
    hitbox: { x: 20, y: -195, w: 72, h: 120 },
    cancelInto: ['special1', 'ultimate'],
    meterGain: 15,
    meterCost: 0,
    isLauncher: true,
    lungeSpeed: 80,
  },
  lightKick: {
    id: 'lightKick',
    name: 'Light Kick',
    notation: 'LK',
    startup: 6,
    active: 4,
    recovery: 11,
    damage: 48,
    chipDamage: 7,
    hitstun: 15,
    blockstun: 11,
    knockbackX: 165,
    knockbackY: 0,
    hitLevel: 'mid',
    hitbox: { x: 28, y: -96, w: 74, h: 36 },
    cancelInto: ['heavyKick', 'heavyPunch', 'lowSweep', 'special1', 'special2', 'ultimate'],
    meterGain: 8,
    meterCost: 0,
    lungeSpeed: 105,
  },
  heavyKick: {
    id: 'heavyKick',
    name: 'Heavy Kick',
    notation: 'HK',
    startup: 11,
    active: 6,
    recovery: 18,
    damage: 98,
    chipDamage: 16,
    hitstun: 22,
    blockstun: 15,
    knockbackX: 320,
    knockbackY: -120,
    hitLevel: 'high',
    hitbox: { x: 28, y: -126, w: 92, h: 44 },
    cancelInto: ['special1', 'special2', 'ultimate'],
    meterGain: 14,
    meterCost: 0,
    lungeSpeed: 140,
  },
  lowSweep: {
    id: 'lowSweep',
    name: 'Low Sweep',
    notation: 'Down + LK/HK',
    startup: 9,
    active: 6,
    recovery: 20,
    damage: 78,
    chipDamage: 12,
    hitstun: 28,
    blockstun: 14,
    knockbackX: 170,
    knockbackY: -220,
    hitLevel: 'low',
    hitbox: { x: 24, y: -44, w: 96, h: 42 },
    cancelInto: ['special2', 'ultimate'],
    meterGain: 11,
    meterCost: 0,
    isSweep: true,
    lungeSpeed: 110,
  },
  throwAttempt: {
    id: 'throwAttempt',
    name: 'Shadow Throw',
    notation: 'LP + LK (Close)',
    startup: 6,
    active: 4,
    recovery: 20,
    damage: 110,
    chipDamage: 0,
    hitstun: 34,
    blockstun: 0,
    knockbackX: 380,
    knockbackY: -320,
    hitLevel: 'unblockable',
    hitbox: { x: 12, y: -146, w: 72, h: 110 },
    cancelInto: [],
    meterGain: 14,
    meterCost: 0,
    isGrab: true,
  },
  airKick: {
    id: 'airKick',
    name: 'Jump Kick',
    notation: 'Air + K/P',
    startup: 6,
    active: 14,
    recovery: 8,
    damage: 74,
    chipDamage: 12,
    hitstun: 18,
    blockstun: 12,
    knockbackX: 210,
    knockbackY: 0,
    hitLevel: 'mid',
    hitbox: { x: 18, y: -102, w: 78, h: 54 },
    cancelInto: [],
    meterGain: 10,
    meterCost: 0,
  },
  special1: {
    id: 'special1',
    name: 'Primary Special',
    notation: 'Special',
    startup: 12,
    active: 6,
    recovery: 20,
    damage: 96,
    chipDamage: 18,
    hitstun: 26,
    blockstun: 15,
    knockbackX: 220,
    knockbackY: 0,
    hitLevel: 'mid',
    hitbox: { x: 30, y: -130, w: 92, h: 52 },
    cancelInto: [],
    meterGain: 10,
    meterCost: 25,
    isProjectile: true,
  },
  special2: {
    id: 'special2',
    name: 'Secondary Special',
    notation: 'Down/Fwd + Special',
    startup: 11,
    active: 12,
    recovery: 18,
    damage: 104,
    chipDamage: 18,
    hitstun: 26,
    blockstun: 15,
    knockbackX: 280,
    knockbackY: -220,
    hitLevel: 'mid',
    hitbox: { x: 24, y: -120, w: 88, h: 74 },
    cancelInto: [],
    meterGain: 12,
    meterCost: 25,
  },
  enhancedSpecial1: {
    id: 'enhancedSpecial1',
    name: 'Enhanced Special',
    notation: 'Special + Block (50% Meter)',
    startup: 10,
    active: 8,
    recovery: 16,
    damage: 156,
    chipDamage: 32,
    hitstun: 34,
    blockstun: 18,
    knockbackX: 340,
    knockbackY: -360,
    hitLevel: 'mid',
    hitbox: { x: 28, y: -144, w: 110, h: 72 },
    cancelInto: [],
    meterGain: 0,
    meterCost: 50,
    isArmor: true,
  },
  ultimate: {
    id: 'ultimate',
    name: 'Realm Ultimate',
    notation: 'HP + Special (Full Meter)',
    startup: 14,
    active: 12,
    recovery: 24,
    damage: 250,
    chipDamage: 48,
    hitstun: 46,
    blockstun: 24,
    knockbackX: 460,
    knockbackY: -480,
    hitLevel: 'mid',
    hitbox: { x: 20, y: -175, w: 150, h: 160 },
    cancelInto: [],
    meterGain: 0,
    meterCost: 100,
    isArmor: true,
    isUltimate: true,
    lungeSpeed: 280,
  },
  finisher: {
    id: 'finisher',
    name: 'Realm Finisher',
    notation: 'Special + LP (During FINISH HIM!)',
    startup: 16,
    active: 16,
    recovery: 32,
    damage: 999,
    chipDamage: 0,
    hitstun: 90,
    blockstun: 0,
    knockbackX: 120,
    knockbackY: -200,
    hitLevel: 'unblockable',
    hitbox: { x: 10, y: -180, w: 220, h: 180 },
    cancelInto: [],
    meterGain: 0,
    meterCost: 0,
    isFinisher: true,
  },
};

export function getCharacterMoveData(fighterId: FighterId, moveId: MoveId): MoveData {
  const base = { ...BASE_MOVES[moveId], hitbox: { ...BASE_MOVES[moveId].hitbox } };
  const char = CHARACTERS[fighterId];
  base.damage = Math.round(base.damage * char.damageMultiplier);

  if (moveId === 'special1') {
    base.name = char.specialNames.special1;
    base.meterCost = char.specialCost;
    if (fighterId === 'ash_viper') {
      base.isProjectile = true;
      base.isPull = true;
      base.damage = 92;
      base.knockbackX = -320;
    } else if (fighterId === 'frost_reaper') {
      base.isProjectile = true;
      base.isFreeze = true;
      base.damage = 84;
    } else if (fighterId === 'iron_titan') {
      base.isProjectile = false;
      base.isSlam = true;
      base.isArmor = true;
      base.startup = 15;
      base.active = 10;
      base.damage = 136;
      base.hitLevel = 'low';
      base.knockbackY = -340;
      base.hitbox = { x: 10, y: -68, w: 185, h: 68 };
    } else if (fighterId === 'shadow_fang') {
      base.isProjectile = false;
      base.isTeleport = true;
      base.startup = 13;
      base.active = 6;
      base.damage = 102;
      base.hitbox = { x: -25, y: -140, w: 115, h: 90 };
    } else if (fighterId === 'dark_overlord') {
      base.isProjectile = true;
      base.damage = 128;
    }
  } else if (moveId === 'special2') {
    base.name = char.specialNames.special2;
    base.meterCost = char.specialCost;
    if (fighterId === 'ash_viper') {
      base.isDiveKick = true;
      base.damage = 108;
      base.lungeSpeed = 480;
    } else if (fighterId === 'frost_reaper') {
      base.isSlide = true;
      base.hitLevel = 'low';
      base.isSweep = true;
      base.lungeSpeed = 520;
      base.hitbox = { x: 18, y: -48, w: 105, h: 46 };
    } else if (fighterId === 'iron_titan') {
      base.isGrab = true;
      base.isArmor = true;
      base.hitLevel = 'unblockable';
      base.damage = 148;
      base.hitbox = { x: 14, y: -155, w: 92, h: 120 };
    } else if (fighterId === 'shadow_fang') {
      base.isProjectile = true;
      base.damage = 96;
      base.startup = 9;
    } else if (fighterId === 'dark_overlord') {
      base.isSlam = true;
      base.isArmor = true;
      base.hitLevel = 'low';
      base.damage = 152;
      base.hitbox = { x: 10, y: -76, w: 220, h: 76 };
    }
  } else if (moveId === 'heavyPunch' && (fighterId === 'iron_titan' || fighterId === 'dark_overlord')) {
    base.isArmor = true;
  } else if (moveId === 'enhancedSpecial1') {
    base.name = `EX ${char.specialNames.special1}`;
    if (fighterId === 'ash_viper') {
      base.isProjectile = true;
      base.isPull = true;
    } else if (fighterId === 'frost_reaper') {
      base.isProjectile = true;
      base.isFreeze = true;
    } else if (fighterId === 'iron_titan') {
      base.isSlam = true;
      base.hitLevel = 'low';
      base.hitbox = { x: 10, y: -88, w: 240, h: 88 };
    } else if (fighterId === 'shadow_fang') {
      base.isTeleport = true;
    }
  } else if (moveId === 'ultimate') {
    base.name = char.specialNames.ultimate;
  } else if (moveId === 'finisher') {
    base.name = char.specialNames.finisher;
  }

  return base;
}

export function getCharacterMoveList(fighterId: FighterId): Array<{ name: string; input: string; note: string }> {
  const char = CHARACTERS[fighterId];
  return [
    { name: 'Light / Heavy Punch', input: 'LP / HP (U / I)', note: 'Fast jab & armor-breaking hook' },
    { name: 'Light / Heavy Kick', input: 'LK / HK (J / K)', note: 'Mid poke & high knockback roundhouse' },
    { name: '3-Hit Combo Chain', input: 'LP -> HP -> HK / Uppercut', note: 'Chain hits inside cancel window' },
    { name: 'Rising Uppercut', input: 'Down + HP', note: 'Anti-air launcher (allows up to 3 juggle hits)' },
    { name: 'Low Sweep', input: 'Down + LK or HK', note: 'Hits low; must be blocked crouching' },
    { name: 'Shadow Throw', input: 'LP + LK (Close)', note: 'Beats blocking; defender can tech with LP/LK' },
    { name: char.specialNames.special1, input: 'Special (O)', note: `Costs ${char.specialCost} meter` },
    { name: char.specialNames.special2, input: 'Down or Fwd + Special', note: `Costs ${char.specialCost} meter` },
    { name: `EX ${char.specialNames.special1}`, input: 'Special + Block', note: 'Armored enhanced special (50 meter)' },
    { name: char.specialNames.ultimate, input: 'HP + Special', note: 'Cinematic Ultimate (100 meter)' },
    { name: char.specialNames.finisher, input: 'Special + LP (Close, Finish Him)', note: 'Dramatic finishing move' },
  ];
}
