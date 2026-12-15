/**
 * Cats stay where the visitor is looking. One that is out of sight for a moment (left
 * behind by a scroll, fallen somewhere) drops back in from the top of the screen, on a column
 * where it lands inside the view.
 */
import type { Random } from "../core/random";
import type { Rect } from "../core/shapes";
import type { World } from "../world/world";
import { fits, moveTo, type Extent, type Physique, type Walker } from "./body";

/** Seconds out of sight before it comes back. */
export const COME_BACK_AFTER = 0.8;
/**
 * Seconds before it looks again for a way back, when there was none (nothing to land on in view,
 * say under a full-screen dialog): the search reads many pixels, too many to repeat every step.
 */
export const LOOK_AGAIN_AFTER = 0.5;

export interface Keeper {
  /** Seconds it has been out of sight. */
  hidden: number;
}

export const newKeeper = (): Keeper => ({ hidden: 0 });

export const outOfSight = (
  place: { readonly x: number; readonly y: number },
  body: Extent,
  view: Rect,
): boolean =>
  place.x + body.width < view.x ||
  place.x > view.x + view.width ||
  place.y + body.height < view.y ||
  place.y > view.y + view.height;

/**
 * A place to drop in from: just above the view, or the highest free place in its top half, on a
 * column where the fall ends on ground inside the view.
 */
export const entryPoint = (
  world: World,
  body: Extent,
  view: Rect,
  random: Random,
  tries = 32,
): { x: number; y: number } | undefined => {
  const margin = 8;
  const span = view.width - body.width - margin * 2;
  if (span <= 0) return undefined;
  const bottom = view.y + view.height - body.height;
  for (let attempt = 0; attempt < tries; attempt++) {
    const x = Math.round(view.x + margin + random() * span);
    let y = view.y - body.height - 1;
    while (y < view.y + view.height / 2 && !fits(world, body, x, y)) y += 2;
    if (y >= view.y + view.height / 2) continue;
    // Where the fall from there ends: on ground inside the view, or the column is no good.
    let land = y;
    while (land < bottom && fits(world, body, x, land + 1)) land++;
    if (!fits(world, body, x, land + 1) && land + body.height > view.y) return { x, y };
  }
  return undefined;
};

/** Brings the cat back into view when it has been out of sight long enough. */
export const keepInSight = (
  keeper: Keeper,
  walker: Walker,
  body: Physique,
  world: World,
  view: Rect,
  random: Random,
  dt: number,
): boolean => {
  if (walker.mode === "held" || !outOfSight(walker, body, view)) {
    keeper.hidden = 0;
    return false;
  }
  keeper.hidden += dt;
  if (keeper.hidden < COME_BACK_AFTER) return false;
  const entry = entryPoint(world, body, view, random);
  if (entry === undefined) {
    keeper.hidden = COME_BACK_AFTER - LOOK_AGAIN_AFTER;
    return false;
  }
  moveTo(walker, entry.x, entry.y);
  keeper.hidden = 0;
  return true;
};
