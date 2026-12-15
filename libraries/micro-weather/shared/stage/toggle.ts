/** Declarations the components share. */
import { prop } from "@taggor/component";

/** A switch that is on unless the page turns it off: booleans default to false, so it is an enum. */
export const onOff = (description: string) =>
  prop.enum({ values: ["on", "off"], default: "on", description });

/** A share in percent, from 0 to 100. */
export const percent = (initial: number, description: string) =>
  prop.number({ integer: true, min: 0, max: 100, default: initial, description });

/** A steady wind in percent: negative blows to the left, positive to the right. */
export const windProp = () =>
  prop.number({
    integer: true,
    min: -100,
    max: 100,
    default: 0,
    description: "Steady wind: negative blows to the left, positive to the right.",
  });

/** Every weather component is decoration: a zero-height block, so the drawing layer has a home. */
export const WEATHER_HOST = `:host {
  display: block;
  block-size: 0;
  overflow: visible;
}`;
