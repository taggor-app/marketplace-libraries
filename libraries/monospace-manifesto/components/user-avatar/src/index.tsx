/**
 * User avatar (`mm-user-avatar`): the picture of a person, or their initials, in a ruled square.
 *
 * - without a picture (or when it fails to load) the initials show in the heaviest cut; a picture
 *   shows in grays, so the page stays one ink;
 * - five sizes, an optional status glyph on the corner that reads by shape (● online, ◐ away,
 *   ■ busy, ○ offline) and blinks twice as it comes in, and an optional name and line beside the
 *   picture;
 * - the picture is named after the person; beside a visible name it is decoration.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { IMAGE_PROP } from "../../../shared/picture";
import { givenText } from "../../../shared/text";
import { baseStyles, MM_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";
import { sizeProp } from "../../../shared/sizes";

import { initialsOf } from "./initials";
import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

const STATUSES = ["none", "online", "away", "busy", "offline"] as const;

export default defineTaggorComponent({
  name: "mm-user-avatar",
  tag: "mm-user-avatar",
  title: "User avatar",
  description:
    "The picture of a person in grays, or their initials in the heaviest cut, in a ruled square, with an optional status glyph that reads by shape, a name and a line.",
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
      description: "A status glyph on the corner of the picture: online, away, busy or offline.",
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  parts: {
    picture: { description: "The ruled square with the picture or the initials." },
    name: { description: "The name." },
  },
  cssVars: { ...MM_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar, "inline-flex"),
    css`
      .root {
        --d: 44px;
        display: inline-flex;
        align-items: center;
        gap: max(1ch, calc(var(--d) * 0.27));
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
      /* A ruled square with the initials in the heaviest cut; a picture shows in grays. */
      .pic {
        position: relative;
        flex: none;
        display: grid;
        place-items: center;
        width: var(--d);
        height: var(--d);
        font-size: calc(var(--d) * 0.34);
        font-weight: 800;
        letter-spacing: -0.04em;
        color: var(--g-ink);
        border: var(--g-bw) solid var(--g-ink);
        border-radius: var(--g-r);
      }
      .pic img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        border-radius: var(--g-r3);
        filter: grayscale(1) contrast(1.08);
      }
      /* The status is a glyph on the corner, so it reads by shape: ● online, ◐ away, ■ busy, ○ offline. */
      .dot {
        position: absolute;
        inset-inline-end: calc(max(10px, var(--d) * 0.26) * -0.4);
        bottom: calc(max(10px, var(--d) * 0.26) * -0.4);
        display: grid;
        place-items: center;
        width: max(12px, calc(var(--d) * 0.3));
        height: max(12px, calc(var(--d) * 0.3));
        font-size: max(10px, calc(var(--d) * 0.24));
        line-height: 1;
        color: var(--g-ink);
        background-color: light-dark(#ffffff, #121212);
        border-radius: 50%;
        animation: blink 0.16s steps(1, end) 2;
      }
      .dot::before {
        content: "○" / "";
      }
      .dot.online::before {
        content: "●" / "";
      }
      .dot.away::before {
        content: "◐" / "";
      }
      .dot.busy::before {
        content: "■" / "";
      }
      .dot.offline::before {
        content: "○" / "";
      }
      @keyframes blink {
        50% {
          opacity: 0;
        }
      }
      .who {
        display: grid;
        min-width: 0;
        line-height: 1.35;
      }
      .name {
        font-size: 14.5px;
        font-weight: 800;
      }
      .line {
        font-size: 12.5px;
        color: var(--g-ink2);
      }
      .line::before {
        content: "~ " / "";
        color: var(--g-ink3);
      }
      .lg .name,
      .xl .name {
        font-size: 16.5px;
      }
      .xs .name {
        font-size: 12.5px;
      }
      .xs .line {
        font-size: 11.5px;
      }
    `,
  ],
  render: (props, context) => {
    const { t } = useTexts(context, props.texts, en);
    const { part } = context;
    const root = useRef<HTMLSpanElement>(null);
    // A picture that fails to load gives way to the initials.
    const [broken, setBroken] = useState<string | undefined>(undefined);

    const image = givenText(props.image);
    const name = givenText(props.person) ?? "";
    const shown = image !== undefined && broken !== image;
    const beside = props.showName && name !== "";
    const status = props.status === "none" ? undefined : t(props.status);
    const label = [name, status].filter((piece) => piece !== undefined && piece !== "").join(", ");

    return (
      <span class={rootClass(props.theme, "root", props.size !== "md" && props.size)} ref={root}>
        <span
          class="pic"
          part={part("picture")}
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
