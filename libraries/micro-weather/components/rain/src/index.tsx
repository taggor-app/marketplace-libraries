/**
 * Rain (`mw-rain`): rain that meets the page's real shapes. Drops splash on what they hit; water
 * runs along a ledge, down the side of a box (around a rounded corner too) and drips from its
 * corner; shallow puddles gather on flat tops; and on pictures it beads as on a window, the heavy
 * beads running down. As a storm (`storm`), the sky darkens behind the page and now and then
 * lightning backlights it: the background flashes while everything on it stays dark, and a bolt
 * forks down through the open sky, never across text. It has its own wind, can be turned off
 * and on, and can take a color of its own.
 *
 * - under reduced motion nothing falls: the puddles and the beads lie still, and a storm is only
 *   its dusk, with no lightning;
 * - lightning comes in two or three pulses, never more than three flashes a second;
 * - it is decoration: hidden from assistive technology, and it never takes the pointer.
 */
import { defineTaggorComponent, prop } from "@taggor/component";

import { DEFAULT_RAIN } from "../../../shared/weather/settings";
import { onOff, percent, WEATHER_HOST, windProp } from "../../../shared/stage/toggle";
import { useWeather } from "../../../shared/stage/use-weather";

import en from "./messages/en.json" with { type: "json" };
import ptBR from "./messages/pt-BR.json" with { type: "json" };

export default defineTaggorComponent({
  name: "mw-rain",
  tag: "mw-rain",
  title: "Rain",
  description:
    "Rain that meets the page's real shapes: it runs down the sides of boxes and drips from their corners, gathers in puddles on flat tops, and beads on pictures as on a window. It can come as a storm, with lightning.",
  props: {
    amount: percent(DEFAULT_RAIN.amount * 100, "How hard it rains, in percent."),
    drip: onOff("Water runs along ledges, down the sides of boxes and drips from their corners."),
    puddles: onOff("Water gathers in shallow puddles on flat tops, which ripple when drops hit."),
    beads: onOff("Drops bead on pictures as on a window; heavy beads run down."),
    storm: prop.boolean({
      default: false,
      description:
        "A storm: the sky darkens behind the page, lightning now and then backlights it, and it rains harder.",
    }),
    wind: windProp(),
    gusts: onOff("Fast scrolling blows like wind: gusts bend the rain."),
    enabled: onOff(
      "Whether it rains. Turned off, it fades out over a few seconds and what it left lying melts away; turned on again, it fades back in.",
    ),
    color: prop.color({
      description:
        "A color of its own for everything the rain draws (drops, streaks, running water, puddles and beads), with its shading kept. Left out, it takes its colors from the page, light or dark.",
    }),
  },
  locales: { default: "en", messages: { en, "pt-BR": ptBR } },
  styles: [WEATHER_HOST],
  render: (props) => {
    useWeather("rain", {
      amount: props.amount / 100,
      drip: props.drip === "on",
      puddles: props.puddles === "on",
      beads: props.beads === "on",
      storm: props.storm,
      wind: props.wind / 100,
      gusts: props.gusts === "on",
      enabled: props.enabled === "on",
      color: props.color,
    });
    return null;
  },
});
