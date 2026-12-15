/**
 * The part of a 2D canvas the looks draw with. Kept small so tests can record the drawing with a
 * plain object, and so a look never reaches for more than drawing.
 */
export type Pen = Pick<
  CanvasRenderingContext2D,
  | "save"
  | "restore"
  | "translate"
  | "rotate"
  | "scale"
  | "beginPath"
  | "closePath"
  | "moveTo"
  | "lineTo"
  | "quadraticCurveTo"
  | "bezierCurveTo"
  | "arc"
  | "ellipse"
  | "roundRect"
  | "fill"
  | "stroke"
  | "clip"
  | "fillRect"
  | "clearRect"
  | "fillStyle"
  | "strokeStyle"
  | "lineWidth"
  | "lineCap"
  | "lineJoin"
  | "globalAlpha"
>;

/** A light rim drawn under every figure: keeps it readable on dark pages as on light ones. */
export const HALO = "rgba(255, 255, 255, 0.92)";
/** The outline of every figure: keeps it readable on light pages. */
export const INK = "#16161f";

/**
 * Fills and outlines the path just traced, the way every figure and object is drawn: a light rim
 * under a dark outline, so it reads on any page.
 */
export const inked = (pen: Pen, fill: string, line = 2): void => {
  pen.strokeStyle = HALO;
  pen.lineWidth = line + 3;
  pen.stroke();
  pen.fillStyle = fill;
  pen.fill();
  pen.strokeStyle = INK;
  pen.lineWidth = line;
  pen.stroke();
};
