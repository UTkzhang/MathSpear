/**
 * What the end-of-level review shows about the misses: each problem that was hit
 * by mistake, what the player was looking for, and which problem that was.
 * There is no feedback during play (too much is going on to read it), so this is
 * where a wrong hit gets explained. Pure logic, no Phaser.
 */
import type { Problem } from '../learning/problems';
import type { Attempt } from './round';

export interface Miss {
  /** The problem on the enemy that was hit: the player thought it equalled `target`. */
  problem: Problem;
  /** The target when it was hit. */
  target: number;
  /** The problem in the wave whose answer was the target (null if it isn't in the wave). */
  wanted: Problem | null;
  /** How many times this problem was hit by mistake in the level. */
  times: number;
}

/** The level's wrong hits, in the order they happened, one entry per problem. */
export function levelMisses(attempts: readonly Attempt[], wave: readonly Problem[]): Miss[] {
  const misses = new Map<string, Miss>();
  for (const a of attempts) {
    if (a.correct) continue;
    const seen = misses.get(a.problem.text);
    if (seen) {
      seen.times++;
      continue;
    }
    const wanted = wave.find((p) => p.answer === a.target) ?? null;
    misses.set(a.problem.text, { problem: a.problem, target: a.target, wanted, times: 1 });
  }
  return [...misses.values()];
}
