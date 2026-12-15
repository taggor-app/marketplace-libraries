/**
 * User avatar (`cb-user-avatar`): the picture of a person, or their initials, as a player tile.
 *
 * - a rounded square with a thick outline on a hard edge, that tilts on hover;
 * - without a picture (or when it fails to load) the initials show on a bright color that comes
 *   from the name, so the same person always gets the same color;
 * - five sizes, an optional status dot (online, away, busy, offline) that pops in, and an optional
 *   name and line beside the picture;
 * - the picture is named after the person; beside a visible name it is decoration.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { IMAGE_PROP } from "../../../shared/picture";
import { givenText } from "../../../shared/text";
import { baseStyles, CB_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";
import { sizeProp } from "../../../shared/sizes";

import { hueOf, initialsOf } from "./initials";
import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

const STATUSES = ["none", "online", "away", "busy", "offline"] as const;

export default defineTaggorComponent({
  name: "cb-user-avatar",
  tag: "cb-user-avatar",
  title: "User avatar",
  description:
    "The picture of a person as a player tile, or their initials on a bright color that comes from the name, on a hard edge, with an optional status dot, name and line.",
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
    picture: { description: "The picture tile." },
    name: { description: "The name." },
  },
  cssVars: { ...CB_CSS_VARS },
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
        margin-bottom: calc(var(--d) * 0.08);
        font-family: var(--g-round);
        font-size: calc(var(--d) * 0.38);
        font-weight: 900;
        color: #1d1641;
        border: max(2px, calc(var(--d) * 0.05)) solid var(--g-edge);
        border-radius: calc(var(--d) * 0.32);
        background-color: oklch(0.84 0.15 var(--hue));
        box-shadow: 0 calc(var(--d) * 0.08) 0 var(--g-edge);
        transition: transform 0.5s var(--g-pop);
      }
      .pic:hover {
        transform: translateY(-2px) rotate(-4deg);
      }
      .pic img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        border-radius: inherit;
      }
      .dot {
        position: absolute;
        inset-inline-end: calc(var(--d) * -0.1);
        bottom: calc(var(--d) * -0.1);
        width: max(10px, calc(var(--d) * 0.28));
        height: max(10px, calc(var(--d) * 0.28));
        border: max(2px, calc(var(--d) * 0.05)) solid var(--g-edge);
        border-radius: 50%;
        background-color: #a7a3c2;
        animation: ping 0.6s 0.4s var(--g-pop) backwards;
      }
      .dot.online {
        background-color: #3be37a;
      }
      .dot.away {
        background-color: var(--g-gold);
      }
      .dot.busy {
        background-color: #ff4d6d;
      }
      @keyframes ping {
        from {
          transform: scale(0);
        }
      }
      @media (forced-colors: active) {
        .pic,
        .dot {
          forced-color-adjust: none;
        }
      }
      .who {
        display: grid;
        min-width: 0;
        line-height: 1.3;
      }
      .name {
        font-family: var(--g-round);
        font-size: 15px;
        font-weight: 800;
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
