import Phaser from 'phaser';
import { SOUND } from '../config';

/**
 * The hit sounds (SOUND in config.ts), synthesised on Phaser's Web Audio
 * context, so they follow its volume, mute and pause-on-blur. Silent until the
 * browser allows sound (Phaser unlocks it on the first key or click), and
 * silent without Web Audio.
 */
export function playSound(scene: Phaser.Scene, name: keyof typeof SOUND): void {
  const sound = scene.sound;
  if (!(sound instanceof Phaser.Sound.WebAudioSoundManager) || sound.locked) return;
  const ctx = sound.context;
  const start = ctx.currentTime;
  for (const [wave, fromHz, toHz, ms, volume] of SOUND[name]) {
    const end = start + ms / 1000;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(fromHz, start);
    if (toHz !== fromHz) osc.frequency.exponentialRampToValueAtTime(toHz, end);
    // A 5 ms attack (no click), then an exponential fade, which sounds like a struck note.
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(gain).connect(sound.destination);
    osc.onended = () => gain.disconnect();
    osc.start(start);
    osc.stop(end + 0.02);
  }
}
