/**
 * The toys: a crocheted ball of yarn that rolls and trails a loose end, a felt mouse that skids,
 * and a feather that drifts down. Cats pull them out to play with and leave them lying when they
 * are done; a toy left behind fades away after a while, and lingers a little longer each time the
 * visitor picks it up.
 */
import { clamp } from "../core/math";
import { INK, inked, type Pen } from "../core/pen";
import { hashOf } from "../core/random";
import { defineToy, type Toy } from "./toy";

/** Seconds a toy takes to fade out at the end of its life. */
const FADE = 0.8;
/** Seconds more a toy stays when the visitor picks it up. */
const LINGER = 15;

/** The yarn colors a ball can be, chosen by its key. */
const YARNS = ["#ff7aa8", "#5fd0c4", "#ffc94d", "#a98bff", "#ff9b5e"] as const;

const fading = (pen: Pen, toy: Toy) => {
  pen.globalAlpha = clamp((toy.life - toy.age) / FADE, 0, 1);
};

const yarnOf = (toy: Toy): string => YARNS[hashOf(toy.key) % YARNS.length] ?? YARNS[0];

export const YARN = defineToy({
  name: "yarn",
  width: 11,
  height: 11,
  bounce: 0.45,
  friction: 1,
  rolls: true,
  linger: LINGER,
  draw(pen, toy) {
    const radius = toy.width / 2;
    const color = yarnOf(toy);
    pen.save();
    fading(pen, toy);
    // The loose end, trailing on the ground whichever way the ball has turned.
    pen.save();
    pen.rotate(-toy.angle);
    pen.beginPath();
    pen.moveTo(0, radius - 0.5);
    pen.quadraticCurveTo(-radius * 0.9, radius + 1.2, -radius * 1.9, radius - 0.3);
    pen.strokeStyle = color;
    pen.lineWidth = 1.3;
    pen.lineCap = "round";
    pen.stroke();
    pen.restore();
    pen.beginPath();
    pen.arc(0, 0, radius, 0, Math.PI * 2);
    inked(pen, color, 1.5);
    // The wound strands crossing over it.
    pen.strokeStyle = "rgba(22, 22, 31, 0.45)";
    pen.lineWidth = 0.8;
    for (const [tilt, bow] of [
      [0.5, 2.6],
      [-0.7, 2],
      [1.6, 3],
    ] as const) {
      pen.save();
      pen.rotate(tilt);
      pen.beginPath();
      pen.moveTo(-radius + 1, 0);
      pen.quadraticCurveTo(0, bow, radius - 1, 0);
      pen.stroke();
      pen.restore();
    }
    pen.restore();
  },
});

export const MOUSE = defineToy({
  name: "mouse",
  width: 13,
  height: 7,
  bounce: 0.25,
  friction: 2.2,
  linger: LINGER,
  draw(pen, toy) {
    pen.save();
    fading(pen, toy);
    pen.scale(toy.face, 1);
    // The string tail.
    pen.beginPath();
    pen.moveTo(-5.5, 1.5);
    pen.quadraticCurveTo(-9, 0, -10.5, 3);
    pen.strokeStyle = INK;
    pen.lineWidth = 0.9;
    pen.lineCap = "round";
    pen.stroke();
    // A teardrop body, pointed at the nose.
    pen.beginPath();
    pen.moveTo(6.5, 1.5);
    pen.quadraticCurveTo(3, -4, -2.5, -3.2);
    pen.quadraticCurveTo(-6.5, -2.4, -6, 1.4);
    pen.quadraticCurveTo(-5.5, 3.5, 0, 3.5);
    pen.quadraticCurveTo(4.5, 3.5, 6.5, 1.5);
    pen.closePath();
    inked(pen, "#a9a9b8", 1.4);
    pen.beginPath();
    pen.arc(1, -3, 1.8, 0, Math.PI * 2);
    inked(pen, "#f4a7b5", 1);
    pen.beginPath();
    pen.arc(3.6, -0.4, 0.6, 0, Math.PI * 2);
    pen.fillStyle = INK;
    pen.fill();
    pen.restore();
  },
});

export const FEATHER = defineToy({
  name: "feather",
  width: 14,
  height: 6,
  bounce: 0.1,
  friction: 3,
  gravity: 0.22,
  drag: 2.4,
  linger: LINGER,
  draw(pen, toy) {
    pen.save();
    fading(pen, toy);
    // A gentle rock as it drifts.
    pen.rotate(Math.sin(toy.age * 3 + (hashOf(toy.key) % 7)) * 0.25);
    pen.beginPath();
    pen.moveTo(-7, 0.5);
    pen.quadraticCurveTo(-1, -4.5, 6.5, -0.5);
    pen.quadraticCurveTo(0, 3.5, -7, 0.5);
    pen.closePath();
    inked(pen, "#7fd3ff", 1.2);
    pen.beginPath();
    pen.moveTo(-8, 1);
    pen.lineTo(6, -0.5);
    pen.strokeStyle = INK;
    pen.lineWidth = 0.8;
    pen.stroke();
    pen.restore();
  },
});

/** Every toy, the ones a cat may pull out. */
export const TOYS = [YARN, MOUSE, FEATHER] as const;
