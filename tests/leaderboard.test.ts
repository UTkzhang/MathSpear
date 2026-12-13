import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/config';
import { entriesFrom, isNickname, makeNickname, ranking, recordRun, SAMPLE_PLAYERS, withoutPlayer, type BoardEntry } from '../src/game/leaderboard';

const entry = (over: Partial<BoardEntry> = {}): BoardEntry => ({
  name: 'Swift Otter',
  preset: 'standard',
  levels: 5,
  gold: 600,
  at: '2026-12-13T10:00:00.000Z',
  ...over,
});

describe('nicknames', () => {
  it('are an adjective and an animal, never typed and never a sample player', () => {
    const samples = new Set(Object.values(SAMPLE_PLAYERS).flatMap((l) => l.map(([n]) => n)));
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 200; i++) {
      const name = makeNickname(random);
      expect(isNickname(name)).toBe(true);
      expect(samples.has(name)).toBe(false);
    }
  });

  it('rejects anything else', () => {
    expect(isNickname('Jane Smith')).toBe(false);
    expect(isNickname('Swift')).toBe(false);
    expect(isNickname('Swift Otter Extra')).toBe(false);
    expect(isNickname(42)).toBe(false);
  });

  it('sample players all have valid nicknames', () => {
    for (const p of PRESETS) for (const [name] of SAMPLE_PLAYERS[p.key]) expect(isNickname(name)).toBe(true);
  });
});

describe('recordRun', () => {
  it('keeps only the best run per nickname and difficulty', () => {
    let board = recordRun([], entry({ levels: 5 }));
    board = recordRun(board, entry({ levels: 3 }));
    expect(board).toHaveLength(1);
    expect(board[0].levels).toBe(5);
    board = recordRun(board, entry({ levels: 7 }));
    expect(board).toEqual([entry({ levels: 7 })]);
  });

  it('breaks a tie in levels with gold', () => {
    const board = recordRun([entry({ levels: 5, gold: 600 })], entry({ levels: 5, gold: 700 }));
    expect(board[0].gold).toBe(700);
  });

  it('keeps difficulties and players apart', () => {
    let board = recordRun([], entry());
    board = recordRun(board, entry({ preset: 'expert' }));
    board = recordRun(board, entry({ name: 'Brave Fox' }));
    expect(board).toHaveLength(3);
  });

  it('ignores a run with no levels cleared', () => {
    expect(recordRun([], entry({ levels: 0 }))).toEqual([]);
  });
});

describe('ranking', () => {
  it('ranks real and sample players together, best first, one difficulty at a time', () => {
    const rows = ranking([entry({ levels: 100 }), entry({ preset: 'expert', levels: 1 })], 'standard');
    expect(rows[0]).toMatchObject({ name: 'Swift Otter', rank: 1, sample: false });
    expect(rows.every((r) => r.preset === 'standard')).toBe(true);
    expect(rows.filter((r) => r.sample)).toHaveLength(SAMPLE_PLAYERS.standard.length);
    expect(rows.map((r) => r.rank)).toEqual(rows.map((_, i) => i + 1));
  });

  it('shows only sample players when nobody has joined', () => {
    expect(ranking([], 'starter').every((r) => r.sample)).toBe(true);
  });
});

describe('leaving and saved data', () => {
  it('leaving removes only that nickname', () => {
    const board = [entry(), entry({ name: 'Brave Fox' })];
    expect(withoutPlayer(board, 'Swift Otter')).toEqual([entry({ name: 'Brave Fox' })]);
  });

  it('drops broken or unexpected saved entries', () => {
    const good = entry();
    expect(entriesFrom([good, { ...good, name: 'Real Name' }, { ...good, preset: 'nope' }, { ...good, levels: 0 }, null, 'x'])).toEqual([good]);
    expect(entriesFrom('not a list')).toEqual([]);
  });
});
