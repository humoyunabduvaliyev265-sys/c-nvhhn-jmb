import type { FighterId } from './types';
import { randRange } from './utils';

export type ParticleKind =
  | 'spark'
  | 'ember'
  | 'ice'
  | 'shadow'
  | 'dust'
  | 'ring'
  | 'dissolve';

export interface PooledParticle {
  active: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
}

export interface PooledProjectile {
  active: boolean;
  ownerIndex: 0 | 1;
  fighterId: FighterId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  chipDamage: number;
  hitstun: number;
  blockstun: number;
  knockbackX: number;
  isPull: boolean;
  isFreeze: boolean;
  enhanced: boolean;
  color: string;
  glow: string;
  life: number;
}

const PARTICLE_POOL_SIZE = 320;
const PROJECTILE_POOL_SIZE = 6;

export class EffectsPool {
  public particles: PooledParticle[];
  public projectiles: PooledProjectile[];
  private particleCursor = 0;

  constructor() {
    this.particles = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      kind: 'spark',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      alpha: 1,
      life: 0,
      maxLife: 1,
      color: '#ffffff',
      gravity: 0,
    }));

    this.projectiles = Array.from({ length: PROJECTILE_POOL_SIZE }, () => ({
      active: false,
      ownerIndex: 0,
      fighterId: 'ash_viper',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 22,
      damage: 80,
      chipDamage: 15,
      hitstun: 22,
      blockstun: 14,
      knockbackX: 200,
      isPull: false,
      isFreeze: false,
      enhanced: false,
      color: '#f97316',
      glow: '#fdba74',
      life: 0,
    }));
  }

  public clear(): void {
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
    }
    for (let i = 0; i < this.projectiles.length; i++) {
      this.projectiles[i].active = false;
    }
  }

  public hasActiveProjectile(ownerIndex: 0 | 1): boolean {
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (p.active && p.ownerIndex === ownerIndex) return true;
    }
    return false;
  }

  public spawnProjectile(cfg: Omit<PooledProjectile, 'active' | 'life'>): boolean {
    if (this.hasActiveProjectile(cfg.ownerIndex)) return false;
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (!p.active) {
        p.active = true;
        p.ownerIndex = cfg.ownerIndex;
        p.fighterId = cfg.fighterId;
        p.x = cfg.x;
        p.y = cfg.y;
        p.vx = cfg.vx;
        p.vy = cfg.vy;
        p.radius = cfg.radius;
        p.damage = cfg.damage;
        p.chipDamage = cfg.chipDamage;
        p.hitstun = cfg.hitstun;
        p.blockstun = cfg.blockstun;
        p.knockbackX = cfg.knockbackX;
        p.isPull = cfg.isPull;
        p.isFreeze = cfg.isFreeze;
        p.enhanced = cfg.enhanced;
        p.color = cfg.color;
        p.glow = cfg.glow;
        p.life = 2.4;
        return true;
      }
    }
    return false;
  }

  public spawnParticle(
    kind: ParticleKind,
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: string,
    gravity = 0
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.particles.length;
    p.active = true;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.alpha = 1;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.color = color;
    p.gravity = gravity;
  }

  public spawnHitBurst(x: number, y: number, color: string, heavy: boolean): void {
    const count = heavy ? 22 : 10;
    for (let i = 0; i < count; i++) {
      const angle = randRange(0, Math.PI * 2);
      const speed = randRange(heavy ? 140 : 80, heavy ? 520 : 280);
      this.spawnParticle(
        'spark',
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        randRange(3, heavy ? 8 : 5),
        randRange(0.18, heavy ? 0.42 : 0.28),
        i % 3 === 0 ? '#ffffff' : color,
        450
      );
    }
    if (heavy) {
      this.spawnParticle('ring', x, y, 0, 0, 14, 0.34, color, 0);
    }
  }

  public spawnDust(x: number, y: number, count = 6): void {
    for (let i = 0; i < count; i++) {
      this.spawnParticle(
        'dust',
        x + randRange(-20, 20),
        y - 4,
        randRange(-90, 90),
        randRange(-65, -15),
        randRange(6, 14),
        randRange(0.25, 0.45),
        'rgba(180, 165, 150, 0.65)',
        -30
      );
    }
  }

  public spawnFinisherDissolve(x: number, y: number, color: string): void {
    this.spawnParticle('ring', x, y - 80, 0, 0, 28, 0.65, '#ffffff', 0);
    this.spawnParticle('ring', x, y - 80, 0, 0, 18, 0.85, color, 0);
    for (let i = 0; i < 64; i++) {
      this.spawnParticle(
        'dissolve',
        x + randRange(-36, 36),
        y - randRange(10, 160),
        randRange(-190, 190),
        randRange(-320, -40),
        randRange(4, 11),
        randRange(0.65, 1.35),
        i % 3 === 0 ? '#ffffff' : color,
        -60
      );
    }
  }

  public update(dt: number, stageLeft: number, stageRight: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      if (p.kind === 'ring') {
        p.size += dt * 420;
      } else {
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      p.alpha = Math.max(0, p.life / p.maxLife);
    }

    for (let i = 0; i < this.projectiles.length; i++) {
      const pr = this.projectiles[i];
      if (!pr.active) continue;
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (Math.random() < 0.7) {
        this.spawnParticle(
          pr.isFreeze ? 'ice' : 'ember',
          pr.x,
          pr.y + randRange(-10, 10),
          -pr.vx * 0.12 + randRange(-30, 30),
          randRange(-40, 40),
          randRange(4, 9),
          0.24,
          pr.glow,
          0
        );
      }
      if (pr.life <= 0 || pr.x < stageLeft - 120 || pr.x > stageRight + 120) {
        pr.active = false;
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      ctx.save();
      ctx.globalAlpha = p.alpha;
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(2, 6 * p.alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'spark' || p.kind === 'dissolve') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * p.alpha), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (let i = 0; i < this.projectiles.length; i++) {
      const pr = this.projectiles[i];
      if (!pr.active) continue;
      ctx.save();
      ctx.translate(pr.x, pr.y);
      const dir = pr.vx >= 0 ? 1 : -1;
      ctx.scale(dir, 1);

      // Outer glow
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, pr.radius * 1.8);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, pr.glow);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius * 1.8, 0, Math.PI * 2);
      ctx.fill();

      if (pr.isPull) {
        // Flame spear shape with rope tail
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-48, 0);
        ctx.lineTo(12, 0);
        ctx.stroke();

        ctx.fillStyle = pr.glow;
        ctx.beginPath();
        ctx.moveTo(28, 0);
        ctx.lineTo(0, -10);
        ctx.lineTo(6, 0);
        ctx.lineTo(0, 10);
        ctx.closePath();
        ctx.fill();
      } else if (pr.isFreeze) {
        // Jagged ice crystal shard
        ctx.fillStyle = pr.color;
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(26, 0);
        ctx.lineTo(4, -14);
        ctx.lineTo(-22, -6);
        ctx.lineTo(-16, 0);
        ctx.lineTo(-22, 6);
        ctx.lineTo(4, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Shadow / Obsidian blade orb
        ctx.fillStyle = pr.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr.radius, pr.radius * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(4, 0, pr.radius * 0.45, pr.radius * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
