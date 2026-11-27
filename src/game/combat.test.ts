import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyWallBounce,
  canJuggleHit,
  canThrowTech,
  computeHurtbox,
  computeScaledDamage,
  computeWorldHitbox,
  evaluateRoundOutcome,
  isBlockedCorrectly,
  rectsOverlap,
  resolvePushboxes,
} from './combat';
import { getCharacterMoveData } from './moves';
import { GROUND_Y, STAGE_LEFT, STAGE_RIGHT } from './constants';

test('world hitbox flips cleanly based on facing direction', () => {
  const box = { x: 20, y: -120, w: 80, h: 40 };
  const rightHit = computeWorldHitbox(500, GROUND_Y, 1, 1, box);
  const leftHit = computeWorldHitbox(500, GROUND_Y, -1, 1, box);
  assert.equal(rightHit.x, 520);
  assert.equal(leftHit.x, 400);
  assert.equal(rightHit.w, 80);
  assert.equal(leftHit.w, 80);
});

test('crouching lowers hurtbox height and evades high attacks when appropriate', () => {
  const standBox = computeHurtbox(500, GROUND_Y, 'idle', 1);
  const crouchBox = computeHurtbox(500, GROUND_Y, 'crouch', 1);
  assert.ok(crouchBox.h < standBox.h);
  const highBox = { x: 460, y: GROUND_Y - 150, w: 80, h: 30 };
  assert.equal(rectsOverlap(standBox, highBox), true);
  assert.equal(rectsOverlap(crouchBox, highBox), false);
});

test('high and low blocking rules work accurately and throws beat blocks', () => {
  assert.equal(isBlockedCorrectly('blockStand', true, 'high'), true);
  assert.equal(isBlockedCorrectly('blockStand', true, 'low'), false);
  assert.equal(isBlockedCorrectly('blockCrouch', true, 'low'), true);
  assert.equal(isBlockedCorrectly('blockCrouch', true, 'high'), false);
  assert.equal(isBlockedCorrectly('blockStand', true, 'mid'), true);
  assert.equal(isBlockedCorrectly('blockStand', true, 'unblockable'), false);
});

test('combo damage scales down with hit count and block reduces damage by 80%', () => {
  const firstHit = computeScaledDamage(100, 0, false, 15);
  const thirdHit = computeScaledDamage(100, 2, false, 15);
  const blockedHit = computeScaledDamage(100, 0, true, 20);
  assert.equal(firstHit, 100);
  assert.ok(thirdHit < firstHit);
  assert.equal(blockedHit, 20);
});

test('juggle limit caps extra airborne hits at 3', () => {
  const lp = getCharacterMoveData('ash_viper', 'lightPunch');
  const ult = getCharacterMoveData('ash_viper', 'ultimate');
  assert.equal(canJuggleHit(true, 0, lp), true);
  assert.equal(canJuggleHit(true, 2, lp), true);
  assert.equal(canJuggleHit(true, 3, lp), false);
  assert.equal(canJuggleHit(true, 3, ult), true);
});

test('pushboxes prevent fighters overlapping and stay inside stage bounds', () => {
  const res = resolvePushboxes(STAGE_LEFT + 5, GROUND_Y, STAGE_LEFT + 10, GROUND_Y, 1, 1);
  assert.ok(res.x1 >= STAGE_LEFT);
  assert.ok(res.x2 - res.x1 >= 60);
});

test('wall bounce triggers once when knocked airborne into stage corner', () => {
  const first = applyWallBounce(STAGE_RIGHT, 340, GROUND_Y - 80, false);
  assert.equal(first.bounced, true);
  assert.ok(first.vx < 0);
  const second = applyWallBounce(STAGE_RIGHT, 340, GROUND_Y - 80, true);
  assert.equal(second.bounced, true);
  assert.equal(second.vx, 340);
});

test('round outcome handles KO, double KO draw, and timeout percentage winner', () => {
  assert.equal(evaluateRoundOutcome(0, 1000, 0, 1000, 45), -1);
  assert.equal(evaluateRoundOutcome(300, 1000, 0, 1000, 45), 0);
  assert.equal(evaluateRoundOutcome(0, 1000, 500, 1000, 45), 1);
  // 50% vs 48% on timeout
  assert.equal(evaluateRoundOutcome(500, 1000, 600, 1250, 0), 0);
});

test('throw tech succeeds only against grabs within active tech window', () => {
  const grab = getCharacterMoveData('iron_titan', 'throwAttempt');
  const punch = getCharacterMoveData('iron_titan', 'lightPunch');
  assert.equal(canThrowTech(6, grab), true);
  assert.equal(canThrowTech(0, grab), false);
  assert.equal(canThrowTech(6, punch), false);
});
