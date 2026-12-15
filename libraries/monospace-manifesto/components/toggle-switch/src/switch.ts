/**
 * The pure parts of the toggle switch: the flip. No DOM, so the tests read values.
 */

/**
 * The state after a press.
 *
 * @param checked - Whether the switch is on.
 * @param disabled - Whether the switch refuses input.
 * @returns The opposite of `checked`, or `checked` itself when disabled.
 */
export const flip = (checked: boolean, disabled: boolean): boolean =>
  disabled ? checked : !checked;
