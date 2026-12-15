import { describe, expect, it } from "vitest";

import { taBuildMesh, taOutlinePoint, TA_ARC_STEPS, TA_VERTEX_FLOATS } from "../math/mesh";
import {
  taAutoThickness,
  taDepths,
  taDistance,
  taLength,
  taResolveRadii,
  type TaRadii,
} from "../math/outline";

describe("the corners of a box", () => {
  it("reads px and percentages", () => {
    expect(taLength("12px", 200)).toBe(12);
    expect(taLength("50%", 200)).toBe(100);
    expect(taLength("", 200)).toBe(0);
  });

  it("keeps radii that fit", () => {
    expect(taResolveRadii(["8px", "8px", "8px", "8px"], 100, 60)).toEqual([8, 8, 8, 8]);
  });

  it("turns a huge radius into a pill", () => {
    expect(taResolveRadii(["999px", "999px", "999px", "999px"], 200, 48)).toEqual([24, 24, 24, 24]);
  });

  it("turns 50% on a square into a circle", () => {
    expect(taResolveRadii(["50%", "50%", "50%", "50%"], 80, 80)).toEqual([40, 40, 40, 40]);
  });

  it("keeps each corner its own", () => {
    expect(taResolveRadii(["30px", "4px", "60px", "16px"], 260, 160)).toEqual([30, 4, 60, 16]);
  });

  it("takes the smaller radius of an elliptical corner", () => {
    expect(taResolveRadii(["40px 10px", "0px", "0px", "0px"], 200, 100)[0]).toBe(10);
  });
});

describe("the depth of a body", () => {
  it("grows with the face, within bounds", () => {
    expect(taAutoThickness(120, 40)).toBeGreaterThanOrEqual(12);
    expect(taAutoThickness(400, 300)).toBeGreaterThan(taAutoThickness(120, 40));
    expect(taAutoThickness(2000, 1200)).toBe(40);
  });

  it("splits into a bevel, a wall and a rounded back that never exceed the whole", () => {
    for (const thickness of [1, 4, 16, 60, 200]) {
      const depths = taDepths(thickness, 3);
      expect(depths.bevel + depths.round).toBeLessThanOrEqual(depths.thickness);
      expect(depths.bevel).toBeLessThanOrEqual(3);
    }
  });
});

describe("the distance to an outline", () => {
  const radii: TaRadii = [10, 10, 10, 10];

  it("is negative inside, zero on the edge and positive outside", () => {
    expect(taDistance(0, 0, 50, 30, radii)).toBeLessThan(0);
    expect(taDistance(50, 0, 50, 30, radii)).toBeCloseTo(0);
    expect(taDistance(60, 0, 50, 30, radii)).toBeCloseTo(10);
  });

  it("rounds the corners", () => {
    // The box's own corner is outside a rounded outline.
    expect(taDistance(50, 30, 50, 30, radii)).toBeGreaterThan(0);
    expect(taDistance(50, 30, 50, 30, [0, 0, 0, 0])).toBeCloseTo(0);
  });
});

describe("the mesh", () => {
  const mesh = taBuildMesh();
  const count = mesh.vertices.length / TA_VERTEX_FLOATS;

  it("holds whole vertices and indices that all point at one", () => {
    expect(Number.isInteger(count)).toBe(true);
    expect(Math.max(...mesh.indices)).toBeLessThan(count);
    expect(mesh.walls[1] + mesh.front[1]).toBe(mesh.indices.length);
    expect(mesh.front[0]).toBe(mesh.walls[1]);
  });

  it("puts every vertex of the outline on the outline of any box", () => {
    const halfWidth = 130;
    const halfHeight = 80;
    const radii: TaRadii = [30, 4, 60, 16];
    const around = 4 * (TA_ARC_STEPS + 1);
    for (let vertex = 0; vertex < around; vertex++) {
      const at = vertex * TA_VERTEX_FLOATS;
      const [sx = 0, sy = 0, dx = 0, dy = 0] = mesh.vertices.slice(at, at + 4);
      const corner = mesh.vertices[at + 10] ?? 0;
      const point = taOutlinePoint(sx, sy, dx, dy, halfWidth, halfHeight, radii[corner] ?? 0, 0);
      expect(Math.abs(taDistance(point.x, point.y, halfWidth, halfHeight, radii))).toBeLessThan(
        1e-3,
      );
    }
  });

  it("pulls a round corner in by shrinking it, and a sharp one along its diagonal", () => {
    // Round: the middle stays, the radius shrinks.
    expect(taOutlinePoint(1, 1, 1, 0, 50, 30, 10, 4)).toEqual({ x: 46, y: 20 });
    // Sharp: the corner itself moves in on both axes.
    expect(taOutlinePoint(1, 1, 1, 0, 50, 30, 0, 4)).toEqual({ x: 46, y: 26 });
  });
});
