/** Times (ms) at which the score shows 1, 2, … target: slow at first, then faster and faster. */
export function countSchedule(target: number, totalMs: number): number[] {
  return Array.from({ length: Math.max(0, target) }, (_, i) =>
    Math.round(totalMs * Math.sqrt((i + 1) / target)),
  );
}
