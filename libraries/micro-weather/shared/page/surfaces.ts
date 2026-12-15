/**
 * What on a page the weather meets. These rules take plain facts about a box or a run of text (its
 * colors, the color behind it, its opacity) and say which parts of it are solid; reading those
 * facts from the page is the job of the reader.
 *
 * - an image, a video or a canvas is always solid;
 * - a box's fill is solid when it stands out from what is behind it, unless the box is so large
 *   that it is a background itself (a section, a page): then it is sky, and weather settles
 *   inside it;
 * - each side of a border is solid on its own, when it stands out;
 * - text is solid, glyph by glyph, when its color stands out from what is behind it.
 */
import { fade, standsOut, type Rgba } from "../core/color";
import {
  ringShape,
  roundedShape,
  type Corners,
  type Rect,
  type Shape,
  type Sides,
} from "../core/shapes";

/** Boxes larger than this share of the viewport are backgrounds, not things for snow to rest on. */
export const BACKDROP_SHARE = 0.2;

export interface BorderFacts {
  readonly width: number;
  readonly color: Rgba;
  /** False for `border-style: none` or `hidden`. */
  readonly drawn: boolean;
}

export interface BoxFacts {
  /** The border box, in page pixels. */
  readonly rect: Rect;
  readonly corners: Corners;
  readonly background: Rgba;
  readonly borders: Sides<BorderFacts>;
  /** The product of the box's opacity and every ancestor's. */
  readonly opacity: number;
  /** The color that shows behind the box. */
  readonly behind: Rgba;
  /** False under `visibility: hidden` or `collapse`. */
  readonly shown: boolean;
  /**
   * An image, a video, a canvas: content that is never a background however large it is (a box
   * with a background image still can be, as a hero section is).
   */
  readonly picture?: boolean;
}

export interface TextFacts {
  readonly color: Rgba;
  readonly opacity: number;
  /** The color that shows behind the text: its own element's background over what is behind it. */
  readonly behind: Rgba;
  readonly shown: boolean;
}

export const isBackdrop = (rect: Rect, view: Rect): boolean =>
  rect.width * rect.height > BACKDROP_SHARE * view.width * view.height;

export const fillIsSolid = (box: BoxFacts, view: Rect): boolean =>
  box.shown &&
  (box.picture === true || !isBackdrop(box.rect, view)) &&
  standsOut(fade(box.background, box.opacity), box.behind);

export const solidBorders = (box: BoxFacts): Sides<boolean> =>
  box.borders.map(
    (border) =>
      box.shown &&
      border.drawn &&
      border.width > 0 &&
      standsOut(fade(border.color, box.opacity), box.behind),
  ) as unknown as Sides<boolean>;

export const textIsSolid = (text: TextFacts): boolean =>
  text.shown && standsOut(fade(text.color, text.opacity), text.behind);

/** The solid shapes of one box: its fill, its border ring, both or neither. */
export const boxShapes = (box: BoxFacts, view: Rect): Shape[] => {
  if (box.rect.width <= 0 || box.rect.height <= 0) return [];
  const shapes: Shape[] = [];
  if (fillIsSolid(box, view)) shapes.push(roundedShape(box.rect, box.corners));
  const borders = solidBorders(box);
  if (borders.some(Boolean)) {
    const widths = box.borders.map((border) => border.width) as unknown as Sides<number>;
    shapes.push(ringShape(box.rect, widths, box.corners, borders));
  }
  return shapes;
};
