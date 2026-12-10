/**
 * Helpers that do what a visitor does: press a key, type in a field.
 */

/**
 * Presses a key on an element.
 *
 * @param target - The element that has the focus.
 * @param name - The `key` of the event (`"ArrowRight"`, `"Enter"`).
 * @returns Whether the page's default was left alone (false when a handler prevented it).
 */
export const key = (target: Element, name: string): boolean =>
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }),
  );

/**
 * Types a text into a field, replacing what it held.
 *
 * @param field - The `<input>` or `<textarea>`.
 * @param text - What the field holds after typing.
 */
export const typeInto = (field: HTMLInputElement | HTMLTextAreaElement, text: string): void => {
  field.value = text;
  field.dispatchEvent(new Event("input", { bubbles: true }));
};
