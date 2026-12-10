/**
 * The pure parts of the orbit rings: which ring and angle each node takes, how wide a ring is and how long it takes to turn. No DOM, so the tests read values.
 */
import type { GlyphName } from "../../../shared/glyphs";

/** The most rings around the center. */
export const MAX_RINGS = 3;

/** A node as the `nodes` prop gives it. */
export interface OrbitNode {
  readonly label: string;
  /** What the `select` event calls the node; its label when absent. */
  readonly id?: string | undefined;
  readonly icon?: GlyphName | undefined;
  /** The address of a picture (a logo) shown in place of the icon. */
  readonly image?: string | undefined;
  /** The ring it sits on, 1 (inner) to 3 (outer); 1 when absent. */
  readonly ring?: number | undefined;
}

/** A node with its place worked out. */
export interface Placed {
  readonly label: string;
  readonly id: string;
  readonly icon: GlyphName;
  readonly image: string | undefined;
  /** The ring it sits on, counted from 1 over the rings in use. */
  readonly ring: number;
  /** Where it starts on its ring, in degrees clockwise from the positive x axis. */
  readonly angle: number;
}

/** Where the first node of each ring starts, so the rings do not line up. */
const RING_START = [-90, -54, -18];

/**
 * Puts every node on its ring.
 *
 * @param nodes - The nodes, in the order they are read and focused.
 * @returns The number of rings in use (a ring with no node is skipped, so the ones in use are
 * numbered from 1 without a gap) and the nodes in the same order, each with its ring and an angle
 * that spaces the nodes of a ring evenly.
 */
export const place = (nodes: readonly OrbitNode[]): { rings: number; nodes: Placed[] } => {
  const asked = nodes.map((node) =>
    Math.min(MAX_RINGS, Math.max(1, Math.round(node.ring ?? 1) || 1)),
  );
  const used = Array.from(new Set(asked)).sort((a, b) => a - b);
  const taken = new Map<number, number>();
  return {
    rings: used.length,
    nodes: nodes.map((node, at) => {
      const ring = used.indexOf(asked[at] ?? 1) + 1;
      const total = asked.filter((other) => other === asked[at]).length;
      const seat = taken.get(ring) ?? 0;
      taken.set(ring, seat + 1);
      return {
        label: node.label,
        id: node.id ?? node.label,
        icon: node.icon ?? "dot",
        image: node.image,
        ring,
        angle: Math.round(((RING_START[ring - 1] ?? 0) + (360 * seat) / total) * 10) / 10,
      };
    }),
  };
};

/** The center node's radius, in percent of the component's width. */
const CENTER_EDGE = 13;
/** Half a node plus room for it to grow, in pixels: what the outer ring keeps from the edge. */
const NODE_ROOM = 26;

/**
 * The radius of a ring, as a length that follows the component's width: the outer ring keeps its
 * nodes inside the box and the others split the space down to the center node evenly.
 *
 * @param ring - The ring, from 1.
 * @param rings - How many rings are in use.
 * @returns The radius as `cqw` (percent of the component's width) plus `px`, each with two
 * decimals.
 */
export const ringRadius = (ring: number, rings: number): { cqw: number; px: number } => {
  const share = rings <= 0 ? 1 : Math.min(1, Math.max(0, ring / rings));
  return {
    cqw: Math.round((CENTER_EDGE + (50 - CENTER_EDGE) * share) * 100) / 100,
    px: Math.round(-NODE_ROOM * share * 100) / 100,
  };
};

/** The seconds the inner ring takes for one turn at speed 1. */
const BASE_TURN = 44;

/**
 * How long a ring takes for one turn.
 *
 * @param ring - The ring, from 1: each ring out is slower.
 * @param speed - The `speed` prop: 1 is the default pace, 2 twice as fast.
 * @returns Seconds for one turn; 0 when `speed` is 0 or less (the nodes stand in place).
 */
export const turnSeconds = (ring: number, speed: number): number =>
  speed > 0 ? Math.round((BASE_TURN * (1 + 0.4 * (ring - 1))) / speed) : 0;

/**
 * Which way a ring turns.
 *
 * @param ring - The ring, from 1.
 * @returns Whether it turns counterclockwise: every second ring does, so neighbors cross.
 */
export const turnsBack = (ring: number): boolean => ring % 2 === 0;
