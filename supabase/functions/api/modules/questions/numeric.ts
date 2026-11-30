import type { Difficulty } from '@sagax/shared';
import { numberDistractors, type Draft } from './draft.ts';
import { int, pick, type Rng } from './rng.ts';

const draft = (
  rng: Rng,
  prompt: string,
  answer: number,
  explanation: string,
  misses: number[],
): Draft => ({
  prompt,
  answer: String(answer),
  distractors: numberDistractors(rng, answer, misses),
  explanation,
});

function addOrSubtract(rng: Rng): Draft {
  const a = int(rng, 12, 99);
  const b = int(rng, 11, 89);
  const [x, y] = a >= b ? [a, b] : [b, a];
  const plus = rng() < 0.5;
  const r = plus ? x + y : x - y;
  const op = plus ? '+' : '−';
  return draft(rng, `Combien font ${x} ${op} ${y} ?`, r, `${x} ${op} ${y} = ${r}.`, [
    r + 10,
    r - 10,
    r + 1,
    r - 1,
  ]);
}

function multiply(rng: Rng): Draft {
  const a = int(rng, 6, 19);
  const b = int(rng, 3, 9);
  const r = a * b;
  return draft(rng, `Combien font ${a} × ${b} ?`, r, `${a} × ${b} = ${r}.`, [
    r + a,
    r - a,
    r + b,
    r + 10,
  ]);
}

function divide(rng: Rng): Draft {
  const b = int(rng, 3, 12);
  const q = int(rng, 4, 15);
  const a = b * q;
  return draft(
    rng,
    `Combien font ${a} ÷ ${b} ?`,
    q,
    `${a} ÷ ${b} = ${q}, car ${b} × ${q} = ${a}.`,
    [q + 1, q - 1, q + 2, q * 2],
  );
}

function percentOf(rng: Rng): Draft {
  const p = pick(rng, [10, 20, 25, 50, 75]);
  const n = 20 * int(rng, 2, 25);
  const r = (n * p) / 100;
  return draft(
    rng,
    `Combien font ${p} % de ${n} ?`,
    r,
    `${p} % de ${n} = ${n} × ${p} / 100 = ${r}.`,
    [r + n / 10, r * 2, n - r, r + 5],
  );
}

function ruleOfThree(rng: Rng): Draft {
  const unit = int(rng, 2, 15);
  const k = int(rng, 2, 9);
  let m = int(rng, 2, 15);
  if (m === k) m++;
  const r = unit * m;
  return draft(
    rng,
    `${k} cahiers coûtent ${unit * k} €. Combien coûtent ${m} cahiers ?`,
    r,
    `Un cahier coûte ${unit * k} ÷ ${k} = ${unit} €, donc ${m} cahiers coûtent ${m} × ${unit} = ${r} €.`,
    [r + unit, r - unit, unit * k + m, r + 1],
  );
}

function percentChain(rng: Rng): Draft {
  for (;;) {
    const base = 20 * int(rng, 2, 25);
    const up = pick(rng, [10, 20, 25, 50]);
    const down = pick(rng, [10, 20, 25, 50]);
    const mid = (base * (100 + up)) / 100;
    const r = (mid * (100 - down)) / 100;
    if (!Number.isInteger(mid) || !Number.isInteger(r)) continue;
    return draft(
      rng,
      `Un article coûte ${base} €. Son prix augmente de ${up} %, puis baisse de ${down} %. Quel est son nouveau prix ?`,
      r,
      `+${up} % : ${base} → ${mid} €, puis −${down} % : ${mid} → ${r} €.`,
      [(base * (100 + up - down)) / 100, base, mid, r + 10],
    );
  }
}

const BY_LEVEL = {
  1: [addOrSubtract],
  2: [multiply, divide, percentOf],
  3: [ruleOfThree, percentChain],
} as const;

export const numeric = (difficulty: Difficulty, rng: Rng): Draft =>
  pick(rng, BY_LEVEL[difficulty])(rng);
