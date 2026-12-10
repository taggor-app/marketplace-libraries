/**
 * Choice group (`nd-choice-group`): a list of choices as tiles, one of them (a radio group) or
 * any number (checkboxes).
 *
 * - a tile whose accent tint spreads from the point where it was pressed, and shrinks back to it;
 * - a check that strokes itself in (multiple) and a radio dot that lands with the spring (single);
 * - the WAI-ARIA patterns: `radiogroup` with one tab stop and arrow keys, or a `group` of
 *   checkboxes each reached by Tab and flipped by Space;
 * - tiles that come in one after the other on first sight, the chosen ones tinting once in view;
 * - a form field: inside a `<form>` it submits the chosen ids, separated by commas, under the
 *   element's `name`.
 *
 * One component on purpose: the radios belong to their radio group, and that tie does not cross
 * a shadow root.
 */
import { defineTaggorComponent, prop, useFormField } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { rovingIndex } from "../../../shared/keys";
import { useSeen } from "../../../shared/motion";
import { useOwnedState } from "../../../shared/state";
import { givenText } from "../../../shared/text";
import { DISABLED_PROP } from "../../../shared/fields";
import { directedKey } from "../../../shared/direction";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { cleanSelected, MODES, press } from "./choices";
import type { Choice } from "./choices";

export default defineTaggorComponent({
  name: "nd-choice-group",
  tag: "nd-choice-group",
  title: "Choice group",
  description:
    "Choices as tiles, one or many: the tint spreads from the press, the check strokes itself in and the radio dot springs.",
  props: {
    options: prop.array({
      description: "The choices; each has an id, a label and an optional hint.",
      items: {
        type: "object",
        fields: {
          id: { type: "string", minLength: 1, maxLength: 40 },
          label: { type: "string", minLength: 1, maxLength: 60 },
          hint: { type: "string", maxLength: 100 },
        },
        required: ["id", "label"],
      },
      minItems: 1,
      maxItems: 8,
    }),
    mode: prop.enum({
      values: [...MODES],
      default: "single",
      description: "One choice (radio group) or any number (checkboxes).",
    }),
    selected: prop.array({
      description: "The ids chosen at the start.",
      items: { type: "string", minLength: 1, maxLength: 40 },
      maxItems: 8,
    }),
    label: prop.string({ maxLength: 60, description: "The group's title." }),
    hideLabel: prop.boolean({
      description:
        "Keeps the title for screen readers only, when a heading next to the group says it.",
    }),
    disabled: DISABLED_PROP,
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor changed the choice.",
      detail: {
        type: "object",
        fields: {
          selected: { type: "array", items: { type: "string", maxLength: 40 }, maxItems: 8 },
        },
        required: ["selected"],
      },
      composed: false,
    },
  },
  parts: {
    label: { description: "The group's title." },
    tile: { description: "Each choice." },
  },
  cssVars: { ...ND_CSS_VARS },
  formAssociated: true,
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        display: grid;
        gap: 10px;
        container-type: inline-size;
      }
      .label {
        margin: 0 0 0 4px;
        font-size: 14px;
        font-weight: 650;
        letter-spacing: -0.005em;
        transition: opacity 0.5s var(--g-out);
      }
      .nd-wait .label {
        opacity: 0;
      }
      .list {
        display: grid;
        gap: 8px;
      }
      .tile {
        --x: 26px;
        --y: 50%;
        position: relative;
        display: flex;
        align-items: center;
        gap: 14px;
        width: 100%;
        min-height: 56px;
        padding: 11px 16px;
        overflow: hidden;
        font: inherit;
        color: inherit;
        text-align: start;
        background-color: var(--g-fill);
        border: 0;
        border-radius: var(--g-r2);
        box-shadow: inset 0 0 0 1px var(--g-line);
        cursor: pointer;
        transition:
          transform 0.4s var(--g-spring),
          box-shadow 0.3s var(--g-out),
          background-color 0.2s linear;
      }
      .tile:hover {
        background-color: var(--g-fill2);
      }
      .tile:active {
        transform: scale(0.985);
        transition-duration: 0.12s;
      }
      .tile.on,
      .tile.on:hover {
        background-color: transparent;
        box-shadow: inset 0 0 0 1.5px color-mix(in oklab, var(--g-a) 62%, transparent);
      }
      /* The tint is whole from the start and hidden by a circle of radius 0 at the press point: being chosen opens the circle, so the color spreads from the visitor's finger. */
      .tint {
        position: absolute;
        inset: 0;
        background-color: var(--g-a-soft);
        clip-path: circle(0% at var(--x) var(--y));
        transition: clip-path 0.4s var(--g-out);
        pointer-events: none;
      }
      .tile.on .tint {
        clip-path: circle(150% at var(--x) var(--y));
        transition: clip-path 0.75s var(--g-out);
      }
      .mark {
        position: relative;
        flex: none;
        display: grid;
        place-items: center;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        box-shadow: inset 0 0 0 1.5px var(--g-ink3);
        transition:
          box-shadow 0.25s var(--g-out),
          background-color 0.25s var(--g-out),
          transform 0.5s var(--g-spring);
      }
      .mark.box {
        border-radius: 6.5px;
      }
      .tile:hover .mark {
        box-shadow: inset 0 0 0 1.5px var(--g-ink2);
      }
      .tile.on .mark,
      .tile.on:hover .mark {
        background-color: var(--g-a);
        box-shadow:
          var(--g-glare),
          0 4px 10px -4px var(--g-a-glow);
      }
      .dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background-color: var(--g-on-a);
        transform: scale(0);
        transition: transform 0.2s var(--g-out);
      }
      .tile.on .dot {
        transform: scale(1);
        transition: transform 0.6s 0.08s var(--g-spring);
      }
      .mark svg {
        width: 14px;
        height: 14px;
        fill: none;
        stroke: var(--g-on-a);
        stroke-width: 2.2;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .check {
        stroke-dasharray: 12;
        stroke-dashoffset: 12;
        transition: stroke-dashoffset 0.15s linear;
      }
      .tile.on .check {
        stroke-dashoffset: 0;
        transition: stroke-dashoffset 0.4s 0.1s var(--g-out);
      }
      .text {
        position: relative;
        display: grid;
        gap: 1px;
        min-width: 0;
      }
      .name {
        font-size: 15px;
        font-weight: 600;
        letter-spacing: -0.005em;
        line-height: 1.35;
      }
      .hint {
        font-size: 13px;
        line-height: 1.4;
        color: var(--g-ink2);
      }
      @container (max-width: 300px) {
        .tile {
          gap: 11px;
          padding: 10px 13px;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const { mode } = props;

    const options: readonly Choice[] = props.options ?? [];
    const ids = options.map((option) => option.id);
    // A key of the page's choice: the same ids give the same key, whatever the array.
    const given = cleanSelected(
      props.selected ?? (props.options ? [] : ["express"]),
      ids,
      mode,
    ).join("\n");
    const [origins, setOrigins] = useState<Readonly<Record<string, string>>>({});
    // The page owns the starting choice: a new `selected`, mode or list of options resets it.
    const [chosen, setChosen] = useOwnedState<readonly string[]>(
      given === "" ? [] : given.split("\n"),
      given,
    );
    const field = useFormField({ value: chosen.length === 0 ? null : chosen.join(",") });
    const disabled = props.disabled || field.disabled;

    const choose = (id: string) => {
      if (disabled) return;
      const next = cleanSelected(press(chosen, id, mode), ids, mode);
      if (next.join("\n") === chosen.join("\n")) return;
      setChosen(next);
      emit("change", { selected: next });
    };
    // A radio group has one tab stop: the chosen tile, or the first when none is chosen.
    const stop = ids.find((id) => chosen.includes(id)) ?? ids[0];

    return (
      <div
        class={rootClass(props.theme, seen, "root", disabled && "nd-off")}
        ref={root}
        role={mode === "single" ? "radiogroup" : "group"}
        aria-labelledby="label"
        aria-disabled={disabled ? "true" : undefined}
        onKeyDown={(event) => {
          if (mode !== "single") return;
          const tiles = Array.from(
            (event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>("[role=radio]"),
          );
          const next = rovingIndex(
            directedKey(event),
            tiles.indexOf(event.target as HTMLElement),
            ids.length,
          );
          const id = next === undefined ? undefined : ids[next];
          if (next === undefined || id === undefined) return;
          event.preventDefault();
          choose(id);
          tiles[next]?.focus();
        }}
      >
        <p class={cx("label", props.hideLabel && "nd-sr")} part={part("label")} id="label">
          {givenText(props.label)}
        </p>
        <div class="list">
          {options.map((option, at) => {
            const on = chosen.includes(option.id);
            const origin = origins[option.id];
            return (
              <div class="nd-rise" key={option.id} style={{ "--nd-i": String(at) }}>
                <button
                  type="button"
                  // Before first sight no tile is tinted, so the chosen ones tint in view.
                  class={cx("tile", on && seen && "on")}
                  part={part("tile")}
                  role={mode === "single" ? "radio" : "checkbox"}
                  aria-checked={on ? "true" : "false"}
                  tabIndex={mode === "multiple" || option.id === stop ? 0 : -1}
                  style={origin === undefined ? undefined : { "--x": origin, "--y": "50%" }}
                  onPointerDown={(event) => {
                    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
                    const x = `${String(Math.round(event.clientX - box.left))}px`;
                    setOrigins((current) => ({ ...current, [option.id]: x }));
                  }}
                  onClick={() => {
                    choose(option.id);
                  }}
                >
                  <span class="tint" aria-hidden="true" />
                  {mode === "single" ? (
                    <span class="mark" aria-hidden="true">
                      <span class="dot" />
                    </span>
                  ) : (
                    <span class="mark box" aria-hidden="true">
                      <svg viewBox="0 0 14 14">
                        <path class="check" d="M2.8 7.4l2.7 2.7 5.6-6" pathLength={12} />
                      </svg>
                    </span>
                  )}
                  <span class="text">
                    <span class="name">{option.label}</span>
                    {option.hint === undefined || option.hint === "" ? null : (
                      <span class="hint">{option.hint}</span>
                    )}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  },
});
