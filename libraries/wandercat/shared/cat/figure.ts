/**
 * Drawing a cat from its body. Nothing here is a fixed picture: the trunk is a ribbon of fur laid
 * along the spine wherever the physics bent it, each leg runs from its shoulder or hip to where
 * its paw really is, the tail follows its chain, and the head sits on the neck at the angle the
 * cat holds it. So a cat draped over a letter, hanging by its front paws or dangling from the
 * pointer is drawn as exactly that.
 *
 * It is outlined like everything on the stage, a light rim under a dark line (the stage's ink, or
 * a dark tone of a dyed coat's own fur), so it reads on light pages and dark ones: the rim goes round the whole cat first (one pass with every part's rim),
 * then each part is filled and outlined in ink.
 *
 * The parts, back to front: the far legs, the tail, the trunk (with its markings), the near legs,
 * then the head (far ear, head, near ear, face).
 */
import type { Physique, Walker } from "../body/body";
import { FRONT_NEAR, HIND_NEAR, jointOf, type Foot } from "../body/gait";
import { wrapAngle } from "../core/math";
import { HALO, INK, type Pen } from "../core/pen";
import type { Coat } from "./coats";
import type { CatEyes, CatPose } from "./pose";

/** Thickness of a leg and of the tail, and of the ink line, at size 1. */
const LEG = 2.8;
const TAIL = 3.2;
const OUTLINE = 1.5;
/** How many pieces the trunk's ribbon is cut into along the spine. */
const RIBS = 9;
/** The two bones of a front leg and of a hind leg. */
const FRONT_BONE = 4.6;
const HIND_BONE = 5.2;

interface Point {
  readonly x: number;
  readonly y: number;
}

const at = (x: number, y: number): Point => ({ x, y });

// ——— Drawing helpers ———

/**
 * The pass being drawn: the rim around the whole cat (only the outer outlines, in the light
 * color), or the cat itself (fills, markings and ink).
 */
let rim = false;
/** The ink of the cat being drawn: the stage's, or a dyed coat's own. */
let ink: string = INK;

/** Fills the path just traced and outlines it in ink; in the rim pass, only its light rim. */
const inkedFill = (pen: Pen, fill: string) => {
  pen.lineJoin = "round";
  if (rim) {
    pen.strokeStyle = HALO;
    pen.lineWidth = OUTLINE + 3;
    pen.stroke();
    return;
  }
  pen.fillStyle = fill;
  pen.fill();
  pen.strokeStyle = ink;
  pen.lineWidth = OUTLINE;
  pen.stroke();
};

/** Fills the path just traced, without an outline (markings, eyes); nothing in the rim pass. */
const paint = (pen: Pen, color: string) => {
  if (rim) return;
  pen.fillStyle = color;
  pen.fill();
};

/** Strokes the path just traced as a thick, outlined, rounded band (a leg, a tail). */
const band = (pen: Pen, width: number, color: string) => {
  pen.lineCap = "round";
  pen.lineJoin = "round";
  if (rim) {
    pen.strokeStyle = HALO;
    pen.lineWidth = width + OUTLINE * 2 + 3;
    pen.stroke();
    return;
  }
  pen.strokeStyle = ink;
  pen.lineWidth = width + OUTLINE * 2;
  pen.stroke();
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.stroke();
};

/** A thin line in one color (stripes, whiskers, a mouth). */
const line = (pen: Pen, width: number, color: string) => {
  if (rim) return;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.stroke();
};

const ellipse = (pen: Pen, x: number, y: number, rx: number, ry: number, rotation = 0) => {
  pen.beginPath();
  pen.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
};

/** Draws `inside` clipped to the path `shape` traces. */
const within = (pen: Pen, shape: () => void, inside: () => void) => {
  if (rim) return;
  pen.save();
  shape();
  pen.clip();
  inside();
  pen.restore();
};

/** The socks a coat has: white for a tuxedo, dark for points. */
const socksOf = (coat: Coat): string | undefined =>
  coat.pattern === "tuxedo" ? coat.white : coat.pattern === "points" ? coat.marks : undefined;

// ——— The frame: the body's parts in drawing units ———

/** One cut across the trunk: its middle, the way to its back, and how thick it is there. */
interface Rib {
  readonly x: number;
  readonly y: number;
  /** Along the spine, towards the chest. */
  readonly tx: number;
  readonly ty: number;
  /** Towards its back. */
  readonly bx: number;
  readonly by: number;
  readonly radius: number;
}

interface Frame {
  readonly ribs: readonly Rib[];
  /** 1 or -1: which side of the spine its belly is on. */
  readonly side: number;
  readonly face: number;
  readonly hip: Point;
  readonly chest: Point;
  readonly head: Point;
  /** The angle its head points at. */
  readonly headAngle: number;
  readonly tail: readonly Point[];
  /** How much of its legs shows: less as it twists round in the air. */
  readonly legs: number;
}

const frameOf = (walker: Walker, body: Physique, pose: CatPose): Frame => {
  const s = body.scale;
  const { rig, carriage } = walker;
  const unit = (part: { x: number; y: number }): Point => at(part.x / s, part.y / s);
  const hip = unit(rig.hip);
  const middle = unit(rig.middle);
  const chest = unit(rig.chest);
  const head = unit(rig.head);
  const side = walker.roll >= 0 ? 1 : -1;

  // The spine: a curve from the hips to the chest that passes through the middle.
  const cx = 2 * middle.x - (hip.x + chest.x) / 2;
  const cy = 2 * middle.y - (hip.y + chest.y) / 2;
  const ribs: Rib[] = [];
  for (let i = 0; i <= RIBS; i++) {
    const t = i / RIBS;
    const a = (1 - t) * (1 - t);
    const b = 2 * (1 - t) * t;
    const c = t * t;
    let tx = 2 * (1 - t) * (cx - hip.x) + 2 * t * (chest.x - cx);
    let ty = 2 * (1 - t) * (cy - hip.y) + 2 * t * (chest.y - cy);
    const length = Math.hypot(tx, ty);
    if (length < 1e-4) {
      tx = walker.face;
      ty = 0;
    } else {
      tx /= length;
      ty /= length;
    }
    ribs.push({
      x: a * hip.x + b * cx + c * chest.x,
      y: a * hip.y + b * cy + c * chest.y,
      tx,
      ty,
      bx: ty * side,
      by: -tx * side,
      // Round at the rump and the chest, slimmer at the waist; it swells as it breathes.
      radius:
        5.35 -
        2.6 * t * (1 - t) +
        pose.breath * 0.18 * Math.sin(t * Math.PI) +
        pose.puff * 0.5 +
        pose.squash * 0.7 * Math.sin(t * Math.PI),
    });
  }

  // Its head points along its neck, turned level by as much as its stance carries it high. On its
  // feet it keeps its head nearer level than its neck is: pushed up by a wall, it does not stare
  // at the sky.
  const lift = Math.atan2(-carriage.headY, Math.max(0.1, carriage.headX));
  const neck = Math.atan2(head.y - chest.y, head.x - chest.x);
  const front = ribs[RIBS] as Rib;
  const upright = walker.mode === "held" ? 0 : Math.max(0, Math.min(1, -front.by * 1.5));
  const level = walker.face > 0 ? 0 : Math.PI;
  const off = wrapAngle(neck + lift * side - level);
  return {
    ribs,
    side,
    face: walker.face,
    hip,
    chest,
    head,
    headAngle: level + off * (1 - 0.55 * upright) + pose.tilt * side,
    tail: rig.tail.map(unit),
    legs: Math.max(0.35, Math.abs(walker.roll)),
  };
};

/** A point of the trunk: `t` along the spine from rump to chest, `w` across it from back (-1) to belly (1). */
const onTrunk = (frame: Frame, t: number, w: number): Point => {
  const place = Math.max(0, Math.min(1, t)) * RIBS;
  const index = Math.min(RIBS - 1, Math.floor(place));
  const share = place - index;
  const a = frame.ribs[index] as Rib;
  const b = frame.ribs[index + 1] as Rib;
  const x = a.x + (b.x - a.x) * share;
  const y = a.y + (b.y - a.y) * share;
  const bx = a.bx + (b.bx - a.bx) * share;
  const by = a.by + (b.by - a.by) * share;
  const radius = a.radius + (b.radius - a.radius) * share;
  return at(x - bx * radius * w, y - by * radius * w);
};

// ——— The trunk ———

const traceTrunk = (pen: Pen, frame: Frame) => {
  const { ribs } = frame;
  const first = ribs[0] as Rib;
  const last = ribs[RIBS] as Rib;
  pen.beginPath();
  pen.moveTo(first.x + first.bx * first.radius, first.y + first.by * first.radius);
  for (let i = 1; i <= RIBS; i++) {
    const rib = ribs[i] as Rib;
    pen.lineTo(rib.x + rib.bx * rib.radius, rib.y + rib.by * rib.radius);
  }
  // Round the chest, from its back to its belly.
  for (let k = 1; k < 6; k++) {
    const angle = (k / 6) * Math.PI;
    const cos = Math.cos(angle) * last.radius;
    const sin = Math.sin(angle) * last.radius;
    pen.lineTo(last.x + last.bx * cos + last.tx * sin, last.y + last.by * cos + last.ty * sin);
  }
  for (let i = RIBS; i >= 0; i--) {
    const rib = ribs[i] as Rib;
    pen.lineTo(rib.x - rib.bx * rib.radius, rib.y - rib.by * rib.radius);
  }
  // Round the rump, from its belly to its back.
  for (let k = 1; k < 6; k++) {
    const angle = (k / 6) * Math.PI;
    const cos = Math.cos(angle) * first.radius;
    const sin = Math.sin(angle) * first.radius;
    pen.lineTo(
      first.x - first.bx * cos - first.tx * sin,
      first.y - first.by * cos - first.ty * sin,
    );
  }
  pen.closePath();
};

/** A soft patch on the trunk. */
const patch = (
  pen: Pen,
  frame: Frame,
  t: number,
  w: number,
  rx: number,
  ry: number,
  color: string,
) => {
  const center = onTrunk(frame, t, w);
  const rib = frame.ribs[Math.round(Math.max(0, Math.min(1, t)) * RIBS)] as Rib;
  ellipse(pen, center.x, center.y, rx, ry, Math.atan2(rib.ty, rib.tx));
  paint(pen, color);
};

/** The band along its belly, from `from` to `to` along the spine. */
const belly = (pen: Pen, frame: Frame, from: number, to: number, depth: number, color: string) => {
  pen.beginPath();
  const steps = 6;
  for (let i = 0; i <= steps; i++) {
    const t = from + ((to - from) * i) / steps;
    // Thin at its ends, deepest in the middle.
    const point = onTrunk(frame, t, 1 - depth * Math.sin((i / steps) * Math.PI));
    if (i === 0) pen.moveTo(point.x, point.y);
    else pen.lineTo(point.x, point.y);
  }
  for (let i = steps; i >= 0; i--) {
    const point = onTrunk(frame, from + ((to - from) * i) / steps, 1.3);
    pen.lineTo(point.x, point.y);
  }
  pen.closePath();
  paint(pen, color);
};

const markings = (pen: Pen, frame: Frame, coat: Coat) => {
  switch (coat.pattern) {
    case "tabby":
      for (const t of [0.14, 0.32, 0.5, 0.68]) {
        const top = onTrunk(frame, t, -1.05);
        const bend = onTrunk(frame, t + 0.07, -0.4);
        const end = onTrunk(frame, t + 0.04, 0.15);
        pen.beginPath();
        pen.moveTo(top.x, top.y);
        pen.quadraticCurveTo(bend.x, bend.y, end.x, end.y);
        line(pen, 1.5, coat.marks);
      }
      belly(pen, frame, 0.08, 1.05, 0.5, coat.white);
      break;
    case "tuxedo":
      // The white bib down the chest.
      patch(pen, frame, 1.02, 0.55, 3.6, 3.8, coat.white);
      belly(pen, frame, 0.55, 1.1, 0.42, coat.white);
      break;
    case "calico":
      patch(pen, frame, 0.18, -0.55, 4.8, 3.4, coat.marks);
      patch(pen, frame, 0.55, -0.7, 3.2, 2.6, coat.patches ?? coat.marks);
      patch(pen, frame, 0.86, -0.3, 2.4, 2, coat.marks);
      break;
    case "points":
    case "solid":
      // A soft shade along the belly.
      belly(pen, frame, 0.05, 1.05, 0.4, coat.shade);
      break;
  }
};

const trunk = (pen: Pen, frame: Frame, coat: Coat) => {
  traceTrunk(pen, frame);
  inkedFill(pen, coat.fur);
  if (rim) return;
  within(
    pen,
    () => traceTrunk(pen, frame),
    () => markings(pen, frame, coat),
  );
  // The outline again, over the markings.
  traceTrunk(pen, frame);
  pen.lineJoin = "round";
  pen.strokeStyle = ink;
  pen.lineWidth = OUTLINE;
  pen.stroke();
};

// ——— Legs and paws ———

const paw = (pen: Pen, x: number, y: number, face: number, color: string) => {
  ellipse(pen, x + face * 0.6, y - 0.9, 1.9, 1.25);
  inkedFill(pen, color);
};

/**
 * A leg from its joint to its paw: two bones, the knee out behind it. A paw further than the leg
 * reaches stretches it straight.
 */
const leg = (
  pen: Pen,
  from: Point,
  to: Point,
  bone: number,
  behind: Point,
  fur: string,
  sock: string | undefined,
  face: number,
) => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const far = Math.hypot(dx, dy);
  let kneeX = (from.x + to.x) / 2;
  let kneeY = (from.y + to.y) / 2;
  if (far < bone * 2 && far > 1e-3) {
    // The knee sits off the line between them, on the side `behind` points to.
    const off = Math.sqrt(bone * bone - (far / 2) * (far / 2));
    let px = -dy / far;
    let py = dx / far;
    if (px * behind.x + py * behind.y < 0) {
      px = -px;
      py = -py;
    }
    kneeX += px * off;
    kneeY += py * off;
  }
  pen.beginPath();
  pen.moveTo(from.x, from.y);
  pen.quadraticCurveTo(kneeX, kneeY, (kneeX + to.x) / 2, (kneeY + to.y) / 2);
  pen.lineTo(to.x, to.y - 1);
  band(pen, LEG, fur);
  if (sock !== undefined) {
    pen.beginPath();
    pen.moveTo(to.x + (kneeX - to.x) * 0.4, to.y - 1 + (kneeY - to.y) * 0.4);
    pen.lineTo(to.x, to.y - 1);
    line(pen, LEG, sock);
  }
  paw(pen, to.x, to.y, face, sock ?? fur);
};

/** The legs of one side: the near ones over the trunk, the far ones behind it. */
const legs = (
  pen: Pen,
  walker: Walker,
  body: Physique,
  frame: Frame,
  pose: CatPose,
  coat: Coat,
  near: boolean,
) => {
  const s = body.scale;
  const socks = socksOf(coat);
  const fur = near ? coat.fur : coat.shade;
  const folded = walker.mode === "ground" ? walker.carriage.legs : undefined;
  const last = frame.ribs[RIBS] as Rib;
  const behind = at(-last.tx, -last.ty);
  for (const index of near ? [HIND_NEAR, FRONT_NEAR] : [HIND_NEAR + 1, FRONT_NEAR + 1]) {
    const front = index < HIND_NEAR;
    const foot = walker.feet[index] as Foot;
    const joint = jointOf(walker, index);
    const from = at(joint.x / s, joint.y / s);
    let to = at(foot.x / s, (foot.y - foot.lift) / s);
    if (front && near && pose.swat > 0) {
      // The near front paw raised, batting forwards.
      to = at(from.x + frame.face * (5 + 4 * pose.swat), from.y + 4 - 7 * pose.swat);
    } else if (front && near && pose.lick > 0) {
      // Up to its mouth, washing.
      to = at(frame.head.x + frame.face * 3.2, frame.head.y + 5.2 - pose.lick * 1.6);
    } else if (folded === "tuck" || (folded === "sit" && !front)) {
      // Folded away: only a paw peeks out, and only on the near side.
      if (near && (front || folded === "sit")) paw(pen, to.x, to.y, frame.face, socks ?? coat.fur);
      continue;
    } else if (frame.legs < 1) {
      to = at(from.x + (to.x - from.x) * frame.legs, from.y + (to.y - from.y) * frame.legs);
    }
    if (!front && pose.wiggle !== 0) to = at(to.x + pose.wiggle * 0.4, to.y);
    leg(pen, from, to, front ? FRONT_BONE : HIND_BONE, behind, fur, socks, frame.face);
  }
};

// ——— The tail ———

const traceTail = (pen: Pen, points: readonly Point[]) => {
  const [first, ...rest] = points;
  if (first === undefined) return;
  pen.beginPath();
  pen.moveTo(first.x, first.y);
  for (let i = 0; i < rest.length - 1; i++) {
    const here = rest[i] as Point;
    const next = rest[i + 1] as Point;
    pen.quadraticCurveTo(here.x, here.y, (here.x + next.x) / 2, (here.y + next.y) / 2);
  }
  const tip = rest[rest.length - 1];
  if (tip !== undefined) pen.lineTo(tip.x, tip.y);
};

const tail = (pen: Pen, frame: Frame, pose: CatPose, coat: Coat) => {
  const first = frame.ribs[0] as Rib;
  const root = at(
    first.x - first.tx * first.radius * 0.7 + first.bx * first.radius * 0.3,
    first.y - first.ty * first.radius * 0.7 + first.by * first.radius * 0.3,
  );
  const points = [root, ...frame.tail];
  const width = TAIL + pose.puff * 1.8;
  traceTail(pen, points);
  band(pen, width, coat.pattern === "points" ? coat.marks : coat.fur);
  if (rim) return;
  if (coat.pattern === "tabby") {
    // Rings across it, towards the tip.
    for (let i = 2; i < points.length - 1; i++) {
      const here = points[i] as Point;
      const next = points[i + 1] as Point;
      const dx = next.x - here.x;
      const dy = next.y - here.y;
      const length = Math.hypot(dx, dy) || 1;
      pen.beginPath();
      pen.moveTo(here.x - (dy / length) * (width / 2), here.y + (dx / length) * (width / 2));
      pen.lineTo(here.x + (dy / length) * (width / 2), here.y - (dx / length) * (width / 2));
      line(pen, 1.3, coat.marks);
    }
  }
  const tip = points[points.length - 1];
  if (tip !== undefined && (coat.pattern === "tuxedo" || coat.pattern === "calico")) {
    // A pale tip.
    ellipse(pen, tip.x, tip.y, width / 2, width / 2);
    paint(pen, coat.pattern === "calico" ? coat.marks : coat.white);
  }
};

// ——— The head ———

const traceHead = (pen: Pen) => {
  pen.beginPath();
  // Round on top, a little wider at the cheeks, the muzzle pushing forward.
  pen.moveTo(-5.2, 0.6);
  pen.bezierCurveTo(-5.6, -3.8, -2.6, -5.4, 0.4, -5.3);
  pen.bezierCurveTo(3.8, -5.2, 6, -3, 6, -0.4);
  pen.bezierCurveTo(6.2, 1.6, 5.4, 3.6, 3, 4.4);
  pen.bezierCurveTo(0.6, 5.2, -3.2, 5, -4.6, 3.4);
  pen.bezierCurveTo(-5.4, 2.6, -5.3, 1.6, -5.2, 0.6);
  pen.closePath();
};

const ear = (pen: Pen, base: Point, tip: Point, width: number, fill: string, inner?: string) => {
  const left = at(base.x - width / 2, base.y);
  const right = at(base.x + width / 2, base.y + 0.6);
  pen.beginPath();
  pen.moveTo(left.x, left.y);
  pen.quadraticCurveTo(tip.x - 1, tip.y + 1, tip.x, tip.y);
  pen.quadraticCurveTo(tip.x + 1.2, tip.y + 1.6, right.x, right.y);
  pen.closePath();
  inkedFill(pen, fill);
  if (inner === undefined) return;
  pen.beginPath();
  pen.moveTo(left.x + 1.3, left.y - 0.4);
  pen.lineTo(tip.x + 0.1, tip.y + 2.2);
  pen.lineTo(right.x - 1.3, right.y - 0.6);
  pen.closePath();
  paint(pen, inner);
};

const catEye = (
  pen: Pen,
  x: number,
  y: number,
  size: number,
  eyes: CatEyes,
  glance: Point,
  coat: Coat,
) => {
  if (eyes === "shut" || eyes === "happy") {
    pen.beginPath();
    if (eyes === "shut") {
      pen.moveTo(x - size * 1.1, y);
      pen.quadraticCurveTo(x, y + size * 0.9, x + size * 1.1, y);
    } else {
      pen.moveTo(x - size * 1.1, y + size * 0.3);
      pen.quadraticCurveTo(x, y - size * 1.1, x + size * 1.1, y + size * 0.3);
    }
    line(pen, 1.1, INK);
    return;
  }
  if (eyes === "sleepy") {
    // Half shut: the lower half of the eye under a heavy lid.
    pen.beginPath();
    pen.moveTo(x - size * 1.05, y);
    pen.quadraticCurveTo(x, y + size * 1.5, x + size * 1.05, y);
    pen.closePath();
    paint(pen, coat.eyes);
    ellipse(pen, x + glance.x * size * 0.3, y + size * 0.4, size * 0.24, size * 0.38);
    paint(pen, INK);
    pen.beginPath();
    pen.moveTo(x - size * 1.2, y);
    pen.lineTo(x + size * 1.2, y);
    line(pen, 1.1, INK);
    return;
  }
  const open = eyes === "wide" ? 1.15 : 1;
  // The eye, its pupil (a slit when calm, round when excited) and a glint.
  ellipse(pen, x, y, size * 1.05, size * 1.25 * open);
  paint(pen, coat.eyes);
  pen.strokeStyle = INK;
  pen.lineWidth = 0.9;
  pen.stroke();
  const px = x + glance.x * size * 0.42;
  const py = y + glance.y * size * 0.36 * open;
  ellipse(pen, px, py, eyes === "wide" ? size * 0.7 : size * 0.32, size * 1.02 * open);
  paint(pen, INK);
  ellipse(pen, px + size * 0.3, py - size * 0.45 * open, size * 0.28, size * 0.28);
  paint(pen, "#ffffff");
};

const headMarkings = (pen: Pen, coat: Coat) => {
  switch (coat.pattern) {
    case "tabby":
      // The "M" on the forehead, and a stripe on the cheek.
      pen.beginPath();
      pen.moveTo(-0.6, -5.2);
      pen.lineTo(-0.2, -3);
      pen.moveTo(1.3, -5.4);
      pen.lineTo(1.3, -3.2);
      pen.moveTo(3, -5.2);
      pen.lineTo(2.7, -3);
      pen.moveTo(-5.2, 1);
      pen.quadraticCurveTo(-3.2, 0.6, -2.2, 1.6);
      line(pen, 1.1, coat.marks);
      ellipse(pen, 4.4, 2.6, 2.8, 2);
      paint(pen, coat.white);
      break;
    case "tuxedo":
      // A white muzzle and chin, with a blaze up the nose.
      ellipse(pen, 4.2, 2.8, 3.2, 2.4);
      paint(pen, coat.white);
      pen.beginPath();
      pen.moveTo(3.4, 1);
      pen.quadraticCurveTo(2.6, -2.2, 2.2, -4);
      pen.quadraticCurveTo(3.8, -2, 5.4, 1);
      pen.closePath();
      pen.fill();
      break;
    case "calico":
      ellipse(pen, -2.6, -3.6, 3.6, 3);
      paint(pen, coat.patches ?? coat.marks);
      ellipse(pen, 3.4, -4.4, 2.6, 2);
      paint(pen, coat.marks);
      break;
    case "points":
      // The dark mask around the nose and eyes, fading out.
      pen.save();
      pen.globalAlpha *= 0.85;
      ellipse(pen, 4, 1.4, 3.8, 3.4);
      paint(pen, coat.marks);
      pen.restore();
      break;
    case "solid":
      break;
  }
};

/** The head around its center, drawn facing right with its chin down: the caller turns it. */
const head = (pen: Pen, frame: Frame, pose: CatPose, coat: Coat) => {
  pen.save();
  pen.translate(frame.head.x, frame.head.y);
  pen.rotate(frame.headAngle);
  pen.scale(1, frame.side);
  const back = pose.ears;
  const flick = pose.flick * 1.2;
  const earFur = coat.pattern === "points" ? coat.marks : coat.fur;

  // The far ear behind the head.
  ear(
    pen,
    at(-2.6, -3.6),
    at(-3.6 - back * 2.2, -8.6 + back * 2.6),
    4.6,
    coat.pattern === "calico" ? (coat.patches ?? coat.shade) : coat.shade,
  );
  traceHead(pen);
  inkedFill(pen, coat.fur);
  if (!rim) {
    within(
      pen,
      () => traceHead(pen),
      () => headMarkings(pen, coat),
    );
    traceHead(pen);
    pen.strokeStyle = ink;
    pen.lineWidth = OUTLINE;
    pen.stroke();
  }
  // The near ear in front, flicking now and then.
  ear(
    pen,
    at(2.4, -4.4),
    at(2.8 - back * 2.6 + flick, -9.8 + back * 2.8 + flick * 0.6),
    5,
    coat.pattern === "calico" ? coat.marks : earFur,
    coat.ears,
  );
  if (rim) {
    pen.restore();
    return;
  }

  // Eyes: the far one a little smaller, both looking the same way.
  catEye(pen, 0.4, -0.8, 1.2, pose.eyes, pose.glance, coat);
  catEye(pen, 3.7, -0.8, 1.35, pose.eyes, pose.glance, coat);

  if (pose.purr > 0) {
    // Content: a little color in its cheek.
    pen.save();
    pen.globalAlpha *= 0.4;
    ellipse(pen, 1.6, 2.2, 1.7, 1);
    paint(pen, "#ff8fa3");
    pen.restore();
  }

  // The nose, the mouth and the whiskers on the muzzle.
  pen.beginPath();
  pen.moveTo(4.6, 1.2);
  pen.lineTo(6.2, 1.1);
  pen.lineTo(5.5, 2.2);
  pen.closePath();
  paint(pen, coat.nose);
  if (pose.mouth === "open") {
    // A yawn: all mouth, with a tongue in it.
    ellipse(pen, 5.2, 3.5, 1.5, 1.9, -0.2);
    paint(pen, "#5b1f2d");
    pen.strokeStyle = ink;
    pen.lineWidth = 0.8;
    pen.stroke();
    ellipse(pen, 5.1, 4.2, 0.9, 0.8);
    paint(pen, "#f2788c");
  } else {
    pen.beginPath();
    pen.moveTo(5.5, 2.2);
    pen.quadraticCurveTo(5.3, 3.4, 4.2, 3.3);
    pen.moveTo(5.5, 2.2);
    pen.quadraticCurveTo(5.9, 3.3, 6.6, 3);
    line(pen, 0.8, ink);
    if (pose.mouth === "tongue") {
      ellipse(pen, 5.6, 3.8, 0.9, 0.7);
      paint(pen, "#f2788c");
    }
  }
  pen.save();
  pen.globalAlpha *= 0.55;
  pen.beginPath();
  for (const [dy, spread] of [
    [-0.2, -1.4],
    [0.8, 0],
    [1.8, 1.4],
  ] as const) {
    pen.moveTo(5.2, 2 + dy * 0.6);
    pen.quadraticCurveTo(8, 1.6 + dy, 10.6, 1.2 + dy + spread);
  }
  line(
    pen,
    0.6,
    coat.whiskers ?? (coat.pattern === "solid" || coat.pattern === "tuxedo" ? "#f2f2f2" : INK),
  );
  pen.restore();
  pen.restore();
};

// ——— The whole cat ———

const drawParts = (
  pen: Pen,
  walker: Walker,
  body: Physique,
  frame: Frame,
  pose: CatPose,
  coat: Coat,
) => {
  legs(pen, walker, body, frame, pose, coat, false);
  tail(pen, frame, pose, coat);
  trunk(pen, frame, coat);
  if (walker.mode === "ground" && walker.carriage.legs === "sit") {
    // Sitting: the near haunch, round on the ground.
    const haunch = onTrunk(frame, 0.12, 0.35);
    ellipse(pen, haunch.x, haunch.y, 4.9, 4.4);
    inkedFill(pen, coat.fur);
  }
  legs(pen, walker, body, frame, pose, coat, true);
  head(pen, frame, pose, coat);
};

/**
 * Draws a cat where its body is, in page pixels. It is drawn as see-through as the pen is when it
 * is handed over (a cat fading in or out).
 */
export const drawCat = (
  pen: Pen,
  walker: Walker,
  body: Physique,
  coat: Coat,
  pose: CatPose,
): void => {
  const frame = frameOf(walker, body, pose);
  ink = coat.ink ?? INK;
  pen.save();
  pen.scale(body.scale, body.scale);
  // The rim round the whole cat first, then the cat over it.
  rim = true;
  drawParts(pen, walker, body, frame, pose, coat);
  rim = false;
  drawParts(pen, walker, body, frame, pose, coat);
  pen.restore();
};
