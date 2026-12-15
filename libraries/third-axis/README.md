# Third Axis

Wrap any element in `ta-3dfy` and it becomes a real-looking 3D object. A button turns into a thick
pill with sides in its own color, a card into a slab whose bevel catches the light, and the boxes
inside it (a badge, a picture, a field, a slider's thumb) get a depth of their own.

```html
<ta-3dfy>
  <button class="buy">Get started</button>
</ta-3dfy>
```

That is the whole setup: no props are needed, and nothing in your markup or styles changes.

Tag prefix: `ta-`.

## Components

| Tag       | What it is                                                                                                                                                                                                                                                      |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ta-3dfy` | **3Dfy.** Makes whatever it wraps a real-looking 3D object: a body that follows the content's shape and continues its colors, a bevel that catches the light, depth for the boxes inside and a soft shadow, while the content stays live, sharp and accessible. |

## What you get

- **The content stays the content.** It is your own live DOM, posed in 3D with a CSS transform:
  clickable, focusable, selectable, sharp and read by screen readers. It is never turned into a
  picture, and no attribute or style is ever written to it.
- **A body in the content's exact shape.** The corners are read from the content, each one
  separately, so a `border-radius` of `999px` gives a pill and `50%` on a square a cylinder.
- **Sides that continue the content.** The content's background color, its gradients and its
  pictures are painted small and wrapped around the walls, so an orange button has orange sides
  and a card with a photo across its top carries the photo's colors over its top edge.
- **A rounded bevel and a lit face.** A bevel joins face and walls; the face takes highlights on
  the edges that look at the light and shade on the others, and brightens or dims as it turns.
- **Depth inside.** Boxes inside the content are raised, sunken or domed, and text is pressed
  into the surface a little (see [Depth inside the content](#depth-inside-the-content)).
- **A soft shadow, and a glow.** A contact shadow and a wider ambient one fall on the floor behind
  the object. A vividly colored object also throws a glow of its own color.

## Props

| Prop        | Values                                                                                                                                         | Default  |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `view`      | a named view (`front`, `top`, `bottom`, `left`, `right`, `top-left`, `top-right`, `bottom-left`, `bottom-right`) or two angles, such as `14 0` | `bottom` |
| `motion`    | `tilt`, `scroll`, `float`, `none`                                                                                                              | `tilt`   |
| `thickness` | px, `0` to `200`; `0` chooses from the content's size                                                                                          | `0`      |
| `material`  | `satin`, `matte`, `gloss`, `glass`                                                                                                             | `satin`  |
| `relief`    | `0` to `2`; `0` leaves the inside of the content flat                                                                                          | `1`      |
| `shadow`    | `0` to `2`; `0` draws no shadow and no glow                                                                                                    | `1`      |

### `view`: the fixed pose

A view is named after the sides of the object it shows. `bottom` shows the face and the bottom
side, like a key seen from a chair; `top-left` shows the top and the left side; `front` shows the
face alone, with its bevel and shadow.

The turn is sized to the object: a button takes the full turn (30 degrees for one side, 21 for
two), and larger objects turn less, so the text of a card or a whole section never leans far
enough to be hard to read.

For a pose of your own, give `view` two angles in degrees instead of a name:

```html
<ta-3dfy view="14 0">…</ta-3dfy>
```

| Angle  | Turns the object | Positive shows | Negative shows  |
| ------ | ---------------- | -------------- | --------------- |
| first  | sideways         | its right side | its left side   |
| second | up and down      | its top side   | its bottom side |

- They may be written `14 0`, `14,0` or `[14, 0]`. Each is held within 60 degrees.
- They are taken exactly as given: a large object is not turned less, as it is with a named view.
  `right` is about `30 0` on a button and `bottom-left` about `-21 -21`.
- `motion` moves the object about them as about any view, and solid letters lean the way they
  turn.
- Anything that is neither a name nor two numbers gives the default view, `bottom`.

### `motion`: what it does about its view

- `tilt`: the spot under the pointer sinks, as if pressed, and the object eases back when the
  pointer leaves. While a pointer is held down on it, it is pushed back toward its shadow (up
  to 16 px) and holds the tilt it had: a knob, a thumb or a selection dragged inside it is never fought by the pose, and
  the tilt follows again once the pointer is let go.
- `scroll`: it leans as it passes through the screen, showing more of its top below the middle of
  the screen and more of its bottom above it.
- `float`: a slow bob with a slight turn. Each object keeps its own rhythm.
- `none`: it holds its view.

Under `prefers-reduced-motion: reduce` every object holds its view, still, whatever `motion` says.

### `thickness`, `material`, `relief` and `shadow`

`thickness` is the depth of the body in px. Left at `0`, it is chosen from the content's size,
between 12 and 40 px.

One rule holds for every depth: **a depth the object chooses is bounded, so that it looks
natural; a depth the page asks for is honored**, up to 200 px. That goes for the body
(`thickness`), for an object standing on another, for solid letters and for the depth given to
one element with `data-ta-relief`.

| Material | How it looks                                       |
| -------- | -------------------------------------------------- |
| `satin`  | A soft sheen, like molded plastic.                 |
| `matte`  | No shine at all, like clay or card.                |
| `gloss`  | Tight bright highlights, like enamel.              |
| `glass`  | A bright rim and clearer sides, like a thick pane. |

`relief` scales the depth of what is inside the content, and `shadow` the shadow and glow under
the object. Both go from `0` (none) through `1` (the default) to `2`.

## The light

Every object is lit from above and a little from the left. A page chooses another light with two
public CSS variables, in degrees, with the convention of a `view` of two angles:

| Variable            | Where the light is | Positive   | Negative   | Default |
| ------------------- | ------------------ | ---------- | ---------- | ------- |
| `--ta-light-across` | sideways           | from right | from left  | `-28`   |
| `--ta-light-up`     | up and down        | from above | from below | `39`    |

```css
/* The whole page, lit from below. */
:root {
  --ta-light-across: 0;
  --ta-light-up: -50;
}
/* One part of it, lit from the right. */
.aside {
  --ta-light-across: 60;
  --ta-light-up: 10;
}
```

- **Scope.** They are ordinary CSS variables: set on `:root` they light every object alike, which
  keeps a page coherent; set on a wrapper, or on one `ta-3dfy`, they hold for what is inside it.
  An object inside another follows the same light unless something between them sets another.
- **What follows the light.** The brightening and dimming of the face as it turns, the bevel's
  highlights, the lit and shaded walls, the light and the cast shadows of the boxes inside, the
  shadow of solid letters, the shadow on the floor and the side the glow falls on.
- **Bounds.** Each angle is held within 80 degrees: the light always shines from in front. A value
  that is not a number keeps the default.
- **Changes.** A change on the page's root or body (a theme switch) is followed within a moment,
  without a reload, and so is a change on the tag itself. A change made elsewhere is picked up
  the next time the object reads its content (a hover, a resize, a change of the content).

## Text alone

When the content is text alone (a heading, a label, or text put straight in the tag), the
letters themselves become the object. Nothing is drawn behind them: no slab, no background.

```html
<ta-3dfy view="bottom-left"><h1>Solid letters</h1></ta-3dfy> <ta-3dfy>Or just text</ta-3dfy>
```

- **The look.** The letters are extruded toward the side the `view` shows, in a darker shade of
  their own color, with a soft shadow on the floor. A word in another color (a `<strong>`, a
  link) gets sides of that color. Very dark text gets lighter sides, so they can be told from
  the face.
- **The same props.** `view` and `motion` turn the letters and their depth together.
  `thickness` is the depth. Left at `0` it is chosen from the font size and never more than
  16 px, about where a stack of shadows still reads as one solid. A `thickness` of your own is
  used as given, up to 200 px: very deep letters start to look stretched, since their depth is
  drawn in the plane of the text, and letters filled by `background-clip: text` are drawn with
  fewer, longer steps. `relief` scales the depth, up to 1.5 times, and `relief="0"` keeps the
  letters flat. `shadow` is the shadow on the floor. `material` does not apply: no light is laid
  over text.
- **Still text.** It is the page's own text, in its own font and color: selectable, searchable
  and read by screen readers. The depth is an inherited `text-shadow`, so text that sets a
  `text-shadow` of its own keeps it instead.
- **Where it stands.** The object is the text, not the box that holds it. A heading or bare text
  runs the whole line, but the pose turns about the middle of the words, and only the pointer
  over the words tilts them.
- **Gradient text.** Letters filled by `background-clip: text` take the same stack as a
  `drop-shadow` filter, in the mean color of the gradient, since a `text-shadow` would be painted
  over such letters.

Text alone means nothing in the content paints a box: no background, border or picture, on the
element or inside it. A heading with a painted badge in it is a slab like any other content.
White space around an element is not text.

Solid letters are for headings and short runs: text gets them when its font size is at least
20 px (the mean over its characters, when it mixes sizes) and it holds at most 200 characters.
Smaller or longer text only takes the pose, with no slab and no stack: small letters blur
under a stack of shadows, and a long text costs more to repaint than it gains.

## Becoming ready

Making an object takes a moment: its content is read, its colors painted, its body drawn. So
that the content never shows flat and then jumps into 3D, it is held unseen until its first
drawing and then fades in. This needs nothing from the page:

- The hold changes no layout: the content keeps its place and its size, stays there for assistive
  technology, and shows at once if the keyboard reaches it.
- It lasts 600 ms at most. Past that the content shows as it is, and the styles end the hold by
  themselves, whatever the script does.
- An object away from the screen is not held: it is drawn before it scrolls into view.

The tag fires `ta-3dfy:ready` once, with how the object stands in `detail.drawn`:

| `drawn`    | The object                                                                                                                                                     |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `body`     | is drawn in 3D (for text alone: its letters are solid).                                                                                                        |
| `fallback` | is drawn with the CSS body used without WebGL.                                                                                                                 |
| `none`     | is not drawn in 3D: it is away from the screen, the 600 ms passed, forced colors are active, or it is an inner object turned in a way that cannot be followed. |

```js
document.querySelector("ta-3dfy").addEventListener("ta-3dfy:ready", (event) => {
  console.log(event.detail.drawn);
});
```

The event always comes, so a page that waits for it (to reveal a section, to start an intro)
never waits forever. It tells of the first time only.

Before the component's own script has loaded there is nothing it can hold: the browser shows the
content as plain HTML. A page that loads the script late can cover that gap itself.

## Depth inside the content

The component reads the boxes of the content, through slots and open shadow roots, so it works on
plain elements and on other components alike. Each box that paints something of its own (a
background, a border, a picture) gets one of three looks, laid over it as light and shade:

| Look     | Given to                                                                               |
| -------- | -------------------------------------------------------------------------------------- |
| `raised` | Badges, buttons, pictures, tiles: anything painted that does not cover the face.       |
| `sunken` | Text fields, selects, progress bars, and long thin tracks that hold a fill or a thumb. |
| `dome`   | Empty round boxes, such as a dot, a slider's thumb or a drawn sun.                     |

What covers the face or runs across it from edge to edge is part of the face and stays flat, as
do boxes thinner than 7 px, boxes turned by a transform (their own or that of a box around them)
and native checkboxes, radios and ranges. A box cut by `clip-path` keeps the shading that follows
its cut, without a cast shadow.

To choose for one element, set `data-ta-relief` on it:

```html
<ta-3dfy>
  <div class="player">
    <span class="cover" data-ta-relief="flat"></span>
    <span class="knob" data-ta-relief="dome"></span>
    <div class="well" data-ta-relief="sunken">…</div>
  </div>
</ta-3dfy>
```

`flat` switches an element off, and `raised`, `sunken` and `dome` set its look, also for an
element the component would have left alone. The attribute works on SVG shapes too.

After the kind, a number scales the depth the element would be given, from `0.25` to `4`
(`raised 3` stands three times as far out of the face), and a length is the depth itself, up to
`200px`:

```html
<i class="tick on" data-ta-relief="raised 2.5"></i>
<i class="post" data-ta-relief="raised 60px"></i>
```

Without either, the depth is chosen from the element's size and stays small (9 px at most for a
raised box).

A raised box shows a side of its own, in a darker shade of its border or background color,
toward the side of the object the pose shows; from the front it shows none. Set by hand, the
attribute also works on an element turned by its own `transform` (a tick turned around a dial):
its light is turned with it and still lit from the same place as everything else.

The light follows the order the browser paints the content in (the order of the tree,
`z-index`, positioned boxes, stacking contexts): what is on top in the page stays on top. A box's
light is stacked with its box, and is cut out under every box painted over it, so a thumb lying
over a track's fill is not shaded by the fill.

The overlays follow the content: a change of its elements, classes, styles or size is read again
within a few frames, and so are the colors after a hover, a press, a focus or a theme switch. At
most 64 boxes get a depth of their own in one object.

## Objects inside objects

A `ta-3dfy` inside another one stands on the outer one's face, like a cap on a knob or a key on
a keyboard. Build a thing out of parts by wrapping each part:

```html
<ta-3dfy view="14 0" thickness="22">
  <div class="ring">
    <ta-3dfy thickness="14">
      <div class="cap">
        <ta-3dfy thickness="3"><span class="value">22.0 °C</span></ta-3dfy>
      </div>
    </ta-3dfy>
  </div>
</ta-3dfy>
```

- **One pose.** The outermost object has the pose: its `view` and its `motion`. An inner object
  has none of its own (its `view` is not used): it is drawn leaning the way the outermost one is
  turned, its face moved off its base and its wall on the side that shows. It is never turned a
  second time, so there is no double perspective and face and body stay together. It tilts,
  leans and floats with the outermost object, which hears the pointer for all of them.
- **Pressed.** With `motion="tilt"`, the default, an inner object goes down into the face under
  it while a pointer is held down on it, like a key, and comes back up when it is let go. Give a
  part that is dragged rather than pressed, such as a knob or a fader cap, `motion="none"`: it
  stays up.
- **Its own depth.** `thickness` is how far it stands out of the face under it; `material`,
  `relief` and `shadow` are its own, and its shadow falls on that face. Text alone becomes solid
  letters standing on the face.
- **One renderer.** Inner objects are drawn by the same WebGL context, into the same sheet, as
  every other object; each is one more small drawing.
- **Ready.** Each object is held and says `ta-3dfy:ready` by itself. The event rises through the
  page, so a listener on an outer object hears its inner ones too: check `event.target`.
- **Light and order.** The outer object lays no light over an inner one, and cuts its own lights
  out under it, as under any box painted on top.
- **Turned parts.** An inner object may be turned in the plane by the page: a `rotate()` on it or
  on a box around it, as on the mark of a knob that turns. It is read as it is laid out, and its
  wall, its light and its shadow are turned back, so it leans and is lit like everything else. A
  turn that cannot be followed (a 3D transform, a skew, or a stretch along one axis between the
  two objects) leaves the inner object as plain content rather than draw it wrong.

For many small parts, such as the ticks of a dial, give the elements a depth with
`data-ta-relief` instead: a light costs far less than an object.

## Layout

`ta-3dfy` is a block that takes the size of its content, like a `div` around it. For inline
content, give the tag the display you would give a wrapper:

```css
ta-3dfy.inline {
  display: inline-block;
}
```

The body follows the wrapped element, not the tag: a small button in a full-width `ta-3dfy` gets a
body of the button's size. A wrapper that paints nothing itself gives its body to the one box
inside that leads it: the largest painted box, when it covers a quarter of the wrapper and is
four times the next largest. A knob among its ticks and its label is then a cylinder with the
rest lying around it, not a slab the color of the page; a wrapper with no such box keeps the
slab. When the tag holds several elements, the body is the box of the tag itself, with square
corners. Text alone has no body at all (see [Text alone](#text-alone)).

When the content paints something but no opaque background, the body is a slab in the color of
what is behind it. Translucent content therefore sits on that slab rather than on the page: a
`backdrop-filter` on the content blurs the slab, not what lies under the object.

The tag takes the pose, so it is the box that what it wraps is placed against, as with any
transformed wrapper. An element placed with `position: absolute` therefore goes inside the tag
with its place given to the tag itself:

```html
<ta-3dfy class="mark-place"><span class="mark"></span></ta-3dfy>
```

```css
.mark-place {
  position: absolute;
  left: 50%;
  top: 10px;
  width: 6px;
  height: 19px;
}
.mark {
  display: block;
  height: 100%;
}
```

Wrapped the other way round, the element would be placed against a tag that has no size of its
own, and end up in its corner.

Nothing the component draws ever adds to the page's size. The drawing behind the content is
clipped to the page and to any scrolling box around it, and an object whose turned face would
reach past the page's edge is drawn a hair smaller instead of being cut.

Later elements are painted over an object's shadow and an object's shadow over earlier ones, as
with `box-shadow`.

## How it is drawn

- The face is the content, turned by a CSS transform under a CSS `perspective`.
- The body (walls, rounded back edge, floor shadow and glow) is drawn in WebGL 2 with the same
  camera, so face and body line up to the pixel. One WebGL context serves the whole page: every
  body of a frame is rendered into one sheet and copied to a flat canvas behind its content,
  which sits in the page's own stacking order.
- The light on the face and on the boxes inside is CSS laid over the content: inset shadows that
  follow each box's own corners, and gradients, driven by a handful of custom properties.
- A body is drawn again only when its pose, its content or its colors change. Scrolling draws
  nothing, objects away from the screen are not drawn and give their canvas's memory back, and a
  hidden tab gets no frames.
- A body in motion is drawn a little coarser (at most 1.5 canvas pixels per CSS px, fewer on a
  device that drops frames) and once more at the screen's full sharpness, up to 2, when it comes
  to rest. The content itself is always drawn by the browser at full sharpness.

## Accessibility and fallbacks

- Everything the component adds is `aria-hidden`, takes no focus and no pointer.
- Focus rings are the content's own and turn with it.
- `prefers-reduced-motion: reduce`: objects hold their view and do not move.
- `forced-colors: active` and print: objects are plain content, flat and unlit.
- Without WebGL 2, or when the GPU takes the context away, the pose and the light stay and the
  body is drawn as a stack of CSS shadows in the content's own color, with the same corners.

## Limits

- The walls take their colors from backgrounds, gradients (`linear-gradient`, `radial-gradient`),
  `<img>` and `<canvas>`. A CSS `background-image: url(…)`, a `conic-gradient` and a picture from
  another site served without CORS are left out; the walls then use the background color.
- The content is turned as one flat face: elements inside it do not float at depths of their own.
- `position: fixed` inside the content is placed against the object, as under any CSS transform.
