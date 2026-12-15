/** Small numeric helpers shared by every phenomenon. */

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** 0 below `edge0`, 1 above `edge1`, a smooth S-curve between. */
export const smoothstep = (edge0: number, edge1: number, value: number): number => {
  if (edge0 === edge1) return value < edge0 ? 0 : 1;
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * A number in [0, 1) from two integers, the same every time: what makes each icicle keep its shape
 * when the page is read again.
 */
export const hash2 = (x: number, y: number): number => mix2(x, y) / 4294967296;

/** A whole number from 0 to 2^32 - 1 from two integers, the same every time. */
export const mix2 = (x: number, y: number): number => {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
};
