// What each feedback event does (vibration, sound), pure so it can be tested without a phone.

export type FeedbackEvent =
  'tap' | 'correct' | 'combo' | 'wrong' | 'rebound' | 'sessionEnd' | 'levelUp' | 'medal';

export type Haptic = 'light' | 'success' | 'successStrong' | 'warning';
export type SoundName =
  | 'ding'
  | 'combo1'
  | 'combo2'
  | 'combo3'
  | 'rebound'
  | 'boing'
  | 'jingle'
  | 'victory'
  | 'tick1'
  | 'tick2'
  | 'tick3'
  | 'tick4'
  | 'tick5';

export type Plan = { haptic: Haptic | null; sound: SoundName | null; volume: number };
export type Switches = { sounds: boolean; haptics: boolean };

const COMBO_STEPS = [3, 5, 10];

function basePlan(event: FeedbackEvent, combo: number): Plan {
  switch (event) {
    case 'tap':
      return { haptic: 'light', sound: null, volume: 1 };
    case 'correct':
      return { haptic: 'success', sound: 'ding', volume: 0.7 };
    case 'combo': {
      const step = combo >= 10 ? 3 : combo >= 5 ? 2 : 1;
      return { haptic: 'success', sound: `combo${step}` as SoundName, volume: 0.8 };
    }
    case 'wrong':
      return { haptic: 'warning', sound: 'boing', volume: 0.6 };
    case 'rebound':
      return { haptic: 'successStrong', sound: 'rebound', volume: 1 };
    case 'sessionEnd':
    case 'levelUp':
    case 'medal':
      return { haptic: 'success', sound: 'jingle', volume: 0.9 };
  }
}

/** The plan for an event, with the player's Réglages switches applied. */
export function planFor(
  event: FeedbackEvent,
  switches: Switches,
  ctx: { combo?: number } = {},
): Plan {
  const plan = basePlan(event, ctx.combo ?? 0);
  return {
    haptic: switches.haptics ? plan.haptic : null,
    sound: switches.sounds ? plan.sound : null,
    volume: plan.volume,
  };
}

/** The event for an answer: rebound > combo step (3, 5, 10) > correct; wrong otherwise. */
export function answerEvent(
  a: { correct: false } | { correct: true; afterMistake: boolean; combo: number },
): FeedbackEvent {
  if (!a.correct) return 'wrong';
  if (a.afterMistake) return 'rebound';
  return COMBO_STEPS.includes(a.combo) ? 'combo' : 'correct';
}

/** Score count-up: the tick gets higher as the count goes (progress 0 to 1). */
export const tickSound = (progress: number): SoundName =>
  `tick${Math.min(5, 1 + Math.floor(Math.max(0, progress) * 4.999))}` as SoundName;
