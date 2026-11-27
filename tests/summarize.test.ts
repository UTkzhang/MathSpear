import { describe, expect, it } from 'vitest';
import { formatReport, summarizeExport, type DataExport } from '../scripts/summary';

const answer = (correct: boolean, ms = 4000) => ({ correct, ms });
const hit = (skill: string, correct: boolean, retry = false) => ({ skill, correct, ms: 3000, ...(retry ? { retry: true } : {}) });

/** A tester who took the test twice (6/16, then 9/16) with 12 minutes of play between, over two days. */
const tester: DataExport = {
  app: 'Math Spear',
  playMinutes: 12.04,
  tests: [
    // Saved out of order on purpose: the first is the earliest.
    { at: '2026-12-02T18:00:00.000Z', playMinutes: 12, answers: [...Array(9)].map(() => answer(true, 3000)).concat([...Array(7)].map(() => answer(false))) },
    { at: '2026-12-01T18:00:00.000Z', playMinutes: 0, answers: [...Array(6)].map(() => answer(true)).concat([...Array(10)].map(() => answer(false))) },
  ],
  runs: [
    { at: '2026-12-01T18:20:00.000Z', hits: [hit('add-facts', true), hit('add-facts', false), hit('mul-facts', true)] },
    { at: '2026-12-02T17:50:00.000Z', hits: [hit('add-facts', true, true), hit('mul-facts', false, true)] },
  ],
};

describe('summarizeExport', () => {
  it('compares the first and the latest test round', () => {
    const row = summarizeExport('t1', tester);
    expect(row.first).toEqual({ right: 6, total: 16, avgSec: 4 });
    expect(row.last).toEqual({ right: 9, total: 16, avgSec: 3 });
    expect(row.playBetween).toBe(12);
    expect(row.days).toBe(2);
    expect(row.minutes).toBe(12);
  });

  it('counts game accuracy overall, per problem type, and on missed problems shown again', () => {
    const row = summarizeExport('t1', tester);
    expect(row.game).toEqual({ right: 3, total: 5 });
    expect(row.bySkill).toEqual({ 'add-facts': { right: 2, total: 3 }, 'mul-facts': { right: 1, total: 2 } });
    expect(row.retry).toEqual({ right: 1, total: 2 });
  });

  it('copes with a download that has no tests or runs', () => {
    const row = summarizeExport('empty', { app: 'Math Spear' });
    expect(row).toMatchObject({ tests: 0, first: null, last: null, runs: 0, days: 0, game: { right: 0, total: 0 } });
  });
});

describe('formatReport', () => {
  it('prints a table and the mean change for testers with two test rounds', () => {
    const report = formatReport([summarizeExport('t1', tester), summarizeExport('empty', { app: 'Math Spear' })]);
    expect(report).toContain('| t1 | 2 | 6/16, 4 s | 9/16, 3 s | +3 |');
    expect(report).toContain('| empty | 0 | – | – | – |');
    expect(report).toContain('+3 right (1 of 2 testers took two or more)');
  });
});
