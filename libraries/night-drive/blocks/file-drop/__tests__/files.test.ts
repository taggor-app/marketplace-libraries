import { describe, expect, it } from "vitest";

import { accepts, admit, formatBytes } from "../src/files";

const pdf = { name: "Resume.PDF", type: "application/pdf", size: 400_000 };
const photo = { name: "me.png", type: "image/png", size: 2_500_000 };
const any = { maxBytes: 0, maxFiles: 5 };

describe("accepts", () => {
  it("takes anything without a list", () => {
    expect(accepts(pdf, undefined)).toBe(true);
    expect(accepts(pdf, " ")).toBe(true);
  });

  it("matches extensions, media types and families, whatever their case", () => {
    expect(accepts(pdf, ".pdf, .doc")).toBe(true);
    expect(accepts(photo, "image/*")).toBe(true);
    expect(accepts(photo, "image/png")).toBe(true);
    expect(accepts(photo, ".pdf,application/pdf")).toBe(false);
  });
});

describe("admit", () => {
  it("adds the files a field for several takes", () => {
    expect(admit([pdf], [photo], any)).toEqual({ files: [pdf, photo], refused: undefined });
  });

  it("swaps the file of a field for one", () => {
    expect(admit([pdf], [photo], { maxBytes: 0, maxFiles: 1 }).files).toEqual([photo]);
  });

  it("leaves out a file of the wrong type, too large or one too many, and says which first", () => {
    expect(admit([], [photo], { ...any, accept: ".pdf" })).toEqual({
      files: [],
      refused: { file: photo, why: "wrongType" },
    });
    expect(admit([], [pdf, photo], { ...any, maxBytes: 1_000_000 })).toEqual({
      files: [pdf],
      refused: { file: photo, why: "tooBig" },
    });
    expect(admit([pdf], [photo, photo], { maxBytes: 0, maxFiles: 2 }).refused?.why).toBe("tooMany");
  });

  it("keeps the file of a field for one when the new one is refused", () => {
    expect(admit([pdf], [photo], { maxBytes: 1_000_000, maxFiles: 1 }).files).toEqual([pdf]);
  });
});

describe("formatBytes", () => {
  it("reads a size in the unit that fits", () => {
    expect(formatBytes("en", 400_000)).toBe("400 kB");
    expect(formatBytes("en", 2_500_000)).toBe("2.5 MB");
    expect(formatBytes("en", 10_000_000)).toBe("10 MB");
    expect(formatBytes("en", 12)).toBe("12 bytes");
  });
});
