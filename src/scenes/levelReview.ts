/**
 * The review after every level, drawn over the (empty) arena: how the level
 * went, and each wrong hit worked out. There is no feedback during play, so this
 * is where the player sees what they missed. The player goes on when ready.
 */
import Phaser from 'phaser';
import { COLORS, WIDTH } from '../config';
import { summarize } from '../game/gold';
import type { Attempt } from '../game/round';
import { levelMisses, type Miss } from '../game/review';
import type { Bounds } from '../game/physics';
import { explainLine } from '../learning/explain';
import type { Problem } from '../learning/problems';
import { makeButton, makeLabel, makePanel, makeText, onKey } from '../ui/widgets';

export interface LevelReview {
  /** "Level 4 cleared!" */
  title: string;
  /** What comes next: "Next: Level 5 · Subtracting · shop after level 6". */
  next: string;
  attempts: readonly Attempt[];
  /** The level's problems, to name the one that was the target of a wrong hit. */
  wave: readonly Problem[];
  /** Gold earned in the level. */
  gold: number;
  /** The button: "Play level 5" or "Go to the shop". */
  continueLabel: string;
}

const W = 760;
const PAD = 24;
const MAX_MISSES = 3;
const TILE_H = 68;
const CARD_H = 56;
const CARD_GAP = 8;
const DEPTH = 30;
const CARD_FILL = 0x141925;

const sec = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

/** Anything drawn in the review: it goes over the arena and fades in. */
type Drawn = { setDepth(d: number): unknown; setAlpha(a: number): unknown };
type Add = <T extends Drawn>(o: T, depth?: number) => T;

export function showLevelReview(scene: Phaser.Scene, arena: Bounds, review: LevelReview, onContinue: () => void): void {
  const s = summarize(review.attempts);
  const misses = levelMisses(review.attempts, review.wave);
  const shown = misses.slice(0, MAX_MISSES);
  const extra = misses.slice(MAX_MISSES);

  // Heights, top to bottom, so the panel fits its content and sits in the middle of the arena.
  const TITLE = 40;
  const NEXT = 76;
  const TILES = 100;
  const LABEL = TILES + TILE_H + 26;
  const BODY = LABEL + 18;
  const bodyH = shown.length ? shown.length * (CARD_H + CARD_GAP) - CARD_GAP : 30;
  const moreH = extra.length ? 30 : 0;
  const BUTTON = BODY + bodyH + moreH + 48;
  const h = BUTTON + 24 + PAD;
  const x = WIDTH / 2 - W / 2;
  const top = Math.round((arena.top + arena.bottom) / 2 - h / 2);

  const drawn: Drawn[] = [];
  const add: Add = (o, depth = DEPTH + 2) => {
    o.setDepth(depth);
    drawn.push(o);
    return o;
  };

  // Dim the arena, then the panel on top.
  const scrim = add(scene.add.graphics(), DEPTH);
  scrim.fillStyle(0x0b0d14, 0.6);
  scrim.fillRoundedRect(arena.left, arena.top, arena.right - arena.left, arena.bottom - arena.top, 12);
  add(makePanel(scene, x, top, W, h, { radius: 16 }), DEPTH + 1);

  add(makeText(scene, WIDTH / 2, top + TITLE, review.title, { fontSize: '34px', fontStyle: 'bold', color: COLORS.good }));
  add(makeText(scene, WIDTH / 2, top + NEXT, review.next, { fontSize: '16px', color: COLORS.textDim }));

  // Four numbers side by side.
  const tiles: [string, string, string][] = [
    ['Right', `${s.correct}`, COLORS.good],
    ['Wrong', `${s.wrong}`, s.wrong ? COLORS.bad : COLORS.textDim],
    ['Time to find', s.avgResponseMs === null ? '–' : sec(s.avgResponseMs), COLORS.text],
    ['Gold', `+${review.gold.toLocaleString()}`, COLORS.gold],
  ];
  const tileW = (W - 2 * PAD - 3 * 12) / 4;
  tiles.forEach(([label, value, color], i) => {
    const tx = x + PAD + i * (tileW + 12);
    add(makePanel(scene, tx, top + TILES, tileW, TILE_H, { fill: CARD_FILL, radius: 10 }));
    add(makeText(scene, tx + tileW / 2, top + TILES + 26, value, { fontSize: '26px', fontStyle: 'bold', color }));
    add(
      makeText(scene, tx + tileW / 2, top + TILES + 52, label.toUpperCase(), {
        fontSize: '11px',
        fontStyle: 'bold',
        color: COLORS.textDim,
        letterSpacing: 1.5,
      }),
    );
  });

  if (shown.length) {
    add(makeLabel(scene, x + PAD, top + LABEL, 'Look again'));
    add(makeText(scene, x + W - PAD, top + LABEL, 'These come back next level', { fontSize: '14px', color: COLORS.textDim }).setOrigin(1, 0.5));
    shown.forEach((m, i) => missCard(scene, add, x + PAD, top + BODY + i * (CARD_H + CARD_GAP), W - 2 * PAD, m));
    if (extra.length) {
      const list = extra.map((m) => `${m.problem.text} = ${m.problem.answer}`).join('    ');
      add(makeText(scene, WIDTH / 2, top + BODY + bodyH + 18, `Also missed:  ${list}`, { fontSize: '15px', color: COLORS.textDim }));
    }
  } else {
    add(makeLabel(scene, x + PAD, top + LABEL, 'Nice work', COLORS.good));
    const fastest = review.attempts.filter((a) => a.correct).sort((a, b) => a.responseMs - b.responseMs)[0];
    const line = fastest ? `No wrong hits.  Fastest find: ${fastest.problem.text} in ${sec(fastest.responseMs)}` : 'No wrong hits.';
    add(makeText(scene, WIDTH / 2, top + BODY + 15, line, { fontSize: '18px' }));
  }

  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    onContinue();
  };
  add(makeButton(scene, WIDTH / 2, top + BUTTON, review.continueLabel, go, { hotkey: '⏎', primary: true, width: 300 }).container);
  onKey(scene, 'ENTER', go);
  onKey(scene, 'SPACE', go);

  for (const o of drawn) o.setAlpha(0);
  scene.tweens.add({ targets: drawn, alpha: 1, duration: 200 });
}

/**
 * One wrong hit: "4+4 = 8  not 5" with "5 was 2+3" on the right, and the steps
 * for 4+4 under it.
 */
function missCard(
  scene: Phaser.Scene,
  add: Add,
  x: number,
  y: number,
  w: number,
  m: Miss,
): void {
  const p = m.problem;
  add(makePanel(scene, x, y, w, CARD_H, { fill: CARD_FILL, radius: 10 }));
  const answer = add(makeText(scene, x + 16, y + 18, `${p.text} = ${p.answer}`, { fontSize: '19px', fontStyle: 'bold' }).setOrigin(0, 0.5));
  const times = m.times > 1 ? `  (hit ${m.times} times)` : '';
  add(makeText(scene, answer.x + answer.width + 12, y + 19, `not ${m.target}${times}`, { fontSize: '16px', color: COLORS.bad }).setOrigin(0, 0.5));
  if (m.wanted) {
    add(makeText(scene, x + w - 16, y + 19, `${m.target} was ${m.wanted.text}`, { fontSize: '16px', color: COLORS.text }).setOrigin(1, 0.5));
  }
  add(makeText(scene, x + 16, y + 40, explainLine(p.expr, 84), { fontSize: '15px', color: COLORS.textDim }).setOrigin(0, 0.5));
}
