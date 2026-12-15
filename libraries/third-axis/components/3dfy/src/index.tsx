/**
 * 3Dfy (`ta-3dfy`): makes whatever it wraps a real-looking 3D object. A button becomes a thick
 * pill with sides in its own color, a card a slab with a bevel that catches the light, and the
 * boxes inside (a badge, a picture, a field, a slider's thumb) get a depth of their own.
 *
 * - The content stays the content: live DOM, posed in 3D with a CSS transform. It stays clickable,
 *   focusable, selectable, sharp and read by screen readers; it is never turned into a picture.
 * - The body follows the content's exact shape (its corners, a pill, a circle) and continues its
 *   colors around the sides. One WebGL context draws every body on the page, with the same camera
 *   as the CSS one, so the two line up to the pixel.
 * - The light on the face and on the boxes inside is plain CSS laid over the content.
 * - It holds one fixed view and, on top of it, tilts toward the pointer, leans with the scroll or
 *   floats. Under reduced motion it holds its view, still.
 */
import { defineTaggorComponent, prop, useHost } from "@taggor/component";
import { useEffect, useRef } from "preact/hooks";

import {
  TA_DRAWN,
  TA_LIGHT_ACROSS_VAR,
  TA_LIGHT_UP_VAR,
  TaObject,
  type TaConfig,
} from "../../../shared/dom/object";
import { taWorkshop } from "../../../shared/dom/workshop";
import {
  TA_FINISHES,
  TA_LIGHT_ACROSS,
  TA_LIGHT_UP,
  TA_MATERIALS,
} from "../../../shared/math/material";
import { TA_DEFAULT_VIEW, TA_MOTIONS } from "../../../shared/math/views";
import { TA_STYLES } from "../../../shared/styles";

export default defineTaggorComponent({
  name: "ta-3dfy",
  tag: "ta-3dfy",
  title: "3Dfy",
  description:
    "Makes whatever it wraps a real-looking 3D object: a body that follows the content's shape and continues its colors, a bevel that catches the light, depth for the boxes inside and a soft shadow, while the content stays live, sharp and accessible.",
  props: {
    view: prop.string({
      default: TA_DEFAULT_VIEW,
      maxLength: 24,
      description:
        'The fixed view it holds: a name for the sides it shows (front, top, bottom, left, right, top-left, top-right, bottom-left, bottom-right; large objects turn less), or two angles in degrees such as "12 0": sideways (positive shows the right side), then up (positive shows the top), each within 60.',
    }),
    motion: prop.enum({
      values: [...TA_MOTIONS],
      default: "tilt",
      description:
        "How it moves about its view: tilt (toward the pointer over it, and it sinks while pressed), scroll (it leans as it passes through the screen), float (a slow bob) or none.",
    }),
    thickness: prop.number({
      min: 0,
      max: 200,
      default: 0,
      description: "How deep the body is, in px; 0 lets it choose from the content's size.",
    }),
    material: prop.enum({
      values: [...TA_MATERIALS],
      default: "satin",
      description: `What it is made of: ${TA_MATERIALS.map((name) => `${name} (${TA_FINISHES[name].note})`).join(", ")}.`,
    }),
    relief: prop.number({
      min: 0,
      max: 2,
      default: 1,
      description:
        "How strong the depth of what is inside the content is (raised badges, buttons and pictures, sunken fields and tracks, domed dots, embossed text); 0 leaves the inside flat.",
    }),
    shadow: prop.number({
      min: 0,
      max: 2,
      default: 1,
      description:
        "How strong the shadow under it is, with the glow a vividly colored object throws on the floor; 0 draws none.",
    }),
  },
  events: {
    ready: {
      description:
        "Fires once, when the object stands as the visitor will see it: drawn in 3D (body), drawn with the CSS body used without WebGL (fallback), or not drawn in 3D yet (none: it is away from the screen, or 600 ms passed). The content is held unseen until then.",
      detail: {
        type: "object",
        fields: { drawn: { type: "enum", values: [...TA_DRAWN] } },
        required: ["drawn"],
      },
    },
  },
  cssVars: {
    [TA_LIGHT_ACROSS_VAR]: {
      type: "number",
      default: String(TA_LIGHT_ACROSS),
      description:
        "Where the light is, sideways, in degrees from -80 to 80: positive is from the right, negative from the left. Set it on the page or on any element around the objects it should light.",
    },
    [TA_LIGHT_UP_VAR]: {
      type: "number",
      default: String(TA_LIGHT_UP),
      description:
        "Where the light is, up and down, in degrees from -80 to 80: positive is from above, negative from below.",
    },
  },
  slots: {
    default: { description: "Anything: it becomes the face of the object." },
  },
  styles: [TA_STYLES],
  render: (props, { emit }) => {
    const { element } = useHost();
    const scene = useRef<HTMLDivElement>(null);
    const frame = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const posed = useRef<HTMLDivElement>(null);
    const edge = useRef<HTMLDivElement>(null);
    const slot = useRef<HTMLSlotElement>(null);
    const lights = useRef<HTMLDivElement>(null);
    const glaze = useRef<HTMLDivElement>(null);
    const sheen = useRef<HTMLDivElement>(null);
    const reliefs = useRef<HTMLDivElement>(null);
    const made = useRef<TaObject | undefined>(undefined);

    const config: TaConfig = {
      view: props.view,
      motion: props.motion,
      thickness: props.thickness,
      material: props.material,
      relief: props.relief,
      shadow: props.shadow,
    };

    useEffect(() => {
      const elements = {
        host: element,
        scene: scene.current,
        frame: frame.current,
        canvas: canvas.current,
        object: posed.current,
        edge: edge.current,
        slot: slot.current,
        lights: lights.current,
        glaze: glaze.current,
        sheen: sheen.current,
        reliefs: reliefs.current,
      };
      for (const one of Object.values(elements)) if (one === null) return;
      const object = new TaObject(elements as TaObject["elements"], config);
      object.onReady = (drawn) => {
        emit("ready", { drawn });
      };
      made.current = object;
      const workshop = taWorkshop();
      workshop.join(object);
      return () => {
        workshop.leave(object);
        made.current = undefined;
      };
    }, []);

    // A change of what it is asked to be is read and drawn anew.
    const key = JSON.stringify(config);
    useEffect(() => {
      const object = made.current;
      if (object === undefined) return;
      object.config = config;
      taWorkshop().changed(object);
    }, [key]);

    return (
      <div class="scene" ref={scene} data-wait="">
        <div class="frame" ref={frame} aria-hidden="true">
          <canvas class="body" ref={canvas} width={0} height={0} />
        </div>
        <div class="object" ref={posed}>
          <div class="edge" ref={edge} aria-hidden="true" />
          <slot ref={slot} />
          <div class="lights" ref={lights} aria-hidden="true">
            <div class="sheen" ref={sheen} />
            <div class="glaze" ref={glaze} />
            <div class="reliefs" ref={reliefs} />
          </div>
        </div>
      </div>
    );
  },
});
