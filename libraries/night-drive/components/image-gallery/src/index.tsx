/**
 * Image gallery (`nd-image-gallery`): a grid of pictures that opens each one large, over the page.
 *
 * - thumbnails that rise one after the other on first sight and lean in on hover, as many columns
 *   as the width allows (up to `columns`), loaded only when they come near the screen; all of one
 *   shape (`ratio`), or each in its own, packed in columns;
 * - a press opens the picture in a native `<dialog>` in the top layer: it springs in, the next and
 *   the previous pictures slide in from their side, and the ones around it are loaded ahead;
 * - arrows, the keyboard (left and right, Home and End, Escape) and a swipe move through the
 *   pictures, going round at the ends; a press on the large picture zooms in where it lands, and
 *   the zoom follows the pointer until the next press;
 * - each thumbnail a real button named by its picture, the position announced as it changes;
 * - the page can open a picture too (`open({ index })`, for a "see all photos" button) and close
 *   it (`close()`);
 * - built from other Night Drive components: `nd-icon-button` (previous, next, close).
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useEffect, useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { directedKey } from "../../../shared/direction";
import { on } from "../../../shared/events";
import { useSeen } from "../../../shared/motion";
import { EXPORT_PARTS } from "../../../shared/parts";
import { IMAGE_FIELDS } from "../../../shared/picture";
import { givenText } from "../../../shared/text";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";
import { textsProp, useTexts } from "../../../shared/wording";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };
import { aspectOf, stepped, swipeStep, zoomOrigin } from "./gallery";

/** A picture of the gallery, as the `images` prop gives it. */
interface Item {
  readonly image: string;
  readonly alt?: string | undefined;
  readonly caption?: string | undefined;
}

export default defineTaggorComponent({
  name: "nd-image-gallery",
  tag: "nd-image-gallery",
  title: "Image gallery",
  description:
    "A grid of pictures that open large over the page: arrows, keys and a swipe move through them, and a press zooms in where it lands.",
  props: {
    images: prop.array({
      description:
        "The pictures: an image address, what it shows (alt, for screen readers) and an optional caption shown under it when it is open.",
      items: {
        type: "object",
        fields: {
          ...IMAGE_FIELDS,
          caption: { type: "string", maxLength: 160 },
        },
        required: ["image"],
      },
      maxItems: 60,
    }),
    columns: prop.number({
      integer: true,
      min: 1,
      max: 6,
      default: 3,
      description: "The most columns the grid uses; a narrow grid uses fewer.",
    }),
    ratio: prop.string({
      maxLength: 20,
      description:
        "The shape of every thumbnail, as width / height (16/9, 4/3, 1). Without it each picture keeps its own shape, and the grid packs them in columns.",
    }),
    texts: textsProp(en),
    theme: THEME_PROP,
  },
  methods: {
    open: {
      description:
        "Opens a picture large, from 0 (the first one when the index is past the last). Emits nothing.",
      args: { index: { type: "number", integer: true, min: 0, max: 59 } },
    },
    close: { description: "Closes the large picture. Emits nothing." },
  },
  events: {
    select: {
      description: "The visitor opened a picture, or moved to another one while it was open.",
      detail: {
        type: "object",
        fields: { index: { type: "number", integer: true, min: 0, max: 59 } },
        required: ["index"],
      },
    },
  },
  parts: {
    thumb: { description: "Each thumbnail." },
    viewer: { description: "The window a picture opens in." },
    caption: { description: "The caption of the open picture." },
  },
  cssVars: { ...ND_CSS_VARS },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .grid {
        --cols: 3;
        --min: 150px;
        display: grid;
        grid-template-columns: repeat(
          auto-fit,
          minmax(max(var(--min), calc((100% - (var(--cols) - 1) * 10px) / var(--cols))), 1fr)
        );
        gap: 10px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      /* Pictures of their own shapes: columns that each fill from the top, so none is cropped. */
      .grid.free {
        display: block;
        columns: var(--cols) var(--min);
        column-gap: 10px;
      }
      .grid.free li {
        margin-bottom: 10px;
        break-inside: avoid;
      }
      .thumb {
        position: relative;
        display: block;
        width: 100%;
        aspect-ratio: var(--ratio, auto);
        padding: 0;
        overflow: hidden;
        background-color: var(--g-fill);
        border: 0;
        border-radius: var(--g-r2);
        box-shadow: inset 0 0 0 1px var(--g-line);
        cursor: zoom-in;
        transition: box-shadow 0.3s linear;
      }
      .thumb img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
        transition: transform 0.7s var(--g-spring);
      }
      .grid.free .thumb img {
        height: auto;
      }
      .thumb:hover img {
        transform: scale(1.06);
      }
      .thumb:hover {
        box-shadow:
          inset 0 0 0 1px var(--g-line),
          0 14px 28px -16px color-mix(in oklab, #000000 55%, transparent);
      }
      .thumb:focus-visible {
        outline-offset: 3px;
      }
      /* The viewer: the whole screen, dark whatever the theme, so a picture shows true. */
      .viewer {
        position: fixed;
        inset: 0;
        width: 100vw;
        max-width: none;
        height: 100dvh;
        max-height: none;
        margin: 0;
        padding: 0;
        color: #f3efe8;
        color-scheme: dark;
        background-color: color-mix(in oklab, #0b0a08 92%, transparent);
        border: 0;
      }
      .viewer[open] {
        display: grid;
        grid-template-rows: 1fr auto;
        animation: veil 0.3s linear;
      }
      .viewer::backdrop {
        background-color: transparent;
      }
      @keyframes veil {
        from {
          opacity: 0;
        }
      }
      /* One cell of a definite size: the picture's max-width and max-height resolve against it, so
         it fits the screen whole, in its own shape. */
      .stage {
        --swipe: 0px;
        position: relative;
        display: grid;
        grid-template: minmax(0, 1fr) / minmax(0, 1fr);
        place-items: center;
        min-height: 0;
        padding: 56px 16px 8px;
        overflow: hidden;
        touch-action: none;
      }
      .big {
        --ox: 50%;
        --oy: 50%;
        display: block;
        width: auto;
        height: auto;
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
        border-radius: var(--g-r3);
        box-shadow: 0 30px 70px -30px #000000;
        cursor: zoom-in;
        user-select: none;
        transform-origin: var(--ox) var(--oy);
        transform: translateX(var(--swipe));
        transition: transform 0.45s var(--g-spring);
        animation: arrive 0.55s var(--g-spring);
      }
      .big.back {
        animation-name: arrive-back;
      }
      .big.zoomed {
        cursor: zoom-out;
        transform: scale(2);
        transition: transform 0.45s var(--g-spring);
      }
      .stage.swiping .big {
        transition: none;
      }
      @keyframes arrive {
        from {
          opacity: 0;
          transform: translateX(calc(48px * var(--nd-dir))) scale(0.96);
        }
      }
      @keyframes arrive-back {
        from {
          opacity: 0;
          transform: translateX(calc(-48px * var(--nd-dir))) scale(0.96);
        }
      }
      .bar {
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        gap: 12px;
        padding: 10px 16px 18px;
      }
      .caption {
        grid-column: 1 / -1;
        margin: 0;
        font-size: 14px;
        line-height: 1.45;
        text-align: center;
        text-wrap: balance;
        color: color-mix(in oklab, #f3efe8 78%, transparent);
      }
      .count {
        grid-column: 2;
        font-size: 13px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: color-mix(in oklab, #f3efe8 62%, transparent);
      }
      .steps {
        grid-column: 3;
        justify-self: end;
        display: flex;
        gap: 6px;
      }
      .x {
        position: absolute;
        inset-block-start: 12px;
        inset-inline-end: 12px;
        z-index: 1;
      }
      @media (max-width: 520px) {
        .stage {
          padding-inline: 10px;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { t, locale } = useTexts(context, props.texts);
    const { part, emit, handle } = context;
    const root = useRef<HTMLDivElement>(null);
    const viewer = useRef<HTMLDialogElement>(null);
    const stage = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);
    const images: readonly Item[] = (props.images ?? []).filter(
      (item) => givenText(item.image) !== undefined,
    );
    const count = images.length;
    const aspect = aspectOf(props.ratio);
    // The picture open, if any, and the way the last move went (for the side it slides in from).
    const [shown, setShown] = useState<number | undefined>(undefined);
    const [back, setBack] = useState(false);
    const [zoomed, setZoomed] = useState(false);
    const [swiping, setSwiping] = useState(false);
    const press = useRef<{ x: number; y: number; id: number; moved: boolean } | undefined>(
      undefined,
    );
    const at = shown === undefined ? undefined : Math.min(shown, count - 1);
    const item = at === undefined ? undefined : images[at];

    useEffect(() => {
      const dialog = viewer.current;
      if (dialog === null) return;
      if (item === undefined) {
        if (dialog.open) dialog.close();
        return;
      }
      if (!dialog.open) {
        if (typeof dialog.showModal === "function") dialog.showModal();
        else dialog.setAttribute("open", "");
      }
    }, [item !== undefined]);

    // The pictures on each side load ahead, so a move never waits for the network.
    useEffect(() => {
      if (at === undefined || count < 2 || typeof Image === "undefined") return;
      for (const step of [1, -1]) {
        const next = images[stepped(at, step, count)];
        if (next !== undefined) new Image().src = next.image;
      }
    }, [at, count]);

    const show = (index: number) => {
      setBack(false);
      setZoomed(false);
      setShown(index);
    };
    const open = (index: number) => {
      show(index);
      emit("select", { index });
    };
    const move = (step: number) => {
      if (at === undefined || count < 2) return;
      setBack(step < 0);
      setZoomed(false);
      const next = stepped(at, step, count);
      setShown(next);
      emit("select", { index: next });
    };
    const close = () => {
      setShown(undefined);
      setZoomed(false);
    };
    handle({
      open: ({ index }) => {
        if (count > 0) show((index ?? 0) < count ? (index ?? 0) : 0);
      },
      close,
    });
    const name = (index: number) =>
      givenText(images[index]?.alt) ?? t("picture", { n: index + 1, total: count });

    // Nothing to show until the page gives its pictures.
    if (count === 0) return <div class={rootClass(props.theme, seen)} ref={root} />;
    return (
      <div class={rootClass(props.theme, seen)} ref={root}>
        <ul
          class={cx("grid", aspect === undefined && "free")}
          style={{
            "--cols": String(props.columns),
            ...(aspect === undefined ? {} : { "--ratio": aspect }),
          }}
        >
          {images.map((entry, index) => (
            <li key={index} class="nd-rise" style={{ "--nd-i": String(Math.min(index, 12)) }}>
              <button
                type="button"
                class="thumb"
                part={part("thumb")}
                aria-label={name(index)}
                aria-haspopup="dialog"
                onClick={() => {
                  open(index);
                }}
              >
                <img src={entry.image} alt="" loading="lazy" decoding="async" draggable={false} />
              </button>
            </li>
          ))}
        </ul>

        <dialog
          class="viewer"
          part={part("viewer")}
          ref={viewer}
          aria-label={at === undefined ? undefined : name(at)}
          onCancel={(event) => {
            event.preventDefault();
            close();
          }}
          onKeyDown={(event) => {
            const key = directedKey(event);
            if (key === "ArrowRight") move(1);
            else if (key === "ArrowLeft") move(-1);
            else if (key === "Home" && at !== undefined) move(-at);
            else if (key === "End" && at !== undefined) move(count - 1 - at);
            else return;
            event.preventDefault();
          }}
        >
          <div
            class={cx("stage", swiping && "swiping")}
            ref={stage}
            onPointerDown={(event) => {
              press.current = {
                x: event.clientX,
                y: event.clientY,
                id: event.pointerId,
                moved: false,
              };
              if (!zoomed) setSwiping(true);
            }}
            onPointerMove={(event) => {
              const start = press.current;
              const target = stage.current;
              if (target === null) return;
              const big = target.querySelector<HTMLElement>(".big");
              if (zoomed && big !== null) {
                // Zoomed in, the picture follows the pointer: the part under it comes into view.
                const origin = zoomOrigin(
                  event.clientX,
                  event.clientY,
                  big.getBoundingClientRect(),
                );
                big.style.setProperty("--ox", `${String(origin.x)}%`);
                big.style.setProperty("--oy", `${String(origin.y)}%`);
                return;
              }
              if (start?.id !== event.pointerId) return;
              const dx = event.clientX - start.x;
              if (Math.abs(dx) > 6) start.moved = true;
              target.style.setProperty("--swipe", `${String(Math.round(dx))}px`);
            }}
            onPointerUp={(event) => {
              const start = press.current;
              const target = stage.current;
              press.current = undefined;
              setSwiping(false);
              if (start?.id !== event.pointerId || target === null) return;
              target.style.setProperty("--swipe", "0px");
              const big = target.querySelector<HTMLElement>(".big");
              if (start.moved) {
                const dir = getComputedStyle(target).direction === "rtl" ? -1 : 1;
                move(swipeStep(event.clientX - start.x, target.offsetWidth, dir));
                return;
              }
              // A press: on the picture it zooms in where it lands (or back out); beside it, it closes.
              if (big === null || event.target !== big) {
                if (!zoomed) close();
                else setZoomed(false);
                return;
              }
              const origin = zoomOrigin(event.clientX, event.clientY, big.getBoundingClientRect());
              big.style.setProperty("--ox", `${String(origin.x)}%`);
              big.style.setProperty("--oy", `${String(origin.y)}%`);
              setZoomed(!zoomed);
            }}
            onPointerCancel={() => {
              press.current = undefined;
              setSwiping(false);
              stage.current?.style.setProperty("--swipe", "0px");
            }}
          >
            {item === undefined ? null : (
              <img
                key={at}
                class={cx("big", back && "back", zoomed && "zoomed")}
                src={item.image}
                alt={givenText(item.alt) ?? ""}
                draggable={false}
              />
            )}
          </div>
          <div class="bar">
            {givenText(item?.caption) === undefined ? null : (
              <p class="caption" part={part("caption")}>
                {item?.caption}
              </p>
            )}
            <span class="count" role="status">
              {at === undefined ? "" : t("position", { n: at + 1, total: count })}
            </span>
            {count < 2 ? null : (
              <div class="steps">
                <nd-icon-button
                  exportparts={EXPORT_PARTS["nd-icon-button"]}
                  icon="arrow-left"
                  theme="dark"
                  label={t("previous")}
                  locale={locale}
                  {...on("nd-icon-button:press", () => {
                    move(-1);
                  })}
                >
                  {t("previous")}
                </nd-icon-button>
                <nd-icon-button
                  exportparts={EXPORT_PARTS["nd-icon-button"]}
                  icon="arrow-right"
                  theme="dark"
                  label={t("next")}
                  locale={locale}
                  {...on("nd-icon-button:press", () => {
                    move(1);
                  })}
                >
                  {t("next")}
                </nd-icon-button>
              </div>
            )}
          </div>
          <nd-icon-button
            exportparts={EXPORT_PARTS["nd-icon-button"]}
            class="x"
            icon="close"
            theme="dark"
            label={t("close")}
            locale={locale}
            {...on("nd-icon-button:press", close)}
          >
            {t("close")}
          </nd-icon-button>
        </dialog>
      </div>
    );
  },
});
