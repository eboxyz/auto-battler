/**
 * Seeded randomness for run generation (combat has none). Every draw comes from a named stream,
 * e.g. `shop:c1s2a:0`, so results depend only on the run's seed and what is being drawn — not on
 * the order screens were visited — and the run state never has to store generator state.
 */

export type Rng = () => number;

/** mulberry32: a small, fast seeded generator. */
export function seeded(seed: number): Rng {
  let a = Math.floor(seed) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a, 32-bit. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** The stream for one purpose within a run. */
export const stream = (seed: number, key: string): Rng => seeded(hash(`${seed}:${key}`));

export function pick<T>(items: readonly T[], rng: Rng): T | undefined {
  return items.length ? items[Math.floor(rng() * items.length)] : undefined;
}

/** `n` different items, in random order. */
export function pickDistinct<T>(items: readonly T[], n: number, rng: Rng): T[] {
  const pool = [...items];
  const out: T[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]!);
  return out;
}

export function pickWeighted<T>(items: readonly T[], weight: (t: T) => number, rng: Rng): T | undefined {
  const total = items.reduce((s, t) => s + weight(t), 0);
  let r = rng() * total;
  for (const t of items) {
    r -= weight(t);
    if (r < 0) return t;
  }
  return items[items.length - 1];
}

/** A fresh run seed. The only place run code touches Math.random. */
export const newSeed = () => Math.floor(Math.random() * 2 ** 32) >>> 0;
