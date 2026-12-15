/**
 * State that starts from a prop. A component keeps what the visitor did (a choice, a value), but
 * the page owns where it starts: when the prop changes, the state follows it.
 */
import { useEffect, useState } from "preact/hooks";

/**
 * State that follows a prop.
 *
 * @param fromPage - The value the page gives now.
 * @param key - What tells one page value from another, for a value that is rebuilt on every
 * render (an array): the state follows only when the key changes. By default the value itself.
 * @returns The state and its setter, as `useState` gives them. The state follows a change of the
 * prop: a page that sets the value it already gave moves nothing, as with any attribute.
 */
export const useOwnedState = <Value>(
  fromPage: Value,
  key: unknown = fromPage,
): [Value, (next: Value) => void] => {
  const [value, setValue] = useState(fromPage);
  useEffect(() => {
    setValue(fromPage);
    // `key` stands for `fromPage`: an equal value in a new array must not reset the state.
  }, [key]);
  return [value, setValue];
};
