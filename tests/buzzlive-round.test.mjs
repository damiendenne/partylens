import test from 'node:test';
import assert from 'node:assert/strict';
import { answerPhase, canResolve, REVIEW_PAUSED } from '../src/app/blind-test/round.mjs';

const buzz = { uid: 'player', at: 12345, round: 7 };
const room = { status: 'open', lastBuzz: buzz, playing: false, syncId: '' };

test('only an unanswered buzz may time out', () => {
  assert.equal(answerPhase(room), 'answer');
  assert.equal(canResolve(room, buzz, true), true);
  assert.equal(canResolve(room, buzz, false), false);
  assert.equal(canResolve({ ...room, playing: true }, buzz, true), false);
});

test('reviewing the answer protects the buzz during preparation and playback', () => {
  for (const playing of [false, true]) {
    const review = { ...room, playing, syncId: 'review-new' };
    assert.equal(answerPhase(review), 'review');
    assert.equal(canResolve(review, buzz, true), false);
    assert.equal(canResolve(review, buzz, false), false);
  }
});

test('only the DJ decision can finish a reviewed answer', () => {
  const decision = { ...room, syncId: REVIEW_PAUSED };
  assert.equal(answerPhase(decision), 'decision');
  assert.equal(canResolve(decision, buzz, false), true);
  assert.equal(canResolve(decision, buzz, true), false);
  assert.equal(canResolve({ ...decision, status: 'closed' }, buzz, false), false);
});

test('late decisions cannot affect other players or rounds', () => {
  for (const lastBuzz of [null, { ...buzz, at: 12346 }, { ...buzz, uid: 'other' }, { ...buzz, round: 8 }]) {
    assert.equal(canResolve({ ...room, lastBuzz }, buzz, true), false);
    assert.equal(canResolve({ ...room, lastBuzz, syncId: REVIEW_PAUSED }, buzz, false), false);
  }
  assert.equal(answerPhase({ lastBuzz: null, syncId: REVIEW_PAUSED }), 'idle');
});
