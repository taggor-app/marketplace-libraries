/**
 * The styles of an object: the scene with its perspective, the posed object, the canvas behind it
 * and the light drawn over it.
 *
 * The canvas sits in a frame that clips it. A drawing reaches past the content (a side turned
 * outward, a shadow), and a box that reaches past the page's edge would make the page scroll; the
 * frame is kept inside what can show, so a drawing never adds to the page's size.
 *
 * Frame, canvas and lights are placed with physical `left` and `top`: they match the camera, which
 * knows no writing direction. Everything a visitor reads stays in the slotted content.
 *
 * The light over the content is plain CSS: inset shadows that follow each box's own corners, and
 * gradients, driven by a few custom properties (`--lx`, `--ly`: where the light comes from across
 * the face; `--la`: the same as an angle; `--ex`, `--ey`: which way the sides of raised boxes
 * show, per px of their depth; `--f` and `--k`: how strong the face's and the inner boxes' light
 * is). Nothing is drawn over the content that takes a pointer or a screen reader.
 */
import { TA_HOLD_FOR } from "./dom/workshop";
import { TA_PERSPECTIVE } from "./math/pose";

export const TA_STYLES = `
  :host {
    display: block;
  }
  :host([hidden]) {
    display: none;
  }
  .scene {
    position: relative;
    block-size: 100%;
    perspective: ${String(TA_PERSPECTIVE)}px;
  }
  /* Until its first drawing the content is held unseen, so it never shows flat and then jumps
     into 3D. It keeps its place and its size, stays there for assistive technology and shows at
     once for the keyboard. The hold ends by itself: nothing has to run for the content to show. */
  .scene[data-wait] {
    animation: ta-hold ${String(TA_HOLD_FOR)}ms step-end both;
  }
  .scene[data-wait]:focus-within {
    animation: none;
  }
  .scene[data-arrive] {
    animation: ta-arrive 180ms ease-out;
  }
  @keyframes ta-hold {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }
  @keyframes ta-arrive {
    from {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .scene[data-arrive] {
      animation: none;
    }
  }
  .object {
    position: relative;
    block-size: 100%;
    isolation: isolate;
    /* Text is pressed into the surface a little: a light edge toward the light, a dark one away. */
    text-shadow:
      calc(var(--ta-k, 0) * -0.3px) calc(var(--ta-k, 0) * -0.6px) 0.4px
        rgb(255 255 255 / calc(var(--ta-k, 0) * 0.1)),
      calc(var(--ta-k, 0) * 0.3px) calc(var(--ta-k, 0) * 0.7px) 0.8px
        rgb(0 0 0 / calc(var(--ta-k, 0) * 0.16));
  }
  /* Text alone: the letters are the object. Their depth is a stack of shadows of their own
     (content that sets its own text-shadow keeps it), nothing is drawn behind them and no light
     is laid over them. Letters filled by a clipped background take the stack as a filter, which
     falls behind them where a text-shadow would be painted over them. The filter sits on the
     slot, inside the turned box: on the turned box itself the browser would draw it again on
     every frame of a scroll. */
  .object[data-letters] {
    text-shadow: var(--ta-letters, none);
  }
  .object[data-letters="clipped"] {
    text-shadow: none;
  }
  .object[data-letters="clipped"] > slot {
    display: block;
    filter: var(--ta-letters, none);
  }
  .object[data-letters] > .lights,
  .object[data-letters] > .edge {
    display: none !important;
  }
  .object[data-moving] {
    will-change: transform;
  }
  .frame {
    position: absolute;
    left: 0;
    top: 0;
    width: 0;
    height: 0;
    overflow: hidden;
    overflow: clip;
    pointer-events: none;
  }
  .body {
    position: absolute;
    left: 0;
    top: 0;
    width: 0;
    height: 0;
    display: block;
  }
  .lights {
    position: absolute;
    inset: 0;
    pointer-events: none;
    --lx: -0.5;
    --ly: -0.87;
    --la: -30deg;
    --f: 1;
    --k: 1;
    --sheen: 1;
    --wash: rgb(0 0 0 / 0);
    --ex: 0;
    --ey: 0;
  }
  .holder {
    position: absolute;
    overflow: hidden;
    overflow: clip;
    pointer-events: none;
  }
  .cutter {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .glaze,
  .sheen,
  .relief,
  .edge {
    position: absolute;
    box-sizing: border-box;
    pointer-events: none;
  }
  .edge {
    display: none;
  }
  .glaze {
    --b: 3px;
    box-shadow:
      inset calc(var(--lx) * var(--b) * -0.5) calc(var(--ly) * var(--b) * -0.5) calc(var(--b) * 0.3)
        rgb(255 255 255 / calc(0.44 * var(--f))),
      inset calc(var(--lx) * var(--b) * -1.7) calc(var(--ly) * var(--b) * -1.7) calc(var(--b) * 1.7)
        rgb(255 255 255 / calc(0.13 * var(--f))),
      inset calc(var(--lx) * var(--b) * 0.6) calc(var(--ly) * var(--b) * 0.6) calc(var(--b) * 0.5)
        rgb(0 0 0 / calc(0.3 * var(--f))),
      inset calc(var(--lx) * var(--b) * 1.9) calc(var(--ly) * var(--b) * 1.9) calc(var(--b) * 2.2)
        rgb(0 0 0 / calc(0.15 * var(--f))),
      inset 0 0 0 0.5px rgb(255 255 255 / calc(0.1 * var(--f))),
      inset 0 0 0 calc(var(--b) * 1.6) rgb(255 255 255 / var(--ring, 0));
    background: linear-gradient(
      var(--la),
      rgb(0 0 0 / calc(0.1 * var(--f))),
      rgb(0 0 0 / 0) 55%
    );
  }
  /* The broad light across the face keeps the content's own contrast: text stays as dark as it is. */
  .sheen {
    mix-blend-mode: soft-light;
    background:
      radial-gradient(
        farthest-corner at calc(50% + var(--lx) * 44%) calc(50% + var(--ly) * 44%),
        rgb(255 255 255 / calc(0.34 * var(--f) * var(--sheen))),
        rgb(255 255 255 / 0) 66%
      ),
      var(--wash);
  }
  /* A light may be turned with its box (--c and --s: the cosine and sine of the turn, --rot the
     turn itself): the light and the side it shows are then turned back, so every box on the face
     is lit from the same place. --d is how deep its side is and --side the color of that side. */
  .relief {
    --h: 3px;
    --d: 0px;
    --side: transparent;
    --c: 1;
    --s: 0;
    --rot: 0deg;
    --ux: calc(var(--lx) * var(--c) + var(--ly) * var(--s));
    --uy: calc(var(--ly) * var(--c) - var(--lx) * var(--s));
    --ua: calc(var(--la) - var(--rot));
    --vx: calc((var(--ex) * var(--c) + var(--ey) * var(--s)) * var(--d));
    --vy: calc((var(--ey) * var(--c) - var(--ex) * var(--s)) * var(--d));
    --stack:
      calc(var(--vx) * 0.25) calc(var(--vy) * 0.25) 0 0 var(--side),
      calc(var(--vx) * 0.5) calc(var(--vy) * 0.5) 0 0 var(--side),
      calc(var(--vx) * 0.75) calc(var(--vy) * 0.75) 0 0 var(--side),
      var(--vx) var(--vy) 0 0 var(--side);
  }
  .relief[data-kind="raised"] {
    box-shadow:
      /* Its side, toward the side of the object the pose shows: a solid of its own color. */
      var(--stack),
      calc(var(--vx) + var(--ux) * var(--h) * -1.1)
        calc(var(--vy) + var(--uy) * var(--h) * -1.1) calc(var(--h) * 1.7)
        rgb(0 0 0 / calc(0.34 * var(--k))),
      0 0 calc(var(--h) * 0.5) rgb(0 0 0 / calc(0.22 * var(--k))),
      inset calc(var(--ux) * -1px) calc(var(--uy) * -1px) 0.6px
        rgb(255 255 255 / calc(0.36 * var(--k))),
      inset calc(var(--ux) * 1.2px) calc(var(--uy) * 1.2px) 1px rgb(0 0 0 / calc(0.28 * var(--k)));
    background: linear-gradient(
      var(--ua),
      rgb(0 0 0 / calc(0.14 * var(--k))),
      rgb(0 0 0 / 0) 50%,
      rgb(255 255 255 / calc(0.1 * var(--k)))
    );
  }
  /* A box cut to another outline keeps only the light that follows the cut. */
  .relief[data-cut] {
    box-shadow: none;
    background: linear-gradient(
      var(--ua),
      rgb(0 0 0 / calc(0.3 * var(--k))),
      rgb(0 0 0 / 0) 55%,
      rgb(255 255 255 / calc(0.16 * var(--k)))
    );
  }
  .relief[data-kind="sunken"] {
    box-shadow:
      inset calc(var(--ux) * var(--h) * -1) calc(var(--uy) * var(--h) * -1) calc(var(--h) * 1.2)
        rgb(0 0 0 / calc(0.5 * var(--k))),
      inset 0 0 calc(var(--h) * 0.6) rgb(0 0 0 / calc(0.25 * var(--k))),
      calc(var(--ux) * -1px) calc(var(--uy) * -1px) 0.5px rgb(255 255 255 / calc(0.16 * var(--k)));
  }
  .relief[data-kind="dome"] {
    box-shadow:
      calc(var(--ux) * var(--h) * -1.2) calc(var(--uy) * var(--h) * -1.2) calc(var(--h) * 2)
        rgb(0 0 0 / calc(0.4 * var(--k))),
      0 0 calc(var(--h) * 0.4) rgb(0 0 0 / calc(0.25 * var(--k)));
    background:
      radial-gradient(
        circle at calc(50% + var(--ux) * 30%) calc(50% + var(--uy) * 30%),
        rgb(255 255 255 / calc(0.5 * var(--k))) 0%,
        rgb(255 255 255 / calc(0.14 * var(--k))) 30%,
        rgb(255 255 255 / 0) 54%
      ),
      radial-gradient(
        circle at calc(50% + var(--ux) * 20%) calc(50% + var(--uy) * 20%),
        rgb(0 0 0 / 0) 42%,
        rgb(0 0 0 / calc(0.44 * var(--k))) 100%
      );
  }
  /* An object the page turns in a way that cannot be followed stays plain content. */
  .scene[data-plain] .frame,
  .scene[data-plain] .lights,
  .scene[data-plain] .edge {
    display: none !important;
  }
  .scene[data-plain] .object {
    text-shadow: none;
    filter: none;
  }
  /* Without WebGL the body is an extrusion of shadows that follows the same corners. */
  .scene[data-flat] .frame {
    display: none;
  }
  .scene[data-flat] .edge {
    display: block;
    box-shadow: var(--ta-edge, none);
  }
  @media (forced-colors: active) {
    .frame,
    .lights,
    .scene[data-flat] .edge {
      display: none;
    }
    .object {
      transform: none !important;
      text-shadow: none !important;
      filter: none !important;
    }
    .scene {
      animation: none !important;
    }
  }
  @media print {
    .frame,
    .lights,
    .scene[data-flat] .edge {
      display: none;
    }
    .object {
      transform: none !important;
      text-shadow: none !important;
      filter: none !important;
    }
    .scene {
      animation: none !important;
    }
  }
`;
