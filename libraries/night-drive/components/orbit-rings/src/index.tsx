/**
 * Orbit rings (`nd-orbit-rings`): a center node with rings of small nodes that orbit it, for the
 * things a site connects.
 *
 * - nodes (a glyph from the library's set, plus a word) that pop in one after the other and then
 *   orbit slowly, neighbor rings in opposite directions, upright all the way; the orbit is pure
 *   CSS and runs only while the component is on screen (`useVisible`);
 * - hovering or focusing a node pauses the orbit, brings that node forward in the accent color,
 *   lights a spoke from the center and shows its label in the center node, so the label never
 *   leaves the component's box;
 * - every node is a real button with its label as accessible name (`select` on press), in
 *   reading order, with the visible focus ring;
 * - sizes that follow the component's own width (`cqw`), from 320 px up;
 * - under `prefers-reduced-motion`, or with `speed` 0, the nodes stand in place.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { Glyph, GLYPH_NAMES } from "../../../shared/glyphs";
import { textsProp, useTexts } from "../../../shared/wording";
import { useSeen, useVisible } from "../../../shared/motion";
import { givenText } from "../../../shared/text";
import { IMAGE_FIELDS, Picture, pictureStyles } from "../../../shared/picture";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { place, ringRadius, turnsBack, turnSeconds } from "./orbit";
import type { OrbitNode } from "./orbit";

/** The CSS variables that carry a ring's radius. */
const radiusVars = (ring: number, rings: number) => {
  const radius = ringRadius(ring, rings);
  return { "--rc": String(radius.cqw), "--rp": String(radius.px) };
};

export default defineTaggorComponent({
  name: "nd-orbit-rings",
  tag: "nd-orbit-rings",
  title: "Orbit rings",
  description:
    "A center node with rings of small icon nodes that orbit it slowly; a node under the pointer or focus comes forward and shows its label.",
  props: {
    center: prop.string({
      maxLength: 24,
      description: "The label of the center node.",
    }),
    nodes: prop.array({
      description:
        "The nodes around the center: a label, a built-in icon or an image (a logo), the ring (1 inner to 3 outer) and an id for the select event.",
      items: {
        type: "object",
        fields: {
          label: { type: "string", minLength: 1, maxLength: 30 },
          id: { type: "string", minLength: 1, maxLength: 40 },
          icon: { type: "enum", values: [...GLYPH_NAMES] },
          image: IMAGE_FIELDS.image,
          ring: { type: "number", min: 1, max: 3 },
        },
        required: ["label"],
      },
      minItems: 1,
      maxItems: 14,
    }),
    speed: prop.number({
      min: 0,
      max: 4,
      default: 1,
      description: "Pace of the orbit: 1 is the default, 2 twice as fast, 0 stands still.",
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  events: {
    select: {
      description: "The visitor pressed a node.",
      detail: {
        type: "object",
        fields: {
          id: { type: "string", maxLength: 40 },
          label: { type: "string", maxLength: 30 },
          index: { type: "number", min: 0, max: 13 },
        },
        required: ["id", "label", "index"],
      },
    },
  },
  parts: {
    center: { description: "The center node." },
    node: { description: "Each orbiting node." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    pictureStyles,
    css`
      .root {
        --rc: 0;
        --rp: 0;
        --a: 0deg;
        --t: 44s;
        position: relative;
        width: 100%;
        max-width: 440px;
        aspect-ratio: 1;
        margin-inline: auto;
        container-type: inline-size;
      }
      .halo {
        position: absolute;
        inset: 14%;
        border-radius: 50%;
        background-image: radial-gradient(closest-side, var(--g-a-soft), transparent);
        pointer-events: none;
        transition: opacity 1.2s linear;
      }
      .nd-wait .halo {
        opacity: 0;
      }
      .line {
        position: absolute;
        left: 50%;
        top: 50%;
        width: calc(var(--rc) * 2cqw + var(--rp) * 2px);
        aspect-ratio: 1;
        border: 1px solid var(--g-line);
        border-radius: 50%;
        transform: translate(-50%, -50%);
        pointer-events: none;
        transition:
          opacity 0.8s var(--g-out),
          transform 1.1s var(--g-spring);
        transition-delay: calc(var(--nd-i, 0) * 110ms + 120ms);
      }
      .nd-wait .line {
        opacity: 0;
        transform: translate(-50%, -50%) scale(0.55);
      }
      .pulse {
        position: absolute;
        left: 50%;
        top: 50%;
        width: max(26cqw, 92px);
        aspect-ratio: 1;
        border: 1px solid var(--g-a);
        border-radius: 50%;
        opacity: 0;
        transform: translate(-50%, -50%);
        pointer-events: none;
        animation: pulse 5s var(--g-out) infinite;
        animation-play-state: paused;
      }
      .pulse.two {
        animation-delay: 2.5s;
      }
      @keyframes pulse {
        from {
          opacity: 0.38;
          transform: translate(-50%, -50%) scale(1);
        }
        to {
          opacity: 0;
          transform: translate(-50%, -50%) scale(3.3);
        }
      }
      .center {
        position: absolute;
        left: 50%;
        top: 50%;
        z-index: 2;
        display: grid;
        place-items: center;
        width: max(26cqw, 92px);
        aspect-ratio: 1;
        margin: 0;
        padding: 6px;
        overflow: hidden;
        font-size: 14px;
        font-weight: 680;
        letter-spacing: -0.01em;
        line-height: 1.15;
        text-align: center;
        border-radius: 50%;
        color: var(--g-on-a);
        background-color: var(--g-a);
        box-shadow:
          var(--g-glare),
          inset 0 -10px 18px -10px color-mix(in oklab, #000000 22%, transparent),
          0 0 0 7px var(--g-a-soft),
          0 18px 34px -16px var(--g-a-glow);
        transform: translate(-50%, -50%);
        transition:
          opacity 0.5s var(--g-out),
          transform 0.9s var(--g-spring);
      }
      .nd-wait .center {
        opacity: 0;
        transform: translate(-50%, -50%) scale(0.4);
      }
      .name,
      .pick {
        grid-area: 1 / 1;
        max-width: 100%;
        overflow-wrap: anywhere;
        transition:
          opacity 0.25s linear,
          transform 0.5s var(--g-spring);
      }
      .pick {
        opacity: 0;
        transform: translateY(70%);
      }
      .center.picked .name {
        opacity: 0;
        transform: translateY(-70%);
      }
      .center.picked .pick {
        opacity: 1;
        transform: translateY(0);
      }
      .nodes {
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .arm {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 0;
        height: 0;
        transform: rotate(var(--a));
        animation: arm var(--t) linear infinite;
        animation-play-state: paused;
      }
      .arm.act {
        z-index: 1;
      }
      .node {
        position: absolute;
        left: calc(var(--rc) * 1cqw + var(--rp) * 1px);
        top: 0;
        width: 40px;
        height: 40px;
        margin: -20px;
        padding: 0;
        font: inherit;
        color: inherit;
        background-color: transparent;
        border: 0;
        border-radius: 50%;
        cursor: pointer;
        transform: rotate(calc(var(--a) * -1));
        animation: node var(--t) linear infinite;
        animation-play-state: paused;
      }
      .arm.back,
      .arm.back .node {
        animation-direction: reverse;
      }
      .arm.still,
      .arm.still .node {
        animation: none;
      }
      @keyframes arm {
        from {
          transform: rotate(var(--a));
        }
        to {
          transform: rotate(calc(var(--a) + 360deg));
        }
      }
      @keyframes node {
        from {
          transform: rotate(calc(var(--a) * -1));
        }
        to {
          transform: rotate(calc(var(--a) * -1 - 360deg));
        }
      }
      .root.on .arm,
      .root.on .node,
      .root.on .pulse {
        animation-play-state: running;
      }
      .root.hold .arm,
      .root.hold .node {
        animation-play-state: paused;
      }
      .pop {
        display: block;
        width: 100%;
        height: 100%;
        transition:
          opacity 0.4s var(--g-out),
          transform 0.8s var(--g-spring);
        transition-delay: calc(var(--nd-i, 0) * 90ms + 380ms);
      }
      .nd-wait .pop {
        opacity: 0;
        transform: scale(0);
      }
      .face {
        display: grid;
        place-items: center;
        width: 100%;
        height: 100%;
        border-radius: 50%;
        color: var(--g-ink);
        background-color: var(--g-raise);
        box-shadow:
          inset 0 0 0 1px var(--g-line),
          var(--g-shadow);
        transition:
          transform 0.5s var(--g-spring),
          color 0.2s linear,
          background-color 0.2s linear,
          box-shadow 0.3s var(--g-out);
      }
      .face .nd-pic {
        width: 20px;
        height: 20px;
        object-fit: contain;
      }
      .face svg {
        width: 18px;
        height: 18px;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.6;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .arm.act .face {
        transform: scale(1.2);
        color: var(--g-on-a);
        background-color: var(--g-a);
        box-shadow:
          0 0 0 5px var(--g-a-soft),
          0 10px 20px -8px var(--g-a-glow);
      }
      .root.hold .arm:not(.act) .face {
        color: var(--g-ink2);
      }
      .node:active .face {
        transform: scale(1.08);
      }
      /* The face is scaled above the button, so the ring is drawn on the face to stay visible. */
      .node:focus-visible {
        outline: none;
      }
      .node:focus-visible .face {
        outline: 2px solid var(--g-a-text);
        outline-offset: 3px;
      }
      .spoke {
        position: absolute;
        left: 0;
        top: -1px;
        width: calc(var(--rc) * 1cqw + var(--rp) * 1px);
        height: 2px;
        background-image: linear-gradient(90deg, transparent, var(--g-a));
        opacity: 0;
        transform: scaleX(0);
        transform-origin: 0 50%;
        transition:
          opacity 0.25s linear,
          transform 0.5s var(--g-out);
        pointer-events: none;
      }
      .arm.act .spoke {
        opacity: 1;
        transform: scaleX(1);
      }
      @container (max-width: 360px) {
        .center {
          font-size: 12px;
        }
        .node {
          width: 36px;
          height: 36px;
          margin: -18px;
        }
        .face svg {
          width: 16px;
          height: 16px;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const visible = useVisible(root);
    const [hover, setHover] = useState<number | null>(null);
    const [focus, setFocus] = useState<number | null>(null);
    /** The last node shown in the center: kept while its label fades out. */
    const [shown, setShown] = useState(0);

    const given: readonly OrbitNode[] = props.nodes ?? [];
    const { rings, nodes } = place(given);
    const center = givenText(props.center);
    const picked = hover ?? focus;
    const active = picked !== null && picked < nodes.length ? picked : null;
    const pick = (at: number) => {
      setShown(at);
      return at;
    };

    return (
      <div
        class={rootClass(props.theme, seen, "root", visible && "on", active !== null && "hold")}
        ref={root}
        role="group"
        aria-label={center === undefined ? undefined : t("group", { center })}
        onClick={(event) => {
          // A tap outside the nodes lets go of a node a touch screen left picked.
          if ((event.target as Element).closest("button") === null) setFocus(null);
        }}
      >
        <span class="halo" aria-hidden="true" />
        {Array.from({ length: rings }, (_, at) => (
          <span
            class="line"
            key={at}
            aria-hidden="true"
            style={{ ...radiusVars(at + 1, rings), "--nd-i": String(at) }}
          />
        ))}
        <span class="pulse" aria-hidden="true" />
        <span class="pulse two" aria-hidden="true" />
        <p class={cx("center", active !== null && "picked")} part={part("center")}>
          <span class="name">{center}</span>
          <span class="pick" aria-hidden="true">
            {nodes[active ?? shown]?.label ?? ""}
          </span>
        </p>
        <ul class="nodes">
          {nodes.map((node, at) => {
            const seconds = turnSeconds(node.ring, props.speed);
            return (
              <li
                class={cx(
                  "arm",
                  turnsBack(node.ring) && "back",
                  seconds === 0 && "still",
                  at === active && "act",
                )}
                key={`${String(at)}-${node.label}`}
                style={{
                  ...radiusVars(node.ring, rings),
                  "--a": `${String(node.angle)}deg`,
                  "--t": `${String(seconds)}s`,
                  "--nd-i": String(at),
                }}
              >
                <span class="spoke" aria-hidden="true" />
                <button
                  type="button"
                  class="node"
                  part={part("node")}
                  aria-label={node.label}
                  onPointerEnter={() => {
                    setHover(pick(at));
                  }}
                  onPointerLeave={(event) => {
                    setHover(null);
                    // A mouse that leaves lets the orbit go on, even if its click left focus here.
                    if (event.pointerType === "mouse") setFocus(null);
                  }}
                  onFocus={() => {
                    setFocus(pick(at));
                  }}
                  onBlur={() => {
                    setFocus(null);
                  }}
                  onClick={() => {
                    setFocus(pick(at));
                    emit("select", { id: node.id, label: node.label, index: at });
                  }}
                >
                  <span class="pop">
                    <span class="face">
                      {node.image === undefined ? (
                        <Glyph name={node.icon} />
                      ) : (
                        <Picture src={node.image} />
                      )}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  },
});
