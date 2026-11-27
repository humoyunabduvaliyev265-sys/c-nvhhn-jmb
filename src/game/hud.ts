import { LOGICAL_HEIGHT, LOGICAL_WIDTH, MAX_METER } from './constants';
import type { Fighter } from './fighter';
import type { GameMode, RoundPhase } from './types';
import { clamp } from './utils';

export interface HudRenderContext {
  p1: Fighter;
  p2: Fighter;
  timer: number;
  roundNumber: number;
  phase: RoundPhase;
  announcement: string;
  subAnnouncement: string;
  mode: GameMode;
  finishTimer: number;
  debugHitboxes: boolean;
  p1History: string[];
  cameraTransform: (ctx: CanvasRenderingContext2D) => void;
}

export function renderGameHud(
  ctx: CanvasRenderingContext2D,
  info: HudRenderContext
): void {
  const { p1, p2 } = info;

  // Debug Hitbox / Hurtbox overlay inside camera space
  if (info.debugHitboxes) {
    info.cameraTransform(ctx);
    const drawBox = (box: { x: number; y: number; w: number; h: number }, color: string) => {
      ctx.strokeStyle = color;
      ctx.fillStyle = color.replace('1)', '0.2)');
      ctx.lineWidth = 2;
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.strokeRect(box.x, box.y, box.w, box.h);
    };
    drawBox(p1.getHurtbox(), 'rgba(56, 189, 248, 1)');
    drawBox(p2.getHurtbox(), 'rgba(56, 189, 248, 1)');
    const h1 = p1.getActiveHitbox();
    const h2 = p2.getActiveHitbox();
    if (h1) drawBox(h1, 'rgba(239, 68, 68, 1)');
    if (h2) drawBox(h2, 'rgba(239, 68, 68, 1)');
    ctx.restore();
  }

  // Top Health Bars + Central Timer
  const barWidth = 468;
  const barHeight = 28;
  const barY = 30;
  const p1BarX = 68;
  const p2BarX = LOGICAL_WIDTH - 68 - barWidth;

  drawHealthBar(ctx, p1BarX, barY, barWidth, barHeight, p1, true);
  drawHealthBar(ctx, p2BarX, barY, barWidth, barHeight, p2, false);

  // Center Timer Crest
  ctx.save();
  ctx.fillStyle = '#120d11';
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(LOGICAL_WIDTH / 2 - 46, 18);
  ctx.lineTo(LOGICAL_WIDTH / 2 + 46, 18);
  ctx.lineTo(LOGICAL_WIDTH / 2 + 34, 82);
  ctx.lineTo(LOGICAL_WIDTH / 2 - 34, 82);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const displayTime =
    info.mode === 'training'
      ? 'INF'
      : info.phase === 'finish'
      ? Math.ceil(info.finishTimer).toString()
      : Math.ceil(clamp(info.timer, 0, 99)).toString();
  ctx.fillStyle = info.phase === 'finish' ? '#ef4444' : '#f8fafc';
  ctx.font = 'bold 34px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(displayTime, LOGICAL_WIDTH / 2, 52);
  ctx.restore();

  // Fighter Names & Round Win Gems
  ctx.save();
  ctx.font = 'bold 18px Impact, "Arial Black", sans-serif';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#09090b';
  ctx.fillStyle = '#f8fafc';

  ctx.textAlign = 'left';
  ctx.strokeText(p1.config.name.toUpperCase(), p1BarX, barY + barHeight + 22);
  ctx.fillText(p1.config.name.toUpperCase(), p1BarX, barY + barHeight + 22);

  ctx.textAlign = 'right';
  ctx.strokeText(p2.config.name.toUpperCase(), p2BarX + barWidth, barY + barHeight + 22);
  ctx.fillText(p2.config.name.toUpperCase(), p2BarX + barWidth, barY + barHeight + 22);

  // Round Win Gems (best of 3 -> 2 gems per side)
  if (info.mode !== 'training') {
    for (let i = 0; i < 2; i++) {
      drawGem(ctx, p1BarX + barWidth - 18 - i * 26, barY + barHeight + 20, p1.roundsWon > i, p1.config.palette.accent);
      drawGem(ctx, p2BarX + 18 + i * 26, barY + barHeight + 20, p2.roundsWon > i, p2.config.palette.accent);
    }
  }
  ctx.restore();

  // Combo Counters
  if (p1.comboCountGiven >= 2 && p1.comboDisplayTimer > 0) {
    drawComboCounter(ctx, 84, 158, p1.comboCountGiven, p1.comboDamageGiven, p1.config.palette.accent, true);
  }
  if (p2.comboCountGiven >= 2 && p2.comboDisplayTimer > 0) {
    drawComboCounter(ctx, LOGICAL_WIDTH - 84, 158, p2.comboCountGiven, p2.comboDamageGiven, p2.config.palette.accent, false);
  }

  // Bottom Power Meters
  const meterW = 340;
  const meterH = 16;
  const meterY = LOGICAL_HEIGHT - 36;
  drawPowerMeter(ctx, 68, meterY, meterW, meterH, p1, true);
  drawPowerMeter(ctx, LOGICAL_WIDTH - 68 - meterW, meterY, meterW, meterH, p2, false);

  // Training Mode Frame Data & Input Display
  if (info.mode === 'training') {
    ctx.save();
    ctx.fillStyle = 'rgba(9, 9, 11, 0.78)';
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(68, 108, 250, 74);
    ctx.strokeRect(68, 108, 250, 74);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    const m = p1.currentMove;
    ctx.fillText(
      m ? `MOVE: ${m.name} (${p1.moveFrame}/${m.startup + m.active + m.recovery})` : `STATE: ${p1.state.toUpperCase()}`,
      80,
      130
    );
    ctx.fillText(
      m ? `S:${m.startup} A:${m.active} R:${m.recovery} DMG:${m.damage}` : 'Press H to toggle Hitboxes',
      80,
      150
    );
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`INPUTS: ${info.p1History.slice(0, 6).join(' ')}`, 80, 170);
    ctx.restore();
  }

  // Dramatic Center Announcements
  if (info.announcement) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const isFinish = info.announcement.includes('FINISH') || info.announcement.includes('FLAWLESS');
    ctx.font = 'bold 74px Impact, "Arial Black", sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeStyle = isFinish ? 'rgba(220, 38, 38, 0.45)' : 'rgba(217, 119, 6, 0.4)';
    ctx.strokeText(info.announcement, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.36);
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#09090b';
    ctx.strokeText(info.announcement, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.36);

    ctx.fillStyle = isFinish ? '#ef4444' : '#fbbf24';
    ctx.fillText(info.announcement, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.36);

    if (info.subAnnouncement) {
      ctx.font = 'bold 22px Impact, "Arial Black", sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#09090b';
      ctx.strokeText(info.subAnnouncement, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.45);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(info.subAnnouncement, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.45);
    }
    ctx.restore();
  }
}

function drawHealthBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fighter: Fighter,
  isLeft: boolean
): void {
  const hpRatio = clamp(fighter.health / fighter.config.maxHealth, 0, 1);
  const trailRatio = clamp(fighter.trailHealth / fighter.config.maxHealth, 0, 1);

  ctx.save();
  // Frame backing
  ctx.fillStyle = '#0f0b0e';
  ctx.strokeStyle = '#a16207';
  ctx.lineWidth = 3;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  // Delayed damage trail
  const trailW = (w - 4) * trailRatio;
  ctx.fillStyle = '#f8fafc';
  if (isLeft) {
    ctx.fillRect(x + 2 + (w - 4 - trailW), y + 2, trailW, h - 4);
  } else {
    ctx.fillRect(x + 2, y + 2, trailW, h - 4);
  }

  // Current HP fill
  const fillW = (w - 4) * hpRatio;
  ctx.fillStyle = hpRatio < 0.25 ? '#ef4444' : '#b91c1c';
  if (isLeft) {
    ctx.fillRect(x + 2 + (w - 4 - fillW), y + 2, fillW, h - 4);
  } else {
    ctx.fillRect(x + 2, y + 2, fillW, h - 4);
  }

  // Gloss strip
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(x + 2, y + 2, w - 4, 6);
  ctx.restore();
}

function drawGem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  lit: boolean,
  color: string
): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - 9);
  ctx.lineTo(cx + 8, cy);
  ctx.lineTo(cx, cy + 9);
  ctx.lineTo(cx - 8, cy);
  ctx.closePath();
  ctx.fillStyle = lit ? color : '#1c1917';
  ctx.strokeStyle = lit ? '#fef08a' : '#57534e';
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPowerMeter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fighter: Fighter,
  isLeft: boolean
): void {
  const ratio = clamp(fighter.meter / MAX_METER, 0, 1);
  const full = fighter.meter >= MAX_METER;

  ctx.save();
  ctx.fillStyle = '#09090b';
  ctx.strokeStyle = full ? '#fde047' : '#52525b';
  ctx.lineWidth = 2;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  const fillW = (w - 4) * ratio;
  ctx.fillStyle = full ? '#f59e0b' : fighter.meter >= 50 ? '#a855f7' : '#0284c7';
  if (isLeft) {
    ctx.fillRect(x + 2, y + 2, fillW, h - 4);
  } else {
    ctx.fillRect(x + 2 + (w - 4 - fillW), y + 2, fillW, h - 4);
  }

  // Segment ticks (25 / 50 / 75)
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    const tx = x + (w * i) / 4;
    ctx.beginPath();
    ctx.moveTo(tx, y);
    ctx.lineTo(tx, y + h);
    ctx.stroke();
  }

  ctx.fillStyle = full ? '#fef08a' : '#cbd5e1';
  ctx.font = 'bold 12px Impact, sans-serif';
  ctx.textAlign = isLeft ? 'left' : 'right';
  const label = full
    ? 'ULTIMATE READY (HP+SPL)'
    : fighter.meter >= 50
    ? 'EX READY (SPL+BLK)'
    : 'POWER';
  ctx.fillText(label, isLeft ? x : x + w, y - 6);
  ctx.restore();
}

function drawComboCounter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  hits: number,
  damage: number,
  color: string,
  isLeft: boolean
): void {
  ctx.save();
  ctx.textAlign = isLeft ? 'left' : 'right';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#09090b';
  ctx.fillStyle = color;
  ctx.font = 'bold 42px Impact, "Arial Black", sans-serif';
  const hitLabel = `${hits} HITS`;
  ctx.strokeText(hitLabel, x, y);
  ctx.fillText(hitLabel, x, y);

  ctx.font = 'bold 18px Impact, "Arial Black", sans-serif';
  ctx.fillStyle = '#f8fafc';
  const dmgLabel = `${damage} DAMAGE`;
  ctx.strokeText(dmgLabel, x, y + 26);
  ctx.fillText(dmgLabel, x, y + 26);
  ctx.restore();
}
