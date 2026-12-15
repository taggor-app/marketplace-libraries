import { readFileSync } from "node:fs";

import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import { NAMES, load, pathOf } from "./components";

const names = NAMES;

/**
 * The list a component is made of, and nothing else: without it there is nothing left to draw
 * (a breadcrumb without its links, a checklist without its lines).
 */
const ONLY_A_LIST: Readonly<Record<string, string>> = {
  "breadcrumb-trail": "items",
  "check-list": "items",
  "feature-grid": "items",
  "plan-slider": "tiers",
  sparkline: "points",
  "step-timeline": "steps",
};

afterEach(cleanup);

describe("a prop the page leaves out", () => {
  it.each(names)("hides only its own part of nd-%s, never the whole component", async (name) => {
    const module = (await load(name)) as {
      default: Parameters<typeof mountComponent>[0];
    };
    const preview = JSON.parse(readFileSync(pathOf(name, "preview.json"), "utf8")) as {
      props?: Record<string, unknown>;
    };
    const props = preview.props ?? {};
    const emptied: string[] = [];
    for (const key of Object.keys(props)) {
      if (ONLY_A_LIST[name] === key) continue;
      const { [key]: _left, ...rest } = props;
      const view = await mountComponent(module.default, { props: rest as never });
      const drawn = view.shadowRoot.querySelectorAll("*:not(style)").length;
      // Only the root left is the component gone.
      if (drawn <= 1 || view.failures.length > 0) emptied.push(key);
      await cleanup();
    }
    expect(emptied).toEqual([]);
  });
});
