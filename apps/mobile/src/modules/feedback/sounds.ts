// Sound files (assets/sounds, placeholders until the real ones). Same names = drop-in replacement.
import ambient from '../../../assets/sounds/ambient.wav';
import boing from '../../../assets/sounds/boing.wav';
import combo1 from '../../../assets/sounds/combo1.wav';
import combo2 from '../../../assets/sounds/combo2.wav';
import combo3 from '../../../assets/sounds/combo3.wav';
import ding from '../../../assets/sounds/ding.wav';
import jingle from '../../../assets/sounds/jingle.wav';
import rebound from '../../../assets/sounds/rebound.wav';
import tick1 from '../../../assets/sounds/tick1.wav';
import tick2 from '../../../assets/sounds/tick2.wav';
import tick3 from '../../../assets/sounds/tick3.wav';
import tick4 from '../../../assets/sounds/tick4.wav';
import tick5 from '../../../assets/sounds/tick5.wav';
import victory from '../../../assets/sounds/victory.wav';
import type { SoundName } from './plan.ts';

export const SOUNDS: Record<SoundName, number> = {
  ding,
  combo1,
  combo2,
  combo3,
  rebound,
  boing,
  jingle,
  victory,
  tick1,
  tick2,
  tick3,
  tick4,
  tick5,
};

export const AMBIENT = ambient;
