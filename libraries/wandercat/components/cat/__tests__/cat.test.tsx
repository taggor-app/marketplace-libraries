import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import { moveTo } from "../../../shared/body/body";
import { COAT_NAMES, COATS } from "../../../shared/cat/coats";
import { theater } from "../../../shared/theater/theater";
import cat from "../src/index";

afterEach(async () => {
  await cleanup();
  // The page's stage is one for every test: it goes back to moving on its own.
  theater().scene.calm = false;
});

const stage = () => theater().scene;

/**
 * Rests the mouse over the first cat on stage for `seconds`, and returns the handle and the hint
 * over it.
 */
const hoverFirst = async (root: ShadowRoot, seconds = 0.2) => {
  const first = stage().cats[0];
  if (first === undefined) throw new Error("no cat on stage");
  const rest = () =>
    document.dispatchEvent(
      new PointerEvent("pointermove", {
        pointerType: "mouse",
        clientX: first.box.x + first.box.width / 2 - scrollX,
        clientY: first.box.y + first.box.height / 2 - scrollY,
      }),
    );
  // Held still (reduced motion), it lands and lies where the pointer rests on it.
  theater().scene.calm = true;
  for (let step = 0; step < 120; step++) theater().step(1 / 60);
  rest();
  await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
  rest();
  theater().step(0);
  return {
    handle: root.querySelector<HTMLElement>(".wc-handle"),
    hint: root.querySelector<HTMLElement>(".wc-hint"),
  };
};

describe("wc-cat", () => {
  it("puts one cat on stage, drawn on the shared canvas that never takes the pointer", async () => {
    const view = await mountComponent(cat);
    expect(view.failures).toEqual([]);
    expect(stage().cats).toHaveLength(1);
    const canvas = view.query("canvas");
    expect(canvas.style.pointerEvents).toBe("none");
    expect(canvas.getAttribute("aria-hidden")).toBe("true");
  });

  it.each(COAT_NAMES)("mounts as a %s cat", async (variant) => {
    const view = await mountComponent(cat, { attrs: { variant } });
    expect(view.failures).toEqual([]);
    expect(stage().cats[0]?.coat.name).toBe(variant);
  });

  it("takes its size from its prop, and starts again with a new coat, keeping one cat", async () => {
    const view = await mountComponent(cat, { attrs: { size: "large" } });
    expect(stage().cats[0]?.scale).toBe(1.7);
    await view.setAttribute("variant", "siamese");
    expect(stage().cats.map((one) => one.coat.name)).toEqual(["siamese"]);
  });

  it("takes its nature from its prop, curious when it is left out", async () => {
    const view = await mountComponent(cat);
    expect(stage().cats[0]?.temper).toBe("curious");
    await view.setAttribute("temper", "playful");
    expect(stage().cats.map((one) => one.temper)).toEqual(["playful"]);
  });

  it("shows a handle when hovered, and a moment later a hint in the page's language", async () => {
    const english = await mountComponent(cat);
    const soon = await hoverFirst(english.shadowRoot);
    expect(soon.handle?.style.display).toBe("block");
    expect(soon.hint?.style.opacity).toBe("0");
    const later = await hoverFirst(english.shadowRoot, 0.8);
    expect(later.hint?.textContent).toBe("Pet me, or pick me up");
    expect(later.hint?.style.opacity).toBe("1");
    expect(later.hint?.getAttribute("aria-hidden")).toBe("true");
    await english.unmount();
    const portuguese = await mountComponent(cat, { attrs: { locale: "pt-BR" } });
    const hint = (await hoverFirst(portuguese.shadowRoot, 0.8)).hint;
    expect(hint?.textContent).toBe("Faça carinho, ou me pegue");
  });

  it("shows no handle and no hint when it is untouchable", async () => {
    const view = await mountComponent(cat, { attrs: { untouchable: "" } });
    const { handle, hint } = await hoverFirst(view.shadowRoot, 0.8);
    expect(handle?.style.display).toBe("none");
    expect(hint?.style.opacity).toBe("0");
  });

  it("off from the start, it puts nothing on the page at all", async () => {
    const view = await mountComponent(cat, { attrs: { enabled: "off" } });
    expect(view.failures).toEqual([]);
    expect(stage().cats).toHaveLength(0);
    expect(view.shadowRoot.querySelector("canvas")).toBeNull();
    expect(theater().canvas.isConnected).toBe(false);
    // Turned on, its cat comes on where the component sits, as any cat does the first time.
    await view.setAttribute("enabled", "on");
    expect(stage().cats).toHaveLength(1);
    expect(stage().cats[0]?.arrives).toBe(false);
    expect(theater().canvas.isConnected).toBe(true);
  });

  /** Runs the stage `seconds` forward. */
  const pass = (seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 60) theater().step(1 / 60);
  };

  it("turned off, its cat leaves the page and the stage closes behind it; on again, it drops back in", async () => {
    const view = await mountComponent(cat);
    pass(1);
    const first = stage().cats[0];
    await view.setAttribute("enabled", "off");
    // Still there, on its way out.
    expect(stage().cats).toEqual([first]);
    expect(first?.leaving).toBeDefined();
    expect(theater().canvas.isConnected).toBe(true);
    pass(5);
    expect(stage().cats).toHaveLength(0);
    expect(stage().toys).toHaveLength(0);
    // Nothing of it is left on the page.
    expect(theater().canvas.isConnected).toBe(false);
    expect(view.shadowRoot.querySelector(".wc-stage, .wc-handle, .wc-hint")).toBeNull();

    await view.setAttribute("enabled", "on");
    expect(stage().cats).toHaveLength(1);
    expect(stage().cats[0]).not.toBe(first);
    expect(stage().cats[0]?.arrives).toBe(true);
    expect(theater().canvas.isConnected).toBe(true);
    pass(3);
    expect(stage().cats[0]?.alpha).toBe(1);
    expect(stage().cats[0]?.walker.mode).not.toBe("held");
  });

  it("turned on again while its cat is still running off, the same cat stays", async () => {
    const view = await mountComponent(cat);
    pass(1);
    const first = stage().cats[0];
    if (first === undefined) throw new Error("no cat on stage");
    // In the middle of the screen: a run of a second or more from either side of it.
    moveTo(first.walker, innerWidth / 2, 0);
    pass(1.5);
    await view.setAttribute("enabled", "off");
    pass(0.1);
    await view.setAttribute("enabled", "on");
    expect(stage().cats).toEqual([first]);
    expect(first.leaving).toBeUndefined();
    pass(5);
    expect(stage().cats).toEqual([first]);
    expect(theater().canvas.isConnected).toBe(true);
  });

  it("given another coat while its cat runs off, the cat that comes back wears the new one", async () => {
    const view = await mountComponent(cat, { attrs: { variant: "ginger" } });
    pass(1);
    const first = stage().cats[0];
    if (first === undefined) throw new Error("no cat on stage");
    moveTo(first.walker, innerWidth / 2, 0);
    pass(1.5);
    await view.setAttribute("enabled", "off");
    pass(0.1);
    await view.setAttribute("variant", "silver");
    expect(stage().cats.map((one) => one.coat.name)).toEqual(["ginger"]);
    await view.setAttribute("enabled", "on");
    expect(stage().cats.map((one) => one.coat.name)).toEqual(["silver"]);
    expect(stage().cats[0]?.arrives).toBe(true);
  });

  it("switched off and on many times over, ends with one cat when on and nothing when off", async () => {
    const view = await mountComponent(cat);
    for (let turn = 0; turn < 10; turn++) {
      await view.setAttribute("enabled", turn % 2 === 0 ? "off" : "on");
      pass(0.05 + (turn % 4) * 0.35);
    }
    pass(5);
    expect(stage().cats).toHaveLength(1);
    expect(stage().cats[0]?.leaving).toBeUndefined();
    await view.setAttribute("enabled", "off");
    pass(5);
    expect(stage().cats).toHaveLength(0);
    expect(theater().canvas.isConnected).toBe(false);
  });

  it("removed from the page while its cat is on its way out, takes it away at once", async () => {
    const view = await mountComponent(cat);
    pass(1);
    await view.setAttribute("enabled", "off");
    pass(0.1);
    expect(stage().cats).toHaveLength(1);
    await view.unmount();
    expect(stage().cats).toHaveLength(0);
    expect(theater().canvas.isConnected).toBe(false);
  });

  it("with two cats on the page, switching one off leaves the other and the stage alone", async () => {
    const one = await mountComponent(cat, { attrs: { variant: "tuxedo" } });
    const other = await mountComponent(cat, { attrs: { variant: "silver" } });
    pass(1);
    await one.setAttribute("enabled", "off");
    pass(5);
    expect(stage().cats.map((each) => each.coat.name)).toEqual(["silver"]);
    expect(theater().canvas.isConnected).toBe(true);
    expect(other.failures).toEqual([]);
  });

  it("wears the page's colors, and changes them without becoming another cat", async () => {
    const view = await mountComponent(cat, { attrs: { variant: "silver", color: "#2563eb" } });
    expect(view.failures).toEqual([]);
    const first = stage().cats[0];
    expect(first?.coat.fur).toBe("#2563eb");
    expect(first?.coat.name).toBe("silver");
    expect(first?.coat.ink).toBeDefined();
    await view.setAttribute("markings", "#fde68a");
    expect(stage().cats).toEqual([first]);
    expect(first?.coat.marks).toBe("#fde68a");
    await view.setAttribute("color", "#e11d48");
    expect(stage().cats).toEqual([first]);
    expect(first?.coat.fur).toBe("#e11d48");
    // A new coat is a new cat, in the same colors.
    await view.setAttribute("variant", "siamese");
    expect(stage().cats[0]?.coat.pattern).toBe("points");
    expect(stage().cats[0]?.coat.fur).toBe("#e11d48");
  });

  it("with no color it wears its coat exactly as it comes", async () => {
    await mountComponent(cat, { attrs: { variant: "calico" } });
    expect(stage().cats[0]?.coat).toBe(COATS.find((coat) => coat.name === "calico"));
  });

  it("takes no room on the page, and takes its cat away when it leaves", async () => {
    const view = await mountComponent(cat);
    expect(view.element.getBoundingClientRect().height).toBe(0);
    await view.unmount();
    expect(stage().cats).toHaveLength(0);
  });
});
