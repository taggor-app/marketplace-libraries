import { afterEach, describe, expect, it, vi } from "vitest";

import { pageSource } from "../page/source";

const view = { x: 0, y: 0, width: 800, height: 600 };

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
  Reflect.deleteProperty(document, "hidden");
});

describe("the page as a source", () => {
  it("reads the page once, and again only when asked to forget", () => {
    const source = pageSource();
    const first = source.reading(view);
    expect(source.reading(view)).toBe(first);
    source.forget();
    expect(source.reading(view)).not.toBe(first);
  });

  it("takes its layer out of the page while reading, and puts it back", () => {
    const steps: string[] = [];
    const source = pageSource({
      around: () => {
        steps.push("out");
        return () => steps.push("back");
      },
    });
    source.reading(view);
    expect(steps).toEqual(["out", "back"]);
  });

  it("reads again after a change settles, but not in a hidden tab", async () => {
    vi.useFakeTimers();
    const source = pageSource();
    const first = source.reading(view);
    let changes = 0;
    const stop = source.watch(() => changes++);
    await vi.advanceTimersByTimeAsync(2000);
    const settled = changes;

    document.body.append(document.createElement("div"));
    await vi.advanceTimersByTimeAsync(2000);
    expect(changes).toBe(settled + 1);
    const second = source.reading(view);
    expect(second).not.toBe(first);

    // Hidden: the change waits.
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.body.append(document.createElement("div"));
    await vi.advanceTimersByTimeAsync(5000);
    expect(changes).toBe(settled + 1);
    expect(source.reading(view)).toBe(second);

    // Back: it is read.
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(2000);
    expect(changes).toBe(settled + 2);

    stop();
    document.body.append(document.createElement("div"));
    await vi.advanceTimersByTimeAsync(2000);
    expect(changes).toBe(settled + 2);
  });
});
