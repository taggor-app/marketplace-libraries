/**
 * A component never vanishes from the screen because the page left a prop out: given nothing, or
 * its preview less any one prop, it still shows something (an empty card is fine). Only a browser
 * lays components out, so this runs in Chromium.
 */
/// <reference types="vite/client" />
import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { registerChildren } from "#test/children";

type Definition = Parameters<typeof mountComponent>[0];
const modules = import.meta.glob<{ default: Definition }>("../{pieces,blocks}/*/src/index.tsx", {
  eager: true,
});
const previews = import.meta.glob<{ props?: Record<string, unknown> }>(
  "../{pieces,blocks}/*/preview.json",
  { eager: true, import: "default" },
);
const nameOf = (path: string) => path.split("/")[2] ?? "";
const previewOf = new Map(
  Object.entries(previews).map(([path, preview]) => [nameOf(path), preview] as const),
);
const definitions = Object.entries(modules).map(
  ([path, module]) => [nameOf(path), module.default] as const,
);

/**
 * What may leave nothing on screen, and why: a closed overlay (it shows once opened, as a native
 * `<dialog>`), a component that is only its list (with no items there is no frame to draw), and
 * a panel whose content is written inside it.
 */
const MAY_VANISH: Readonly<Record<string, readonly string[]>> = {
  "modal-dialog": ["", "trigger"],
  "side-drawer": ["", "trigger"],
  "toast-stack": [""],
  "accordion-list": ["", "items"],
  "breadcrumb-trail": ["", "items"],
  "check-list": ["", "items"],
  "choice-group": [""],
  "feature-grid": ["", "items"],
  "image-gallery": ["", "images"],
  sparkline: ["", "points"],
  "step-timeline": ["", "steps"],
  "tab-bar": ["", "tabs"],
  "tab-panel": ["", "label", "state"],
};

beforeAll(() => registerChildren(...definitions.map(([, definition]) => definition)));
afterEach(cleanup);

/** Whether an element paints something of its own: a fill, a line, a shadow, a picture or text. */
const paints = (element: Element): boolean => {
  const box = element.getBoundingClientRect();
  if (box.width < 3 || box.height < 3) return false;
  const style = getComputedStyle(element);
  if (style.visibility === "hidden" || style.display === "none") return false;
  const seen = (color: string) => !/rgba\(.*,\s*0\)$|transparent/.test(color);
  if (seen(style.backgroundColor) || style.backgroundImage !== "none") return true;
  if (style.boxShadow !== "none") return true;
  if (Number.parseFloat(style.borderTopWidth) > 0 && seen(style.borderTopColor)) return true;
  if (["svg", "img", "canvas", "input", "textarea", "select"].includes(element.localName))
    return true;
  return Array.from(element.childNodes).some(
    (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "",
  );
};

/** Whether anything inside a shadow root paints, the children's shadow roots included. */
const shows = (root: ShadowRoot): boolean =>
  Array.from(root.querySelectorAll("*")).some(
    (element) =>
      element.localName !== "style" &&
      (paints(element) || (element.shadowRoot !== null && shows(element.shadowRoot))),
  );

const settle = () => new Promise((done) => setTimeout(done, 60));

describe("a component the page gives too little", () => {
  it.each(definitions)("nd-%s still shows something on screen", async (name, definition) => {
    const allowed = MAY_VANISH[name] ?? [];
    const gone: string[] = [];
    const bare = await mountComponent(definition);
    await settle();
    if (!shows(bare.shadowRoot) && !allowed.includes("")) gone.push("given nothing");
    await cleanup();
    const props = previewOf.get(name)?.props ?? {};
    for (const key of Object.keys(props)) {
      if (allowed.includes(key)) continue;
      const { [key]: _left, ...rest } = props;
      const view = await mountComponent(definition, { props: rest as never });
      await settle();
      if (!shows(view.shadowRoot)) gone.push(`without ${key}`);
      await cleanup();
    }
    expect(gone).toEqual([]);
  });
});
