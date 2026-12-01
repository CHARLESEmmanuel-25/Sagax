// Vibrations (expo-haptics) and short sounds (expo-audio). Follows the Réglages switches,
// and the iPhone silent switch (sounds stay quiet; vibrations follow iOS settings).
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { errors } from '../errors/index.ts';
import { fadeSteps } from './fade.ts';
import {
  planFor,
  tickSound,
  type FeedbackEvent,
  type Haptic,
  type SoundName,
  type Switches,
} from './plan.ts';
import { AMBIENT, SOUNDS } from './sounds.ts';

const MUSIC_VOLUME = 0.35;
const FADE_MS = 800;
const FADE_STEP_MS = 50;

let switches: Switches = { sounds: true, haptics: true };
let musicOn = true;
let musicWanted = false;
const players = new Map<SoundName, AudioPlayer>();
let music: AudioPlayer | null = null;
let fadeTimer: ReturnType<typeof setInterval> | null = null;

// Respect the silent switch, and never stop the player's own music app.
setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(
  (e: unknown) => errors.capture(e, { code: 'front.feedback.sound_failed' }),
);

function vibrate(h: Haptic) {
  const run = async () => {
    if (h === 'light') return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (h === 'warning') return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (h === 'successStrong') await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  };
  run().catch((e: unknown) => errors.capture(e, { code: 'front.feedback.haptic_failed' }));
}

function sound(name: SoundName, volume: number) {
  try {
    let p = players.get(name);
    if (!p) {
      p = createAudioPlayer(SOUNDS[name]);
      players.set(name, p);
    }
    p.volume = volume;
    void p.seekTo(0).then(() => p.play());
  } catch (e) {
    // A sound that fails to play must never break the game: reported, not thrown.
    errors.capture(e, { code: 'front.feedback.sound_failed' });
  }
}

function fadeMusic(to: number, then?: () => void) {
  if (!music) return;
  if (fadeTimer) clearInterval(fadeTimer);
  const player = music;
  const steps = fadeSteps(player.volume, to, FADE_MS / FADE_STEP_MS);
  fadeTimer = setInterval(() => {
    const v = steps.shift();
    if (v === undefined) {
      if (fadeTimer) clearInterval(fadeTimer);
      fadeTimer = null;
      then?.();
      return;
    }
    player.volume = v;
  }, FADE_STEP_MS);
}

function startMusic() {
  if (!musicOn || !musicWanted) return;
  try {
    music ??= createAudioPlayer(AMBIENT);
    music.loop = true;
    if (!music.playing) {
      music.volume = 0;
      music.play();
    }
    fadeMusic(MUSIC_VOLUME);
  } catch (e) {
    // No music is fine: reported, not thrown.
    errors.capture(e, { code: 'front.feedback.sound_failed' });
  }
}

function stopMusic() {
  const player = music;
  if (!player) return;
  fadeMusic(0, () => player.pause());
}

export const feedback = {
  /** Réglages: music, sounds, vibrations. */
  configure(s: { music: boolean; sounds: boolean; haptics: boolean }) {
    switches = { sounds: s.sounds, haptics: s.haptics };
    musicOn = s.music;
    if (musicOn) startMusic();
    else stopMusic();
  },

  play(event: FeedbackEvent, ctx: { combo?: number } = {}) {
    const plan = planFor(event, switches, ctx);
    if (plan.haptic) vibrate(plan.haptic);
    if (plan.sound) sound(plan.sound, plan.volume);
  },

  /** Score count-up: a tick that rises (progress 0 to 1), then the victory sound. */
  tick(progress: number) {
    if (switches.sounds) sound(tickSound(progress), 0.5);
  },
  victory() {
    if (switches.sounds) sound('victory', 0.9);
    if (switches.haptics) vibrate('success');
  },

  /** Ambient loop on Accueil and Résultats only, with a fade in and out. */
  music(on: boolean) {
    musicWanted = on;
    if (on) startMusic();
    else stopMusic();
  },
};
