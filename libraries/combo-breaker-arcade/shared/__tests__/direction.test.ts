import { afterEach, describe, expect, it } from "vitest";

import { directedKey, isRtl } from "../direction";

const keyOn = (direction: string, key: string): string => {
  const element = document.createElement("div");
  element.style.direction = direction;
  document.body.append(element);
  let read = "";
  element.addEventListener("keydown", (event) => {
    read = directedKey(event);
  });
  element.dispatchEvent(new KeyboardEvent("keydown", { key }));
  return read;
};

afterEach(() => {
  document.body.replaceChildren();
});

describe("direction", () => {
  it("tells right-to-left text", () => {
    const element = document.createElement("div");
    element.style.direction = "rtl";
    document.body.append(element);
    expect(isRtl(element)).toBe(true);
    expect(isRtl(document.body)).toBe(false);
  });

  it("swaps the horizontal arrows in right-to-left text, and nothing else", () => {
    expect(keyOn("ltr", "ArrowRight")).toBe("ArrowRight");
    expect(keyOn("rtl", "ArrowRight")).toBe("ArrowLeft");
    expect(keyOn("rtl", "ArrowLeft")).toBe("ArrowRight");
    expect(keyOn("rtl", "ArrowUp")).toBe("ArrowUp");
    expect(keyOn("rtl", "Home")).toBe("Home");
  });
});
