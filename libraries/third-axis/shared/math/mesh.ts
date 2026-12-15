/**
 * The one mesh every body is drawn from. It holds no sizes: each vertex says which corner it
 * belongs to, where on that corner's arc it is and where along the body's profile, and the vertex
 * shader places it from the body's own width, height, radii and depths. So a page with a hundred
 * objects of a hundred shapes uploads this mesh once. Pure data, no DOM.
 *
 * The profile runs from the face's edge back: a band shaded as a rounded bevel (its normals turn
 * from the face toward the wall), the straight wall, and a back edge rounded for real. A fan
 * closes the front, for content that is see-through.
 */

/** Steps along each corner's quarter circle. */
export const TA_ARC_STEPS = 12;

/** Steps along the rounded back edge. */
const BACK_STEPS = 5;

/** Floats per vertex: corner sign (2), arc direction (2), depth weights (3), inset (1), normal (2), corner (1). */
export const TA_VERTEX_FLOATS = 11;

/** One station of the profile. */
interface Station {
  /** Shares of the bevel band, the wall and the back rounding that lie in front of it. */
  readonly depth: readonly [number, number, number];
  /** How far it is pulled in from the outline, as a share of the back rounding. */
  readonly inset: number;
  /** Its normal: how much it points out of the outline, and toward the viewer. */
  readonly normal: readonly [number, number];
}

const profile = (): Station[] => {
  const stations: Station[] = [
    { depth: [0, 0, 0], inset: 0, normal: [0.71, 0.71] },
    { depth: [0.5, 0, 0], inset: 0, normal: [0.92, 0.38] },
    { depth: [1, 0, 0], inset: 0, normal: [1, 0] },
    { depth: [1, 1, 0], inset: 0, normal: [1, 0] },
  ];
  for (let step = 1; step <= BACK_STEPS; step++) {
    const angle = (step / BACK_STEPS) * (Math.PI / 2);
    stations.push({
      depth: [1, 1, Math.sin(angle)],
      inset: 1 - Math.cos(angle),
      normal: [Math.cos(angle), -Math.sin(angle)],
    });
  }
  return stations;
};

/** The mesh and where its two parts are in the index buffer. */
export interface TaMesh {
  readonly vertices: Float32Array;
  readonly indices: Uint16Array;
  /** The walls: first index and count. */
  readonly walls: readonly [number, number];
  /** The front fan: first index and count. */
  readonly front: readonly [number, number];
}

/** The corners in outline order (clockwise on screen): their signs and the angle their arc starts at. */
const CORNERS = [
  { sx: -1, sy: -1, from: Math.PI },
  { sx: 1, sy: -1, from: -Math.PI / 2 },
  { sx: 1, sy: 1, from: 0 },
  { sx: -1, sy: 1, from: Math.PI / 2 },
] as const;

/** Builds the mesh. */
export const taBuildMesh = (): TaMesh => {
  const stations = profile();
  const around = CORNERS.length * (TA_ARC_STEPS + 1);
  const vertices: number[] = [];
  const outline = (station: Station): void => {
    CORNERS.forEach((corner, index) => {
      for (let step = 0; step <= TA_ARC_STEPS; step++) {
        const angle = corner.from + (step / TA_ARC_STEPS) * (Math.PI / 2);
        vertices.push(
          corner.sx,
          corner.sy,
          Math.cos(angle),
          Math.sin(angle),
          ...station.depth,
          station.inset,
          ...station.normal,
          index,
        );
      }
    });
  };
  for (const station of stations) outline(station);
  const indices: number[] = [];
  for (let ring = 0; ring + 1 < stations.length; ring++) {
    for (let at = 0; at < around; at++) {
      const next = (at + 1) % around;
      const a = ring * around + at;
      const b = ring * around + next;
      const c = (ring + 1) * around + at;
      const d = (ring + 1) * around + next;
      indices.push(a, b, c, b, d, c);
    }
  }
  const walls = [0, indices.length] as const;
  // The front: the outline again, facing the viewer, and a vertex in the middle.
  const rim = vertices.length / TA_VERTEX_FLOATS;
  outline({ depth: [0, 0, 0], inset: 0, normal: [0, 1] });
  const middle = vertices.length / TA_VERTEX_FLOATS;
  vertices.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0);
  for (let at = 0; at < around; at++) {
    indices.push(middle, rim + at, rim + ((at + 1) % around));
  }
  return {
    vertices: new Float32Array(vertices),
    indices: new Uint16Array(indices),
    walls,
    front: [walls[1], indices.length - walls[1]],
  };
};

/**
 * Where the vertex shader places a vertex of the outline, written out for tests: the point of a
 * corner's arc, pulled in by `inset`. A corner rounder than the inset keeps its middle and
 * shrinks; a sharper one stays sharp and moves in along its diagonal.
 *
 * @param sx - The corner's side, -1 (left) or 1 (right).
 * @param sy - The corner's side, -1 (top) or 1 (bottom).
 * @param dx - The arc's direction at the vertex.
 * @param dy - The arc's direction at the vertex.
 * @param halfWidth - Half the face's width.
 * @param halfHeight - Half the face's height.
 * @param radius - The corner's radius.
 * @param inset - How far the outline is pulled in.
 */
export const taOutlinePoint = (
  sx: number,
  sy: number,
  dx: number,
  dy: number,
  halfWidth: number,
  halfHeight: number,
  radius: number,
  inset: number,
): { x: number; y: number } => {
  const kept = Math.max(radius - inset, 0);
  const past = Math.max(inset - radius, 0);
  return {
    x: sx * (halfWidth - radius) + kept * dx - past * sx,
    y: sy * (halfHeight - radius) + kept * dy - past * sy,
  };
};
