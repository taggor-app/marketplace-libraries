# Micro Weather

Weather that respects the page's real geometry, on any page, with no setup. Snow settles on top of
every letter of a heading and on the tops of boxes, and icicles grow under their ledges; rain runs
down the sides of cards and drips from their corners, gathers in puddles and beads on pictures; and
as a storm it backlights the page with lightning.

Place `mw-snow` or `mw-rain` anywhere on a page: each works on its own, with nothing else to add.
Place both and each follows its own settings.

Tag prefix: `mw-`.

## Components

| Tag       | What it is                                                                                                                                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `mw-rain` | **Rain.** Rain that meets the page's real shapes: it runs down the sides of boxes and drips from their corners, gathers in puddles on flat tops, and beads on pictures as on a window. It can come as a storm, with lightning. |
| `mw-snow` | **Snow.** Snow that settles on the page's real shapes: caps build up on every letter of a heading and the tops of boxes, icicles grow under ledges, the pointer melts a trail and fast scrolling blows it off.                 |

## How the page becomes weather

- A box's fill is solid when its color stands out from what is behind it (a WCAG contrast of at
  least 1.5:1). A box whose area is more than a fifth of the screen's is a background, not
  something for snow to rest on: weather settles inside it. Images, video, canvas, `iframe` and
  `object` are always solid, however large.
- Each side of a border is solid on its own, with its rounded corners.
- Text is solid glyph by glyph, in the page's own font, when its color stands out.
- Images, video, canvas and boxes with a background image, at least 48 px on each side, are also
  **panes**: glass that rain beads on.
- Anything hidden (`visibility: hidden`, near-zero `opacity`, or the same color as its background)
  is air. So is anything fixed or sticky to the screen; nothing is drawn over an opaque one (a
  sticky header), wherever it is on the screen at the moment. So is anything cut off by a
  scrolling or clipping box.
- Where something can rest is a **rest**: the top of a solid column with air above. Rests at about
  the same height side by side form a **ledge**: the bar of a `T`, the top of a card, down the curve
  of a rounded corner until it turns too steep. A flat run with air below is an **underside**.
- A ledge with a wall rising at both ends is a **floor**: the inside of a frame, of an outlined
  button, of the bowl of a `U`. Weather lies on top of things, not inside them: a floor holds no
  snow and no puddle.

The page is read again after it changes: content, attributes, layout, fonts, the end of a
transition that a change set off, or the window's width. Every box and every word is remembered,
so snow, icicles and puddles go with what they lie on: when a banner opens above a heading, the
heading's snow moves down with it; when a paragraph wraps differently, each word keeps its own.
What lay on something that is gone is gone with it.

## Snow

| Prop         | Default | What it sets                                                                   |
| ------------ | ------- | ------------------------------------------------------------------------------ |
| `amount`     | 60      | How hard it snows, in percent (0 to 100).                                      |
| `accumulate` | on      | Snow settles on what it falls on; off, it only falls and what lies melts away. |
| `depth`      | 12      | The deepest snow may lie, in px (2 to 40).                                     |
| `icicles`    | on      | Icicles grow under ledges.                                                     |
| `melt`       | pointer | `pointer`, `time` or `none`.                                                   |
| `start`      | falling | `falling` or `settled`; read once.                                             |
| `wind`       | 0       | Steady wind, -100 (to the left) to 100 (to the right).                         |
| `gusts`      | on      | Fast scrolling blows the snow off the tops.                                    |
| `enabled`    | on      | `on` or `off`: off, the snow fades out and melts away.                         |
| `color`      | none    | A color of its own for the snow; none: white, as the page needs it.            |

- **Caps.** Snow builds up on every ledge, holding a steep slope as real snow does: deep loaves on
  flat tops, sliding off the curve of an `O`, overhanging the ends a little (never onto a letter
  beside it) and falling off them in clumps. A ledge holds at most `depth` px, never more than a
  share of its width and never more than part of the air above it, so it never reaches the line
  above. Close under an overhang (a line of text right above, the top of a card) less snow lies.
- **Text.** Text up to 18 px stays bare, so body text is always easy to read. Larger text holds
  snow in proportion to its size: a 40 px heading about 5 px, a 96 px title the full `depth`.
- **Icicles** (`icicles`) grow from the flat undersides of solid things that snow lies on (a
  button, the foot of a bold letter), longest where there is air below for them, and never down to
  what is under them. Thin lines such as borders feed none, and none grow inside boxes.
- **Melt** (`melt`): `pointer` melts a warm trail through the caps and shortens the icicles, which
  drip; `time` thaws the snow now and then and lets it build again; `none` keeps it.
- **Wind** (`wind`, `gusts`): the wind carries the flakes; with `gusts`, scrolling fast blows
  gusts that lift the snow off the tops in powdery streams.
- **`enabled`**: `off` stops the snow: it fades out over a few seconds, what lies melts away
  and nothing is left behind. `on` again, it fades back in. See
  [Turning it off and on](#turning-it-off-and-on).
- **`color`**: any CSS color (`#ff7ab8`, `hsl(330 100% 74%)`, `var(--brand)`). It tints the
  flakes, the caps, the icicles and the melt drips, with their lights and shades mixed from it, so
  it still reads as snow. Left out, the snow is white, shaded for a light or a dark page.

## Rain

| Prop      | Default | What it sets                                                           |
| --------- | ------- | ---------------------------------------------------------------------- |
| `amount`  | 60      | How hard it rains, in percent (0 to 100).                              |
| `drip`    | on      | Water runs down the sides of boxes and drips.                          |
| `puddles` | on      | Puddles gather on flat tops.                                           |
| `beads`   | on      | Drops bead on pictures as on a window.                                 |
| `storm`   | off     | The rain comes as a storm, with lightning.                             |
| `wind`    | 0       | Steady wind, -100 (to the left) to 100 (to the right).                 |
| `gusts`   | on      | Fast scrolling bends the rain.                                         |
| `enabled` | on      | `on` or `off`: off, the rain fades out and dries away.                 |
| `color`   | none    | A color of its own for the water; none: a blue that shows on the page. |

- Drops splash on what they hit, letters too, and wear down any snow there.
- **`drip`**: water runs along the top of a box to its end, down its side (around the curve of a
  rounded corner), hangs at the bottom corner and drips. It does not run along the outlines of
  letters, which would blur the text.
- **`puddles`**: shallow, glossy puddles gather on the flat tops of boxes at least 36 px wide and
  ripple when drops hit; they dry when the rain stops.
- **`beads`**: drops bead on pictures as on a window. Beads grow and merge; the heavy ones run
  down in fits and starts, taking up the beads in their way and leaving small ones behind.
- **`storm`**: the background darkens and the rain falls harder, and now and then (about four
  times a minute) lightning backlights the page: the background flashes in two or three pulses,
  never more than three a second, while everything on it stays dark, and a bolt forks down through
  the largest stretch of open sky, never across text. The dusk and the lightning lie behind the
  rain and the snow.
- **Wind** (`wind`, `gusts`): the wind slants the rain; with `gusts`, scrolling fast bends it.
- **`enabled`**: `off` stops the rain: it fades out over a few seconds, the puddles and the beads
  dry away and nothing is left behind; a storm goes with its rain. `on` again, it fades back in.
- **`color`**: any CSS color. It tints the drops, the streaks, the running water, the puddles and
  the beads, with their glints kept. A storm's dusk and its lightning keep their own colors. Left
  out, the water is a blue that shows on a light or a dark page.

## Turning it off and on

Each component has its own `enabled`, so a page can stop its weather without taking the tag away:
from a switch in its settings, for a visitor who asked for less on the screen, or by a rule of its
own (only in December, only at night).

```html
<mw-snow enabled="off"></mw-snow>
```

Turned off, a phenomenon fades out over a few seconds; so does one whose component is taken off
the page. What it left lying melts as it goes, and nothing of it stays behind. Turned on again, it
fades back in. With snow and rain on one page, each follows its own switch, wind and color. Live
weather from a weather service is out of scope: the components make no network requests.

## Comfort and readability

- Content never moves. Everything is drawn on one layer above the page that never takes the
  pointer and is hidden from assistive technology.
- Snow rests above what it lies on and never covers a glyph; a storm's dusk and its lightning fall
  only on the background.
- **Reduced motion.** Under `prefers-reduced-motion: reduce` nothing falls, drifts or flashes:
  the snow lies settled, the icicles hang full grown, puddles and beads lie still, and there is no
  lightning, only the storm's dusk. The pointer's warmth still melts the snow.

## Performance

Every Micro Weather component on a page joins one station: one animation loop, one canvas, one
reading of the page and one pointer handler, however many components there are. With several of
a kind on a page, the last one in document order sets that kind's settings; when it leaves, the
one before it takes over.

- **Scrolling.** The canvas lies on the page itself, in the browser's top layer, a little larger
  than the screen. The browser scrolls it together with the page, so what lies on a letter stays
  on that letter at any scroll speed, with no script in between; the canvas is only moved back
  under the view as the view nears its edge. It never reaches past the page's own end, so the page
  is never made longer. (A browser without the top layer gets a canvas fixed to the screen.)
- **Drawing.** Only the view and a margin of 320 px around it are simulated and drawn; snow lying
  further away stays as it was. Ledges are filed by bands of the page, so a frame only visits
  those near the view, and everything of a kind (every cap, every streak of water) is drawn in one
  path. The canvas is at most twice as sharp as the page and at most six million pixels, whatever
  the screen.
- **Reading the page.** The page is read once, and again only after it changes: when it has been
  quiet for 150 ms and the browser is idle, never during a frame. A reading that is due waits for
  a pause in scrolling, and a page that never stops changing or scrolling is read about once a
  second. Shapes are painted a row at a time and compared a word at a time, and when a change left
  every shape where it was, nothing is measured again. A page a few screens long reads in 10 to
  25 ms on a laptop; the cost grows with the length of the page.
- **Idling.** Under reduced motion the loop draws only when something changed (a scroll, the
  pointer, the page). In a hidden tab nothing runs: no frame, no reading of the page; what changed
  meanwhile is read when the visitor comes back. The loop stops when nothing is left to show, and
  when the last component leaves, its listeners, observers and canvas go with it.

## Limits

- The weather follows the page's own scroll. On a page that scrolls inside a box of its own
  instead (an app shell with `overflow: auto`), what is in the box is read again each time the
  scrolling pauses, and the weather waits for that.
- Things that move on their own (a CSS animation, a transform that runs for ever) are read where
  they were when the page was last read.
- The canvas is in the top layer. A dialog or a popover that the page opens later lies above the
  weather.

## Demo

`demo.html` is the live demo: a scene for each kind of weather (snowfall, blizzard, rain, rain on
glass, thunderstorm, sleet and thaw), each with the tags it runs beside it, a playground for every
prop and a reference of both components. From the repository's root:

```sh
npx taggor dev libraries/micro-weather --host-html libraries/micro-weather/demo.html
```
