import {
  GROUND_Y,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  STAGE_WIDTH,
  STAGES,
} from './constants';
import type { StageId } from './types';
import { clamp, lerp } from './utils';

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

export class StageRenderer {
  private stageId: StageId = 'temple';
  private cacheSky: HTMLCanvasElement;
  private cacheFar: HTMLCanvasElement;
  private cacheMid: HTMLCanvasElement;
  private cacheFloor: HTMLCanvasElement;
  private cacheTorchGlow: HTMLCanvasElement;
  private motes: AmbientMote[] = [];

  public cameraX = STAGE_WIDTH / 2;
  public cameraY = LOGICAL_HEIGHT / 2;
  public cameraZoom = 1.04;
  public trauma = 0;

  constructor() {
    this.cacheSky = document.createElement('canvas');
    this.cacheFar = document.createElement('canvas');
    this.cacheMid = document.createElement('canvas');
    this.cacheFloor = document.createElement('canvas');
    this.cacheTorchGlow = document.createElement('canvas');

    for (let i = 0; i < 65; i++) {
      this.motes.push({
        x: Math.random() * STAGE_WIDTH,
        y: Math.random() * GROUND_Y,
        vx: (Math.random() - 0.5) * 28,
        vy: -12 - Math.random() * 24,
        size: 1.5 + Math.random() * 3.5,
        alpha: 0.25 + Math.random() * 0.65,
      });
    }

    this.setStage('temple');
  }

  public setStage(stageId: StageId): void {
    this.stageId = stageId;
    this.rebuildCaches();
  }

  public addTrauma(amount: number): void {
    this.trauma = clamp(this.trauma + amount, 0, 1);
  }

  public updateCamera(
    dt: number,
    p1x: number,
    p2x: number,
    p1y: number,
    p2y: number,
    targetZoomBoost = 0
  ): void {
    this.trauma = Math.max(0, this.trauma - dt * 2.2);

    const midX = (p1x + p2x) / 2;
    const span = Math.abs(p1x - p2x);
    const desiredZoom = clamp(1.22 - (span / 980) * 0.28 + targetZoomBoost, 0.94, 1.38);

    this.cameraZoom = lerp(this.cameraZoom, desiredZoom, clamp(dt * 6, 0, 1));
    const halfViewW = LOGICAL_WIDTH / (2 * this.cameraZoom);
    const clampedX = clamp(midX, halfViewW, STAGE_WIDTH - halfViewW);
    this.cameraX = lerp(this.cameraX, clampedX, clamp(dt * 8, 0, 1));

    const highestY = Math.min(p1y, p2y);
    const targetY = clamp(LOGICAL_HEIGHT / 2 - (GROUND_Y - highestY) * 0.14, 310, LOGICAL_HEIGHT / 2);
    this.cameraY = lerp(this.cameraY, targetY, clamp(dt * 6, 0, 1));

    // Update ambient motes
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      if (this.stageId === 'fortress') {
        m.x += (m.vx - 18) * dt;
        m.y += (Math.abs(m.vy) * 1.4 + 24) * dt;
        if (m.y > GROUND_Y) m.y = -10;
      } else {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < -10) m.y = GROUND_Y - 10;
      }
      if (m.x < 0) m.x = STAGE_WIDTH;
      if (m.x > STAGE_WIDTH) m.x = 0;
    }
  }

  private rebuildCaches(): void {
    const cfg = STAGES[this.stageId];

    // Layer 1: Sky & Moon/Eclipse
    this.cacheSky.width = LOGICAL_WIDTH;
    this.cacheSky.height = LOGICAL_HEIGHT;
    const sctx = this.cacheSky.getContext('2d')!;
    const skyGrad = sctx.createLinearGradient(0, 0, 0, GROUND_Y);
    skyGrad.addColorStop(0, cfg.skyTop);
    skyGrad.addColorStop(1, cfg.skyBottom);
    sctx.fillStyle = skyGrad;
    sctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Blood moon / glacial sun / eclipse
    sctx.save();
    const moonX = this.stageId === 'temple' ? 920 : this.stageId === 'fortress' ? 360 : 640;
    const moonY = 175;
    const moonGrad = sctx.createRadialGradient(moonX, moonY, 18, moonX, moonY, 140);
    moonGrad.addColorStop(0, this.stageId === 'temple' ? '#fecaca' : this.stageId === 'fortress' ? '#e0f2fe' : '#6ee7b7');
    moonGrad.addColorStop(0.45, cfg.accentColor);
    moonGrad.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = moonGrad;
    sctx.beginPath();
    sctx.arc(moonX, moonY, 140, 0, Math.PI * 2);
    sctx.fill();

    if (this.stageId === 'cavern') {
      sctx.fillStyle = '#040b09';
      sctx.beginPath();
      sctx.arc(moonX, moonY, 44, 0, Math.PI * 2);
      sctx.fill();
    }
    sctx.restore();

    // Layer 2: Distant mountains / temple silhouettes
    this.cacheFar.width = STAGE_WIDTH;
    this.cacheFar.height = LOGICAL_HEIGHT;
    const fctx = this.cacheFar.getContext('2d')!;
    fctx.fillStyle = this.stageId === 'temple' ? '#240b10' : this.stageId === 'fortress' ? '#0e2238' : '#081a15';
    fctx.beginPath();
    fctx.moveTo(0, GROUND_Y);
    for (let x = 0; x <= STAGE_WIDTH; x += 90) {
      const peak =
        this.stageId === 'temple'
          ? 240 + Math.sin(x * 0.008) * 65 + (x % 270 === 0 ? -75 : 0)
          : 220 + Math.cos(x * 0.011) * 95;
      fctx.lineTo(x, peak);
    }
    fctx.lineTo(STAGE_WIDTH, GROUND_Y);
    fctx.closePath();
    fctx.fill();

    // Layer 3: Midground ruined pillars, statues & spectator silhouettes
    this.cacheMid.width = STAGE_WIDTH;
    this.cacheMid.height = LOGICAL_HEIGHT;
    const mctx = this.cacheMid.getContext('2d')!;
    const pillarPositions = [170, 440, 740, 1060, 1360, 1630];
    pillarPositions.forEach((px, idx) => {
      const h = idx % 2 === 0 ? 410 : 340;
      const pGrad = mctx.createLinearGradient(px - 34, 0, px + 34, 0);
      pGrad.addColorStop(0, '#141114');
      pGrad.addColorStop(0.5, this.stageId === 'fortress' ? '#24374a' : this.stageId === 'cavern' ? '#162822' : '#2d1c1d');
      pGrad.addColorStop(1, '#090709');
      mctx.fillStyle = pGrad;
      mctx.fillRect(px - 34, GROUND_Y - h, 68, h);

      // Broken top & base plinth
      mctx.fillStyle = '#0f0c0e';
      mctx.fillRect(px - 44, GROUND_Y - 26, 88, 26);
      mctx.fillRect(px - 40, GROUND_Y - h, 80, 16);

      // Guardian statue silhouette between pillars
      if (idx < pillarPositions.length - 1) {
        const sx = (px + pillarPositions[idx + 1]) / 2;
        mctx.fillStyle = 'rgba(10, 8, 10, 0.72)';
        mctx.fillRect(sx - 20, GROUND_Y - 125, 40, 125);
        mctx.beginPath();
        mctx.arc(sx, GROUND_Y - 140, 16, 0, Math.PI * 2);
        mctx.fill();
      }
    });

    // Layer 4: Stone / Ice / Obsidian Arena Floor
    this.cacheFloor.width = STAGE_WIDTH;
    this.cacheFloor.height = LOGICAL_HEIGHT - GROUND_Y + 40;
    const flctx = this.cacheFloor.getContext('2d')!;
    const flGrad = flctx.createLinearGradient(0, 0, 0, this.cacheFloor.height);
    flGrad.addColorStop(0, cfg.floorColor);
    flGrad.addColorStop(1, '#050406');
    flctx.fillStyle = flGrad;
    flctx.fillRect(0, 0, STAGE_WIDTH, this.cacheFloor.height);

    // Perspective stone tiles
    flctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    flctx.lineWidth = 2;
    for (let x = 0; x <= STAGE_WIDTH; x += 120) {
      flctx.beginPath();
      flctx.moveTo(x, 0);
      flctx.lineTo(x + (x - STAGE_WIDTH / 2) * 0.25, this.cacheFloor.height);
      flctx.stroke();
    }
    flctx.beginPath();
    flctx.moveTo(0, 2);
    flctx.lineTo(STAGE_WIDTH, 2);
    flctx.stroke();

    // Pre-bake torch glow sprite
    this.cacheTorchGlow.width = 180;
    this.cacheTorchGlow.height = 180;
    const gctx = this.cacheTorchGlow.getContext('2d')!;
    const tGrad = gctx.createRadialGradient(90, 90, 4, 90, 90, 90);
    tGrad.addColorStop(0, '#ffffff');
    tGrad.addColorStop(0.28, cfg.accentColor);
    tGrad.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = tGrad;
    gctx.fillRect(0, 0, 180, 180);
  }

  public beginCameraTransform(ctx: CanvasRenderingContext2D): void {
    const shake = this.trauma * this.trauma * 18;
    const ox = (Math.random() - 0.5) * 2 * shake;
    const oy = (Math.random() - 0.5) * 2 * shake;

    ctx.save();
    ctx.translate(LOGICAL_WIDTH / 2 + ox, LOGICAL_HEIGHT / 2 + oy);
    ctx.scale(this.cameraZoom, this.cameraZoom);
    ctx.translate(-this.cameraX, -this.cameraY);
  }

  public renderBackground(ctx: CanvasRenderingContext2D, time: number, finishDim: boolean): void {
    // Sky fixed behind
    ctx.drawImage(this.cacheSky, 0, 0);

    // Far parallax
    ctx.save();
    const farOffset = -(this.cameraX - STAGE_WIDTH / 2) * 0.28 - (STAGE_WIDTH - LOGICAL_WIDTH) / 2;
    ctx.drawImage(this.cacheFar, farOffset, 0);
    ctx.restore();

    // World space layers
    this.beginCameraTransform(ctx);
    ctx.drawImage(this.cacheMid, 0, 0);
    ctx.drawImage(this.cacheFloor, 0, GROUND_Y);

    // Animated flickering fire braziers / frost beacons
    const cfg = STAGES[this.stageId];
    const torchPositions = [260, 600, 900, 1200, 1540];
    for (let i = 0; i < torchPositions.length; i++) {
      const tx = torchPositions[i];
      const ty = GROUND_Y - 185;
      const flicker = 0.85 + Math.sin(time * 16 + i * 2.1) * 0.15;

      // Brazier stand
      ctx.fillStyle = '#181416';
      ctx.fillRect(tx - 6, ty, 12, 185);
      ctx.fillStyle = '#292226';
      ctx.fillRect(tx - 18, ty - 6, 36, 10);

      // Flame / crystal glow (fast scaled pre-baked sprite)
      ctx.save();
      ctx.globalAlpha = 0.85 * flicker;
      const gSize = 180 * flicker;
      ctx.drawImage(this.cacheTorchGlow, tx - gSize / 2, ty - 18 - gSize / 2, gSize, gSize);
      ctx.restore();

      // Floor reflection pool
      ctx.fillStyle =
        this.stageId === 'temple'
          ? `rgba(249, 115, 22, ${0.12 * flicker})`
          : this.stageId === 'fortress'
          ? `rgba(56, 189, 248, ${0.12 * flicker})`
          : `rgba(16, 185, 129, ${0.12 * flicker})`;
      ctx.beginPath();
      ctx.ellipse(tx, GROUND_Y + 26, 52, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drifting fog band
    const fogOffset = Math.sin(time * 0.4) * 90;
    ctx.fillStyle = cfg.fogColor;
    ctx.fillRect(0, GROUND_Y - 70, STAGE_WIDTH, 75);
    ctx.fillRect(fogOffset, GROUND_Y - 35, STAGE_WIDTH, 45);

    // Ambient snow / embers
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      ctx.fillStyle =
        this.stageId === 'fortress'
          ? `rgba(224, 242, 254, ${m.alpha})`
          : this.stageId === 'cavern'
          ? `rgba(52, 211, 153, ${m.alpha})`
          : `rgba(251, 146, 60, ${m.alpha})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      ctx.fill();
    }

    if (finishDim) {
      ctx.fillStyle = 'rgba(70, 5, 10, 0.48)';
      ctx.fillRect(0, 0, STAGE_WIDTH, LOGICAL_HEIGHT);
    }

    ctx.restore();
  }

  public renderReflections(ctx: CanvasRenderingContext2D, p1x: number, p2x: number): void {
    this.beginCameraTransform(ctx);
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.beginPath();
    ctx.ellipse(p1x, GROUND_Y + 28, 36, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(p2x, GROUND_Y + 28, 36, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
