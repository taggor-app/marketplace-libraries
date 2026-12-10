/**
 * Listening to a child component. A child cannot take a function as a prop: it emits a declared
 * event named `<tag>:<event>` on its element, and the parent listens there. `on` writes that
 * listener as a JSX prop, so a parent's view stays declarative:
 *
 * ```tsx
 * <nd-button label="Save" {...on("nd-button:press", save)} />
 * ```
 */

/**
 * The JSX prop that listens to one event of a child component.
 *
 * @param name - The DOM event name: the child's tag, a colon and the event (`nd-button:press`).
 * @param handler - Called with the event's `detail` and the event itself.
 * @returns An object to spread on the child's tag.
 */
export const on = <Detail = unknown>(
  name: `${string}-${string}:${string}`,
  handler: (detail: Detail, event: CustomEvent<Detail>) => void,
): Record<`on${string}-${string}:${string}`, (event: CustomEvent<Detail>) => void> => ({
  [`on${name}`]: (event: CustomEvent<Detail>) => {
    handler(event.detail, event);
  },
});
