import {
  CHARACTERS,
  GRAVITY,
  GROUND_Y,
  MAX_METER,
  STAGE_LEFT,
  STAGE_RIGHT,
  THROW_TECH_WINDOW_FRAMES,
} from './constants';
import { applyWallBounce, computeHurtbox, computeWorldHitbox } from './combat';
import { getCharacterMoveData } from './moves';
import { drawFighterSkeleton, sampleFighterPose } from './skeleton';
import type {
  CharacterConfig,
  FighterId,
  FighterState,
  FighterStats,
  InputAction,
  InputSnapshot,
  MoveData,
  MoveId,
  Rect,
} from './types';
import { clamp } from './utils';

export class Fighter {
  public readonly index: 0 | 1;
  public id: FighterId;
  public config: CharacterConfig;

  public x = 400;
  public y = GROUND_Y;
  public prevX = 400;
  public prevY = GROUND_Y;
  public vx = 0;
  public vy = 0;
  public facing: 1 | -1 = 1;

  public health = 1000;
  public trailHealth = 1000;
  public meter = 0;
  public roundsWon = 0;

  public state: FighterState = 'idle';
  public stateFrame = 0;
  public stunFrames = 0;
  public freezeFrames = 0;
  public throwTechFrames = 0;
  public animTime = 0;
  public walkPhase = 0;

  public currentMove: MoveData | null = null;
  public moveFrame = 0;
  public moveHitConnected = false;
  public moveSpawnedProjectile = false;
  public moveTeleported = false;

  public comboHitsTaken = 0;
  public comboDamageTaken = 0;
  public comboCountGiven = 0;
  public comboDamageGiven = 0;
  public comboDisplayTimer = 0;
  public juggleHitsTaken = 0;
  public wallBounced = false;
  public hitFlash = 0;
  public holdingBlock = false;
  public justStartedBlockFrames = 0;
  public afterimageAlpha = 0;

  public stats: FighterStats = {
    damageDealt: 0,
    longestCombo: 0,
    perfectBlocks: 0,
    specialsUsed: 0,
  };

  public onWhoosh?: (pitch: number) => void;
  public onJump?: () => void;
  public onLand?: () => void;
  public onTeleport?: () => void;
  public onSpawnProjectile?: (fighter: Fighter, move: MoveData, enhanced: boolean) => void;
  public onDust?: (x: number, y: number, count: number) => void;

  constructor(index: 0 | 1, id: FighterId) {
    this.index = index;
    this.id = id;
    this.config = CHARACTERS[id];
    this.resetForRound(true);
  }

  public setCharacter(id: FighterId): void {
    this.id = id;
    this.config = CHARACTERS[id];
    this.roundsWon = 0;
    this.resetStats();
    this.resetForRound(true);
  }

  public resetStats(): void {
    this.stats = {
      damageDealt: 0,
      longestCombo: 0,
      perfectBlocks: 0,
      specialsUsed: 0,
    };
  }

  public resetForRound(resetMeter: boolean): void {
    this.x = this.index === 0 ? 640 : 1160;
    this.y = GROUND_Y;
    this.prevX = this.x;
    this.prevY = this.y;
    this.vx = 0;
    this.vy = 0;
    this.facing = this.index === 0 ? 1 : -1;
    this.health = this.config.maxHealth;
    this.trailHealth = this.config.maxHealth;
    if (resetMeter) this.meter = 0;
    this.state = 'idle';
    this.stateFrame = 0;
    this.stunFrames = 0;
    this.freezeFrames = 0;
    this.throwTechFrames = 0;
    this.currentMove = null;
    this.moveFrame = 0;
    this.moveHitConnected = false;
    this.moveSpawnedProjectile = false;
    this.moveTeleported = false;
    this.comboHitsTaken = 0;
    this.comboDamageTaken = 0;
    this.comboCountGiven = 0;
    this.comboDamageGiven = 0;
    this.comboDisplayTimer = 0;
    this.juggleHitsTaken = 0;
    this.wallBounced = false;
    this.hitFlash = 0;
    this.holdingBlock = false;
    this.justStartedBlockFrames = 0;
    this.afterimageAlpha = 0;
  }

  public isGrounded(): boolean {
    return this.y >= GROUND_Y - 0.5;
  }

  public isStunnedOrDown(): boolean {
    return (
      this.state === 'hitHigh' ||
      this.state === 'hitLow' ||
      this.state === 'juggle' ||
      this.state === 'knockdown' ||
      this.state === 'getup' ||
      this.state === 'dizzy' ||
      this.state === 'frozen' ||
      this.state === 'defeat' ||
      this.state === 'victory' ||
      this.state === 'throwTech'
    );
  }

  public canAct(): boolean {
    return !this.isStunnedOrDown() && this.state !== 'attack';
  }

  public getHurtbox(): Rect {
    return computeHurtbox(this.x, this.y, this.state, this.config.scale);
  }

  public getActiveHitbox(): Rect | null {
    if (this.state !== 'attack' || !this.currentMove) return null;
    const m = this.currentMove;
    if (this.moveFrame >= m.startup && this.moveFrame < m.startup + m.active) {
      return computeWorldHitbox(this.x, this.y, this.facing, this.config.scale, m.hitbox);
    }
    return null;
  }

  public startMove(moveId: MoveId, opponentX: number): boolean {
    const move = getCharacterMoveData(this.id, moveId);
    if (move.meterCost > this.meter) return false;

    // Only allow cancels during hit-connect window
    if (this.state === 'attack' && this.currentMove) {
      if (!this.moveHitConnected || !this.currentMove.cancelInto.includes(moveId)) {
        return false;
      }
    } else if (!this.canAct()) {
      return false;
    }

    if (move.meterCost > 0) {
      this.meter = clamp(this.meter - move.meterCost, 0, MAX_METER);
      this.stats.specialsUsed++;
    }

    this.state = 'attack';
    this.stateFrame = 0;
    this.currentMove = move;
    this.moveFrame = 0;
    this.moveHitConnected = false;
    this.moveSpawnedProjectile = false;
    this.moveTeleported = false;

    if (move.isGrab) {
      this.throwTechFrames = THROW_TECH_WINDOW_FRAMES;
    }

    if (move.lungeSpeed) {
      this.vx = this.facing * move.lungeSpeed;
    } else if (!this.isGrounded() && move.isDiveKick) {
      this.vx = this.facing * 460;
      this.vy = 540;
    } else if (this.isGrounded()) {
      this.vx = 0;
    }

    // Face opponent on attack start
    if (Math.abs(opponentX - this.x) > 8) {
      this.facing = opponentX >= this.x ? 1 : -1;
    }

    this.onWhoosh?.(moveId.includes('light') ? 1.25 : 0.85);
    return true;
  }

  public updateInputAndState(
    input: InputSnapshot,
    consumeBuffer: (action: InputAction) => boolean,
    opponent: Fighter,
    canFinishOpponent: boolean,
    canControl: boolean
  ): void {
    if (!canControl) {
      this.holdingBlock = false;
      if (this.canAct() && this.isGrounded()) {
        this.vx = 0;
        if (this.state !== 'victory' && this.state !== 'defeat' && this.state !== 'dizzy') {
          this.state = 'idle';
        }
      }
      return;
    }

    this.holdingBlock = input.block;
    if (input.block && this.justStartedBlockFrames === 0) {
      this.justStartedBlockFrames = 8;
    }

    const dist = Math.abs(opponent.x - this.x);

    // Finisher trigger during FINISH HIM!
    if (canFinishOpponent && (input.special && input.lp) && dist < 240 && this.isGrounded()) {
      if (this.startMove('finisher', opponent.x)) return;
    }

    // Attempt buffered / combo attacks first
    const wantsUltimate = input.special && input.hp && this.meter >= 100;
    const wantsEnhanced = input.special && input.block && this.meter >= 50;
    const wantsThrow = input.lp && input.lk && this.isGrounded() && dist < 120;

    if (this.isGrounded()) {
      if (wantsUltimate && this.startMove('ultimate', opponent.x)) return;
      if (wantsEnhanced && this.startMove('enhancedSpecial1', opponent.x)) return;

      if (consumeBuffer('special')) {
        const useSecond = input.down || (this.facing === 1 ? input.right : input.left);
        const chosen: MoveId = useSecond && this.id !== 'ash_viper' ? 'special2' : 'special1';
        if (this.startMove(chosen, opponent.x)) return;
      }

      if (wantsThrow && this.startMove('throwAttempt', opponent.x)) {
        consumeBuffer('lp');
        consumeBuffer('lk');
        return;
      }

      if (consumeBuffer('hp')) {
        const moveId: MoveId = input.down ? 'uppercut' : 'heavyPunch';
        if (this.startMove(moveId, opponent.x)) return;
      }
      if (consumeBuffer('hk')) {
        const moveId: MoveId = input.down ? 'lowSweep' : 'heavyKick';
        if (this.startMove(moveId, opponent.x)) return;
      }
      if (consumeBuffer('lp')) {
        if (this.startMove('lightPunch', opponent.x)) return;
      }
      if (consumeBuffer('lk')) {
        const moveId: MoveId = input.down ? 'lowSweep' : 'lightKick';
        if (this.startMove(moveId, opponent.x)) return;
      }
    } else {
      // Airborne attacks
      if (consumeBuffer('special') && this.id === 'ash_viper') {
        if (this.startMove('special2', opponent.x)) return;
      }
      if (consumeBuffer('lk') || consumeBuffer('hk') || consumeBuffer('lp') || consumeBuffer('hp')) {
        if (this.startMove('airKick', opponent.x)) return;
      }
    }

    // Movement & Blocking when idle/walking/crouching
    if (!this.canAct()) return;

    if (this.isGrounded()) {
      // Auto-face opponent while standing/crouching
      if (Math.abs(opponent.x - this.x) > 10) {
        this.facing = opponent.x >= this.x ? 1 : -1;
      }

      if (input.block) {
        this.vx = 0;
        this.state = input.down ? 'blockCrouch' : 'blockStand';
        return;
      }

      if (input.up || consumeBuffer('up')) {
        this.vy = this.config.jumpVelocity;
        this.y = GROUND_Y - 1;
        this.vx = input.left ? -this.config.walkSpeed * 0.92 : input.right ? this.config.walkSpeed * 0.92 : 0;
        this.state = 'jump';
        this.stateFrame = 0;
        this.onJump?.();
        this.onDust?.(this.x, GROUND_Y, 5);
        return;
      }

      if (input.down) {
        this.vx = 0;
        this.state = 'crouch';
        return;
      }

      let moveDir = 0;
      if (input.left) moveDir -= 1;
      if (input.right) moveDir += 1;

      if (moveDir !== 0) {
        const isForward = moveDir === this.facing;
        this.vx = moveDir * this.config.walkSpeed * (isForward ? 1 : 0.8);
        this.state = isForward ? 'walkFwd' : 'walkBack';
      } else {
        this.vx = 0;
        this.state = 'idle';
      }
    }
  }

  public stepFixed(dt: number, opponent: Fighter): void {
    this.prevX = this.x;
    this.prevY = this.y;
    this.animTime += dt;
    this.stateFrame++;

    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.justStartedBlockFrames > 0) this.justStartedBlockFrames--;
    if (this.throwTechFrames > 0) this.throwTechFrames--;
    if (this.afterimageAlpha > 0) this.afterimageAlpha = Math.max(0, this.afterimageAlpha - dt * 2.5);

    if (this.comboDisplayTimer > 0) {
      this.comboDisplayTimer -= dt;
      if (this.comboDisplayTimer <= 0) {
        this.comboCountGiven = 0;
        this.comboDamageGiven = 0;
      }
    }

    // Delayed damage trail decay
    if (this.trailHealth > this.health) {
      this.trailHealth = Math.max(this.health, this.trailHealth - 260 * dt);
    }

    // Frozen state
    if (this.state === 'frozen') {
      this.freezeFrames--;
      this.vx *= 0.85;
      if (this.freezeFrames <= 0) {
        this.state = this.isGrounded() ? 'idle' : 'juggle';
        this.stateFrame = 0;
      }
    }

    // Active attack frame progression
    if (this.state === 'attack' && this.currentMove) {
      this.moveFrame++;
      const m = this.currentMove;

      // Spawn projectile on startup completion
      if (m.isProjectile && !this.moveSpawnedProjectile && this.moveFrame === m.startup) {
        this.moveSpawnedProjectile = true;
        this.onSpawnProjectile?.(this, m, m.id === 'enhancedSpecial1');
      }

      // Shadow Fang teleport strike behind opponent
      if (m.isTeleport && !this.moveTeleported && this.moveFrame === Math.floor(m.startup * 0.65)) {
        this.moveTeleported = true;
        this.afterimageAlpha = 0.85;
        const behindOffset = -opponent.facing * 92;
        this.x = clamp(opponent.x + behindOffset, STAGE_LEFT + 20, STAGE_RIGHT - 20);
        this.facing = opponent.x >= this.x ? 1 : -1;
        this.onTeleport?.();
        this.onDust?.(this.x, this.y, 6);
      }

      // Friction during slide / lunge
      if (this.isGrounded()) {
        this.vx *= 0.88;
      }

      const totalFrames = m.startup + m.active + m.recovery;
      if (this.moveFrame >= totalFrames) {
        this.currentMove = null;
        this.moveFrame = 0;
        this.state = this.isGrounded() ? 'idle' : 'jump';
        this.stateFrame = 0;
        this.vx = 0;
      }
    }

    // Hitstun / Blockstun / Knockdown / Getup transitions
    if (this.state === 'hitHigh' || this.state === 'hitLow' || this.state === 'blockStand' || this.state === 'blockCrouch' || this.state === 'throwTech') {
      if (this.isGrounded()) {
        this.vx *= 0.84;
      }
      if (this.state === 'hitHigh' || this.state === 'hitLow' || this.state === 'throwTech') {
        this.stunFrames--;
        if (this.stunFrames <= 0) {
          this.state = 'idle';
          this.stateFrame = 0;
          this.comboHitsTaken = 0;
          this.comboDamageTaken = 0;
          this.juggleHitsTaken = 0;
        }
      } else if (this.stunFrames > 0) {
        this.stunFrames--;
        if (this.stunFrames <= 0 && !this.holdingBlock) {
          this.state = 'idle';
          this.stateFrame = 0;
        }
      }
    } else if (this.state === 'knockdown') {
      this.vx *= 0.82;
      if (this.stateFrame >= 36 && this.health > 0) {
        this.state = 'getup';
        this.stateFrame = 0;
      }
    } else if (this.state === 'getup') {
      if (this.stateFrame >= 18) {
        this.state = 'idle';
        this.stateFrame = 0;
        this.comboHitsTaken = 0;
        this.comboDamageTaken = 0;
        this.juggleHitsTaken = 0;
        this.wallBounced = false;
      }
    }

    // Physics integration
    if (!this.isGrounded() || this.vy < 0) {
      this.vy += GRAVITY * dt;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Walk cycle phase
    if (this.state === 'walkFwd' || this.state === 'walkBack') {
      this.walkPhase += Math.abs(this.vx) * dt * 0.036;
    }

    // Wall bounce during juggle/knockback
    if (this.state === 'juggle' || this.state === 'hitHigh') {
      const bounced = applyWallBounce(this.x, this.vx, this.y, this.wallBounced);
      this.x = bounced.x;
      this.vx = bounced.vx;
      this.wallBounced = bounced.bounced;
    } else {
      this.x = clamp(this.x, STAGE_LEFT, STAGE_RIGHT);
    }

    // Ground landing
    if (this.y >= GROUND_Y) {
      const wasAir = this.prevY < GROUND_Y - 2;
      this.y = GROUND_Y;
      this.vy = 0;
      if (wasAir) {
        this.onLand?.();
        this.onDust?.(this.x, GROUND_Y, 6);
        if (this.state === 'juggle') {
          this.state = 'knockdown';
          this.stateFrame = 0;
          this.vx *= 0.5;
        } else if (this.state === 'jump' || (this.state === 'attack' && this.currentMove?.id === 'airKick')) {
          this.currentMove = null;
          this.state = 'idle';
          this.stateFrame = 0;
          this.vx = 0;
        }
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, alpha: number, torchX: number): void {
    const drawX = this.prevX + (this.x - this.prevX) * alpha;
    const drawY = this.prevY + (this.y - this.prevY) * alpha;
    const totalMoveFrames = this.currentMove
      ? this.currentMove.startup + this.currentMove.active + this.currentMove.recovery
      : 1;
    const moveProgress = this.currentMove ? this.moveFrame / totalMoveFrames : 0;

    const pose = sampleFighterPose(
      this.state,
      this.currentMove?.id ?? null,
      this.stateFrame,
      this.animTime,
      moveProgress,
      this.walkPhase
    );

    if (this.afterimageAlpha > 0.05) {
      drawFighterSkeleton(ctx, {
        id: this.id,
        x: drawX - this.facing * 32,
        y: drawY,
        facing: this.facing,
        pose,
        animTime: this.animTime,
        velX: this.vx,
        hitFlash: 0,
        frozen: false,
        armorFlash: false,
        alpha: this.afterimageAlpha * 0.45,
        torchLightX: torchX,
      });
    }

    const hasArmor =
      this.state === 'attack' &&
      Boolean(this.currentMove?.isArmor) &&
      this.moveFrame < (this.currentMove?.startup ?? 0) + (this.currentMove?.active ?? 0);

    drawFighterSkeleton(ctx, {
      id: this.id,
      x: drawX,
      y: drawY,
      facing: this.facing,
      pose,
      animTime: this.animTime,
      velX: this.vx,
      hitFlash: this.hitFlash,
      frozen: this.state === 'frozen',
      armorFlash: hasArmor,
      alpha: this.state === 'defeat' && this.stateFrame > 45 ? Math.max(0.25, 1 - (this.stateFrame - 45) / 60) : 1,
      torchLightX: torchX,
    });
  }
}
