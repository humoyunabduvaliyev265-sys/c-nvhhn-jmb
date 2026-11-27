import {
  GROUND_Y,
  MAX_JUGGLE_HITS,
  PUSHBOX_HALF_WIDTH,
  STAGE_LEFT,
  STAGE_RIGHT,
} from './constants';
import type { FighterState, HitLevel, MoveData, Rect } from './types';
import { clamp } from './utils';

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function computeHurtbox(
  x: number,
  y: number,
  state: FighterState,
  scale: number
): Rect {
  const w = 64 * scale;
  let h = 162 * scale;
  if (state === 'crouch' || state === 'blockCrouch' || state === 'hitLow') {
    h = 104 * scale;
  } else if (state === 'knockdown') {
    return { x: x - 56 * scale, y: y - 42 * scale, w: 112 * scale, h: 42 * scale };
  } else if (state === 'jump') {
    h = 132 * scale;
  }
  return {
    x: x - w / 2,
    y: y - h,
    w,
    h,
  };
}

export function computeWorldHitbox(
  x: number,
  y: number,
  facing: 1 | -1,
  scale: number,
  localBox: Rect
): Rect {
  const scaledW = localBox.w * scale;
  const scaledH = localBox.h * scale;
  const scaledX = localBox.x * scale;
  const scaledY = localBox.y * scale;
  if (facing === 1) {
    return {
      x: x + scaledX,
      y: y + scaledY,
      w: scaledW,
      h: scaledH,
    };
  }
  return {
    x: x - scaledX - scaledW,
    y: y + scaledY,
    w: scaledW,
    h: scaledH,
  };
}

export function isBlockedCorrectly(
  defenderState: FighterState,
  defenderHoldingBlock: boolean,
  hitLevel: HitLevel
): boolean {
  if (hitLevel === 'unblockable') return false;
  const isBlockingPose =
    defenderState === 'blockStand' ||
    defenderState === 'blockCrouch' ||
    (defenderHoldingBlock &&
      (defenderState === 'idle' ||
        defenderState === 'walkBack' ||
        defenderState === 'walkFwd' ||
        defenderState === 'crouch'));
  if (!isBlockingPose) return false;
  const isCrouching =
    defenderState === 'blockCrouch' || defenderState === 'crouch';
  if (hitLevel === 'low') {
    return isCrouching;
  }
  if (hitLevel === 'high') {
    return !isCrouching;
  }
  return true;
}

export function computeScaledDamage(
  baseDamage: number,
  comboHitsSoFar: number,
  blocked: boolean,
  chipDamage: number
): number {
  if (blocked) {
    const reduced = Math.round(baseDamage * 0.2);
    return Math.max(1, Math.min(reduced, Math.max(chipDamage, reduced)));
  }
  const scaleFactor = Math.max(0.35, 1 - comboHitsSoFar * 0.12);
  return Math.max(4, Math.round(baseDamage * scaleFactor));
}

export function canJuggleHit(
  defenderInAir: boolean,
  juggleHitsCount: number,
  move: MoveData
): boolean {
  if (!defenderInAir) return true;
  if (move.isFinisher || move.isUltimate) return true;
  return juggleHitsCount < MAX_JUGGLE_HITS;
}

export function resolvePushboxes(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  scale1: number,
  scale2: number
): { x1: number; x2: number } {
  const verticalDiff = Math.abs(y1 - y2);
  const minSep = PUSHBOX_HALF_WIDTH * (scale1 + scale2);
  let nx1 = clamp(x1, STAGE_LEFT, STAGE_RIGHT);
  let nx2 = clamp(x2, STAGE_LEFT, STAGE_RIGHT);

  if (verticalDiff < 120) {
    const dist = Math.abs(nx2 - nx1);
    if (dist < minSep) {
      const overlap = (minSep - dist) / 2;
      if (nx1 <= nx2) {
        nx1 -= overlap;
        nx2 += overlap;
      } else {
        nx1 += overlap;
        nx2 -= overlap;
      }
      if (nx1 < STAGE_LEFT) {
        const push = STAGE_LEFT - nx1;
        nx1 = STAGE_LEFT;
        nx2 = clamp(nx2 + push, STAGE_LEFT, STAGE_RIGHT);
      } else if (nx1 > STAGE_RIGHT) {
        const push = nx1 - STAGE_RIGHT;
        nx1 = STAGE_RIGHT;
        nx2 = clamp(nx2 - push, STAGE_LEFT, STAGE_RIGHT);
      }
      if (nx2 < STAGE_LEFT) {
        const push = STAGE_LEFT - nx2;
        nx2 = STAGE_LEFT;
        nx1 = clamp(nx1 + push, STAGE_LEFT, STAGE_RIGHT);
      } else if (nx2 > STAGE_RIGHT) {
        const push = nx2 - STAGE_RIGHT;
        nx2 = STAGE_RIGHT;
        nx1 = clamp(nx1 - push, STAGE_LEFT, STAGE_RIGHT);
      }
    }
  }
  return { x1: nx1, x2: nx2 };
}

export function applyWallBounce(
  x: number,
  vx: number,
  y: number,
  alreadyBounced: boolean
): { x: number; vx: number; bounced: boolean } {
  const inAir = y < GROUND_Y - 12;
  if (!alreadyBounced && inAir) {
    if (x <= STAGE_LEFT + 2 && vx < -220) {
      return { x: STAGE_LEFT + 4, vx: Math.abs(vx) * 0.55, bounced: true };
    }
    if (x >= STAGE_RIGHT - 2 && vx > 220) {
      return { x: STAGE_RIGHT - 4, vx: -Math.abs(vx) * 0.55, bounced: true };
    }
  }
  return { x: clamp(x, STAGE_LEFT, STAGE_RIGHT), vx, bounced: alreadyBounced };
}

export function evaluateRoundOutcome(
  hp1: number,
  maxHp1: number,
  hp2: number,
  maxHp2: number,
  timeRemaining: number
): 0 | 1 | -1 | null {
  if (hp1 <= 0 && hp2 <= 0) return -1;
  if (hp2 <= 0) return 0;
  if (hp1 <= 0) return 1;
  if (timeRemaining <= 0) {
    const pct1 = hp1 / Math.max(1, maxHp1);
    const pct2 = hp2 / Math.max(1, maxHp2);
    if (Math.abs(pct1 - pct2) < 0.0001) return -1;
    return pct1 > pct2 ? 0 : 1;
  }
  return null;
}

export function canThrowTech(
  defenderThrowWindowFrames: number,
  move: MoveData
): boolean {
  return Boolean(move.isGrab && defenderThrowWindowFrames > 0);
}
