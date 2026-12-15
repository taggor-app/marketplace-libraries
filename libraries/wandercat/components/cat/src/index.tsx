/**
 * Cat (`wc-cat`): a cat that lives on the page. Its body is soft and jointed, and it stands on
 * what the visitor sees (boxes, borders, rounded corners, the letters of the text): it tilts on a
 * slope, steps over the cracks between letters, sinks into the bowl of a big letter and scrambles
 * back out, and drapes over whatever it lies on. It keeps to a cat's day: it strolls, sits,
 * washes, kneads a spot and lies down on it, and sleeps a lot.
 *
 * - it watches the pointer, hunts it when it wiggles nearby, and comes over to ask for a pet; a
 *   click on it, or the pointer stroking it, makes it purr;
 * - now and then it pulls out a toy (a ball of yarn, a felt mouse, a feather), plays with it and
 *   leaves it lying; a toy left behind fades away after a while;
 * - its coat (`variant`), size and nature (`temper`) are props, and its coat can be dyed in the
 *   page's own colors (`color`, `markings`);
 * - it follows the visitor down and up the page: out of sight, it drops back into view;
 * - the sides of the window are walls to it: it stays on screen, and now and then climbs one, or
 *   the side of a tall box, and kicks off it onto a ledge, slides down or lets go;
 * - it can be picked up by any part of it and hangs limp from there; let go, it turns itself
 *   round in the air and lands on its feet;
 * - switched off (`enabled`), it runs off the screen and is gone, with its toys and everything
 *   the page had of it; switched on again, it drops back in;
 * - every cat on the page shares one stage: one canvas, one loop, one reading of the page;
 * - under reduced motion it lies still, and still purrs when petted;
 * - it is decoration: hidden from assistive technology, and the page stays usable around it.
 */
import { defineTaggorComponent, prop, useLocale } from "@taggor/component";

import { COAT_NAMES, COATS } from "../../../shared/cat/coats";
import { TEMPERS } from "../../../shared/cat/mind";
import { onOrOff } from "../../../shared/theater/declare";
import { useCast } from "../../../shared/theater/use-theater";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

/** Sizes, and the scale each one draws at. */
const SIZES = { kitten: 0.9, small: 1.1, medium: 1.3, large: 1.7 } as const;
type Size = keyof typeof SIZES;

export default defineTaggorComponent({
  name: "wc-cat",
  tag: "wc-cat",
  title: "Cat",
  description:
    "A cat with a soft, jointed body that lives on what the page shows: it walks over the letters, sinks into the big ones, naps, hunts the pointer, purrs when stroked and plays with toys. It follows the visitor down the page.",
  props: {
    variant: prop.enum({
      values: [...COAT_NAMES],
      default: "ginger",
      description: `Its coat: ${COATS.map((coat) => `${coat.name} (${coat.note})`).join(", ")}.`,
    }),
    size: prop.enum({
      values: Object.keys(SIZES) as Size[],
      default: "medium",
      description: "How big it is: kitten, small, medium or large.",
    }),
    temper: prop.enum({
      values: [...TEMPERS],
      default: "curious",
      description:
        "Its nature: calm (it mostly naps and washes), curious (a bit of everything) or playful (it plays, hunts the pointer and tears about more).",
    }),
    untouchable: prop.boolean({
      description: "Visitors cannot pick it up with the pointer; it still purrs when stroked.",
    }),
    color: prop.color({
      description:
        "A color of your own for its fur. Its shading, pale parts and outline are worked out from it, and its eyes and nose stay readable. Left out, the coat keeps its own colors.",
    }),
    markings: prop.color({
      description:
        "A color of your own for what its coat's pattern draws: a tabby's stripes, a tuxedo's bib and socks, a calico's patches, a siamese's points. Left out, they follow the fur.",
    }),
    enabled: onOrOff(
      "Whether the cat is on the page. Turned off, it runs off the screen and fades away with its toys; turned on again, it drops back in from the top.",
    ),
  },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: [
    `:host {
      display: block;
      block-size: 0;
      overflow: visible;
    }`,
  ],
  render: (props, context) => {
    const { t } = useLocale(context);
    useCast(
      {
        label: t("pet"),
        untouchable: props.untouchable,
        enabled: props.enabled === "on",
        fur: props.color,
        marks: props.markings,
        fill: (cast, origin, back) => {
          const { x, y } = origin();
          cast.addCat({
            coat: props.variant,
            scale: SIZES[props.size],
            temper: props.temper,
            x,
            y: y - 24,
            arrives: back,
          });
        },
      },
      [props.variant, props.size, props.temper],
    );
    return null;
  },
});
