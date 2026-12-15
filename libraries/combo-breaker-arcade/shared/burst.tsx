/**
 * The payoff of the arcade: a small burst of coins and stars that flies out of a control when the
 * visitor reaches something (a job done, a box ticked, a bar filled). It lives inside the
 * component's own view, never on the page, and plays only when a state really changes: the
 * component counts the moments (`useBurst`) and draws `<Burst>` with the count, so each new moment
 * mounts a fresh burst. The particles are shapes, not words, and hidden from assistive technology.
 * Under reduced motion they never show: their resting look is transparent.
 */
import { useEffect, useRef, useState } from "preact/hooks";

import { css } from "./css";

/** What a burst throws: gold coins, stars in the play colors, or both. */
export type BurstKind = "coins" | "stars" | "mix";

/** The rules of `Burst`; add once to a component that draws it. */
export const burstStyles = css`
  .cb-burst {
    position: absolute;
    inset-block-start: 50%;
    inset-inline-start: 50%;
    width: 0;
    height: 0;
    z-index: 3;
    pointer-events: none;
  }
  .cb-burst i {
    position: absolute;
    top: 0;
    left: 0;
    width: var(--s);
    height: var(--s);
    margin: calc(var(--s) / -2);
    opacity: 0;
    animation: cb-fly 0.85s var(--g-out) var(--w) both;
  }
  .cb-burst .coin {
    border-radius: 50%;
    background: radial-gradient(circle at 35% 35%, #fff6b0, var(--g-gold) 55%, #c98200);
    box-shadow: inset 0 0 0 2px #7a4a00;
  }
  .cb-burst .star {
    background-color: var(--c);
    clip-path: polygon(
      50% 0,
      61% 35%,
      98% 35%,
      68% 57%,
      79% 91%,
      50% 70%,
      21% 91%,
      32% 57%,
      2% 35%,
      39% 35%
    );
  }
  @keyframes cb-fly {
    0% {
      opacity: 1;
      transform: rotate(var(--t)) translateY(0) scale(0.3);
    }
    55% {
      opacity: 1;
      transform: rotate(var(--t)) translateY(calc(var(--d) * -1)) scale(1);
    }
    100% {
      opacity: 0;
      transform: rotate(var(--t)) translateY(calc(var(--d) * -1.2)) scale(0.6);
    }
  }
`;

/** The play colors a star takes, in turn. */
const COLORS = ["var(--g-lime)", "var(--g-gum)", "var(--g-aqua)", "var(--g-tang)"];

/**
 * A burst of particles from the middle of the nearest positioned element.
 *
 * @param props - `play`: how many moments so far (0 draws nothing; each new number replays);
 * `kind`: coins, stars or both; `count`: how many particles; `reach`: how far they fly, in px.
 * @returns The burst, hidden from assistive technology, or nothing before the first moment.
 */
export const Burst = ({
  play,
  kind,
  count = 10,
  reach = 44,
}: {
  play: number;
  kind: BurstKind;
  count?: number;
  reach?: number;
}) =>
  play === 0 ? null : (
    <span class="cb-burst" key={play} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <i
          key={index}
          class={kind === "mix" ? (index % 3 === 0 ? "coin" : "star") : kind.slice(0, -1)}
          style={{
            "--t": `${String(Math.round((360 / count) * index + (index % 2) * 14))}deg`,
            "--d": `${String(Math.round(reach * (0.7 + ((index * 37) % 10) / 22)))}px`,
            "--s": `${String(kind === "coins" || index % 3 === 0 ? 12 : 13)}px`,
            "--c": COLORS[index % COLORS.length],
            "--w": `${String((index % 3) * 35)}ms`,
          }}
        />
      ))}
    </span>
  );

/**
 * Counts the moments worth a burst: each time `reached` turns true after the first render (not
 * while the component mounts in that state already).
 *
 * @param reached - Whether the state worth celebrating holds now.
 * @returns The count to pass to `Burst`'s `play`.
 */
export const useBurst = (reached: boolean): number => {
  const [play, setPlay] = useState(0);
  const before = useRef(reached);
  useEffect(() => {
    if (reached && !before.current) setPlay((count) => count + 1);
    before.current = reached;
  }, [reached]);
  return play;
};
