/**
 * Card slider (`nd-card-slider`): a horizontal slider of cards with pictures drawn in SVG in code.
 *
 * - a depth effect: the card at the center is full size and its neighbors step back (smaller,
 *   dimmer, pulled toward it), continuously while the track is dragged, and the picture inside
 *   each card drifts the other way;
 * - drag or swipe with Pointer Events (`touch-action: pan-y`, so the page still scrolls), a snap
 *   with a spring on release, arrow buttons, a press on a side card, and a progress bar that
 *   follows the position;
 * - the WAI-ARIA carousel pattern: `aria-roledescription`, each card named "2 of 5", the side
 *   cards hidden from assistive technology, buttons that say they are disabled at the ends yet
 *   keep the focus, arrow keys, Home and End, and a polite status;
 * - cards by props, each with a hue that colors its picture;
 * - the page can move it too, with the `next()`, `previous()` and `go({ index })` methods;
 * - built from other Night Drive components: the arrows are `nd-icon-button`s.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef, useState } from "preact/hooks";

import { EXPORT_PARTS } from "../../../shared/parts";
import { css, cx } from "../../../shared/css";
import { on } from "../../../shared/events";
import { steppedIndex } from "../../../shared/keys";
import { textsProp, useTexts } from "../../../shared/wording";
import { clampIndex } from "../../../shared/numbers";
import { useSeen } from "../../../shared/motion";
import { surfaceStyles } from "../../../shared/surfaces";
import { givenText } from "../../../shared/text";
import { IMAGE_FIELDS, LINK_FIELD, Picture, pictureStyles } from "../../../shared/picture";
import { directedKey, isRtl } from "../../../shared/direction";
import { Heading, levelProp } from "../../../shared/heading";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { Art, artKind } from "./art";
import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { depthOf, dragPosition, snapIndex } from "./slider";

/** The distance in px a pointer must move before a press counts as a drag. */
const DRAG_PX = 6;

export default defineTaggorComponent({
  name: "nd-card-slider",
  tag: "nd-card-slider",
  title: "Card slider",
  description:
    "A horizontal slider of cards with SVG pictures: drag, swipe or use the arrows; the cards scale and shift with their distance from the center.",
  props: {
    cards: prop.array({
      description:
        "The cards, in the site's language. Each takes an image (with alt) or keeps a built-in drawing, colored by hue (0 to 360); link makes its title a link.",
      items: {
        type: "object",
        fields: {
          id: { type: "string", minLength: 1, maxLength: 40 },
          title: { type: "string", minLength: 1, maxLength: 60 },
          text: { type: "string", maxLength: 140 },
          hue: { type: "number", min: 0, max: 360 },
          ...IMAGE_FIELDS,
          link: LINK_FIELD,
        },
        required: ["id", "title"],
      },
      minItems: 1,
      maxItems: 12,
    }),
    start: prop.number({
      min: 1,
      max: 12,
      integer: true,
      default: 1,
      description: "The card at the center when the slider first shows, from 1.",
    }),
    label: prop.string({
      maxLength: 80,
      description: "What the slider holds, read by screen readers only (it shows nowhere).",
    }),
    level: levelProp(3),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  methods: {
    next: { description: "Brings the next card to the center." },
    previous: { description: "Brings the previous card to the center." },
    go: {
      description: "Brings a card to the center: its index, from 0, as the change event gives it.",
      args: { index: { type: "number", integer: true, min: 0, max: 11 } },
      required: ["index"],
    },
  },
  events: {
    change: {
      description: "Another card came to the center, by the visitor or by a method.",
      detail: {
        type: "object",
        fields: {
          selected: { type: "string", maxLength: 40 },
          index: { type: "number", integer: true, min: 0 },
        },
        required: ["selected", "index"],
      },
    },
  },
  parts: {
    viewport: { description: "The window the cards slide in." },
    card: { description: "Each card." },
    image: { description: "The picture of each card." },
    button: { description: "The previous and next buttons." },
    progress: { description: "The progress bar." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    pictureStyles,
    surfaceStyles,
    css`
      .root {
        --w: min(264px, 72cqw);
        --gap: 14px;
        --p: 0;
        --n: 1;
        --side: 0;
        --away: 0;
        --h: 30;
        display: grid;
        gap: 14px;
        width: 100%;
        max-width: 760px;
        margin-inline: auto;
        container-type: inline-size;
      }
      .view {
        padding-block: 10px;
        overflow: hidden;
        touch-action: pan-y;
        cursor: grab;
        user-select: none;
        -webkit-mask-image: linear-gradient(
          90deg,
          transparent,
          #000000 9%,
          #000000 91%,
          transparent
        );
        mask-image: linear-gradient(90deg, transparent, #000000 9%, #000000 91%, transparent);
      }
      .root.drag .view {
        cursor: grabbing;
      }
      .track {
        display: flex;
        gap: var(--gap);
        padding: 0 calc(50% - var(--w) / 2);
        transform: translateX(calc(var(--p) * -1 * var(--nd-dir) * (var(--w) + var(--gap))));
        transition:
          transform 0.75s var(--g-spring),
          opacity 0.6s var(--g-out);
      }
      .nd-wait .track {
        opacity: 0;
        transform: translateX(
          calc((var(--p) * -1 * (var(--w) + var(--gap)) + 90px) * var(--nd-dir))
        );
      }
      .card {
        flex: none;
        display: grid;
        align-content: start;
        gap: 12px;
        width: var(--w);
        padding: 10px 10px 16px;
        border-radius: var(--g-r);
        background-color: var(--g-fill);
        box-shadow: inset 0 0 0 1px var(--g-line);
        transform: translateX(calc(var(--side) * var(--nd-dir) * -20px))
          scale(calc(1 - var(--away) * 0.1));
        opacity: calc(1 - var(--away) * 0.32);
        transition:
          transform 0.75s var(--g-spring),
          opacity 0.4s linear,
          background-color 0.3s linear;
      }
      .root.drag .track,
      .root.drag .card,
      .root.drag .drift,
      .root.drag .thumb {
        transition: none;
      }
      .card.side {
        cursor: pointer;
      }
      .card.side:hover {
        background-color: var(--g-fill2);
      }
      .img {
        aspect-ratio: 4 / 3;
        overflow: hidden;
        border-radius: var(--g-r2);
      }
      .img svg {
        display: block;
        width: 100%;
        height: 100%;
      }
      /* The picture's colors come from one hue; \`--h\` is set on the card from the \`hue\` field. */
      .c0 {
        fill: light-dark(oklch(0.95 0.035 var(--h)), oklch(0.3 0.05 var(--h)));
      }
      .c1 {
        fill: light-dark(oklch(0.74 0.15 var(--h)), oklch(0.66 0.16 var(--h)));
      }
      .c2 {
        fill: light-dark(
          oklch(0.58 0.19 calc(var(--h) + 28)),
          oklch(0.78 0.15 calc(var(--h) + 28))
        );
      }
      .c3 {
        fill: light-dark(oklch(0.88 0.08 calc(var(--h) - 24)), oklch(0.42 0.1 calc(var(--h) - 24)));
      }
      .drift {
        transform: translateX(calc(var(--side) * var(--nd-dir) * 14px));
        transition: transform 0.9s var(--g-spring);
      }
      .copy {
        display: grid;
        gap: 3px;
        padding: 0 8px;
      }
      .text {
        margin: 0;
        font-size: 13.5px;
        line-height: 1.45;
        color: var(--g-ink2);
      }
      .bar {
        display: grid;
        grid-template-columns: auto 1fr auto auto;
        align-items: center;
        gap: 12px;
        padding: 0 4px;
        transition:
          opacity 0.5s 0.3s var(--g-out),
          transform 0.7s 0.3s var(--g-spring);
      }
      .nd-wait .bar {
        opacity: 0;
        transform: translateY(10px);
      }
      .rail {
        position: relative;
        height: 4px;
        overflow: hidden;
        border-radius: 4px;
        background-color: var(--g-fill2);
      }
      .thumb {
        position: absolute;
        inset: 0 auto 0 0;
        width: calc(100% / var(--n));
        border-radius: 4px;
        background-color: var(--g-a);
        transform: translateX(calc(var(--p) * var(--nd-dir) * 100%));
        transition: transform 0.75s var(--g-spring);
      }
      .count {
        min-width: 3.4em;
        font-size: 13px;
        text-align: end;
        color: var(--g-ink2);
      }
      .count b {
        color: var(--g-ink);
        font-weight: 620;
      }
      @container (max-width: 420px) {
        .count {
          display: none;
        }
        .bar {
          grid-template-columns: auto 1fr auto;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts);
    const { part, emit, handle } = context;
    const root = useRef<HTMLElement>(null);
    const seen = useSeen(root);

    const cards = props.cards ?? [];
    const count = cards.length;
    // `start` places the first card (kept as given, for cards that arrive later); from then on the
    // visitor and the methods move it.
    const [index, setIndex] = useState(props.start - 1);
    const [pull, setPull] = useState<number | undefined>(undefined);
    const press = useRef<{ x: number; dir: number; step: number; id: number } | undefined>(
      undefined,
    );
    const dragged = useRef(false);

    const current = clampIndex(index, count);
    const position = pull ?? current;

    const go = (next: number) => {
      const target = clampIndex(next, count);
      const card = cards[target];
      if (target === current || card === undefined) return;
      setIndex(target);
      emit("change", { selected: card.id, index: target });
    };
    handle({
      next: () => {
        go(current + 1);
      },
      previous: () => {
        go(current - 1);
      },
      go: ({ index: target }) => {
        go(target);
      },
    });
    const release = (dx: number) => {
      const held = press.current;
      press.current = undefined;
      setPull(undefined);
      if (held !== undefined && dragged.current) go(snapIndex(current, dx, held.step, count));
    };
    const nav = (direction: -1 | 1, label: string) => {
      const disabled = direction === -1 ? current === 0 : current === count - 1;
      return (
        <nd-icon-button
          exportparts={EXPORT_PARTS["nd-icon-button"]}
          part={part("button")}
          variant="outline"
          icon={direction === -1 ? "chevron-left" : "chevron-right"}
          label={label}
          disabled={disabled}
          locale={locale}
          {...on("nd-icon-button:press", () => {
            go(current + direction);
          })}
        >
          {label}
        </nd-icon-button>
      );
    };

    // Nothing to show until the page gives its content.
    if (cards.length === 0)
      return <section class={rootClass(props.theme, seen, "root")} ref={root} />;
    return (
      <section
        class={rootClass(props.theme, seen, "root", pull !== undefined && "drag")}
        ref={root}
        style={{ "--p": String(Math.round(position * 1000) / 1000), "--n": String(count) }}
        aria-roledescription={t("carousel")}
        aria-label={givenText(props.label)}
        onKeyDown={(event) => {
          const target = steppedIndex(directedKey(event), current, count, { axis: "horizontal" });
          if (target === undefined) return;
          event.preventDefault();
          go(target);
        }}
      >
        <div
          class="view"
          part={part("viewport")}
          onPointerDown={(event) => {
            if (event.pointerType === "mouse" && event.button !== 0) return;
            const track = event.currentTarget.querySelector<HTMLElement>(".track");
            const card = track?.querySelector<HTMLElement>(".card");
            const gap = track === null ? 0 : Number.parseFloat(getComputedStyle(track).columnGap);
            press.current = {
              x: event.clientX,
              // In right-to-left text the next card is to the left: a drag reads mirrored.
              dir: isRtl(event.currentTarget) ? -1 : 1,
              step: (card?.offsetWidth ?? 0) + (Number.isFinite(gap) ? gap : 0),
              id: event.pointerId,
            };
            dragged.current = false;
          }}
          onPointerMove={(event) => {
            const held = press.current;
            if (held?.id !== event.pointerId) return;
            const dx = (event.clientX - held.x) * held.dir;
            if (!dragged.current && Math.abs(dx) < DRAG_PX) return;
            if (!dragged.current) event.currentTarget.setPointerCapture(event.pointerId);
            dragged.current = true;
            setPull(dragPosition(current, dx, held.step, count));
          }}
          onPointerUp={(event) => {
            release(
              (event.clientX - (press.current?.x ?? event.clientX)) * (press.current?.dir ?? 1),
            );
          }}
          onPointerCancel={() => {
            release(0);
          }}
          onClickCapture={(event) => {
            // A drag that ends on a card is a swipe, not a press on that card.
            if (!dragged.current) return;
            dragged.current = false;
            event.preventDefault();
            event.stopPropagation();
          }}
        >
          <div class="track">
            {cards.map((card, at) => {
              const depth = depthOf(at, position);
              const center = at === current;
              const image = card.image;
              const link = card.link;
              return (
                <div
                  class={cx("card", !center && "side")}
                  part={part("card")}
                  key={card.id}
                  style={{
                    "--side": String(depth.side),
                    "--away": String(depth.away),
                    "--h": String(card.hue ?? (at * 67 + 30) % 360),
                  }}
                  role="group"
                  aria-roledescription={t("slide")}
                  aria-label={t("slideLabel", { n: at + 1, total: count })}
                  aria-hidden={center ? undefined : "true"}
                  onClick={() => {
                    go(at);
                  }}
                >
                  <div class="img" part={part("image")}>
                    {image === undefined ? (
                      <Art kind={artKind(at)} />
                    ) : (
                      <Picture src={image} alt={card.alt} />
                    )}
                  </div>
                  <div class="copy">
                    <Heading level={props.level} class="nd-title">
                      {link === undefined ? (
                        card.title
                      ) : (
                        <a class="nd-link" href={link} tabIndex={center ? 0 : -1}>
                          {card.title}
                        </a>
                      )}
                    </Heading>
                    {card.text === undefined ? null : <p class="text">{card.text}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div class="bar">
          {nav(-1, t("previous"))}
          <div class="rail" part={part("progress")} aria-hidden="true">
            <span class="thumb" />
          </div>
          <span class="count nd-num" aria-hidden="true">
            <b>{current + 1}</b> / {count}
          </span>
          {nav(1, t("next"))}
        </div>
        <p class="nd-sr" aria-live="polite">
          {t("status", { n: current + 1, total: count, title: cards[current]?.title ?? "" })}
        </p>
      </section>
    );
  },
});
