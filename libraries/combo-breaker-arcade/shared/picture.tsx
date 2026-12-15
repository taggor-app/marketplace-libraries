/**
 * The `image` prop: the address of a picture given by the page, shown in place of the component's
 * built-in content.
 */
import { prop } from "@taggor/component";

/** The `image` prop, the same declaration in every component that shows a picture. */
export const IMAGE_PROP = prop.url({
  description: "Address of a picture; it takes the place of what the component draws without one.",
});
