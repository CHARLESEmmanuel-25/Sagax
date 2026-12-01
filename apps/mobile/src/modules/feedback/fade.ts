/** Volumes of a fade from `from` to `to` in `count` steps (the last one is exactly `to`). */
export function fadeSteps(from: number, to: number, count: number): number[] {
  const n = Math.max(1, Math.round(count));
  return Array.from({ length: n }, (_, i) =>
    i === n - 1 ? to : Math.round((from + ((to - from) * (i + 1)) / n) * 1000) / 1000,
  );
}
