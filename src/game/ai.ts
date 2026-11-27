import { DIFFICULTY_TUNING } from './constants';
import type { Fighter } from './fighter';
import type { Difficulty, InputAction, InputSnapshot } from './types';

export class AIController {
  private difficulty: Difficulty;
  private decisionCooldown = 0;
  private currentPlan: 'approach' | 'retreat' | 'crouchBlock' | 'standBlock' | 'hold' = 'approach';
  private comboStep = 0;
  private queuedActions: InputAction[] = [];

  constructor(difficulty: Difficulty = 'normal') {
    this.difficulty = difficulty;
  }

  public setDifficulty(difficulty: Difficulty): void {
    this.difficulty = difficulty;
  }

  public reset(): void {
    this.decisionCooldown = 12;
    this.currentPlan = 'approach';
    this.comboStep = 0;
    this.queuedActions = [];
  }

  public update(
    ai: Fighter,
    opponent: Fighter,
    hasIncomingProjectile: boolean,
    isFinishPhase: boolean
  ): { snapshot: InputSnapshot; triggers: InputAction[] } {
    const tuning = DIFFICULTY_TUNING[this.difficulty];
    const snap: InputSnapshot = {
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
    };
    const triggers: InputAction[] = [];

    if (isFinishPhase) {
      return { snapshot: snap, triggers };
    }

    const dx = opponent.x - ai.x;
    const dist = Math.abs(dx);
    const towardLeft = dx < 0;

    // Follow through on queued combo chain
    if (ai.state === 'attack' && ai.moveHitConnected && this.comboStep > 0 && Math.random() < tuning.comboChance) {
      this.comboStep--;
      const nextAtk: InputAction = this.comboStep === 1 ? 'hp' : 'hk';
      triggers.push(nextAtk);
      snap[nextAtk] = true;
      return { snapshot: snap, triggers };
    }

    if (this.decisionCooldown > 0) {
      this.decisionCooldown--;
    } else {
      this.decisionCooldown = Math.max(4, tuning.reactionFrames + Math.floor(Math.random() * 10));

      // Defensive reaction to opponent's active attack or incoming projectile
      const oppAttacking = opponent.state === 'attack' && dist < 210;
      if (oppAttacking || hasIncomingProjectile) {
        if (Math.random() < tuning.blockChance) {
          this.currentPlan =
            opponent.currentMove?.hitLevel === 'low' ? 'crouchBlock' : 'standBlock';
        } else if (dist > 140 && !hasIncomingProjectile && Math.random() < 0.35) {
          this.currentPlan = 'retreat';
        }
      } else if (!opponent.isGrounded() && dist < 175 && Math.random() < tuning.antiAirChance) {
        // Anti-air uppercut
        snap.down = true;
        snap.hp = true;
        triggers.push('hp');
        this.currentPlan = 'hold';
      } else if (dist > 280) {
        // Long range: throw projectile or close distance
        if (ai.meter >= ai.config.specialCost && Math.random() < tuning.specialChance * 0.7) {
          snap.special = true;
          triggers.push('special');
          this.currentPlan = 'hold';
        } else {
          this.currentPlan = Math.random() < 0.8 ? 'approach' : 'hold';
        }
      } else if (dist > 125) {
        // Mid range: poke, sweep, special, or dash in
        const roll = Math.random();
        if (roll < tuning.aggression * 0.45) {
          this.currentPlan = 'approach';
        } else if (roll < tuning.aggression * 0.78) {
          const r = Math.random();
          if (r < 0.34) {
            snap.down = true;
            snap.hk = true;
            triggers.push('hk');
          } else if (r < 0.68) {
            snap.lk = true;
            triggers.push('lk');
          } else if (ai.meter >= ai.config.specialCost) {
            snap.down = true;
            snap.special = true;
            triggers.push('special');
          }
        } else {
          this.currentPlan = 'retreat';
        }
      } else {
        // Close range: combo starter, throw vs block, or mixup
        const roll = Math.random();
        if (opponent.state === 'blockStand' && roll < 0.32) {
          snap.lp = true;
          snap.lk = true;
          triggers.push('lp', 'lk');
        } else if (roll < tuning.aggression) {
          if (ai.meter >= 100 && Math.random() < 0.45) {
            snap.hp = true;
            snap.special = true;
            triggers.push('hp', 'special');
          } else {
            snap.lp = true;
            triggers.push('lp');
            this.comboStep = 2;
          }
        } else if (roll < 0.85) {
          snap.down = true;
          snap.lk = true;
          triggers.push('lk');
        } else {
          this.currentPlan = 'retreat';
        }
      }
    }

    // Apply movement plan
    if (this.currentPlan === 'approach') {
      if (towardLeft) snap.left = true;
      else snap.right = true;
    } else if (this.currentPlan === 'retreat') {
      if (towardLeft) snap.right = true;
      else snap.left = true;
    } else if (this.currentPlan === 'standBlock') {
      snap.block = true;
    } else if (this.currentPlan === 'crouchBlock') {
      snap.block = true;
      snap.down = true;
    }

    // Consume any queued actions
    while (this.queuedActions.length > 0) {
      const act = this.queuedActions.shift()!;
      triggers.push(act);
      snap[act] = true;
    }

    return { snapshot: snap, triggers };
  }
}
