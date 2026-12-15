/** The live demo states what the component does: its numbers and its props come from the source. */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import cat from "../components/cat/src/index";
import { CLIMBS, LIKES, TEMPERS } from "../shared/cat/mind";

const demo = readFileSync(join(import.meta.dirname, "..", "demo.html"), "utf8");

/** The activities a cat picks from, in the groups the demo shows. */
const GROUPS = {
  napping: ["loaf", "sleep"],
  lounging: ["sit", "groom"],
  strolling: ["stroll"],
  watching: ["watch", "beg"],
  playing: ["play", "zoom"],
} as const;

/** The part of the demo between one temper's card and the next. */
const cardOf = (temper: string) => {
  const start = demo.indexOf(`data-temper="${temper}"`);
  const end = demo.indexOf("</button>", start);
  expect(start, temper).toBeGreaterThan(-1);
  return demo.slice(start, end);
};

describe("the demo's tempers", () => {
  it.each(TEMPERS.map((temper) => [temper]))(
    "shows %s's choices as the share its likes give them",
    (temper) => {
      const likes = LIKES[temper];
      const total = Object.values(likes).reduce((sum, like) => sum + like, 0);
      const card = cardOf(temper);
      for (const [group, activities] of Object.entries(GROUPS)) {
        const share = Math.round(
          (100 * activities.reduce((sum, activity) => sum + likes[activity], 0)) / total,
        );
        expect(card, `${temper} ${group}`).toContain(
          `data-share="${group}" data-value="${String(share)}"`,
        );
      }
      expect(card).toContain(`data-climb="${String(Math.round(CLIMBS[temper] * 100))}"`);
    },
  );

  it("groups every activity a cat can pick, once", () => {
    const grouped = Object.values(GROUPS).flat().sort();
    expect(grouped).toEqual(Object.keys(LIKES.curious).sort());
  });
});

describe("the demo's reference", () => {
  it("lists every prop, with every value an enum takes and its default", () => {
    const props = cat.manifest.props as Record<
      string,
      { values?: readonly string[]; default?: unknown }
    >;
    for (const [name, declaration] of Object.entries(props)) {
      const start = demo.indexOf(`data-prop="${name}"`);
      expect(start, name).toBeGreaterThan(-1);
      const row = demo.slice(start, demo.indexOf("</tr>", start));
      for (const value of declaration.values ?? []) expect(row, name).toContain(`>${value}</code`);
      if (typeof declaration.default === "string") {
        expect(row, name).toContain(`<code class="is-default">${declaration.default}</code`);
      }
    }
  });
});
