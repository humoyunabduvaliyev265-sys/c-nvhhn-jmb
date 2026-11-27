import { CHARACTERS, GROUND_Y } from './constants';
import type { FighterId, FighterState, MoveId } from './types';
import { clamp, lerp } from './utils';

export interface SkeletonPose {
  hipY: number;
  torsoAngle: number;
  headAngle: number;
  frontShoulder: number;
  frontElbow: number;
  backShoulder: number;
  backElbow: number;
  frontHip: number;
  frontKnee: number;
  backHip: number;
  backKnee: number;
  bodyTiltX: number;
}

// Angle convention: 0 = straight down (+Y), +PI/2 = forward (+X), +PI = straight up (-Y), -PI/2 = backward (-X)
const DEFAULT_POSE: SkeletonPose = {
  hipY: -82,
  torsoAngle: 0.14,
  headAngle: -0.08,
  frontShoulder: 0.62,
  frontElbow: 1.48,
  backShoulder: 0.22,
  backElbow: 1.72,
  frontHip: 0.44,
  frontKnee: -0.58,
  backHip: -0.46,
  backKnee: -0.22,
  bodyTiltX: 0,
};

function createPose(overrides: Partial<SkeletonPose>): SkeletonPose {
  return { ...DEFAULT_POSE, ...overrides };
}

function lerpPose(a: SkeletonPose, b: SkeletonPose, t: number): SkeletonPose {
  const k = clamp(t, 0, 1);
  return {
    hipY: lerp(a.hipY, b.hipY, k),
    torsoAngle: lerp(a.torsoAngle, b.torsoAngle, k),
    headAngle: lerp(a.headAngle, b.headAngle, k),
    frontShoulder: lerp(a.frontShoulder, b.frontShoulder, k),
    frontElbow: lerp(a.frontElbow, b.frontElbow, k),
    backShoulder: lerp(a.backShoulder, b.backShoulder, k),
    backElbow: lerp(a.backElbow, b.backElbow, k),
    frontHip: lerp(a.frontHip, b.frontHip, k),
    frontKnee: lerp(a.frontKnee, b.frontKnee, k),
    backHip: lerp(a.backHip, b.backHip, k),
    backKnee: lerp(a.backKnee, b.backKnee, k),
    bodyTiltX: lerp(a.bodyTiltX, b.bodyTiltX, k),
  };
}

export function sampleFighterPose(
  state: FighterState,
  moveId: MoveId | null,
  stateFrame: number,
  animTime: number,
  moveProgress: number,
  walkPhase: number
): SkeletonPose {
  if (state === 'idle') {
    const breath = Math.sin(animTime * 4.5);
    return createPose({
      hipY: -82 + breath * 2.5,
      torsoAngle: 0.14 + breath * 0.03,
      frontShoulder: 0.62 + breath * 0.06,
      frontElbow: 1.48 + breath * 0.08,
      backShoulder: 0.22 - breath * 0.05,
      backElbow: 1.72,
    });
  }

  if (state === 'walkFwd' || state === 'walkBack') {
    const dir = state === 'walkFwd' ? 1 : -1;
    const s = Math.sin(walkPhase * dir);
    const c = Math.cos(walkPhase * dir);
    return createPose({
      hipY: -83 + Math.abs(c) * 4,
      torsoAngle: state === 'walkFwd' ? 0.2 : 0.02,
      frontHip: 0.25 + s * 0.48,
      frontKnee: -0.38 - Math.max(0, -c) * 0.42,
      backHip: -0.25 - s * 0.48,
      backKnee: -0.32 - Math.max(0, c) * 0.42,
      frontShoulder: 0.52 - s * 0.22,
      backShoulder: 0.12 + s * 0.22,
    });
  }

  if (state === 'crouch') {
    return createPose({
      hipY: -52,
      torsoAngle: 0.34,
      headAngle: -0.24,
      frontHip: 0.92,
      frontKnee: -1.22,
      backHip: -0.58,
      backKnee: -0.78,
      frontShoulder: 0.72,
      frontElbow: 1.48,
      backShoulder: 0.32,
      backElbow: 1.65,
    });
  }

  if (state === 'jump') {
    return createPose({
      hipY: -92,
      torsoAngle: 0.22,
      frontHip: 0.92,
      frontKnee: -1.15,
      backHip: -0.25,
      backKnee: -0.95,
      frontShoulder: 0.95,
      frontElbow: 1.35,
      backShoulder: -0.35,
      backElbow: 1.5,
    });
  }

  if (state === 'blockStand') {
    return createPose({
      hipY: -78,
      torsoAngle: -0.06,
      headAngle: 0.08,
      frontShoulder: 1.05,
      frontElbow: 1.72,
      backShoulder: 0.85,
      backElbow: 1.85,
      frontHip: 0.48,
      frontKnee: -0.62,
      backHip: -0.52,
      backKnee: -0.28,
    });
  }

  if (state === 'blockCrouch') {
    return createPose({
      hipY: -50,
      torsoAngle: 0.16,
      frontShoulder: 1.02,
      frontElbow: 1.75,
      backShoulder: 0.82,
      backElbow: 1.82,
      frontHip: 0.95,
      frontKnee: -1.32,
      backHip: -0.56,
      backKnee: -0.82,
    });
  }

  if (state === 'hitHigh' || state === 'hitLow' || state === 'frozen' || state === 'throwTech') {
    const low = state === 'hitLow';
    return createPose({
      hipY: low ? -64 : -78,
      torsoAngle: -0.36,
      headAngle: -0.32,
      frontShoulder: -0.45,
      frontElbow: 0.75,
      backShoulder: -0.75,
      backElbow: 0.65,
      frontHip: 0.25,
      frontKnee: -0.35,
      backHip: -0.45,
      backKnee: -0.25,
    });
  }

  if (state === 'juggle') {
    return createPose({
      hipY: -90,
      torsoAngle: -0.85,
      headAngle: -0.25,
      frontShoulder: -1.0,
      frontElbow: 0.5,
      backShoulder: 0.8,
      backElbow: 0.6,
      frontHip: 0.4,
      frontKnee: -0.6,
      backHip: -0.45,
      backKnee: -0.4,
    });
  }

  if (state === 'knockdown' || state === 'defeat') {
    return createPose({
      hipY: -22,
      torsoAngle: -1.48,
      headAngle: 0.15,
      frontShoulder: -1.2,
      frontElbow: 0.3,
      backShoulder: -1.4,
      backElbow: 0.25,
      frontHip: -0.1,
      frontKnee: -0.15,
      backHip: -0.25,
      backKnee: -0.1,
    });
  }

  if (state === 'getup') {
    const k = clamp(stateFrame / 18, 0, 1);
    return lerpPose(
      sampleFighterPose('knockdown', null, 0, animTime, 0, 0),
      DEFAULT_POSE,
      k
    );
  }

  if (state === 'dizzy') {
    const sway = Math.sin(animTime * 4.5);
    return createPose({
      hipY: -76,
      torsoAngle: 0.15 + sway * 0.22,
      headAngle: 0.22 + sway * 0.2,
      frontShoulder: 0.1 + sway * 0.35,
      frontElbow: 0.55,
      backShoulder: -0.2 - sway * 0.35,
      backElbow: 0.55,
    });
  }

  if (state === 'victory') {
    const lift = clamp(stateFrame / 20, 0, 1);
    return createPose({
      hipY: -86,
      torsoAngle: -0.06,
      headAngle: -0.12,
      frontShoulder: lerp(0.62, 2.75, lift),
      frontElbow: 0.22,
      backShoulder: -0.35,
      backElbow: 1.4,
    });
  }

  if (state === 'attack' && moveId) {
    const swing = Math.sin(clamp(moveProgress, 0, 1) * Math.PI);
    switch (moveId) {
      case 'lightPunch':
        return lerpPose(
          DEFAULT_POSE,
          createPose({
            torsoAngle: 0.26,
            frontShoulder: 1.56,
            frontElbow: 0.08,
            backShoulder: -0.45,
            backElbow: 1.8,
          }),
          swing
        );
      case 'heavyPunch':
      case 'throwAttempt':
        return lerpPose(
          DEFAULT_POSE,
          createPose({
            hipY: -78,
            torsoAngle: 0.44,
            frontShoulder: 1.62,
            frontElbow: 0.05,
            backShoulder: -0.75,
            backElbow: 1.5,
            frontHip: 0.65,
            frontKnee: -0.75,
          }),
          swing
        );
      case 'uppercut':
        return lerpPose(
          createPose({ hipY: -60, torsoAngle: 0.32 }),
          createPose({
            hipY: -94,
            torsoAngle: -0.16,
            frontShoulder: 2.75,
            frontElbow: 0.28,
            backShoulder: -0.5,
            backElbow: 1.5,
          }),
          swing
        );
      case 'lightKick':
        return lerpPose(
          DEFAULT_POSE,
          createPose({
            hipY: -86,
            torsoAngle: -0.18,
            frontHip: 1.48,
            frontKnee: -0.1,
            backHip: -0.25,
            backKnee: -0.15,
          }),
          swing
        );
      case 'heavyKick':
        return lerpPose(
          DEFAULT_POSE,
          createPose({
            hipY: -88,
            torsoAngle: -0.36,
            frontHip: 1.92,
            frontKnee: -0.06,
            backHip: -0.3,
            backKnee: -0.1,
            frontShoulder: -0.4,
          }),
          swing
        );
      case 'lowSweep':
        return lerpPose(
          createPose({ hipY: -52, torsoAngle: 0.25 }),
          createPose({
            hipY: -36,
            torsoAngle: -0.45,
            frontHip: 1.32,
            frontKnee: -0.05,
            backHip: -0.72,
            backKnee: -1.15,
          }),
          swing
        );
      case 'airKick':
        return createPose({
          hipY: -90,
          torsoAngle: -0.25,
          frontHip: 1.52,
          frontKnee: -0.08,
          backHip: -0.35,
          backKnee: -1.1,
          frontShoulder: 0.6,
        });
      case 'special1':
      case 'enhancedSpecial1':
        return lerpPose(
          DEFAULT_POSE,
          createPose({
            hipY: -78,
            torsoAngle: 0.36,
            frontShoulder: 1.58,
            frontElbow: 0.05,
            backShoulder: 1.42,
            backElbow: 0.12,
            frontHip: 0.62,
            frontKnee: -0.72,
          }),
          swing
        );
      case 'special2':
        return lerpPose(
          DEFAULT_POSE,
          createPose({
            hipY: -64,
            torsoAngle: 0.52,
            frontShoulder: 1.95,
            frontElbow: 0.12,
            frontHip: 1.18,
            frontKnee: -0.18,
          }),
          swing
        );
      case 'ultimate':
      case 'finisher':
        return lerpPose(
          createPose({ hipY: -74, torsoAngle: -0.2, frontShoulder: -1.2, backShoulder: -1.2 }),
          createPose({
            hipY: -90,
            torsoAngle: 0.48,
            frontShoulder: 1.65,
            frontElbow: 0.04,
            backShoulder: 1.58,
            backElbow: 0.04,
          }),
          swing
        );
    }
  }

  return DEFAULT_POSE;
}

function drawCapsule(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  radius: number,
  colorA: string,
  colorB: string,
  rimColor: string
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  ctx.lineCap = 'round';
  // Outer dark silhouette
  ctx.lineWidth = radius * 2 + 3;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // Base dark shadow fill
  ctx.lineWidth = radius * 2;
  ctx.strokeStyle = colorB;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // Muscular lit core shifted slightly toward rim
  ctx.lineWidth = radius * 1.35;
  ctx.strokeStyle = colorA;
  ctx.beginPath();
  ctx.moveTo(x1 + nx * radius * 0.22, y1 + ny * radius * 0.22);
  ctx.lineTo(x2 + nx * radius * 0.22, y2 + ny * radius * 0.22);
  ctx.stroke();

  // Thin bright rim highlight
  ctx.lineWidth = Math.max(1.8, radius * 0.32);
  ctx.strokeStyle = rimColor;
  ctx.beginPath();
  ctx.moveTo(x1 + nx * radius * 0.68, y1 + ny * radius * 0.68);
  ctx.lineTo(x2 + nx * radius * 0.68, y2 + ny * radius * 0.68);
  ctx.stroke();
}

export function drawFighterSkeleton(
  ctx: CanvasRenderingContext2D,
  options: {
    id: FighterId;
    x: number;
    y: number;
    facing: 1 | -1;
    pose: SkeletonPose;
    animTime: number;
    velX: number;
    hitFlash: number;
    frozen: boolean;
    armorFlash: boolean;
    alpha?: number;
    torchLightX?: number;
  }
): void {
  const char = CHARACTERS[options.id];
  const scale = char.scale;
  const pal = char.palette;

  // Ground shadow
  const airRatio = clamp(1 - (GROUND_Y - options.y) / 260, 0.35, 1);
  ctx.save();
  ctx.fillStyle = `rgba(0, 0, 0, ${0.55 * airRatio * (options.alpha ?? 1)})`;
  ctx.beginPath();
  ctx.ellipse(options.x, GROUND_Y + 4, 48 * scale * airRatio, 12 * scale * airRatio, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = options.alpha ?? 1;
  ctx.translate(options.x, options.y);
  ctx.scale(options.facing * scale, scale);

  const p = options.pose;
  const hipX = 0;
  const hipY = p.hipY;

  const torsoLen = 54;
  const shoulderX = hipX + Math.sin(p.torsoAngle) * torsoLen;
  const shoulderY = hipY - Math.cos(p.torsoAngle) * torsoLen;

  const headX = shoulderX + Math.sin(p.torsoAngle + p.headAngle) * 20;
  const headY = shoulderY - Math.cos(p.torsoAngle + p.headAngle) * 20;

  const thighLen = 40;
  const shinLen = 42;
  const upperArmLen = 29;
  const foreArmLen = 28;

  const calcLimb = (ox: number, oy: number, a1: number, l1: number, a2: number, l2: number) => {
    const jx = ox + Math.sin(a1) * l1;
    const jy = oy + Math.cos(a1) * l1;
    const ex = jx + Math.sin(a1 + a2) * l2;
    const ey = jy + Math.cos(a1 + a2) * l2;
    return { jx, jy, ex, ey };
  };

  const backLeg = calcLimb(hipX - 6, hipY + 3, p.backHip, thighLen, p.backKnee, shinLen);
  const frontLeg = calcLimb(hipX + 6, hipY + 3, p.frontHip, thighLen, p.frontKnee, shinLen);
  const backArm = calcLimb(shoulderX - 5, shoulderY + 4, p.backShoulder, upperArmLen, p.backElbow, foreArmLen);
  const frontArm = calcLimb(shoulderX + 6, shoulderY + 4, p.frontShoulder, upperArmLen, p.frontElbow, foreArmLen);

  const rim = options.hitFlash > 0 ? '#ffffff' : options.frozen ? '#bae6fd' : pal.accent;
  const armorCol = options.hitFlash > 0 ? '#ffffff' : options.frozen ? '#38bdf8' : pal.primary;
  const darkCol = options.hitFlash > 0 ? '#fca5a5' : options.frozen ? '#0369a1' : pal.secondary;
  const skinCol = options.hitFlash > 0 ? '#ffffff' : options.frozen ? '#7dd3fc' : pal.skin;

  // Flowing scarf / sash reacting to velocity
  const sway = Math.sin(options.animTime * 8) * 6 - clamp(options.velX * 0.04, -22, 22) * options.facing;
  ctx.strokeStyle = options.frozen ? '#7dd3fc' : pal.cloth;
  ctx.lineWidth = options.id === 'iron_titan' ? 10 : 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shoulderX - 6, shoulderY + 4);
  ctx.quadraticCurveTo(shoulderX - 24 + sway * 0.6, shoulderY + 26, shoulderX - 38 + sway, shoulderY + 52);
  ctx.stroke();

  // Back arm
  drawCapsule(ctx, shoulderX - 5, shoulderY + 4, backArm.jx, backArm.jy, 8.5, skinCol, darkCol, rim);
  drawCapsule(ctx, backArm.jx, backArm.jy, backArm.ex, backArm.ey, 7.5, armorCol, darkCol, rim);

  // Back leg
  drawCapsule(ctx, hipX - 6, hipY + 3, backLeg.jx, backLeg.jy, 11.5, darkCol, '#09090b', rim);
  drawCapsule(ctx, backLeg.jx, backLeg.jy, backLeg.ex, backLeg.ey, 9.5, armorCol, darkCol, rim);

  // Muscular V-taper torso
  drawCapsule(ctx, hipX, hipY, shoulderX, shoulderY, options.id === 'iron_titan' ? 19 : 15.5, armorCol, darkCol, rim);

  // Chest armor & belt
  ctx.fillStyle = darkCol;
  ctx.beginPath();
  ctx.moveTo(shoulderX - 16, shoulderY - 2);
  ctx.lineTo(shoulderX + 16, shoulderY - 2);
  ctx.lineTo(hipX + 10, hipY + 2);
  ctx.lineTo(hipX - 10, hipY + 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = pal.glow;
  ctx.beginPath();
  ctx.moveTo(shoulderX + 2, shoulderY + 14);
  ctx.lineTo(shoulderX + 8, shoulderY + 22);
  ctx.lineTo(shoulderX + 2, shoulderY + 30);
  ctx.lineTo(shoulderX - 4, shoulderY + 22);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = pal.accent;
  ctx.fillRect(hipX - 14, hipY - 5, 28, 8);

  // Front leg
  drawCapsule(ctx, hipX + 6, hipY + 3, frontLeg.jx, frontLeg.jy, 12, darkCol, '#09090b', rim);
  drawCapsule(ctx, frontLeg.jx, frontLeg.jy, frontLeg.ex, frontLeg.ey, 10, armorCol, darkCol, rim);

  // Shin / Boot guard
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.arc(frontLeg.ex + 4, frontLeg.ey, 7, 0, Math.PI * 2);
  ctx.fill();

  // Head & Unique Headgear
  ctx.fillStyle = skinCol;
  ctx.beginPath();
  ctx.arc(headX, headY, 13.5, 0, Math.PI * 2);
  ctx.fill();

  if (options.id === 'ash_viper') {
    ctx.fillStyle = pal.secondary;
    ctx.beginPath();
    ctx.arc(headX, headY, 14, Math.PI * 0.85, Math.PI * 2.15);
    ctx.fill();
    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.arc(headX + 2, headY + 3, 12.5, 0, Math.PI);
    ctx.fill();
  } else if (options.id === 'frost_reaper') {
    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.arc(headX, headY - 2, 15, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(headX + 6, headY - 12);
    ctx.lineTo(headX + 18, headY - 26);
    ctx.lineTo(headX + 10, headY - 6);
    ctx.closePath();
    ctx.fill();
  } else if (options.id === 'iron_titan') {
    ctx.fillStyle = '#57534e';
    ctx.beginPath();
    ctx.arc(headX, headY - 1, 15.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.accent;
    ctx.fillRect(headX - 2, headY - 18, 6, 8);
  } else if (options.id === 'shadow_fang') {
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.moveTo(headX - 15, headY + 12);
    ctx.lineTo(headX - 4, headY - 20);
    ctx.lineTo(headX + 14, headY - 4);
    ctx.lineTo(headX + 12, headY + 12);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#1f0915';
    ctx.beginPath();
    ctx.arc(headX, headY, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.moveTo(headX - 8, headY - 10);
    ctx.lineTo(headX - 18, headY - 30);
    ctx.lineTo(headX - 2, headY - 14);
    ctx.moveTo(headX + 4, headY - 10);
    ctx.lineTo(headX + 16, headY - 32);
    ctx.lineTo(headX + 11, headY - 10);
    ctx.fill();
  }

  // Glowing eyes (fast two-pass halo without shadowBlur)
  ctx.fillStyle = options.frozen ? '#bae6fd' : pal.glow;
  ctx.globalAlpha = (options.alpha ?? 1) * 0.35;
  ctx.beginPath();
  ctx.ellipse(headX + 6, headY - 2, 7.5, 4.2, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = options.alpha ?? 1;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(headX + 6, headY - 2, 3.8, 1.9, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Front arm
  drawCapsule(ctx, shoulderX + 6, shoulderY + 4, frontArm.jx, frontArm.jy, 9.5, skinCol, darkCol, rim);
  drawCapsule(ctx, frontArm.jx, frontArm.jy, frontArm.ex, frontArm.ey, 8.5, armorCol, darkCol, rim);

  // Gauntlet fist
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.arc(frontArm.ex, frontArm.ey, 6.5, 0, Math.PI * 2);
  ctx.fill();

  if (options.armorFlash) {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -85, 42, 85, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (options.frozen) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.lineTo(-42, -110);
    ctx.lineTo(0, -172);
    ctx.lineTo(42, -108);
    ctx.lineTo(34, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}
