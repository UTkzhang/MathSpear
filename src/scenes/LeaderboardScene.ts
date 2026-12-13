import Phaser from 'phaser';
import { COLORS, PRESETS, WIDTH, type PresetKey } from '../config';
import { makeNickname, ranking, type BoardRow } from '../game/leaderboard';
import { fitCamera, makeButton, makeLabel, makePanel, makeText, makeTitle, onKey, UI } from '../ui/widgets';
import { forgetNickname, leaveBoard, levelsText, loadBoard, loadNickname, loadPreset, saveNickname } from './types';

export interface BoardData {
  /** The difficulty to show (default: the one played last). */
  preset?: PresetKey;
  /** The nickname on offer before joining (Shuffle makes a new one). */
  candidate?: string;
  /** Just left the board. */
  left?: boolean;
}

const ROWS = 8;
const PANEL = { w: 640, top: 192, rowH: 30 };
const CONFIRM_MS = 4000; // "Leave the board" has to be pressed twice within this time

/**
 * The opt-in leaderboard (game/leaderboard.ts): best run per difficulty, so
 * beginners only compete with beginners. Joining takes a generated nickname,
 * nothing typed. Everything stays in this browser.
 */
export class LeaderboardScene extends Phaser.Scene {
  private confirmUntil = 0;

  constructor() {
    super('Board');
  }

  create(data: BoardData = {}): void {
    fitCamera(this);
    this.confirmUntil = 0;
    const preset = data.preset ?? loadPreset() ?? PRESETS[0].key;
    const nickname = loadNickname();
    const candidate = data.candidate ?? makeNickname();
    const show = (next: BoardData) => this.scene.restart({ preset, candidate, ...next } satisfies BoardData);

    makeTitle(this, 'Leaderboard', 'Optional. Best run on each difficulty. Saved only in this browser; nothing is sent anywhere.');

    // One tab per difficulty: beginners only compete with beginners.
    PRESETS.forEach((p, i) => {
      const pick = () => show({ preset: p.key });
      makeButton(this, WIDTH / 2 + (i - 1.5) * 210, 148, p.name, pick, { width: 196, hotkey: String(i + 1), primary: p.key === preset });
      onKey(this, ['ONE', 'TWO', 'THREE', 'FOUR'][i], pick);
    });

    this.table(ranking(loadBoard(), preset), nickname);

    const status = makeText(this, WIDTH / 2, 536, '', { fontSize: '16px', color: COLORS.textDim });
    const back = () => this.scene.start('Menu');
    if (nickname) {
      makeText(this, WIDTH / 2, 508, `You're on the board as ${nickname}. Your best run on each difficulty is added when a run ends.`, {
        fontSize: '17px',
        color: COLORS.accent,
      });
      if (data.left === false) status.setText('Joined!').setColor(COLORS.good);
      const leave = () => {
        const now = this.game.loop.time;
        if (now < this.confirmUntil) {
          leaveBoard();
          show({ left: true });
          return;
        }
        this.confirmUntil = now + CONFIRM_MS;
        status.setText(`Press Leave again to take ${nickname} and its runs off the board.`).setColor(COLORS.bad);
      };
      // "New player" keeps this nickname's runs, so siblings on one computer each get their own name.
      const newPlayer = () => {
        forgetNickname();
        show({ candidate: makeNickname() });
      };
      makeButton(this, WIDTH / 2 - 270, UI.buttonsY, 'New player', newPlayer, { hotkey: 'N', width: 250 });
      makeButton(this, WIDTH / 2, UI.buttonsY, 'Leave the board', leave, { hotkey: 'X', width: 250 });
      makeButton(this, WIDTH / 2 + 270, UI.buttonsY, 'Back', back, { hotkey: 'Esc', width: 250 });
      onKey(this, 'N', newPlayer);
      onKey(this, 'X', leave);
    } else {
      makeText(this, WIDTH / 2, 508, `You're not on the board. Join to add your best runs, with a made-up nickname: ${candidate}`, {
        fontSize: '17px',
      });
      if (data.left) status.setText('You left the board. Your runs were taken off it.').setColor(COLORS.good);
      const join = () => {
        saveNickname(candidate);
        show({ left: false });
      };
      const shuffle = () => show({ candidate: makeNickname() });
      makeButton(this, WIDTH / 2 - 270, UI.buttonsY, 'Join the board', join, { hotkey: '⏎', primary: true, width: 250 });
      makeButton(this, WIDTH / 2, UI.buttonsY, 'Another nickname', shuffle, { hotkey: 'S', width: 250 });
      makeButton(this, WIDTH / 2 + 270, UI.buttonsY, 'Back', back, { hotkey: 'Esc', width: 250 });
      onKey(this, 'ENTER', join);
      onKey(this, 'S', shuffle);
    }
    onKey(this, 'ESC', back);
  }

  /** The top ROWS; the player's own best stays in view even when it ranks lower. */
  private table(rows: BoardRow[], nickname: string | null): void {
    const left = WIDTH / 2 - PANEL.w / 2;
    const h = 52 + ROWS * PANEL.rowH;
    makePanel(this, left, PANEL.top, PANEL.w, h);
    makeLabel(this, left + 24, PANEL.top + 24, '#');
    makeLabel(this, left + 64, PANEL.top + 24, 'Player');
    makeLabel(this, left + 380, PANEL.top + 24, 'Levels cleared');
    makeLabel(this, left + 540, PANEL.top + 24, 'Gold');

    let shown = rows.slice(0, ROWS);
    const mine = rows.find((r) => r.name === nickname && !r.sample);
    if (mine && !shown.includes(mine)) shown = [...shown.slice(0, ROWS - 1), mine];

    shown.forEach((r, i) => {
      const y = PANEL.top + 52 + PANEL.rowH / 2 + i * PANEL.rowH;
      const own = r === mine;
      const color = own ? COLORS.accent : r.sample ? COLORS.textDim : COLORS.text;
      makeText(this, left + 24, y, String(r.rank), { fontSize: '17px', color }).setOrigin(0, 0.5);
      makeText(this, left + 64, y, r.name + (r.sample ? '  · sample' : own ? '  · you' : ''), { fontSize: '17px', color }).setOrigin(0, 0.5);
      makeText(this, left + 380, y, levelsText(r.levels), { fontSize: '17px', color }).setOrigin(0, 0.5);
      makeText(this, left + 540, y, r.gold.toLocaleString(), { fontSize: '17px', color: r.sample ? COLORS.textDim : COLORS.gold }).setOrigin(0, 0.5);
    });
  }
}
