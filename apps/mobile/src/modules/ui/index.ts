// Public API of the ui module (design tokens and components of docs/design/charte).
export {
  Answer,
  Blurred,
  Button,
  Card,
  Chip,
  Medal,
  MedalBadge,
  OopsPanel,
  QuestionCard,
  Screen,
  SegmentBar,
  Txt,
  type AnswerState,
} from './components.tsx';
export { useAppFonts } from './fonts.ts';
export { SaxBubble } from './sax-bubble.tsx';
export { Icon, type IconName } from './icons.tsx';
export { CubeRain, FillBar, Lively, Shake, XpFloat, useCountUp } from './motion.tsx';
export { Avatar, IconButton, Loading, Problem, TopBar, goBack, goHome } from './nav.tsx';
export {
  EXTRUDE,
  colors,
  fonts,
  radius,
  shadows,
  sizes,
  spacing,
  type,
  type ColorToken,
  type TypeToken,
} from './theme.ts';
export { default as StairsHome } from './assets/escalier-accueil.svg';
export { default as StairsWelcome } from './assets/escalier-bienvenue.svg';
export { default as StairsPremium } from './assets/escalier-premium.svg';
