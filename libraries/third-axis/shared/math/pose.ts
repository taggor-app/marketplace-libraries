/**
 * The pose of an object and the one camera that both renderers share. The DOM face is posed with
 * a CSS transform under a CSS `perspective`; the WebGL body is drawn with the same rotation, the
 * same offset and the same projection, written out here so the two line up to the pixel.
 *
 * Space: CSS px about the middle of the face, x to the right, y down, z toward the viewer. The
 * face lies in the plane z = 0 and the body reaches back to z = -thickness. Pure functions, no DOM.
 */

/** A point or a direction. */
export interface TaVec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** A rotation, row by row. */
export type TaMat3 = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

/** How an object stands. */
export interface TaPose {
  /** Turn about the horizontal axis, degrees: positive sends the top edge away. */
  readonly pitch: number;
  /** Turn about the vertical axis, degrees: positive sends the right edge away. */
  readonly yaw: number;
  /** Offset toward the viewer, px: negative while it is pressed down. */
  readonly rise: number;
  /** Offset down the page, px: a floating object bobs along it. */
  readonly drift: number;
}

/** Facing the viewer, at rest. */
export const TA_FRONT: TaPose = Object.freeze({ pitch: 0, yaw: 0, rise: 0, drift: 0 });

/** The eye's distance from the page, px: the CSS `perspective` of every object. */
export const TA_PERSPECTIVE = 1100;

const RADIANS = Math.PI / 180;

/**
 * The rotation of a pose: the matrix of CSS `rotateX(pitch) rotateY(yaw)`.
 *
 * @param pitch - Degrees about the horizontal axis.
 * @param yaw - Degrees about the vertical axis.
 */
export const taRotation = (pitch: number, yaw: number): TaMat3 => {
  const sa = Math.sin(pitch * RADIANS);
  const ca = Math.cos(pitch * RADIANS);
  const sb = Math.sin(yaw * RADIANS);
  const cb = Math.cos(yaw * RADIANS);
  return [cb, 0, sb, sa * sb, ca, -sa * cb, -ca * sb, sa, ca * cb];
};

/** A vector turned by a rotation. */
export const taTurn = (m: TaMat3, v: TaVec3): TaVec3 => ({
  x: m[0] * v.x + m[1] * v.y + m[2] * v.z,
  y: m[3] * v.x + m[4] * v.y + m[5] * v.z,
  z: m[6] * v.x + m[7] * v.y + m[8] * v.z,
});

/** A vector turned back: by the rotation's inverse (its transpose). */
export const taTurnBack = (m: TaMat3, v: TaVec3): TaVec3 => ({
  x: m[0] * v.x + m[3] * v.y + m[6] * v.z,
  y: m[1] * v.x + m[4] * v.y + m[7] * v.z,
  z: m[2] * v.x + m[5] * v.y + m[8] * v.z,
});

/**
 * Where a point of an object is in the scene, once posed.
 *
 * @param rotation - The pose's rotation.
 * @param pose - The pose, for its offsets.
 * @param point - A point of the object, about the middle of its face.
 */
export const taPlace = (rotation: TaMat3, pose: TaPose, point: TaVec3): TaVec3 => {
  const turned = taTurn(rotation, point);
  return { x: turned.x, y: turned.y + pose.drift, z: turned.z + pose.rise };
};

/**
 * Where the camera draws a point of the scene, px from the middle of the face: what CSS
 * `perspective` does with its origin there, and what the vertex shader repeats.
 *
 * @param point - A point of the scene.
 * @param perspective - The eye's distance, px.
 */
export const taProject = (
  point: TaVec3,
  perspective = TA_PERSPECTIVE,
): { x: number; y: number } => {
  const scale = perspective / (perspective - point.z);
  return { x: point.x * scale, y: point.y * scale };
};

const trim = (value: number): string => String(Math.round(value * 1000) / 1000);

/**
 * The CSS transform of a pose, about the middle of the face.
 *
 * @param pose - The pose.
 * @param scale - How much smaller the object is drawn so that it fits where it stands; 1 as it is.
 * @returns The `transform` text, or `none` when the pose is the page's own plane.
 */
export const taCssTransform = (pose: TaPose, scale = 1): string => {
  const moved = pose.rise !== 0 || pose.drift !== 0;
  const turned = pose.pitch !== 0 || pose.yaw !== 0;
  if (!moved && !turned && scale === 1) return "none";
  const parts: string[] = [];
  if (moved) parts.push(`translate3d(0px, ${trim(pose.drift)}px, ${trim(pose.rise)}px)`);
  if (pose.pitch !== 0) parts.push(`rotateX(${trim(pose.pitch)}deg)`);
  if (pose.yaw !== 0) parts.push(`rotateY(${trim(pose.yaw)}deg)`);
  if (scale !== 1) parts.push(`scale(${String(Math.round(scale * 100000) / 100000)})`);
  return parts.join(" ");
};
