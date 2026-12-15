import { describe, expect, it } from "vitest";

import { taPackSheets } from "../math/sheet";

describe("packing a frame's drawings", () => {
  const sizes = Array.from({ length: 40 }, (_, index) => ({
    width: 120 + ((index * 37) % 300),
    height: 80 + ((index * 53) % 260),
  }));

  it("gives every drawing a place of its own size", () => {
    const cells = taPackSheets(sizes).flatMap((sheet) => sheet.cells);
    expect(cells).toHaveLength(sizes.length);
    for (const cell of cells) {
      expect(cell.width).toBe(sizes[cell.index]?.width);
      expect(cell.height).toBe(sizes[cell.index]?.height);
    }
  });

  it("never lets two drawings of a sheet touch", () => {
    for (const sheet of taPackSheets(sizes)) {
      for (const a of sheet.cells) {
        expect(a.x + a.width).toBeLessThanOrEqual(sheet.width);
        expect(a.y + a.height).toBeLessThanOrEqual(sheet.height);
        for (const b of sheet.cells) {
          if (a === b) continue;
          const apart =
            a.x + a.width < b.x ||
            b.x + b.width < a.x ||
            a.y + a.height < b.y ||
            b.y + b.height < a.y;
          expect(apart).toBe(true);
        }
      }
    }
  });

  it("starts another sheet when one is full", () => {
    const sheets = taPackSheets(
      Array.from({ length: 12 }, () => ({ width: 500, height: 500 })),
      1024,
    );
    expect(sheets.length).toBeGreaterThan(1);
    for (const sheet of sheets) expect(sheet.height).toBeLessThanOrEqual(1024);
  });

  it("packs nothing into no sheets", () => {
    expect(taPackSheets([])).toEqual([]);
  });
});
