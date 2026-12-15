/** A pen that records what is drawn, for tests: no canvas needed. */
import type { Pen } from "../core/pen";

export interface Recording {
  readonly pen: Pen;
  readonly calls: { name: string; args: unknown[] }[];
  /** Every point passed to moveTo, lineTo, arc, ellipse, roundRect and fillRect, in pen space. */
  readonly points: { x: number; y: number }[];
  /** Colors used for fills and strokes. */
  readonly colors: Set<string>;
  /** save() calls minus restore() calls at the end. */
  depth(): number;
}

export const recordingPen = (): Recording => {
  const calls: Recording["calls"] = [];
  const points: Recording["points"] = [];
  const colors = new Set<string>();
  let depth = 0;
  const record =
    (name: string, point?: (args: number[]) => void) =>
    (...args: unknown[]) => {
      calls.push({ name, args });
      if (point !== undefined) point(args as number[]);
    };
  const target = {
    save: record("save", () => depth++),
    restore: record("restore", () => depth--),
    translate: record("translate"),
    rotate: record("rotate"),
    scale: record("scale"),
    beginPath: record("beginPath"),
    closePath: record("closePath"),
    moveTo: record("moveTo", ([x = 0, y = 0]) => points.push({ x, y })),
    lineTo: record("lineTo", ([x = 0, y = 0]) => points.push({ x, y })),
    quadraticCurveTo: record("quadraticCurveTo", ([, , x = 0, y = 0]) => points.push({ x, y })),
    bezierCurveTo: record("bezierCurveTo", ([, , , , x = 0, y = 0]) => points.push({ x, y })),
    arc: record("arc", ([x = 0, y = 0]) => points.push({ x, y })),
    ellipse: record("ellipse", ([x = 0, y = 0]) => points.push({ x, y })),
    roundRect: record("roundRect", ([x = 0, y = 0, w = 0, h = 0]) =>
      points.push({ x, y }, { x: x + w, y: y + h }),
    ),
    fill: record("fill"),
    stroke: record("stroke"),
    clip: record("clip"),
    fillRect: record("fillRect", ([x = 0, y = 0, w = 0, h = 0]) =>
      points.push({ x, y }, { x: x + w, y: y + h }),
    ),
    clearRect: record("clearRect"),
    lineWidth: 1,
    lineCap: "butt" as CanvasLineCap,
    lineJoin: "miter" as CanvasLineJoin,
    globalAlpha: 1,
  };
  let fill: string | CanvasGradient | CanvasPattern = "#000";
  let stroke: string | CanvasGradient | CanvasPattern = "#000";
  Object.defineProperties(target, {
    fillStyle: {
      get: () => fill,
      set: (value: string) => {
        fill = value;
        colors.add(value);
      },
    },
    strokeStyle: {
      get: () => stroke,
      set: (value: string) => {
        stroke = value;
        colors.add(value);
      },
    },
  });
  return { pen: target as unknown as Pen, calls, points, colors, depth: () => depth };
};
