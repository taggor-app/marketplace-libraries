/**
 * What shows around a cat to say how it feels.
 *
 * - A bubble over its head for what it says once: a heart when it is petted, a "!" when something
 *   startles it or catches its eye, a "?" when it asks for a pet, a scribble when it is cross.
 *   Each pops in with a little bounce, floats and fades out.
 * - Wisps that drift off it for what goes on a while: hearts while it purrs, Zs while it sleeps,
 *   puffs of dust where it lands.
 */
import { HALO, INK, type Pen } from "../core/pen";

export const BUBBLES = ["heart", "sleep", "surprise", "question", "cross"] as const;
export type Bubble = (typeof BUBBLES)[number];

/** Seconds a bubble shows. */
export const BUBBLE_SECONDS = 1.7;

const HEART = "#ff3d6e";

const traceHeart = (pen: Pen, size: number) => {
  pen.beginPath();
  pen.moveTo(0, size * 0.9);
  pen.bezierCurveTo(-size * 1.5, -size * 0.2, -size * 0.75, -size * 1.25, 0, -size * 0.45);
  pen.bezierCurveTo(size * 0.75, -size * 1.25, size * 1.5, -size * 0.2, 0, size * 0.9);
  pen.closePath();
};

const traceZed = (pen: Pen, size: number) => {
  pen.beginPath();
  pen.moveTo(-size, -size);
  pen.lineTo(size, -size);
  pen.lineTo(-size, size);
  pen.lineTo(size, size);
};

/** Draws a bubble with its symbol, its bottom at (0, 0); `age` is seconds since it appeared. */
export const drawBubble = (pen: Pen, bubble: Bubble, age: number): void => {
  const t = age / BUBBLE_SECONDS;
  if (t >= 1) return;
  // It pops in a little too big and settles.
  const grow = Math.min(1, age / 0.18);
  const pop = grow + Math.sin(grow * Math.PI) * 0.22;
  const fade = t > 0.75 ? 1 - (t - 0.75) / 0.25 : 1;
  pen.save();
  pen.globalAlpha = fade;
  pen.translate(0, -5 - t * 7);
  pen.scale(pop, pop);
  const trace = () => {
    pen.beginPath();
    pen.roundRect(-8.5, -18, 17, 14.5, 7);
    pen.moveTo(-2.4, -4);
    pen.lineTo(0, 0);
    pen.lineTo(2.4, -4);
    pen.closePath();
  };
  // A soft shadow under it, then the bubble.
  pen.save();
  pen.translate(0, 1.4);
  pen.globalAlpha = fade * 0.16;
  trace();
  pen.fillStyle = INK;
  pen.fill();
  pen.restore();
  trace();
  pen.fillStyle = HALO;
  pen.fill();
  pen.lineJoin = "round";
  pen.strokeStyle = INK;
  pen.lineWidth = 1.2;
  pen.stroke();
  // The tail's seam.
  pen.beginPath();
  pen.moveTo(-1.6, -3.9);
  pen.lineTo(1.6, -3.9);
  pen.strokeStyle = HALO;
  pen.lineWidth = 1.6;
  pen.stroke();
  pen.translate(0, -10.8);
  drawSymbol(pen, bubble, age);
  pen.restore();
};

const drawSymbol = (pen: Pen, bubble: Bubble, age: number) => {
  pen.lineCap = "round";
  pen.lineJoin = "round";
  pen.strokeStyle = INK;
  pen.fillStyle = INK;
  pen.lineWidth = 1.5;
  switch (bubble) {
    case "heart": {
      // It beats.
      const beat = 1 + Math.max(0, Math.sin(age * 9)) * 0.14;
      pen.scale(beat, beat);
      traceHeart(pen, 3.6);
      pen.fillStyle = HEART;
      pen.fill();
      break;
    }
    case "sleep": {
      pen.translate(Math.sin(age * 4) * 0.6 - 1, 0.6);
      traceZed(pen, 2.4);
      pen.stroke();
      pen.translate(4, -3);
      pen.lineWidth = 1.1;
      traceZed(pen, 1.3);
      pen.stroke();
      break;
    }
    case "surprise": {
      pen.strokeStyle = "#f0563a";
      pen.fillStyle = "#f0563a";
      pen.lineWidth = 2;
      pen.beginPath();
      pen.moveTo(0, -4.2);
      pen.lineTo(0, 0.8);
      pen.stroke();
      pen.beginPath();
      pen.arc(0, 3.8, 1.15, 0, Math.PI * 2);
      pen.fill();
      break;
    }
    case "question": {
      pen.lineWidth = 1.7;
      pen.beginPath();
      pen.arc(0, -2, 2.3, Math.PI * 1.05, Math.PI * 2.4);
      pen.lineTo(0, 1.1);
      pen.stroke();
      pen.beginPath();
      pen.arc(0, 3.9, 1, 0, Math.PI * 2);
      pen.fill();
      break;
    }
    case "cross": {
      // Four strokes round a center: the mark of a temper.
      pen.strokeStyle = "#e2364f";
      pen.lineWidth = 1.6;
      for (let quarter = 0; quarter < 4; quarter++) {
        pen.save();
        pen.rotate((quarter * Math.PI) / 2);
        pen.beginPath();
        pen.moveTo(1.3, -4);
        pen.quadraticCurveTo(1.5, -1.5, 4, -1.3);
        pen.stroke();
        pen.restore();
      }
      break;
    }
  }
};

// ——— Wisps ———

export type WispKind = "heart" | "zed" | "puff";

export interface Wisp {
  readonly kind: WispKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  readonly life: number;
  readonly size: number;
  /** Where in its sway it starts. */
  readonly phase: number;
}

/** One step of a wisp's drift. False when it is gone. */
export const stepWisp = (wisp: Wisp, dt: number): boolean => {
  wisp.age += dt;
  wisp.x += wisp.vx * dt;
  wisp.y += wisp.vy * dt;
  if (wisp.kind === "puff") {
    wisp.vx *= Math.max(0, 1 - 5 * dt);
    wisp.vy *= Math.max(0, 1 - 5 * dt);
  }
  return wisp.age < wisp.life;
};

/** Draws a wisp where it is, in page pixels. */
export const drawWisp = (pen: Pen, wisp: Wisp): void => {
  const t = wisp.age / wisp.life;
  const grow = Math.min(1, wisp.age / 0.15);
  pen.save();
  pen.translate(
    wisp.x + Math.sin(wisp.age * 3 + wisp.phase) * (wisp.kind === "puff" ? 0 : 2.5),
    wisp.y,
  );
  pen.lineCap = "round";
  pen.lineJoin = "round";
  switch (wisp.kind) {
    case "heart":
      pen.globalAlpha = 1 - t * t;
      pen.rotate(Math.sin(wisp.age * 3 + wisp.phase) * 0.25);
      traceHeart(pen, wisp.size * grow);
      pen.strokeStyle = HALO;
      pen.lineWidth = 2.4;
      pen.stroke();
      pen.fillStyle = HEART;
      pen.fill();
      break;
    case "zed":
      pen.globalAlpha = (1 - t) * 0.95;
      pen.rotate(-0.15);
      traceZed(pen, wisp.size * (0.7 + t * 0.6) * grow);
      pen.strokeStyle = HALO;
      pen.lineWidth = 3.6;
      pen.stroke();
      pen.strokeStyle = INK;
      pen.lineWidth = 1.5;
      pen.stroke();
      break;
    case "puff":
      pen.globalAlpha = (1 - t) * 0.7;
      pen.beginPath();
      pen.arc(0, 0, wisp.size * (0.5 + t * 0.9), 0, Math.PI * 2);
      pen.fillStyle = HALO;
      pen.fill();
      pen.strokeStyle = INK;
      pen.lineWidth = 0.9;
      pen.globalAlpha = (1 - t) * 0.35;
      pen.stroke();
      break;
  }
  pen.restore();
};
