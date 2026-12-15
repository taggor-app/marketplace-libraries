/**
 * The settings in force on the page, each phenomenon's own. A component takes a seat with its
 * settings; for each kind, the last one in the page's order wins, and when it leaves the one
 * before it takes over again. A component whose props change keeps its place.
 */

export const PHENOMENA = ["snow", "rain"] as const;
export type Phenomenon = (typeof PHENOMENA)[number];

/** What every phenomenon sets for itself, whatever it is. */
export interface AirSettings {
  /** Whether it runs. Turned off, it fades out and what it left lying melts away. */
  readonly enabled: boolean;
  /** Steady wind, -1 (blowing to the left) to 1 (blowing to the right). */
  readonly wind: number;
  /** Fast scrolling blows like wind: gusts that lift snow off the tops and bend the rain. */
  readonly gusts: boolean;
  /**
   * A color of its own for everything it draws, as the page wrote it (any CSS color). Left out,
   * it takes its colors from the page: light or dark.
   */
  readonly color: string | undefined;
}

/** Running, in still air, with gusts from fast scrolling, in the page's own colors. */
export const DEFAULT_AIR: AirSettings = {
  enabled: true,
  wind: 0,
  gusts: true,
  color: undefined,
};

export const MELTS = ["pointer", "time", "none"] as const;
export type Melt = (typeof MELTS)[number];

export interface SnowSettings extends AirSettings {
  /** How hard it snows, 0 to 1. */
  readonly amount: number;
  /** Snow settles on what it falls on. */
  readonly accumulate: boolean;
  /** The deepest snow may lie, px. */
  readonly depth: number;
  /** Icicles grow under ledges. */
  readonly icicles: boolean;
  /** What melts the snow: the warm pointer, the passing time (it thaws now and then), or nothing. */
  readonly melt: Melt;
  /** Snow lies settled from the start instead of building up. */
  readonly settled: boolean;
}

export const DEFAULT_SNOW: SnowSettings = {
  amount: 0.6,
  accumulate: true,
  depth: 12,
  icicles: true,
  melt: "pointer",
  settled: false,
  ...DEFAULT_AIR,
};

export interface RainSettings extends AirSettings {
  /** How hard it rains, 0 to 1. */
  readonly amount: number;
  /** Water runs down the sides of boxes and drips from their corners. */
  readonly drip: boolean;
  /** Water gathers in shallow puddles on flat tops. */
  readonly puddles: boolean;
  /** Drops bead on pictures as on glass. */
  readonly beads: boolean;
  /** The rain comes as a storm: the sky darkens, lightning backlights the page, and it rains harder. */
  readonly storm: boolean;
}

export const DEFAULT_RAIN: RainSettings = {
  amount: 0.6,
  drip: true,
  puddles: true,
  beads: true,
  storm: false,
  ...DEFAULT_AIR,
};

/** How a storm behaves: not a component of its own, but what `storm` on the rain brings. */
export interface StormSettings {
  /** Flashes of lightning per minute, on average. */
  readonly frequency: number;
  /** A bolt shows in the open sky with each flash. */
  readonly bolts: boolean;
}

export const DEFAULT_STORM: StormSettings = { frequency: 4, bolts: true };

/** One component's place among the settings of its kind. */
export interface Seat<T> {
  update(settings: T): void;
  leave(): void;
}

interface Seated<T> {
  settings: T;
  readonly place: Node | undefined;
  readonly order: number;
}

/** Whether a seat comes after another: in the page's order, or else in the order seated. */
const later = <T>(a: Seated<T>, b: Seated<T>): boolean => {
  if (a.place?.isConnected === true && b.place?.isConnected === true && a.place !== b.place) {
    const position = b.place.compareDocumentPosition(a.place);
    // In different trees (shadow roots) the browser's answer is arbitrary: placing order decides.
    if ((position & Node.DOCUMENT_POSITION_DISCONNECTED) === 0) {
      return (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    }
  }
  return a.order > b.order;
};

/** The settings of one kind: the last seat's, or undefined when no one sits. */
export class Seats<T> {
  readonly #seats: Seated<T>[] = [];
  #current: T | undefined;
  #seat = -1;
  #next = 0;
  #changed: () => void;

  constructor(changed: () => void = () => undefined) {
    this.#changed = changed;
  }

  get current(): T | undefined {
    return this.#current;
  }

  /** Which seat is in force: a number of its own for each seat taken, or -1 when no one sits. */
  get seated(): number {
    return this.#seat;
  }

  /** Takes a seat; `place` is the component's element, for the page's order. */
  seat(settings: T, place?: Node): Seat<T> {
    const seat: Seated<T> = { settings, place, order: this.#next++ };
    this.#seats.push(seat);
    this.#settle();
    return {
      update: (next) => {
        seat.settings = next;
        this.#settle();
      },
      leave: () => {
        const index = this.#seats.indexOf(seat);
        if (index >= 0) this.#seats.splice(index, 1);
        this.#settle();
      },
    };
  }

  #settle() {
    let last: Seated<T> | undefined;
    for (const seat of this.#seats) if (last === undefined || later(seat, last)) last = seat;
    this.#current = last?.settings;
    this.#seat = last?.order ?? -1;
    this.#changed();
  }
}
