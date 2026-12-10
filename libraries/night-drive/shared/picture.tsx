/**
 * A picture of the page. Every component that ships a drawing of its own also takes `image`: the
 * address of a picture that takes the drawing's place, with `alt` for what it shows. The built-in
 * drawings stay as the fallback; where a component has several, a prop of its own picks one (`art`
 * in the tilt card, `variant` in the empty state).
 */
import { prop } from "@taggor/component";

import { css, cx } from "./css";
import type { ClassName } from "./css";
import { givenText } from "./text";

/** The `image` prop, the same declaration in every component that shows a picture. */
export const IMAGE_PROP = prop.url({
  description: "Address of a picture of the page; it takes the place of the built-in drawing.",
});

/** The `alt` prop that goes with `image`. */
export const ALT_PROP = prop.string({
  maxLength: 160,
  description:
    "What the picture shows, for screen readers; without it the picture counts as decoration.",
});

/**
 * The fields `image` and `alt` of an item in a list (a card, a slide).
 */
export const IMAGE_FIELDS = {
  image: { type: "url" as const },
  alt: { type: "string" as const, maxLength: 160 },
};

/** The field `link` of an item in a list. */
export const LINK_FIELD = { type: "url" as const };

/** The look of a picture: it covers the box it is given. */
export const pictureStyles = css`
  .nd-pic {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`;

/**
 * A picture of the page, covering its box.
 *
 * @param props - `src`, the address; `alt`, what it shows (blank: decoration, hidden from screen
 * readers); `class`, extra classes.
 * @returns The `<img>`, loaded when it comes near the screen.
 */
export const Picture = (props: { src: string; alt?: string | undefined; class?: ClassName }) => (
  <img
    class={cx("nd-pic", props.class)}
    src={props.src}
    alt={givenText(props.alt) ?? ""}
    loading="lazy"
    decoding="async"
    draggable={false}
  />
);
