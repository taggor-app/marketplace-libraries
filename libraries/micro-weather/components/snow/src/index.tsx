/**
 * Snow (`mw-snow`): snow that settles on what the page shows. Flakes fall with the wind and caps
 * of snow build up on top of every letter of a heading, every box and border, and round over the
 * corners; icicles grow under ledges. The warm pointer melts a trail through it, and fast
 * scrolling blows it off the tops in gusts. It has its own wind, can be turned off and
 * on, and can take a color of its own.
 *
 * - it never covers what it rests on, and never grows into the line above, so text stays readable;
 * - under reduced motion nothing falls: the snow lies settled and the icicles hang still;
 * - it is decoration: hidden from assistive technology, and it never takes the pointer.
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useRef } from "preact/hooks";

import { DEFAULT_SNOW, MELTS } from "../../../shared/weather/settings";
import { onOff, percent, WEATHER_HOST, windProp } from "../../../shared/stage/toggle";
import { useWeather } from "../../../shared/stage/use-weather";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

export default defineTaggorComponent({
  name: "mw-snow",
  tag: "mw-snow",
  title: "Snow",
  description:
    "Snow that settles on the page's real shapes: caps build up on every letter of a heading and the tops of boxes, icicles grow under ledges, the pointer melts a trail and fast scrolling blows it off.",
  props: {
    amount: percent(DEFAULT_SNOW.amount * 100, "How hard it snows, in percent."),
    accumulate: onOff(
      "Snow settles on what it falls on; off, it only falls and what lies melts away.",
    ),
    depth: prop.number({
      min: 2,
      max: 40,
      default: DEFAULT_SNOW.depth,
      description:
        "The deepest snow may lie, in px. It also never fills more than part of the air above, so it never reaches the line above.",
    }),
    icicles: onOff("Icicles grow under the flat undersides of boxes and bold letters."),
    melt: prop.enum({
      values: [...MELTS],
      default: DEFAULT_SNOW.melt,
      description:
        "What melts it: the warm pointer, which melts a trail; time, as it thaws now and then and builds up again; or none.",
    }),
    start: prop.enum({
      values: ["falling", "settled"],
      default: "falling",
      description: "How it starts: falling on a bare page, or already settled. Read once.",
    }),
    wind: windProp(),
    gusts: onOff(
      "Fast scrolling blows like wind: gusts lift the snow off the tops in powdery streams.",
    ),
    enabled: onOff(
      "Whether it snows. Turned off, it fades out over a few seconds and what it left lying melts away; turned on again, it fades back in.",
    ),
    color: prop.color({
      description:
        "A color of its own for everything the snow draws (flakes, caps, icicles and melt drips), with its shading kept. Left out, it takes its colors from the page, light or dark.",
    }),
  },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: [WEATHER_HOST],
  render: (props) => {
    const settled = useRef(props.start === "settled");
    useWeather("snow", {
      amount: props.amount / 100,
      accumulate: props.accumulate === "on",
      depth: props.depth,
      icicles: props.icicles === "on",
      melt: props.melt,
      settled: settled.current,
      wind: props.wind / 100,
      gusts: props.gusts === "on",
      enabled: props.enabled === "on",
      color: props.color,
    });
    return null;
  },
});
