import { describe, expect, it } from 'vitest';
import { ADAPT } from '../src/config';
import { add, num } from '../src/learning/expr';
import { problemFromExpr } from '../src/learning/problems';
import { daysAgo, practiceFrom } from '../src/scenes/types';

const p = (a: number, b: number) => problemFromExpr(add(num(a), num(b)), 'add-facts', 1);
const throughStorage = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

describe('the practice list between games', () => {
  it('comes back from storage as the same problems', () => {
    const list = [p(3, 4), p(8, 5)];
    expect(practiceFrom(throughStorage(list))).toEqual(list);
  });

  it('drops anything broken, and keeps the newest ADAPT.retryMax', () => {
    const wrongAnswer = { ...p(3, 4), answer: 8 };
    const unknownSkill = { ...p(3, 4), skill: 'calculus' };
    expect(practiceFrom(throughStorage([wrongAnswer, unknownSkill, { text: '1+1' }, null, p(2, 2)]))).toEqual([p(2, 2)]);
    expect(practiceFrom('nonsense')).toEqual([]);
    const many = Array.from({ length: ADAPT.retryMax + 3 }, (_, i) => p(1, i + 1));
    expect(practiceFrom(throughStorage(many))).toEqual(many.slice(3));
  });
});

describe('daysAgo', () => {
  const now = new Date(2026, 10, 27, 9, 0); // Nov 27, 9:00 local time

  it('counts calendar days, not 24-hour periods', () => {
    expect(daysAgo(new Date(2026, 10, 27, 0, 5).toISOString(), now)).toBe('today');
    expect(daysAgo(new Date(2026, 10, 26, 23, 50).toISOString(), now)).toBe('yesterday');
    expect(daysAgo(new Date(2026, 10, 24, 12, 0).toISOString(), now)).toBe('3 days ago');
  });

  it('says today for a time in the future (a clock change)', () => {
    expect(daysAgo(new Date(2026, 10, 28).toISOString(), now)).toBe('today');
  });
});
