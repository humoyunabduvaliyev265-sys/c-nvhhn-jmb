import { AIController } from './ai';
import { AudioEngine } from './audio';
import {
  canJuggleHit,
  canThrowTech,
  computeScaledDamage,
  evaluateRoundOutcome,
  isBlockedCorrectly,
  rectsOverlap,
  resolvePushboxes,
} from './combat';
import {
  ARCADE_LADDER,
  FINISH_TIME_SECONDS,
  FIXED_TIMESTEP,
  GROUND_Y,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  MAX_DELTA_TIME,
  MAX_DPR,
  MAX_METER,
  ROUND_TIME_SECONDS,
} from './constants';
import { Fighter } from './fighter';
import { renderGameHud } from './hud';
import { InputManager } from './input';
import { EffectsPool, type PooledProjectile } from './particles';
import { StageRenderer } from './stage';
import type {
  Difficulty,
  FighterId,
  GameMode,
  GameScreen,
  MatchResult,
  MoveData,
  RoundPhase,
  Settings,
  StageId,
} from './types';
import { clamp, safeLoadRecords, safeSaveRecords } from './utils';

export interface EngineCallbacks {
  onScreenChange: (screen: GameScreen) => void;
  onMatchResult: (result: MatchResult) => void;
  onArcadeProgress: (stageIndex: number, totalStages: number) => void;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  public audio: AudioEngine;
  public effects: EffectsPool;
  public stage: StageRenderer;
  public input: InputManager;
  public ai: AIController;

  public p1: Fighter;
  public p2: Fighter;

  public screen: GameScreen = 'menu';
  public mode: GameMode = 'arcade';
  public difficulty: Difficulty = 'normal';
  public stageId: StageId = 'temple';
  public settings: Settings;

  public roundNumber = 1;
  public phase: RoundPhase = 'intro';
  public phaseTimer = 0;
  public roundTimer = ROUND_TIME_SECONDS;
  public finishTimer = FINISH_TIME_SECONDS;
  public matchElapsed = 0;

  public arcadeIndex = 0;
  public p1TookDamageInMatch = false;
  public p2TookDamageInMatch = false;
  public pendingFinishWinner: 0 | 1 | null = null;
  public announcement = '';
  public subAnnouncement = '';

  private hitstopFrames = 0;
  private slowMoTimer = 0;
  private screenFlashAlpha = 0;
  private zoomBoost = 0;
  private totalTime = 0;
  private accumulator = 0;
  private lastRafTime = 0;
  private rafId = 0;
  private running = false;
  private detachInput: (() => void) | null = null;

  constructor(canvas: HTMLCanvasElement, settings: Settings, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.settings = settings;
    this.callbacks = callbacks;

    this.audio = new AudioEngine();
    this.audio.setVolumes(settings.muted, settings.musicVolume, settings.sfxVolume);
    this.effects = new EffectsPool();
    this.stage = new StageRenderer();
    this.input = new InputManager(settings);
    this.ai = new AIController(this.difficulty);

    this.p1 = new Fighter(0, 'ash_viper');
    this.p2 = new Fighter(1, 'frost_reaper');
    this.wireFighterEvents(this.p1);
    this.wireFighterEvents(this.p2);
  }

  private wireFighterEvents(f: Fighter): void {
    f.onWhoosh = (pitch) => this.audio.playWhoosh(pitch);
    f.onJump = () => this.audio.playJump();
    f.onLand = () => this.audio.playLand();
    f.onTeleport = () => this.audio.playTeleport();
    f.onDust = (x, y, count) => this.effects.spawnDust(x, y, count);
    f.onSpawnProjectile = (fighter, move, enhanced) => {
      const pal = fighter.config.palette;
      const spawned = this.effects.spawnProjectile({
        ownerIndex: fighter.index,
        fighterId: fighter.id,
        x: fighter.x + fighter.facing * 56,
        y: fighter.y - 102 * fighter.config.scale,
        vx: fighter.facing * (enhanced ? 780 : 620),
        vy: 0,
        radius: enhanced ? 28 : 20,
        damage: move.damage,
        chipDamage: move.chipDamage,
        hitstun: move.hitstun,
        blockstun: move.blockstun,
        knockbackX: move.knockbackX,
        isPull: Boolean(move.isPull),
        isFreeze: Boolean(move.isFreeze),
        enhanced,
        color: pal.primary,
        glow: pal.glow,
      });
      if (spawned) {
        this.audio.playProjectile();
      }
    };
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.resizeCanvas();
    this.detachInput = this.input.attach(this.canvas);
    this.lastRafTime = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      this.tick(now);
      this.rafId = window.requestAnimationFrame(loop);
    };
    this.rafId = window.requestAnimationFrame(loop);
  }

  public destroy(): void {
    this.running = false;
    window.cancelAnimationFrame(this.rafId);
    this.detachInput?.();
    this.audio.stopMusic();
  }

  public resizeCanvas(): void {
    const parent = this.canvas.parentElement;
    const availW = parent ? parent.clientWidth : window.innerWidth;
    const availH = parent ? parent.clientHeight : window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

    const targetAspect = LOGICAL_WIDTH / LOGICAL_HEIGHT;
    const windowAspect = availW / Math.max(1, availH);

    let cssW = availW;
    let cssH = availH;
    if (windowAspect > targetAspect) {
      cssH = availH;
      cssW = Math.floor(availH * targetAspect);
    } else {
      cssW = availW;
      cssH = Math.floor(availW / targetAspect);
    }

    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.canvas.width = Math.round(LOGICAL_WIDTH * dpr);
    this.canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public applySettings(next: Settings): void {
    this.settings = next;
    this.audio.setVolumes(next.muted, next.musicVolume, next.sfxVolume);
    this.input.updateSettings(next, this.mode);
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    this.callbacks.onScreenChange(screen);
    if (screen === 'menu' || screen === 'select') {
      this.audio.setMusicMode('idle');
    } else if (screen === 'fight') {
      this.audio.setMusicMode(this.phase === 'finish' ? 'finish' : 'fight');
    }
  }

  public toggleDebugHitboxes(): void {
    this.settings.debugHitboxes = !this.settings.debugHitboxes;
  }

  public startMatch(params: {
    mode: GameMode;
    p1Id: FighterId;
    p2Id: FighterId;
    difficulty: Difficulty;
    stageId: StageId;
    arcadeIndex?: number;
  }): void {
    this.mode = params.mode;
    this.difficulty = params.difficulty;
    this.ai.setDifficulty(params.difficulty);
    this.arcadeIndex = params.arcadeIndex ?? 0;

    const actualP2: FighterId =
      params.mode === 'arcade'
        ? this.pickArcadeOpponent(params.p1Id, this.arcadeIndex)
        : params.p2Id;
    const actualStage: StageId =
      params.mode === 'arcade'
        ? (['temple', 'fortress', 'cavern', 'temple', 'cavern'][this.arcadeIndex] as StageId)
        : params.stageId;

    this.stageId = actualStage;
    this.stage.setStage(actualStage);
    this.p1.setCharacter(params.p1Id);
    this.p2.setCharacter(actualP2);
    this.input.updateSettings(this.settings, this.mode);

    this.roundNumber = 1;
    this.matchElapsed = 0;
    this.p1TookDamageInMatch = false;
    this.p2TookDamageInMatch = false;
    this.pendingFinishWinner = null;

    this.callbacks.onArcadeProgress(this.arcadeIndex, ARCADE_LADDER.length);
    this.beginRound(true);
    this.setScreen('fight');
  }

  private pickArcadeOpponent(p1Id: FighterId, idx: number): FighterId {
    if (idx >= ARCADE_LADDER.length - 1) return 'dark_overlord';
    const pool = ARCADE_LADDER.slice(0, 4).filter((id) => id !== p1Id);
    if (idx < pool.length) return pool[idx];
    return p1Id === 'ash_viper' ? 'frost_reaper' : 'ash_viper';
  }

  private beginRound(resetMeter: boolean): void {
    this.p1.resetForRound(resetMeter);
    this.p2.resetForRound(resetMeter);
    this.effects.clear();
    this.ai.reset();
    this.roundTimer = ROUND_TIME_SECONDS;
    this.finishTimer = FINISH_TIME_SECONDS;
    this.hitstopFrames = 0;
    this.slowMoTimer = 0;
    this.screenFlashAlpha = 0;
    this.zoomBoost = 0;
    this.input.clearAll();

    if (this.mode === 'training') {
      this.phase = 'fight';
      this.phaseTimer = 0;
      this.announcement = '';
      this.subAnnouncement = '';
      this.p1.meter = MAX_METER;
      this.p2.meter = MAX_METER;
    } else {
      this.phase = 'intro';
      this.phaseTimer = 2.0;
      this.announcement =
        this.p2.id === 'dark_overlord' && this.roundNumber === 1
          ? 'FINAL BOSS'
          : `ROUND ${this.roundNumber}`;
      this.subAnnouncement = `${this.p1.config.name.toUpperCase()} VS ${this.p2.config.name.toUpperCase()}`;
      this.audio.playGong();
      this.audio.playAnnouncerSting('round');
    }
  }

  private tick(now: number): void {
    const rawDt = (now - this.lastRafTime) / 1000;
    this.lastRafTime = now;
    const clampedDt = Math.min(Math.max(rawDt, 0), MAX_DELTA_TIME);
    this.totalTime += clampedDt;

    if (this.screen === 'fight') {
      const simScale = this.slowMoTimer > 0 ? 0.35 : 1;
      if (this.slowMoTimer > 0) this.slowMoTimer = Math.max(0, this.slowMoTimer - clampedDt);
      if (this.screenFlashAlpha > 0) {
        this.screenFlashAlpha = Math.max(0, this.screenFlashAlpha - clampedDt * 1.9);
      }
      this.zoomBoost = Math.max(0, this.zoomBoost - clampedDt * 0.6);

      this.accumulator += clampedDt * simScale;
      let substeps = 0;
      while (this.accumulator >= FIXED_TIMESTEP && substeps < 5) {
        this.stepSimulation(FIXED_TIMESTEP);
        this.accumulator -= FIXED_TIMESTEP;
        substeps++;
      }
      this.stage.updateCamera(
        clampedDt,
        this.p1.x,
        this.p2.x,
        this.p1.y,
        this.p2.y,
        this.zoomBoost
      );
    } else if (this.screen === 'menu' || this.screen === 'select') {
      // Live world ambient pan on Title / Select screens
      this.p1.animTime += clampedDt;
      this.p2.animTime += clampedDt;
      this.stage.updateCamera(clampedDt, 650 + Math.sin(this.totalTime * 0.35) * 140, 1150, GROUND_Y, GROUND_Y, -0.05);
    }

    const alpha = clamp(this.accumulator / FIXED_TIMESTEP, 0, 1);
    if (this.screen !== 'select' && this.screen !== 'result' && this.screen !== 'pause') {
      this.render(alpha);
    }
  }

  private stepSimulation(dt: number): void {
    if (this.hitstopFrames > 0) {
      this.hitstopFrames--;
      return;
    }

    // Round phase timers
    if (this.phase === 'intro') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0.7 && this.announcement !== 'FIGHT!') {
        this.announcement = 'FIGHT!';
        this.subAnnouncement = '';
        this.audio.playAnnouncerSting('fight');
      }
      if (this.phaseTimer <= 0) {
        this.phase = 'fight';
        this.announcement = '';
        this.subAnnouncement = '';
      }
    } else if (this.phase === 'fight') {
      if (this.mode !== 'training') {
        this.roundTimer = Math.max(0, this.roundTimer - dt);
        this.matchElapsed += dt;
      } else {
        // Training mode regenerates health and meter after combo ends
        if (this.p2.comboHitsTaken === 0 && this.p2.state === 'idle') {
          this.p2.health = Math.min(this.p2.config.maxHealth, this.p2.health + 180 * dt);
        }
        this.p1.health = this.p1.config.maxHealth;
        this.p1.meter = Math.min(MAX_METER, this.p1.meter + 15 * dt);
      }
    } else if (this.phase === 'finish') {
      this.finishTimer -= dt;
      if (this.finishTimer <= 0) {
        this.completeMatchAfterFinish(false);
      }
    } else if (this.phase === 'ko' || this.phase === 'roundEnd' || this.phase === 'victory') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.advanceAfterRoundPhase();
      }
    }

    // Sample inputs
    const canControl = this.phase === 'fight' || this.phase === 'finish';
    const p1CanAct = canControl && (this.phase !== 'finish' || this.pendingFinishWinner === 0);
    const p2CanAct = canControl && (this.phase !== 'finish' || this.pendingFinishWinner === 1);

    const p1Snap = this.input.samplePlayer(0, this.mode);
    this.p1.updateInputAndState(
      p1Snap,
      (act) => this.input.consumeAction(0, act),
      this.p2,
      this.phase === 'finish' && this.pendingFinishWinner === 0,
      p1CanAct
    );

    if (this.mode === 'versus') {
      const p2Snap = this.input.samplePlayer(1, this.mode);
      this.p2.updateInputAndState(
        p2Snap,
        (act) => this.input.consumeAction(1, act),
        this.p1,
        this.phase === 'finish' && this.pendingFinishWinner === 1,
        p2CanAct
      );
    } else if (this.mode === 'arcade') {
      const incoming = this.effects.hasActiveProjectile(0);
      const aiOut = this.ai.update(this.p2, this.p1, incoming, this.phase === 'finish');
      this.input.pushAISnapshot(1, aiOut.snapshot);
      this.p2.updateInputAndState(
        aiOut.snapshot,
        (act) => this.input.consumeAction(1, act),
        this.p1,
        false,
        p2CanAct
      );
    } else {
      // Training dummy stands or blocks if desired
      this.p2.updateInputAndState(
        {
          left: false,
          right: false,
          up: false,
          down: false,
          lp: false,
          hp: false,
          lk: false,
          hk: false,
          block: false,
          special: false,
        },
        () => false,
        this.p1,
        false,
        false
      );
    }

    // Step physics
    this.p1.stepFixed(dt, this.p2);
    this.p2.stepFixed(dt, this.p1);

    // Pushbox separation
    const pushed = resolvePushboxes(
      this.p1.x,
      this.p1.y,
      this.p2.x,
      this.p2.y,
      this.p1.config.scale,
      this.p2.config.scale
    );
    this.p1.x = pushed.x1;
    this.p2.x = pushed.x2;

    // Combat collision resolution
    if (this.phase === 'fight' || this.phase === 'finish') {
      this.resolveMeleeHit(this.p1, this.p2);
      this.resolveMeleeHit(this.p2, this.p1);
      this.resolveProjectiles();
    }

    this.effects.update(dt, 74, 1726);

    // Check KO / Timeout during active fight
    if (this.phase === 'fight' && this.mode !== 'training') {
      const winner = evaluateRoundOutcome(
        this.p1.health,
        this.p1.config.maxHealth,
        this.p2.health,
        this.p2.config.maxHealth,
        this.roundTimer
      );
      if (winner !== null) {
        this.handleRoundEnded(winner);
      }
    }
  }

  private resolveMeleeHit(attacker: Fighter, defender: Fighter): void {
    if (attacker.state !== 'attack' || !attacker.currentMove || attacker.moveHitConnected) return;
    if (attacker.currentMove.isProjectile) return;

    const hitbox = attacker.getActiveHitbox();
    if (!hitbox) return;
    const hurtbox = defender.getHurtbox();
    if (!rectsOverlap(hitbox, hurtbox)) return;

    const move = attacker.currentMove;

    // Finisher execution
    if (this.phase === 'finish' && move.isFinisher) {
      attacker.moveHitConnected = true;
      this.executeFinisher(attacker, defender);
      return;
    }

    // Ignore normal hits on dizzy target unless finisher
    if (this.phase === 'finish') return;

    // Throw tech check
    if (canThrowTech(defender.throwTechFrames, move)) {
      attacker.moveHitConnected = true;
      attacker.state = 'throwTech';
      attacker.stunFrames = 16;
      attacker.vx = -attacker.facing * 260;
      defender.state = 'throwTech';
      defender.stunFrames = 16;
      defender.vx = -defender.facing * 260;
      this.audio.playBlock();
      this.effects.spawnHitBurst((attacker.x + defender.x) / 2, defender.y - 100, '#fde047', false);
      this.announcement = 'THROW TECH!';
      window.setTimeout(() => {
        if (this.announcement === 'THROW TECH!') this.announcement = '';
      }, 650);
      return;
    }

    // Juggle cap check
    const inAir = !defender.isGrounded();
    if (!canJuggleHit(inAir, defender.juggleHitsTaken, move)) {
      return;
    }

    attacker.moveHitConnected = true;
    const blocked = isBlockedCorrectly(defender.state, defender.holdingBlock, move.hitLevel);

    this.applyHitResult(attacker, defender, move, blocked);
  }

  private resolveProjectiles(): void {
    const projs = this.effects.projectiles;
    // Projectile vs Projectile trading / canceling
    for (let i = 0; i < projs.length; i++) {
      const a = projs[i];
      if (!a.active) continue;
      for (let j = i + 1; j < projs.length; j++) {
        const b = projs[j];
        if (!b.active || a.ownerIndex === b.ownerIndex) continue;
        if (Math.hypot(a.x - b.x, a.y - b.y) < a.radius + b.radius) {
          this.effects.spawnHitBurst((a.x + b.x) / 2, (a.y + b.y) / 2, '#ffffff', true);
          this.audio.playBlock();
          if (a.enhanced && !b.enhanced) {
            b.active = false;
          } else if (b.enhanced && !a.enhanced) {
            a.active = false;
          } else {
            a.active = false;
            b.active = false;
          }
        }
      }
    }

    // Projectile vs Fighter
    for (let i = 0; i < projs.length; i++) {
      const p = projs[i];
      if (!p.active) continue;
      const attacker = p.ownerIndex === 0 ? this.p1 : this.p2;
      const defender = p.ownerIndex === 0 ? this.p2 : this.p1;
      const box = {
        x: p.x - p.radius,
        y: p.y - p.radius,
        w: p.radius * 2,
        h: p.radius * 2,
      };
      if (rectsOverlap(box, defender.getHurtbox())) {
        p.active = false;
        const blocked = isBlockedCorrectly(defender.state, defender.holdingBlock, 'mid');
        this.applyProjectileImpact(attacker, defender, p, blocked);
      }
    }
  }

  private applyProjectileImpact(
    attacker: Fighter,
    defender: Fighter,
    proj: PooledProjectile,
    blocked: boolean
  ): void {
    const dmg = computeScaledDamage(
      proj.damage,
      defender.comboHitsTaken,
      blocked,
      proj.chipDamage
    );
    this.recordDamage(attacker, defender, dmg, blocked);

    if (blocked) {
      defender.stunFrames = proj.blockstun;
      defender.state = defender.state === 'blockCrouch' ? 'blockCrouch' : 'blockStand';
      defender.vx = Math.sign(proj.vx) * 180;
      defender.meter = Math.max(0, defender.meter - 4);
      this.audio.playBlock();
      this.effects.spawnHitBurst(proj.x, proj.y, '#7dd3fc', false);
      return;
    }

    this.audio.playHit(true);
    this.effects.spawnHitBurst(proj.x, proj.y, proj.glow, true);
    this.hitstopFrames = 4;
    this.stage.addTrauma(0.28);

    if (proj.isFreeze) {
      defender.state = 'frozen';
      defender.freezeFrames = 60;
      this.audio.playFreeze();
    } else if (proj.isPull) {
      defender.state = 'hitHigh';
      defender.stunFrames = proj.hitstun + 8;
      defender.vx = -Math.sign(proj.vx) * 440;
    } else {
      defender.state = 'hitHigh';
      defender.stunFrames = proj.hitstun;
      defender.vx = Math.sign(proj.vx) * proj.knockbackX;
    }
  }

  private applyHitResult(
    attacker: Fighter,
    defender: Fighter,
    move: MoveData,
    blocked: boolean
  ): void {
    const dmg = computeScaledDamage(
      move.damage,
      defender.comboHitsTaken,
      blocked,
      move.chipDamage
    );
    this.recordDamage(attacker, defender, dmg, blocked);

    const impactX = (attacker.x + defender.x) / 2;
    const impactY = defender.y - 105;

    if (blocked) {
      defender.stunFrames = move.blockstun;
      defender.state = defender.state === 'blockCrouch' ? 'blockCrouch' : 'blockStand';
      defender.vx = attacker.facing * Math.min(260, move.knockbackX * 0.65);
      defender.meter = Math.max(0, defender.meter - 4);
      if (defender.justStartedBlockFrames > 0) {
        defender.stats.perfectBlocks++;
      }
      this.audio.playBlock();
      this.effects.spawnHitBurst(impactX, impactY, '#93c5fd', false);
      this.hitstopFrames = 2;
      return;
    }

    // Check if defender had super armor
    const defenderArmored =
      defender.state === 'attack' &&
      Boolean(defender.currentMove?.isArmor) &&
      defender.moveFrame < (defender.currentMove?.startup ?? 0) + (defender.currentMove?.active ?? 0);

    const heavy = Boolean(
      move.damage >= 80 || move.isLauncher || move.isUltimate || move.isSlam
    );
    this.audio.playHit(heavy);
    this.effects.spawnHitBurst(impactX, impactY, attacker.config.palette.glow, heavy);
    defender.hitFlash = 0.08;
    this.hitstopFrames = heavy ? 5 : 3;
    this.stage.addTrauma(heavy ? 0.36 : 0.14);
    if (heavy || move.isUltimate) {
      this.zoomBoost = move.isUltimate ? 0.18 : 0.08;
    }

    if (defenderArmored && !move.isGrab && !move.isUltimate) {
      return;
    }

    const inAir = !defender.isGrounded();
    if (inAir) {
      defender.juggleHitsTaken++;
    }

    defender.currentMove = null;
    defender.moveFrame = 0;

    if (move.isLauncher || inAir || move.knockbackY < -100) {
      defender.state = 'juggle';
      defender.vy = move.knockbackY || -440;
      defender.y = Math.min(defender.y, GROUND_Y - 4);
      defender.vx = attacker.facing * move.knockbackX;
      defender.stunFrames = move.hitstun;
    } else if (move.isSweep) {
      defender.state = 'knockdown';
      defender.stateFrame = 0;
      defender.vx = attacker.facing * move.knockbackX;
    } else {
      defender.state = move.hitLevel === 'low' ? 'hitLow' : 'hitHigh';
      defender.stunFrames = move.hitstun;
      defender.vx = attacker.facing * move.knockbackX;
    }
  }

  private recordDamage(attacker: Fighter, defender: Fighter, dmg: number, blocked: boolean): void {
    defender.health = Math.max(0, defender.health - dmg);
    attacker.stats.damageDealt += dmg;

    if (dmg > 0 && !blocked) {
      if (defender.index === 0) this.p1TookDamageInMatch = true;
      else this.p2TookDamageInMatch = true;
    }

    // Meter gain
    attacker.meter = clamp(
      attacker.meter + (blocked ? 4 : 9),
      0,
      MAX_METER
    );
    defender.meter = clamp(defender.meter + 6, 0, MAX_METER);

    if (!blocked) {
      defender.comboHitsTaken++;
      defender.comboDamageTaken += dmg;
      attacker.comboCountGiven = defender.comboHitsTaken;
      attacker.comboDamageGiven = defender.comboDamageTaken;
      attacker.comboDisplayTimer = 1.65;
      if (attacker.comboCountGiven > attacker.stats.longestCombo) {
        attacker.stats.longestCombo = attacker.comboCountGiven;
      }
    }
  }

  private handleRoundEnded(winner: 0 | 1 | -1): void {
    if (winner === 0) this.p1.roundsWon++;
    else if (winner === 1) this.p2.roundsWon++;

    this.slowMoTimer = 0.75;
    this.stage.addTrauma(0.45);
    this.audio.playAnnouncerSting('ko');

    const p1MatchWin = this.p1.roundsWon >= 2;
    const p2MatchWin = this.p2.roundsWon >= 2;

    if (p1MatchWin || p2MatchWin) {
      // Trigger dramatic 5-second FINISH HIM! sequence
      const winIdx: 0 | 1 = p1MatchWin ? 0 : 1;
      const loser = winIdx === 0 ? this.p2 : this.p1;
      loser.health = 1;
      loser.state = 'dizzy';
      loser.vx = 0;
      loser.vy = 0;
      loser.y = GROUND_Y;
      loser.currentMove = null;

      this.pendingFinishWinner = winIdx;
      this.phase = 'finish';
      this.finishTimer = FINISH_TIME_SECONDS;
      this.announcement = 'FINISH HIM!';
      this.subAnnouncement = 'Close Range: Special + Light Punch';
      this.audio.setMusicMode('finish');
      this.audio.playAnnouncerSting('finish');
    } else {
      const loser = winner === 0 ? this.p2 : winner === 1 ? this.p1 : null;
      if (loser) {
        loser.state = 'knockdown';
        loser.stateFrame = 0;
      }
      if (winner === 0) {
        this.p1.state = 'victory';
        this.p1.stateFrame = 0;
      } else if (winner === 1) {
        this.p2.state = 'victory';
        this.p2.stateFrame = 0;
      }
      this.phase = 'roundEnd';
      this.phaseTimer = 2.4;
      this.announcement =
        winner === -1
          ? 'DRAW ROUND'
          : this.roundTimer <= 0
          ? 'TIME OVER'
          : 'K.O.';
      this.subAnnouncement =
        winner === 0
          ? `${this.p1.config.name.toUpperCase()} WINS THE ROUND`
          : winner === 1
          ? `${this.p2.config.name.toUpperCase()} WINS THE ROUND`
          : 'DOUBLE KNOCKOUT';
    }
  }

  private executeFinisher(winner: Fighter, loser: Fighter): void {
    this.phase = 'victory';
    this.phaseTimer = 2.6;
    this.screenFlashAlpha = 0.95;
    this.slowMoTimer = 0.85;
    this.zoomBoost = 0.25;
    this.stage.addTrauma(0.85);
    this.audio.playExplosion();
    this.audio.playAnnouncerSting('victory');
    this.effects.spawnFinisherDissolve(loser.x, loser.y, winner.config.palette.glow);

    loser.health = 0;
    loser.state = 'defeat';
    loser.stateFrame = 0;
    winner.state = 'victory';
    winner.stateFrame = 0;

    const flawless =
      (winner.index === 0 && !this.p1TookDamageInMatch) ||
      (winner.index === 1 && !this.p2TookDamageInMatch);
    this.announcement = flawless ? 'FLAWLESS VICTORY' : `${winner.config.name.toUpperCase()} WINS`;
    this.subAnnouncement = `${winner.config.specialNames.finisher.toUpperCase()}!`;
  }

  private completeMatchAfterFinish(finishedWithStyle: boolean): void {
    if (this.phase === 'victory') return;
    const winIdx = this.pendingFinishWinner ?? 0;
    const winner = winIdx === 0 ? this.p1 : this.p2;
    const loser = winIdx === 0 ? this.p2 : this.p1;
    loser.health = 0;
    loser.state = 'defeat';
    loser.stateFrame = 0;
    winner.state = 'victory';
    winner.stateFrame = 0;

    const flawless =
      (winIdx === 0 && !this.p1TookDamageInMatch) ||
      (winIdx === 1 && !this.p2TookDamageInMatch);

    this.phase = 'victory';
    this.phaseTimer = 2.0;
    this.announcement = flawless ? 'FLAWLESS VICTORY' : 'VICTORY';
    this.subAnnouncement = finishedWithStyle
      ? winner.config.specialNames.finisher.toUpperCase()
      : `${winner.config.name.toUpperCase()} WINS`;
    this.audio.playAnnouncerSting('victory');
  }

  private advanceAfterRoundPhase(): void {
    if (this.phase === 'roundEnd') {
      this.roundNumber++;
      this.beginRound(false);
      return;
    }

    if (this.phase === 'victory') {
      const winnerIndex = this.pendingFinishWinner ?? (this.p1.roundsWon >= this.p2.roundsWon ? 0 : 1);
      const winner = winnerIndex === 0 ? this.p1 : this.p2;
      const loser = winnerIndex === 0 ? this.p2 : this.p1;
      const flawless =
        (winnerIndex === 0 && !this.p1TookDamageInMatch) ||
        (winnerIndex === 1 && !this.p2TookDamageInMatch);

      // Update local best records
      const records = safeLoadRecords();
      const topCombo = Math.max(this.p1.stats.longestCombo, this.p2.stats.longestCombo);
      if (topCombo > records.highestCombo) records.highestCombo = topCombo;
      if (flawless && winnerIndex === 0) records.flawlessRounds++;

      const arcadeCleared =
        this.mode === 'arcade' &&
        winnerIndex === 0 &&
        this.arcadeIndex >= ARCADE_LADDER.length - 1;

      if (arcadeCleared) {
        records.arcadeWins++;
        if (records.fastestWinSeconds === null || this.matchElapsed < records.fastestWinSeconds) {
          records.fastestWinSeconds = Math.round(this.matchElapsed);
        }
      }
      safeSaveRecords(records);

      this.setScreen('result');
      this.callbacks.onMatchResult({
        winnerIndex,
        winnerName: winner.config.name,
        loserName: loser.config.name,
        flawless,
        p1Stats: { ...this.p1.stats },
        p2Stats: { ...this.p2.stats },
        durationSeconds: Math.round(this.matchElapsed),
        mode: this.mode,
        arcadeCleared,
      });
    }
  }

  private render(alpha: number): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // 1. Background parallax layers + braziers
    this.stage.renderBackground(ctx, this.totalTime, this.phase === 'finish');
    this.stage.renderReflections(ctx, this.p1.x, this.p2.x);

    // 2. World-space fighters & particles
    this.stage.beginCameraTransform(ctx);
    this.p1.render(ctx, alpha, this.stage.cameraX);
    this.p2.render(ctx, alpha, this.stage.cameraX);
    this.effects.render(ctx);
    ctx.restore();

    // 3. Finisher dramatic white screen flash
    if (this.screenFlashAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 255, 255, ${this.screenFlashAlpha})`;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      ctx.restore();
    }

    // 4. Screen-space HUD + Touch controls during Fight / Pause
    if (this.screen === 'fight' || this.screen === 'pause') {
      renderGameHud(ctx, {
        p1: this.p1,
        p2: this.p2,
        timer: this.roundTimer,
        roundNumber: this.roundNumber,
        phase: this.phase,
        announcement: this.announcement,
        subAnnouncement: this.subAnnouncement,
        mode: this.mode,
        finishTimer: this.finishTimer,
        debugHitboxes: this.settings.debugHitboxes,
        p1History: this.input.getHistory(0),
        cameraTransform: (c) => this.stage.beginCameraTransform(c),
      });

      if (this.screen === 'fight') {
        this.input.renderTouchControls(ctx, this.mode);
      }
    }
  }
}
