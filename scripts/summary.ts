/**
 * Summaries of testers' "Download my data" files, for the evaluation
 * (scripts/summarize.ts reads the files and prints this). Plain TypeScript with
 * no imports, so Node runs it as is, and tests/summarize.test.ts checks it.
 */

interface Answer {
  correct: boolean;
  ms: number;
}
interface Test {
  at: string;
  playMinutes: number;
  answers: Answer[];
}
interface Hit {
  skill: string;
  correct: boolean;
  ms: number;
  retry?: boolean;
}
interface Run {
  at: string;
  hits: Hit[];
}
/** The parts of the download (exportData() in src/scenes/types.ts) used here. */
export interface DataExport {
  app?: string;
  playMinutes?: number;
  tests?: Test[];
  runs?: Run[];
}

export interface Count {
  right: number;
  total: number;
}

export interface TestScore extends Count {
  /** Average time per right answer, in seconds; null if none were right. */
  avgSec: number | null;
}

export interface TesterRow {
  name: string;
  tests: number;
  first: TestScore | null;
  /** The latest test round, if there were at least two. */
  last: TestScore | null;
  /** Minutes of play between the first and the latest test round. */
  playBetween: number | null;
  runs: number;
  /** Calendar days (UTC) with a run or a test round. */
  days: number;
  minutes: number;
  /** Every hit in the game. */
  game: Count;
  /** Hits on missed problems shown again. */
  retry: Count;
  bySkill: Record<string, Count>;
}

const count = (items: { correct: boolean }[]): Count => ({ right: items.filter((x) => x.correct).length, total: items.length });

function score(test: Test): TestScore {
  const right = test.answers.filter((a) => a.correct);
  return {
    ...count(test.answers),
    avgSec: right.length ? Math.round(right.reduce((s, a) => s + a.ms, 0) / right.length / 100) / 10 : null,
  };
}

/** One row per tester (one download). */
export function summarizeExport(name: string, data: DataExport): TesterRow {
  const tests = [...(data.tests ?? [])].sort((a, b) => a.at.localeCompare(b.at));
  const runs = data.runs ?? [];
  const hits = runs.flatMap((r) => r.hits ?? []);
  const bySkill: Record<string, Count> = {};
  for (const h of hits) {
    const c = (bySkill[h.skill] ??= { right: 0, total: 0 });
    c.total++;
    if (h.correct) c.right++;
  }
  const first = tests[0];
  const last = tests.length > 1 ? tests[tests.length - 1] : undefined;
  return {
    name,
    tests: tests.length,
    first: first ? score(first) : null,
    last: last ? score(last) : null,
    playBetween: first && last ? Math.round((last.playMinutes - first.playMinutes) * 10) / 10 : null,
    runs: runs.length,
    days: new Set([...runs, ...tests].map((x) => x.at.slice(0, 10))).size,
    minutes: Math.round((data.playMinutes ?? 0) * 10) / 10,
    game: count(hits),
    retry: count(hits.filter((h) => h.retry)),
    bySkill,
  };
}

const pct = (c: Count) => (c.total ? `${Math.round((c.right / c.total) * 100)}% (${c.right}/${c.total})` : '–');
const test = (t: TestScore | null) => (t ? `${t.right}/${t.total}${t.avgSec === null ? '' : `, ${t.avgSec} s`}` : '–');
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** The report as markdown: one table per tester, accuracy per problem type, and the mean change. */
export function formatReport(rows: TesterRow[]): string {
  const lines = [
    '| Tester | Tests | First test | Latest test | Change | Play between (min) | Days | Runs | Play (min) | Game accuracy | Missed problems shown again |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows.map((r) =>
      [
        r.name,
        r.tests,
        test(r.first),
        test(r.last),
        r.first && r.last ? signed(r.last.right - r.first.right) : '–',
        r.playBetween ?? '–',
        r.days,
        r.runs,
        r.minutes,
        pct(r.game),
        pct(r.retry),
      ].join(' | '),
    ).map((row) => `| ${row} |`),
  ];

  const skills = [...new Set(rows.flatMap((r) => Object.keys(r.bySkill)))];
  if (skills.length) {
    lines.push('', `| Tester | ${skills.join(' | ')} |`, `| --- | ${skills.map(() => '---').join(' | ')} |`);
    for (const r of rows) lines.push(`| ${r.name} | ${skills.map((s) => (r.bySkill[s] ? pct(r.bySkill[s]) : '–')).join(' | ')} |`);
  }

  const paired = rows.filter((r) => r.first && r.last);
  lines.push('');
  if (paired.length) {
    const mean = paired.reduce((s, r) => s + (r.last!.right - r.first!.right), 0) / paired.length;
    lines.push(`Mean change from the first to the latest test round: ${signed(Math.round(mean * 100) / 100)} right (${paired.length} of ${rows.length} testers took two or more).`);
  } else {
    lines.push(`No tester has taken two test rounds yet (${rows.length} files).`);
  }
  return lines.join('\n');
}
