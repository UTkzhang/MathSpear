/**
 * The opt-in leaderboard: each player's best run per difficulty (levels cleared,
 * then gold), so beginners only compete with beginners. Nobody is on it until
 * they join with a nickname, and nicknames are generated (adjective + animal),
 * never typed, so a child can't put a real name on it.
 *
 * For now it is local only: entries live in this browser (several nicknames on
 * one computer, e.g. siblings), next to a few clearly labelled sample players so
 * the board isn't empty. A shared board would send only the nickname and these
 * numbers. Pure TypeScript, no Phaser.
 */
import { PRESETS, type PresetKey } from '../config';

export interface BoardEntry {
  name: string;
  preset: PresetKey;
  levels: number;
  gold: number;
  /** When the run ended (ISO 8601). */
  at: string;
}

export interface BoardRow extends BoardEntry {
  rank: number;
  /** One of the made-up players that fill an empty board. */
  sample: boolean;
}

const ADJECTIVES = ['Swift', 'Brave', 'Clever', 'Quick', 'Sharp', 'Bright', 'Bold', 'Calm', 'Lucky', 'Sunny', 'Mighty', 'Nimble'];
const ANIMALS = ['Otter', 'Falcon', 'Fox', 'Panda', 'Tiger', 'Dolphin', 'Owl', 'Koala', 'Lynx', 'Hare', 'Badger', 'Gecko'];

/**
 * A nickname like "Swift Otter", never one of the sample players' names.
 * `random` returns 0–1 (Math.random by default).
 */
export function makeNickname(random: () => number = Math.random): string {
  const pick = (list: string[]) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];
  const taken = new Set(Object.values(SAMPLE_PLAYERS).flatMap((list) => list.map(([name]) => name)));
  let name = `${pick(ADJECTIVES)} ${pick(ANIMALS)}`;
  for (let i = 0; i < 20 && taken.has(name); i++) name = `${pick(ADJECTIVES)} ${pick(ANIMALS)}`;
  return name;
}

/** True for a name makeNickname could have made (anything else in saved data is ignored). */
export const isNickname = (name: unknown): name is string => {
  if (typeof name !== 'string') return false;
  const [adjective, animal, ...rest] = name.split(' ');
  return !rest.length && ADJECTIVES.includes(adjective) && ANIMALS.includes(animal);
};

/** Made-up players, a few per difficulty, shown as "sample" so nobody mistakes them for real ones. */
export const SAMPLE_PLAYERS: Record<PresetKey, [name: string, levels: number, gold: number][]> = {
  starter: [
    ['Quick Koala', 12, 1460],
    ['Calm Owl', 8, 910],
    ['Sunny Hare', 5, 520],
    ['Bold Gecko', 3, 290],
  ],
  standard: [
    ['Sharp Lynx', 14, 2120],
    ['Lucky Panda', 9, 1280],
    ['Bright Fox', 6, 770],
    ['Nimble Badger', 4, 450],
  ],
  advanced: [
    ['Mighty Falcon', 11, 2010],
    ['Clever Dolphin', 7, 1190],
    ['Brave Tiger', 4, 610],
  ],
  expert: [
    ['Swift Owl', 9, 2240],
    ['Sharp Falcon', 5, 1150],
    ['Calm Tiger', 2, 380],
  ],
};

/** Better run first: more levels cleared, then more gold, then the earlier one. */
const better = (a: BoardEntry, b: BoardEntry): number => b.levels - a.levels || b.gold - a.gold || a.at.localeCompare(b.at);

/**
 * The board with `entry` added: each nickname keeps only its best run per
 * difficulty. A run with no levels cleared isn't added.
 */
export function recordRun(entries: readonly BoardEntry[], entry: BoardEntry): BoardEntry[] {
  if (entry.levels <= 0) return [...entries];
  const same = (e: BoardEntry) => e.name === entry.name && e.preset === entry.preset;
  const old = entries.find(same);
  if (old && better(old, entry) <= 0) return [...entries];
  return [...entries.filter((e) => !same(e)), entry];
}

/** The board without anything from this nickname (leaving the board). */
export const withoutPlayer = (entries: readonly BoardEntry[], name: string): BoardEntry[] => entries.filter((e) => e.name !== name);

/** Ranked rows for one difficulty: real entries and sample players together, best first. */
export function ranking(entries: readonly BoardEntry[], preset: PresetKey): BoardRow[] {
  const samples: BoardEntry[] = SAMPLE_PLAYERS[preset].map(([name, levels, gold]) => ({ name, preset, levels, gold, at: '' }));
  const real = entries.filter((e) => e.preset === preset);
  const isSample = new Set(samples);
  return [...real, ...samples].sort(better).map((e, i) => ({ ...e, rank: i + 1, sample: isSample.has(e) }));
}

/** Saved entries that are usable (anything broken is dropped). */
export function entriesFrom(saved: unknown): BoardEntry[] {
  if (!Array.isArray(saved)) return [];
  return saved.filter(
    (e): e is BoardEntry =>
      typeof e === 'object' &&
      e !== null &&
      isNickname(e.name) &&
      PRESETS.some((p) => p.key === e.preset) &&
      Number.isInteger(e.levels) &&
      e.levels > 0 &&
      Number.isFinite(e.gold) &&
      typeof e.at === 'string',
  );
}
