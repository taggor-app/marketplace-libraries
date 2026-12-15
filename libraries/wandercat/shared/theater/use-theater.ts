/**
 * A component's part in the page's theater, from mount to unmount: it joins where it sits on the
 * page, puts its cat on stage, and takes it off when it leaves or a prop that shapes it changes.
 * Its label, whether it may be touched and its colors change in place.
 *
 * Switched off, it sends its cat off the page instead and is no part of the theater once the cat
 * is gone; switched on again, the cat comes back: the same one when it had not left yet, or one
 * dropping in from the top of the screen.
 */
import { useHost } from "@taggor/component";
import { useEffect, useRef } from "preact/hooks";

import { theater, type Cast } from "./theater";
import { readTint } from "./tint";

export interface Casting {
  /** A tooltip for the handle over what this component puts on stage. */
  readonly label: string;
  /** The pointer may not pick up what this component puts on stage. */
  readonly untouchable: boolean;
  /** Off, what it put on stage leaves the page, and comes back when it is on again. */
  readonly enabled: boolean;
  /** Colors for its cat's coat, as the page wrote them: its fur and its markings. */
  readonly fur?: string | undefined;
  readonly marks?: string | undefined;
  /**
   * Puts the cat on stage. `origin` is where the component sits on the page now
   * (asked again later, it follows the layout). `back` is true when the cat was on the page
   * before and left: it comes in from the top of the screen.
   */
  fill(
    cast: Cast,
    origin: () => { readonly x: number; readonly y: number },
    back: boolean,
  ): (() => void) | void;
}

/** `deps`: the props that shape what is on stage; when one changes, it is cast again. */
export const useCast = (casting: Casting, deps: readonly unknown[]): void => {
  const { element, shadowRoot } = useHost();
  const cast = useRef<Cast | undefined>(undefined);
  /** It has had a cat on the page and sent it off. */
  const left = useRef(false);
  /** The props its cat on stage was cast with. */
  const shaped = useRef(deps);
  const latest = useRef(casting);
  latest.current = casting;

  /** Its cat's coat in the page's colors, read where the component sits. */
  const color = () => {
    cast.current?.dye({
      fur: readTint(shadowRoot, latest.current.fur),
      marks: readTint(shadowRoot, latest.current.marks),
    });
  };

  useEffect(() => {
    if (!casting.enabled) return;
    const origin = () => {
      const place = element.getBoundingClientRect();
      return { x: place.left + scrollX, y: place.top + scrollY };
    };
    // Still on stage from before it was switched off: its cat is called back, if it has not gone
    // (and is still the cat the props ask for: else it goes at once, and a new one comes).
    let joined = cast.current;
    const same =
      shaped.current.length === deps.length &&
      deps.every((dep, index) => Object.is(dep, shaped.current[index]));
    if (joined !== undefined && !same) {
      joined.leave();
      joined = undefined;
    }
    let refill = joined !== undefined && !joined.recall();
    if (joined === undefined) {
      joined = theater().join({
        root: shadowRoot,
        label: latest.current.label,
        untouchable: latest.current.untouchable,
        refresh: color,
      });
      cast.current = joined;
      refill = true;
    }
    const undo = refill ? latest.current.fill(joined, origin, left.current) : undefined;
    if (refill) shaped.current = deps;
    color();
    const mine = joined;
    return () => {
      undo?.();
      if (latest.current.enabled) {
        // Unmounted, or cast again with new props: off at once.
        mine.leave();
        cast.current = undefined;
        return;
      }
      left.current = true;
      mine.retire(() => {
        if (cast.current === mine) cast.current = undefined;
      });
    };
  }, [element, shadowRoot, casting.enabled, ...deps]);

  // Unmounted while its cat was on its way off the page: off at once.
  useEffect(
    () => () => {
      cast.current?.leave();
      cast.current = undefined;
    },
    [],
  );

  useEffect(() => {
    cast.current?.update({ label: casting.label, untouchable: casting.untouchable });
  }, [casting.label, casting.untouchable]);

  useEffect(color, [casting.fur, casting.marks]);
};
