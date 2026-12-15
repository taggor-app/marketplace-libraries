/** A source of numbers in [0, 1). Seeded in tests so every run plays out the same way. */
export type Random = () => number;

/** A small, fast seeded generator (mulberry32). */
export const seeded = (seed: number): Random => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const between = (random: Random, min: number, max: number): number =>
  min + (max - min) * random();

export const chance = (random: Random, probability: number): boolean => random() < probability;

/** A number from a text, the same every time: gives each object its own color or rhythm. */
export const hashOf = (key: string): number => {
  let hash = 7;
  for (let index = 0; index < key.length; index++) hash = (hash * 31 + key.charCodeAt(index)) >>> 0;
  return hash;
};
