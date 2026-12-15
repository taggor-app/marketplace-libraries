/**
 * The reference on the demo page is written by hand: this keeps it the same as what `ta-3dfy`
 * declares, so the page never documents a prop, a value, an event or a variable that is not there,
 * and the examples and the playground only use what exists.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import threeDfy from "../components/3dfy/src/index";
import {
  TA_RELIEFS,
  TA_RELIEF_DEEPEST,
  TA_RELIEF_LEAST,
  TA_RELIEF_MOST,
} from "../shared/dom/survey";
import { TA_MOST_TURN, TA_VIEWS } from "../shared/math/views";

type Prop = {
  type: string;
  values?: readonly string[];
  default: unknown;
  min?: number;
  max?: number;
};
const manifest = threeDfy.manifest as unknown as {
  props: Record<string, Prop>;
  events: Record<string, { detail: { fields: Record<string, { values?: readonly string[] }> } }>;
  slots: Record<string, unknown>;
  cssVars: Record<string, { type: string; default: string }>;
};

const page = new DOMParser().parseFromString(
  readFileSync(join(import.meta.dirname, "..", "demo.html"), "utf8"),
  "text/html",
);
const reference = page.querySelector("#reference");
if (reference === null) throw new Error("the demo has no #reference section");

const text = (scope: ParentNode, selector: string) =>
  scope.querySelector(selector)?.textContent?.trim();
const listed = (key: string) =>
  [...reference.querySelectorAll(`[data-${key}]`)].map((row) => row.getAttribute(`data-${key}`));
const items = (scope: ParentNode | null | undefined, selector: string) =>
  [...(scope?.querySelectorAll(selector) ?? [])].map((item) => item.textContent?.trim());

describe("the reference of the demo", () => {
  it("lists every prop, event, slot and CSS variable the component declares, in its order", () => {
    expect(listed("prop")).toEqual(Object.keys(manifest.props));
    expect(listed("event")).toEqual(Object.keys(manifest.events));
    expect(listed("slot")).toEqual(Object.keys(manifest.slots));
    expect(listed("css-var")).toEqual(Object.keys(manifest.cssVars));
  });

  it.each(Object.entries(manifest.props))("gives the type and default of %s", (name, prop) => {
    const row = reference.querySelector(`[data-prop="${name}"]`);
    expect(row).not.toBeNull();
    if (row === null) return;
    expect(text(row, ".ref-type")).toBe(prop.type);
    expect(text(row, ".ref-default")).toBe(String(prop.default));
  });

  it.each(Object.entries(manifest.props))("gives the values of %s", (name, prop) => {
    const row = reference.querySelector(`[data-prop="${name}"]`);
    expect(items(row, ".ref-values li")).toEqual(prop.values ?? []);
    if (prop.values !== undefined) {
      expect(items(row, ".ref-values li.is-default")).toEqual([prop.default]);
    }
    const range = row?.querySelector(".ref-range");
    if (prop.min === undefined) {
      expect(range ?? null).toBeNull();
    } else {
      expect(range?.getAttribute("data-min")).toBe(String(prop.min));
      expect(range?.getAttribute("data-max")).toBe(String(prop.max));
    }
  });

  it("lists every named view, marks the default and gives the bound of a free angle", () => {
    const row = reference.querySelector('[data-prop="view"]');
    expect(items(row, ".ref-views li")).toEqual([...TA_VIEWS]);
    expect(items(row, ".ref-views li.is-default")).toEqual([manifest.props.view?.default]);
    expect(text(row ?? reference, "[data-view-most]")).toBe(String(TA_MOST_TURN));
  });

  it("gives the event's DOM name and every field of its detail, with their values", () => {
    for (const [name, event] of Object.entries(manifest.events)) {
      const row = reference.querySelector(`[data-event="${name}"]`);
      expect(text(row ?? reference, ".ref-dom")).toBe(`ta-3dfy:${name}`);
      const fields = [...(row?.querySelectorAll("[data-field]") ?? [])];
      expect(fields.map((field) => field.getAttribute("data-field"))).toEqual(
        Object.keys(event.detail.fields),
      );
      for (const field of fields) {
        const declared = event.detail.fields[field.getAttribute("data-field") ?? ""];
        expect(items(field, ".ref-values li")).toEqual(declared?.values ?? []);
      }
    }
  });

  it("gives the type and default of every CSS variable", () => {
    for (const [name, cssVar] of Object.entries(manifest.cssVars)) {
      const row = reference.querySelector(`[data-css-var="${name}"]`);
      expect(text(row ?? reference, ".ref-type")).toBe(cssVar.type);
      expect(text(row ?? reference, ".ref-default")).toBe(cssVar.default);
    }
  });

  it("gives every kind of data-ta-relief and its bounds", () => {
    expect(listed("relief-kind")).toEqual(["flat", ...TA_RELIEFS]);
    expect(text(reference, '[data-relief-bound="least"]')).toBe(String(TA_RELIEF_LEAST));
    expect(text(reference, '[data-relief-bound="most"]')).toBe(String(TA_RELIEF_MOST));
    expect(text(reference, '[data-relief-bound="deepest"]')).toBe(`${TA_RELIEF_DEEPEST}px`);
  });
});

describe("the playground of the demo", () => {
  const form = page.querySelector("[data-play-form]");
  const values = (selector: string, key: string) =>
    [...(form?.querySelectorAll(selector) ?? [])].map((button) => button.getAttribute(key));

  it("offers every named view, and every value of each enum prop", () => {
    // The views are laid out as the sides they show, so their order differs from the list's.
    expect(values("[data-play-views] button", "data-view").sort()).toEqual([...TA_VIEWS].sort());
    for (const [name, prop] of Object.entries(manifest.props)) {
      if (prop.values === undefined) continue;
      expect([name, values(`[data-play-enum="${name}"] button`, "data-value")]).toEqual([
        name,
        [...prop.values],
      ]);
    }
  });

  it("gives each number prop a range with its bounds and default", () => {
    for (const [name, prop] of Object.entries(manifest.props)) {
      if (prop.type !== "number") continue;
      const input = form?.querySelector(`[data-play-number="${name}"]`);
      expect([name, input?.getAttribute("min"), input?.getAttribute("max")]).toEqual([
        name,
        String(prop.min),
        String(prop.max),
      ]);
      expect([name, input?.getAttribute("value")]).toEqual([name, String(prop.default)]);
    }
  });
});

describe("the examples of the demo", () => {
  /** Every ta-3dfy the page writes in its markup or in its templates. */
  const objects = [
    ...page.querySelectorAll("ta-3dfy"),
    ...[...page.querySelectorAll('script[type="text/html"]')].flatMap((script) => [
      ...new DOMParser()
        .parseFromString(`<body>${script.textContent ?? ""}</body>`, "text/html")
        .querySelectorAll("ta-3dfy"),
    ]),
  ];

  it("has objects to check", () => {
    expect(objects.length).toBeGreaterThan(30);
  });

  it("only sets props the component declares, with values it accepts", () => {
    for (const object of objects) {
      for (const { name, value } of object.attributes) {
        // Global attributes any element takes, not props.
        if (name === "class" || name === "style") continue;
        const prop = manifest.props[name];
        expect([name, prop === undefined ? "undeclared" : "declared"]).toEqual([name, "declared"]);
        if (prop?.values !== undefined) expect(prop.values).toContain(value);
        if (prop?.type === "number") {
          expect(Number(value)).toBeGreaterThanOrEqual(prop.min ?? -Infinity);
          expect(Number(value)).toBeLessThanOrEqual(prop.max ?? Infinity);
        }
        if (name === "view") expect(TA_VIEWS as readonly string[]).toContain(value);
      }
    }
  });
});
