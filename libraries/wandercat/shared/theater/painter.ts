/**
 * Drawing the scene on the theater's canvas: the toys, then the cats (each over its own soft
 * shadow), then what drifts off them and the bubbles over their heads. Only what is near the view
 * is drawn.
 */
import { drawBubble, drawWisp } from "../cat/bubbles";
import type { Cat } from "../cat/cat";
import { drawCat } from "../cat/figure";
import { catPoseOf } from "../cat/pose";
import type { Pen } from "../core/pen";
import type { Rect } from "../core/shapes";
import type { Toy } from "../toys/toy";
import type { Grid } from "../world/world";
import type { Scene } from "./scene";

/** The color the ground is drawn in, when asked to show it. */
const GROUND_TINT = "#00d5ff";
/** Cats and toys drawn beyond the screen's edge, px. */
const DRAW_MARGIN = 60;

const near = (view: Rect, x: number, y: number) =>
  x > view.x - DRAW_MARGIN &&
  x < view.x + view.width + DRAW_MARGIN &&
  y > view.y - DRAW_MARGIN &&
  y < view.y + view.height + DRAW_MARGIN;

export interface Frame {
  readonly view: Rect;
  /** Where on the page the canvas's top left corner is. */
  readonly origin: { readonly x: number; readonly y: number };
  /** Canvas pixels per screen pixel. */
  readonly ratio: number;
  /** The clock idle animations follow (held still under reduced motion). */
  readonly time: number;
  /** The ground read from the page, to draw faintly; undefined to leave it out. */
  readonly ground: Grid | undefined;
  /**
   * The opaque layers stuck to the screen (a sticky header), screen pixels: what passes under
   * them is hidden, as the page's own content is. Optional: none by default.
   */
  readonly covers?: readonly Rect[];
}

export const paint = (
  pen: Pen,
  width: number,
  height: number,
  scene: Scene,
  frame: Frame,
): void => {
  const { view, origin, ratio, time } = frame;
  pen.save();
  pen.clearRect(0, 0, width, height);
  pen.scale(ratio, ratio);
  pen.translate(-origin.x, -origin.y);
  if (frame.ground !== undefined) paintGround(pen, view, frame.ground);
  for (const toy of scene.toys) paintToy(pen, toy, view);
  for (const cat of scene.cats) paintCat(pen, cat, view, time);
  for (const wisp of scene.wisps) if (near(view, wisp.x, wisp.y)) drawWisp(pen, wisp);
  for (const cat of scene.cats) {
    if (cat.bubble === undefined) continue;
    const { head } = cat.walker.rig;
    pen.save();
    pen.translate(head.x, head.y - head.radius - 4 * cat.scale);
    drawBubble(pen, cat.bubble.kind, cat.bubble.age);
    pen.restore();
  }
  for (const cover of frame.covers ?? []) {
    pen.clearRect(view.x + cover.x, view.y + cover.y, cover.width, cover.height);
  }
  pen.restore();
};

const paintToy = (pen: Pen, toy: Toy, view: Rect) => {
  const x = toy.x + toy.width / 2;
  const y = toy.y + toy.height / 2;
  if (!near(view, x, y)) return;
  pen.save();
  pen.translate(x, y);
  pen.rotate(toy.angle);
  toy.kind.draw(pen, toy);
  pen.restore();
};

const paintCat = (pen: Pen, cat: Cat, view: Rect, time: number) => {
  const { walker, body } = cat;
  const { hip, chest } = walker.rig;
  if (!near(view, (hip.x + chest.x) / 2, (hip.y + chest.y) / 2)) return;
  // The soft shadow it casts on what it stands on.
  if (
    walker.mode === "ground" &&
    walker.hipGround !== undefined &&
    walker.chestGround !== undefined
  ) {
    pen.save();
    pen.globalAlpha = 0.1 * cat.alpha;
    pen.fillStyle = "#000000";
    pen.beginPath();
    pen.ellipse(
      (hip.x + chest.x) / 2 + walker.face * 2 * body.scale,
      Math.max(walker.hipGround, walker.chestGround) + 0.5,
      Math.abs(chest.x - hip.x) / 2 + body.radius * 1.3,
      2 * body.scale,
      0,
      0,
      Math.PI * 2,
    );
    pen.fill();
    pen.restore();
  }
  const pose = catPoseOf({ key: cat.key, walker, mind: cat.mind, time });
  // Arriving or leaving, it is drawn as see-through as it is then.
  pen.save();
  pen.globalAlpha = cat.alpha;
  drawCat(pen, walker, body, cat.coat, pose);
  pen.restore();
};

/** The solid cells in view, faintly, for setting a page up. */
const paintGround = (pen: Pen, view: Rect, grid: Grid) => {
  pen.save();
  // A bright, see-through cyan: it shows on dark pages and light ones alike.
  pen.globalAlpha = 0.45;
  pen.fillStyle = GROUND_TINT;
  const c0 = Math.max(0, Math.floor((view.x - grid.left) / grid.cell));
  const r0 = Math.max(0, Math.floor((view.y - grid.top) / grid.cell));
  const c1 = Math.min(grid.columns, Math.ceil((view.x + view.width - grid.left) / grid.cell));
  const r1 = Math.min(grid.rows, Math.ceil((view.y + view.height - grid.top) / grid.cell));
  for (let r = r0; r < r1; r++) {
    let start = -1;
    for (let c = c0; c <= c1; c++) {
      const solid = c < c1 && grid.cells[r * grid.columns + c] === 1;
      if (solid && start < 0) start = c;
      if (!solid && start >= 0) {
        const x = grid.left + start * grid.cell;
        pen.fillRect(x, grid.top + r * grid.cell, (c - start) * grid.cell, grid.cell);
        start = -1;
      }
    }
  }
  pen.restore();
};
