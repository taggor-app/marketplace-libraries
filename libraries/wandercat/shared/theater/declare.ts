/** Declarations a component of this library makes more than once. */
import { prop } from "@taggor/component";

/** A switch that is on unless the page turns it off: booleans default to false, so it is an enum. */
export const onOrOff = (description: string) =>
  prop.enum({ values: ["on", "off"], default: "on", description });
