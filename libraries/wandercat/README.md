# Wandercat

A library for [Taggor](https://taggor.dev) with one component: a cat that lives on your web page.
It walks on what the visitor sees (boxes, borders, images and the letters of the text), keeps to a
cat's day, hunts the pointer, purrs when stroked and plays with its toys. Visitors can pick it up
and throw it, and it lands on its feet. Every tag starts with `wc-`.

```html
<wc-cat variant="ginger"></wc-cat> <wc-cat variant="tuxedo" size="kitten" temper="playful"></wc-cat>
```

Place any number of cats on a page: they all share one stage.

## Components

| Tag      | What it is                                                                                                                                                                                                                             |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `wc-cat` | **Cat.** A cat with a soft, jointed body that lives on what the page shows: it walks over the letters, sinks into the big ones, naps, hunts the pointer, purrs when stroked and plays with toys. It follows the visitor down the page. |

## Props

- **`variant`**: the coat: `ginger` (an orange tabby, the default), `tuxedo` (black with a white
  bib and socks), `calico` (white with orange and black patches), `siamese` (cream with a dark
  mask, ears and tail), `midnight` (all black with golden eyes) or `silver` (a gray tabby).
- **`size`**: `kitten`, `small`, `medium` (the default) or `large`.
- **`temper`**: `calm` (mostly naps and washes), `curious` (a bit of everything, the default) or
  `playful` (plays, hunts the pointer and tears about more).
- **`untouchable`**: visitors cannot pick it up; stroking it still makes it purr.
- **`color`**: a color of your own for its fur. See [Your colors](#your-colors).
- **`markings`**: a color of your own for its coat's pattern.
- **`enabled`**: `on` (the default) or `off`. See [On and off](#on-and-off).

## What it does

- **Walks on the page.** Its paws land on real surfaces: it tilts on a slope, steps across the
  gaps between letters, sinks front first into the bowl of a large letter, then climbs back out or
  curls up in it. Lying down, it drapes over whatever is under it.
- **Keeps a cat's day.** It strolls, sits, washes, kneads a spot before lying down, and sleeps a
  lot, more late at night by the visitor's clock. Now and then it jumps up to something higher,
  hops down to something lower or tears about for no reason.
- **Climbs.** The sides of the window are walls, and so is the side of anything taller than the
  cat. It climbs in bursts, then pulls itself over the top, kicks off to a ledge, slides down or
  lets go. A ledge just out of reach it hooks with its front paws and pulls itself up onto.
- **Watches the pointer.** It follows the pointer with its eyes, stalks and pounces on one that
  wiggles, and sometimes sits by a resting one to ask for a pet.
- **Answers the visitor.** A click pets it and the pointer strokes it: it purrs and hearts drift
  up. Picked up by any part, it hangs limp from there; let go, it turns in the air and lands on
  its feet. A fast scroll startles it, and a hard throw leaves it sulking for a moment.
- **Plays.** It pulls out a toy, chases it, pounces and bats it about, then leaves it lying. A
  toy fades after a while, and each cat keeps at most three around. Visitors can throw them too.
- **Stays in view.** Left behind by a scroll or a fall, it drops back in from the top of the
  screen.

| Toy       | What it does                                       |
| --------- | -------------------------------------------------- |
| `yarn`    | A ball of yarn that rolls, trailing its loose end. |
| `mouse`   | A felt toy mouse that skids along.                 |
| `feather` | A feather that drifts down slowly.                 |

## What the cat stands on

- A box whose fill differs from what is behind it, even by a shade, as a card often does (a
  contrast of at least 1.05:1). A box larger than a fifth of the screen is a background: cats
  walk inside it.
- Each side of a border that differs from what is behind it, with its rounded corners.
- Text, glyph by glyph in the page's own font, when its color stands out (a contrast of at least
  1.5:1).
- Images, video, canvas, inline SVG, iframes, `object` and `picture` elements, and any element
  with a background image.
- The left and right sides of the window. When the window narrows, a cat left outside comes back
  in.

Hidden content is not ground: `visibility: hidden`, near-zero opacity, text in the color of its
background, and anything clipped by a scrolling box. Neither is anything fixed or sticky to the
screen: a cat passes under an opaque one, such as a sticky header, as the page's content does. The
page is read again after its content, layout, fonts or width change.

## Your colors

`color` recolors the whole coat and keeps its pattern. Shading, pale parts and the outline are
worked out from that one color, and the eyes and nose change only where they would no longer
read on the new fur. `markings` recolors what the pattern draws, with or without `color`:

| Coat               | What `markings` colors                           |
| ------------------ | ------------------------------------------------ |
| `ginger`, `silver` | The stripes, the tail rings and the "M".         |
| `tuxedo`           | The bib, the socks, the muzzle and the tail tip. |
| `calico`           | The patches (the second kind in a darker tone).  |
| `siamese`          | The mask, the ears, the socks and the tail.      |
| `midnight`         | Nothing: a solid coat has no markings.           |

Both take any CSS color, custom properties and `currentColor` included, and follow the page when
it changes, such as on a theme switch. A value that is not a color counts as left out, and fur is
always opaque.

```html
<wc-cat variant="silver" color="var(--brand)"></wc-cat>
<wc-cat variant="tuxedo" color="#1e3a8a" markings="#fde68a"></wc-cat>
```

## On and off

`enabled` lets visitors turn the cats off: set it from your own preference toggle.

```html
<wc-cat variant="calico" enabled="off"></wc-cat>
```

- **Off.** The cat stops what it is doing, runs for the nearer side of the screen and fades as it
  leaps out, within a few seconds. Its toys fade with it. Once the last cat is gone, its canvas,
  listeners and animation loop are removed from the page. A cat that starts off adds nothing.
- **On again.** A cat still on its way turns back. One that had left drops back in from the top
  of the screen.
- Removing the tag removes the cat at once.

## Accessibility

- The cats are decoration: hidden from assistive technology and drawn on a layer that does not
  take the pointer. Only a press on a cat or a toy is caught; the rest of the page works as usual.
- A hand cursor shows over a cat, and then a short hint, in English or Portuguese, following the
  page's language.
- Under `prefers-reduced-motion: reduce`, nothing moves on its own: cats lie still, a turned-off
  cat fades where it is, and only what the visitor picks up and throws moves.
- On touch screens, a finger on a cat or a toy picks it up; anywhere else the page scrolls as
  usual.

## Performance

All cats on a page share one canvas, one animation loop, one reading of the page and one pointer
handler. A cat or toy that is still is not simulated until something stirs it, which is most of a
cat's day. The page is read again only when it changes, at most about once a second. Nothing is
drawn off screen, and the loop pauses with the tab and stops when the last cat leaves.

The drawing layer sits in the browser's top layer and scrolls with the page, so a cat placed
inside a carousel or a transformed card still draws over the whole screen and stays on its
ground during a fast scroll. It never makes the page longer or wider.

## Demo

`demo.html` is the live demo: every coat, size and temper over cards, steps, large letters, a
carousel and ledges, with cats in the page's accent color, pillars to climb, an on/off switch and
the code of each example. From the repository's root:

```sh
npx taggor dev libraries/wandercat --host-html libraries/wandercat/demo.html
```
