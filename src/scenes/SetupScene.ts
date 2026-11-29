import Phaser from 'phaser';
import { COLORS, PRESETS, WIDTH, type PresetKey } from '../config';
import { presetOf } from '../game/run';
import { minutesToNextTest, testOffer, TEST_LENGTH } from '../learning/testRound';
import { fitCamera, makeButton, makeText, makeTitle, onKey, UI } from '../ui/widgets';
import {
  loadPlayMinutes,
  loadPreset,
  loadRecommended,
  loadTestDeclinedAt,
  loadTests,
  savePreset,
  type GameData,
  type TestData,
} from './types';

const MAIN = { y: 230, w: 440 };
const ROW = { labelY: 352, y: 398, w: 200, gap: 16 };
const NUMBER_KEYS = ['ONE', 'TWO', 'THREE', 'FOUR'];

/**
 * Starting a game: one main button, and the difficulties (PRESETS in config.ts)
 * under it to skip straight to a game. The main button is the test round when
 * it's offered (the "before" until a first test is taken, then the "after"
 * whenever one is due), and otherwise a game at the recommended difficulty
 * (or the one played last, if there's no test yet).
 */
export class SetupScene extends Phaser.Scene {
  constructor() {
    super('Setup');
  }

  create(): void {
    fitCamera(this);
    const tests = loadTests();
    const offer = testOffer(tests, loadPlayMinutes(), loadTestDeclinedAt());
    const recommended = loadRecommended();
    const last = loadPreset();
    const playAt = recommended ?? last ?? PRESETS[0].key;

    let main: () => void;
    if (offer) {
      const test = () => this.scene.start('Test', { kind: offer } satisfies TestData);
      main = test;
      const [label, why] =
        offer === 'before'
          ? ['Start with the test round', `${TEST_LENGTH} typed problems, a few minutes. It picks where you start.`]
          : ['Take your "after" test round', `${TEST_LENGTH} typed problems, to see how much you have improved.`];
      makeTitle(this, 'New game', offer === 'before' ? 'First, a short test round to find your level.' : 'Your "after" test round is ready.');
      makeButton(this, WIDTH / 2, MAIN.y, label, test, { hotkey: '⏎', primary: true, width: MAIN.w });
      makeText(this, WIDTH / 2, MAIN.y + 46, why, { fontSize: '16px', color: COLORS.textDim });
    } else {
      main = () => this.start(playAt);
      const preset = presetOf(playAt);
      makeTitle(this, 'New game', recommended ? `Your test round recommended ${presetOf(recommended).name}.` : '');
      makeButton(this, WIDTH / 2, MAIN.y, `Play  ·  ${preset.name}`, main, { hotkey: '⏎', primary: true, width: MAIN.w });
      makeText(this, WIDTH / 2, MAIN.y + 46, `${preset.about} (${preset.example})`, { fontSize: '16px', color: COLORS.textDim });
      const wait = Math.max(1, Math.ceil(minutesToNextTest(tests, loadPlayMinutes(), loadTestDeclinedAt())));
      makeText(this, WIDTH / 2, 512, `Your next test round opens after about ${wait} more ${wait === 1 ? 'minute' : 'minutes'} of play.`, {
        fontSize: '15px',
        color: COLORS.textDim,
      });
    }

    // Any difficulty, to skip straight to a game.
    makeText(this, WIDTH / 2, ROW.labelY, offer ? 'or skip it and start at' : 'or start at', { fontSize: '15px', color: COLORS.textDim });
    const rowLeft = WIDTH / 2 - (PRESETS.length * ROW.w + (PRESETS.length - 1) * ROW.gap) / 2;
    PRESETS.forEach((preset, i) => {
      const x = rowLeft + ROW.w / 2 + i * (ROW.w + ROW.gap);
      const start = () => this.start(preset.key);
      makeButton(this, x, ROW.y, preset.name, start, { hotkey: String(i + 1), width: ROW.w });
      makeText(this, x, ROW.y + 40, preset.example, { fontSize: '17px', color: COLORS.textDim });
      const tag = preset.key === recommended ? ['Recommended', COLORS.good] : preset.key === last ? ['Last played', COLORS.textDim] : null;
      if (tag) makeText(this, x, ROW.y + 64, tag[0], { fontSize: '14px', color: tag[1] });
      onKey(this, NUMBER_KEYS[i], start);
    });

    const back = () => this.scene.start('Menu');
    makeButton(this, WIDTH / 2, UI.buttonsY, 'Back', back, { hotkey: 'Esc' });
    onKey(this, 'ENTER', main);
    onKey(this, 'SPACE', main);
    onKey(this, 'ESC', back);
  }

  private start(preset: PresetKey): void {
    savePreset(preset);
    this.scene.start('Game', { mode: 'play', preset } satisfies GameData);
  }
}
