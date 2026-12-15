import { describe, expect, it } from "vitest";

import {
  TA_FRONT,
  TA_PERSPECTIVE,
  taCssTransform,
  taPlace,
  taProject,
  taRotation,
  taTurn,
  taTurnBack,
} from "../math/pose";

const close = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-9);

describe("the rotation of a pose", () => {
  it("leaves a face that is not turned alone", () => {
    expect(taTurn(taRotation(0, 0), { x: 3, y: -4, z: 5 })).toEqual({ x: 3, y: -4, z: 5 });
  });

  it("sends the top edge away for a positive pitch, as CSS rotateX does", () => {
    const top = taTurn(taRotation(30, 0), { x: 0, y: -100, z: 0 });
    expect(top.z).toBeLessThan(0);
    close(top.y, -100 * Math.cos(Math.PI / 6));
  });

  it("sends the right edge away for a positive yaw, as CSS rotateY does", () => {
    const right = taTurn(taRotation(0, 30), { x: 100, y: 0, z: 0 });
    expect(right.z).toBeLessThan(0);
    close(right.x, 100 * Math.cos(Math.PI / 6));
  });

  it("applies the yaw first and the pitch after, as `rotateX() rotateY()` does", () => {
    const point = taTurn(taRotation(90, 90), { x: 1, y: 0, z: 0 });
    // rotateY(90deg) sends x to -z; rotateX(90deg) then sends -z to +y.
    close(point.x, 0);
    close(point.y, 1);
    close(point.z, 0);
  });

  it("is undone by its transpose", () => {
    const rotation = taRotation(17, -33);
    const there = taTurn(rotation, { x: 12, y: -7, z: 3 });
    const back = taTurnBack(rotation, there);
    close(back.x, 12);
    close(back.y, -7);
    close(back.z, 3);
  });
});

describe("the camera", () => {
  it("draws the page's own plane as it is", () => {
    expect(taProject({ x: 40, y: -25, z: 0 })).toEqual({ x: 40, y: -25 });
  });

  it("draws nearer points larger and farther ones smaller", () => {
    expect(taProject({ x: 100, y: 0, z: 100 }).x).toBeGreaterThan(100);
    expect(taProject({ x: 100, y: 0, z: -100 }).x).toBeLessThan(100);
    close(taProject({ x: 100, y: 0, z: -TA_PERSPECTIVE }).x, 50);
  });

  it("places a point with the pose's offsets after its turn", () => {
    const pose = { pitch: 0, yaw: 0, rise: -6, drift: 4 };
    expect(taPlace(taRotation(0, 0), pose, { x: 1, y: 2, z: 3 })).toEqual({ x: 1, y: 6, z: -3 });
  });
});

describe("the CSS transform of a pose", () => {
  it("is none for the page's own plane", () => {
    expect(taCssTransform(TA_FRONT)).toBe("none");
  });

  it("writes the offsets first, then the pitch, then the yaw", () => {
    expect(taCssTransform({ pitch: 12.5, yaw: -8, rise: -3, drift: 2 })).toBe(
      "translate3d(0px, 2px, -3px) rotateX(12.5deg) rotateY(-8deg)",
    );
  });

  it("leaves out what is zero", () => {
    expect(taCssTransform({ pitch: 0, yaw: 20, rise: 0, drift: 0 })).toBe("rotateY(20deg)");
  });
});
