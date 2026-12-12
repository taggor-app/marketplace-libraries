/**
 * User avatar (`nd-user-avatar`): the round picture of a person, or their initials.
 *
 * - without a picture (or when it fails to load) the initials show on a tint that comes from the
 *   name, so the same person always gets the same color;
 * - four sizes, an optional status dot (online, away, busy, offline) that pulses once as it comes
 *   in, and an optional name and line beside the picture;
 * - the picture is named after the person; beside a visible name it is decoration.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { useSeen } from "../../../shared/motion";
import { IMAGE_PROP } from "../../../shared/picture";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";
import { sizeProp } from "../../../shared/sizes";

import { hueOf, initialsOf } from "./initials";
import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

const STATUSES = ["none", "online", "away", "busy", "offline"] as const;

export default defineTaggorComponent({
  name: "nd-user-avatar",
  tag: "nd-user-avatar",
  title: "User avatar",
  description:
    "The round picture of a person, or their initials on a tint that comes from the name, with an optional status dot, name and line.",
  props: {
    person: prop.string({
      maxLength: 80,
      description: "The person's name: names the picture and gives the initials.",
    }),
    image: IMAGE_PROP,
    line: prop.string({ maxLength: 80, description: "A line under the name, like a role." }),
    showName: prop.boolean({ description: "Shows the name (and the line) beside the picture." }),
    size: sizeProp([24, 32, 44, 60, 88], "wide (the picture)"),
    status: prop.enum({
      values: [...STATUSES],
      default: "none",
      description: "A dot on the picture: online, away, busy or offline.",
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  parts: {
    picture: { description: "The round picture." },
    name: { description: "The name." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-flex"),
    css`
      .root {
        --d: 44px;
        display: inline-flex;
        align-items: center;
        gap: calc(var(--d) * 0.27);
      }
      .root.xs {
        --d: 24px;
      }
      .root.sm {
        --d: 32px;
      }
      .root.lg {
        --d: 60px;
      }
      .root.xl {
        --d: 88px;
      }
      .pic {
        position: relative;
        flex: none;
        display: grid;
        place-items: center;
        width: var(--d);
        height: var(--d);
        font-size: calc(var(--d) * 0.38);
        font-weight: 700;
        letter-spacing: 0.01em;
        color: light-dark(oklch(0.36 0.09 var(--hue)), oklch(0.9 0.07 var(--hue)));
        border-radius: 50%;
        background-color: light-dark(oklch(0.92 0.05 var(--hue)), oklch(0.38 0.07 var(--hue)));
        box-shadow: inset 0 0 0 1px var(--g-line);
        transition:
          opacity 0.5s var(--g-out),
          transform 0.7s var(--g-spring);
      }
      .nd-wait .pic {
        opacity: 0;
        transform: scale(0.6);
      }
      .pic img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        border-radius: 50%;
      }
      .dot {
        position: absolute;
        inset-inline-end: 0;
        bottom: 0;
        width: max(10px, calc(var(--d) * 0.26));
        height: max(10px, calc(var(--d) * 0.26));
        border-radius: 50%;
        background-color: var(--g-ink3);
        box-shadow: 0 0 0 2px light-dark(#ffffff, #1b1915);
        animation: ping 0.9s 0.5s var(--g-out) backwards;
      }
      .dot.online {
        background-color: var(--g-good);
      }
      .dot.away {
        background-color: var(--g-warn);
      }
      .dot.busy {
        background-color: var(--g-bad);
      }
      @keyframes ping {
        from {
          transform: scale(0);
        }
        60% {
          transform: scale(1.35);
        }
      }
      .who {
        display: grid;
        min-width: 0;
        line-height: 1.3;
      }
      .name {
        font-size: 15px;
        font-weight: 650;
      }
      .line {
        font-size: 13px;
        color: var(--g-ink2);
      }
      .lg .name,
      .xl .name {
        font-size: 17px;
      }
      .xs .name {
        font-size: 13px;
      }
      .xs .line {
        font-size: 12px;
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part } = context;
    const root = useRef<HTMLSpanElement>(null);
    const seen = useSeen(root);
    // A picture that fails to load gives way to the initials.
    const [broken, setBroken] = useState<string | undefined>(undefined);

    const image = givenText(props.image);
    const name = givenText(props.person) ?? "";
    const shown = image !== undefined && broken !== image;
    const beside = props.showName && name !== "";
    const status = props.status === "none" ? undefined : t(props.status);
    const label = [name, status].filter((piece) => piece !== undefined && piece !== "").join(", ");

    return (
      <span
        class={rootClass(props.theme, seen, "root", props.size !== "md" && props.size)}
        ref={root}
      >
        <span
          class="pic"
          part={part("picture")}
          style={{ "--hue": String(hueOf(name)) }}
          role="img"
          // Beside a visible name the picture only repeats it: the status alone is said.
          aria-label={beside ? status : label === "" ? undefined : label}
          aria-hidden={beside && status === undefined ? "true" : undefined}
        >
          {shown ? (
            <img
              src={image}
              alt=""
              loading="lazy"
              onError={() => {
                setBroken(image);
              }}
            />
          ) : (
            <span aria-hidden="true">{initialsOf(name)}</span>
          )}
          {props.status === "none" ? null : <span class={cx("dot", props.status)} />}
        </span>
        {beside ? (
          <span class="who">
            <span class="name" part={part("name")}>
              {name}
            </span>
            {givenText(props.line) === undefined ? null : <span class="line">{props.line}</span>}
          </span>
        ) : null}
      </span>
    );
  },
});
