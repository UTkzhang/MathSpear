import { describe, expect, it } from 'vitest';
import type { Attempt } from '../src/game/round';
import { levelMisses } from '../src/game/review';
import { add, mul, num } from '../src/learning/expr';
import { problemFromExpr } from '../src/learning/problems';

const five = problemFromExpr(add(num(2), num(3)), 'add-facts', 1);
const fortyTwo = problemFromExpr(mul(num(6), num(7)), 'mul-facts', 1);
const eight = problemFromExpr(add(num(4), num(4)), 'add-facts', 1);
const wave = [five, fortyTwo, eight];

const right = (p: typeof five): Attempt => ({ problem: p, target: p.answer, correct: true, responseMs: 1000 });
const wrong = (p: typeof five, target: number): Attempt => ({ problem: p, target, correct: false, responseMs: 1000 });

describe('levelMisses', () => {
  it('is empty when every hit was right', () => {
    expect(levelMisses([right(five), right(eight)], wave)).toEqual([]);
  });

  it('pairs each wrong hit with the problem that was the target', () => {
    const [m] = levelMisses([wrong(eight, 5), right(five)], wave);
    expect(m.problem.text).toBe('4+4');
    expect(m.target).toBe(5);
    expect(m.wanted?.text).toBe('2+3');
    expect(m.times).toBe(1);
  });

  it('lists each problem once, in the order first missed, counting repeats', () => {
    const misses = levelMisses([wrong(fortyTwo, 8), wrong(eight, 42), wrong(fortyTwo, 5)], wave);
    expect(misses.map((m) => [m.problem.text, m.times])).toEqual([
      ['6×7', 2],
      ['4+4', 1],
    ]);
    // The first time counts for what the player was looking for.
    expect(misses[0].target).toBe(8);
  });

  it('leaves `wanted` empty if the target is not in the wave', () => {
    expect(levelMisses([wrong(eight, 99)], wave)[0].wanted).toBeNull();
  });
});
