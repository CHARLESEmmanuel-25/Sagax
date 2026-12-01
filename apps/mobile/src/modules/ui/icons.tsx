// Line icons of the mock-ups (24 × 24 grid, 2 px stroke, round caps), drawn with react-native-svg.
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, sizes, type ColorToken } from './theme.ts';

const PATHS = {
  home: [
    'M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8',
    'M3 10a2 2 0 0 1 .7-1.5l7-6a2 2 0 0 1 2.6 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  ],
  progress: ['M4 20V10', 'M10 20V4', 'M16 20v-7', 'M21 20H3'],
  user: ['M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2', 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'],
  settings: [
    'M12.2 2h-.4a2 2 0 0 0-2 2v.2a2 2 0 0 1-1 1.7l-.4.3a2 2 0 0 1-2 0l-.2-.1a2 2 0 0 0-2.7.7l-.2.4a2 2 0 0 0 .7 2.7l.2.1a2 2 0 0 1 1 1.7v.5a2 2 0 0 1-1 1.8l-.2.1a2 2 0 0 0-.7 2.7l.2.4a2 2 0 0 0 2.7.7l.2-.1a2 2 0 0 1 2 0l.4.3a2 2 0 0 1 1 1.7v.2a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.2a2 2 0 0 1 1-1.7l.4-.3a2 2 0 0 1 2 0l.2.1a2 2 0 0 0 2.7-.7l.2-.4a2 2 0 0 0-.7-2.7l-.2-.1a2 2 0 0 1-1-1.7v-.5a2 2 0 0 1 1-1.8l.2-.1a2 2 0 0 0 .7-2.7l-.2-.4a2 2 0 0 0-2.7-.7l-.2.1a2 2 0 0 1-2 0l-.4-.3a2 2 0 0 1-1-1.7V4a2 2 0 0 0-2-2z',
  ],
  flame: [
    'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3 0 1.4 1.1 2.5 2.5 2.5z',
  ],
  bolt: ['M13 2 3 14h9l-1 8 10-12h-9l1-8z'],
  clock: ['M12 6v6l4 2'],
  target: [],
  back: ['m15 18-6-6 6-6'],
  close: ['M18 6 6 18', 'm6 6 12 12'],
  check: ['M20 6 9 17l-5-5'],
  lock: [
    'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z',
    'M7 11V7a5 5 0 0 1 10 0v4',
  ],
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  size = sizes.icon,
  color = 'ink',
}: {
  name: IconName;
  size?: number;
  color?: ColorToken;
}) {
  const stroke = colors[color];
  const line = { stroke, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden>
      {PATHS[name].map((d) => (
        <Path key={d} d={d} {...line} />
      ))}
      {name === 'settings' && <Circle cx={12} cy={12} r={3} {...line} />}
      {name === 'clock' && <Circle cx={12} cy={12} r={10} {...line} />}
      {name === 'target' &&
        [10, 6, 2].map((r) => <Circle key={r} cx={12} cy={12} r={r} {...line} />)}
    </Svg>
  );
}
