import { describe, expect, it } from "vitest";

import { taLayers, taReadGradient, taSplit } from "../math/gradient";

describe("splitting", () => {
  it("ignores the separators inside parentheses", () => {
    expect(taSplit("rgb(1, 2, 3) 10%, red", ",")).toEqual(["rgb(1, 2, 3) 10%", "red"]);
    expect(taSplit("rgb(1 2 3) 10% 20%", " ")).toEqual(["rgb(1 2 3)", "10%", "20%"]);
  });

  it("lists the layers of a background from the one painted first", () => {
    expect(taLayers("none")).toEqual([]);
    expect(
      taLayers("linear-gradient(red, blue), radial-gradient(rgb(0, 0, 0), rgb(9, 9, 9))"),
    ).toEqual(["radial-gradient(rgb(0, 0, 0), rgb(9, 9, 9))", "linear-gradient(red, blue)"]);
  });
});

describe("a linear gradient", () => {
  it("runs from top to bottom by default", () => {
    const gradient = taReadGradient("linear-gradient(rgb(255, 0, 0), rgb(0, 0, 255))", 200, 100);
    expect(gradient).toMatchObject({
      kind: "linear",
      stops: [
        { color: "rgb(255, 0, 0)", at: 0 },
        { color: "rgb(0, 0, 255)", at: 1 },
      ],
    });
    if (gradient?.kind !== "linear") throw new Error("not linear");
    expect(gradient.from.x).toBeCloseTo(100);
    expect(gradient.from.y).toBeCloseTo(0);
    expect(gradient.to.y).toBeCloseTo(100);
  });

  it("follows an angle", () => {
    const gradient = taReadGradient("linear-gradient(90deg, red, blue)", 200, 100);
    if (gradient?.kind !== "linear") throw new Error("not linear");
    expect(gradient.from.x).toBeCloseTo(0);
    expect(gradient.to.x).toBeCloseTo(200);
    expect(gradient.from.y).toBeCloseTo(50);
  });

  it("follows a side and a corner", () => {
    const side = taReadGradient("linear-gradient(to right, red, blue)", 200, 100);
    const corner = taReadGradient("linear-gradient(to bottom right, red, blue)", 100, 100);
    if (side?.kind !== "linear" || corner?.kind !== "linear") throw new Error("not linear");
    expect(side.to.x).toBeCloseTo(200);
    expect(corner.from.x).toBeCloseTo(0);
    expect(corner.from.y).toBeCloseTo(0);
    expect(corner.to.x).toBeCloseTo(100);
    expect(corner.to.y).toBeCloseTo(100);
  });

  it("spreads stops without a place between their neighbours", () => {
    const gradient = taReadGradient(
      "linear-gradient(135deg, rgb(255, 138, 76), rgb(255, 61, 127) 55%, rgb(1, 2, 3), rgb(123, 92, 255))",
      100,
      100,
    );
    expect(gradient?.stops.map((stop) => stop.at)).toEqual([0, 0.55, 0.775, 1]);
  });

  it("reads px places against the gradient's length, and a stop with two places twice", () => {
    const gradient = taReadGradient("linear-gradient(90deg, red 50px, blue 25% 75%)", 200, 100);
    expect(gradient?.stops).toEqual([
      { color: "red", at: 0.25 },
      { color: "blue", at: 0.25 },
      { color: "blue", at: 0.75 },
    ]);
  });
});

describe("a radial gradient", () => {
  it("is centered and reaches the farthest corner by default", () => {
    const gradient = taReadGradient("radial-gradient(red, blue)", 60, 80);
    expect(gradient).toMatchObject({ kind: "radial", center: { x: 30, y: 40 }, radius: 50 });
  });

  it("follows its place and its size", () => {
    const gradient = taReadGradient("radial-gradient(40px at 25% 50%, red, blue)", 200, 100);
    expect(gradient).toMatchObject({ kind: "radial", center: { x: 50, y: 50 }, radius: 40 });
  });
});

describe("anything else", () => {
  it("is not a gradient", () => {
    expect(taReadGradient('url("photo.jpg")', 10, 10)).toBeUndefined();
    expect(taReadGradient("conic-gradient(red, blue)", 10, 10)).toBeUndefined();
    expect(taReadGradient("none", 10, 10)).toBeUndefined();
  });
});
