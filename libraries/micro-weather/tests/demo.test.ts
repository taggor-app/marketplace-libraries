/**
 * The reference, the playground and the scenes of the demo page are written by hand: this keeps
 * them the same as what `mw-snow` and `mw-rain` declare, so the page never documents a prop, a
 * value or a default that is not there, and no scene sets one either.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import rain from "../components/rain/src/index";
import snow from "../components/snow/src/index";

type Prop = {
  type: string;
  values?: readonly string[];
  default?: unknown;
  min?: number;
  max?: number;
};
const manifests = {
  snow: (snow.manifest as unknown as { props: Record<string, Prop> }).props,
  rain: (rain.manifest as unknown as { props: Record<string, Prop> }).props,
};
const kinds = ["snow", "rain"] as const;

const page = new DOMParser().parseFromString(
  readFileSync(join(import.meta.dirname, "..", "demo.html"), "utf8"),
  "text/html",
);
const cells = (row: Element, column: number) => row.querySelectorAll("td")[column];
const codes = (cell: Element | undefined) =>
  [...(cell?.querySelectorAll("code") ?? [])].map((code) => code.textContent?.trim());

/** What the reference shows for a prop's values. */
const valuesText = (prop: Prop): string[] | string => {
  if (prop.values !== undefined) return [...prop.values];
  if (prop.type === "number") return `${String(prop.min)} to ${String(prop.max)}`;
  if (prop.type === "boolean") return "boolean";
  return "any CSS color";
};

describe.each(kinds)("the reference of mw-%s", (kind) => {
  const props = manifests[kind];
  const rows = [...page.querySelectorAll(`table[data-props="mw-${kind}"] tbody tr`)];

  it("lists every prop the component declares, in its order", () => {
    expect(rows.map((row) => codes(cells(row, 0))[0])).toEqual(Object.keys(props));
  });

  it.each(Object.entries(props))("gives the values and default of %s", (name, prop) => {
    const row = rows.find((candidate) => codes(cells(candidate, 0))[0] === name);
    expect(row).toBeDefined();
    if (row === undefined) return;
    const values = valuesText(prop);
    if (Array.isArray(values)) expect(codes(cells(row, 1))).toEqual(values);
    else expect(cells(row, 1)?.textContent?.trim()).toBe(values);
    expect(cells(row, 2)?.textContent?.trim()).toBe(
      prop.default === undefined ? "none" : String(prop.default),
    );
  });
});

describe.each(kinds)("the playground of mw-%s", (kind) => {
  const props = manifests[kind];
  const form = page.querySelector(`[data-play="${kind}"]`);
  const control = (name: string) => form?.querySelector(`[name="${name}"]`);

  it("has a control for every prop but start, which is read once", () => {
    const names = [...(form?.querySelectorAll("[name]") ?? [])].map((input) =>
      input.getAttribute("name"),
    );
    expect(names.sort()).toEqual(
      Object.keys(props)
        .filter((name) => name !== "start")
        .sort(),
    );
  });

  it("gives each number its bounds and default, and each switch its default", () => {
    for (const [name, prop] of Object.entries(props)) {
      const input = control(name);
      if (prop.type === "number") {
        expect([name, input?.getAttribute("min"), input?.getAttribute("max")]).toEqual([
          name,
          String(prop.min),
          String(prop.max),
        ]);
        expect([name, input?.getAttribute("value")]).toEqual([name, String(prop.default)]);
      } else if (prop.values !== undefined && name !== "start") {
        const options = [...(input?.querySelectorAll("option") ?? [])].map((o) => o.textContent);
        if (input?.localName === "select") {
          expect([name, options]).toEqual([name, [...prop.values]]);
          expect(options[0]).toBe(prop.default);
        } else {
          // An on/off prop is a checkbox, checked when its default is on.
          expect([...prop.values].sort()).toEqual(["off", "on"]);
          expect([name, input?.hasAttribute("checked")]).toEqual([name, prop.default === "on"]);
        }
      } else if (prop.type === "boolean") {
        expect([name, input?.hasAttribute("checked")]).toEqual([name, prop.default === true]);
      }
    }
  });
});

describe("the scenes of the demo", () => {
  const scenes = [...page.querySelectorAll("[data-scene]")];
  const tags = { snow: page.querySelector("mw-snow"), rain: page.querySelector("mw-rain") };

  it("has one tag of each kind, which every scene drives", () => {
    expect(page.querySelectorAll("mw-snow")).toHaveLength(1);
    expect(page.querySelectorAll("mw-rain")).toHaveLength(1);
    expect(scenes.length).toBeGreaterThan(5);
  });

  it("only sets props the components declare, with values they accept", () => {
    const settings: [string, string, string | null][] = [];
    for (const scene of scenes) {
      for (const kind of kinds) {
        const text = scene.getAttribute(`data-${kind}`);
        if (text === null || text.trim() === "off") continue;
        for (const part of text.trim().split(/\s+/)) {
          const [name = "", value] = part.split("=");
          settings.push([kind, name, value ?? null]);
        }
      }
    }
    for (const kind of kinds) {
      for (const { name, value } of tags[kind]?.attributes ?? [])
        settings.push([kind, name, value]);
    }
    expect(settings.length).toBeGreaterThan(10);
    for (const [kind, name, value] of settings) {
      const prop = manifests[kind as "snow" | "rain"][name];
      expect([kind, name, prop === undefined ? "undeclared" : "declared"]).toEqual([
        kind,
        name,
        "declared",
      ]);
      if (prop?.values !== undefined) expect(prop.values).toContain(value);
      if (prop?.type === "number") {
        expect(Number(value)).toBeGreaterThanOrEqual(prop.min ?? -Infinity);
        expect(Number(value)).toBeLessThanOrEqual(prop.max ?? Infinity);
      }
      if (prop?.type === "boolean") expect(value === null || value === "").toBe(true);
    }
  });
});
