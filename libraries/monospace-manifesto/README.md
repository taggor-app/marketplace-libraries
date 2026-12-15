# Monospace Manifesto

A UI library for [Taggor](https://taggor.dev): 19 components set like well-made plain text. One
monospace family is the grid, one ink is the color, and the heaviest cut does the shouting. Every
tag starts with `mm-`.

Styles on the marketplace: Minimalism · Monochrome · Bold Typography.

## How it looks and moves

- **Type is the grid.** Every component uses the system's monospace face, so gaps are whole
  characters: a label reads like a comment (`// Country`), a field has a `>` prompt and a block
  caret, a check box is `[ ]` or `[x]`, a radio `( )` or `(*)`, a chip `#tag`, a switch two cells
  `0` and `1`.
- **One ink.** Text, rules, fills and focus are the same color. Chosen and pressed things invert
  into a block of ink with the text cut out of it.
- **Shape and words, never color alone.** There is no green and no red: an error is a dashed
  border, a `[!]` and a line of text behind an inverted `!`; a valid field types `[ok]`; a status
  is a glyph (● online, ◐ away, ■ busy, ○ offline). The glyphs are decoration, hidden from screen
  readers: the roles, states and texts carry the meaning.
- **Motion in steps.** Nothing slides smoothly: thumbs jump, popups print themselves a few lines at
  a time, text types itself in, the spinner turns `| / - \` in one cell. Under
  `prefers-reduced-motion` every state rests on its final look (the spinner keeps turning,
  slower, as the only sign that work goes on).

## Use it

A page uses a component by its tag, with its props as attributes:

```html
<mm-button label="Get started" icon="arrow-right"></mm-button>
<mm-text-field label="Email" kind="email" name="email" required></mm-text-field>
```

Array props such as `options` take JSON in the attribute:

```html
<mm-segmented-control
  options='[{"id":"day","label":"Day"},{"id":"week","label":"Week"}]'
></mm-segmented-control>
```

The pieces never draw each other: attach only the ones a site uses. The form fields
(`mm-text-field`, `mm-check-box`, `mm-toggle-switch`, `mm-radio-group`, `mm-select-menu`,
`mm-range-slider`, `mm-number-stepper`) submit with the `<form>` around them under their element's
`name`, and `mm-button` with `submit` submits that form.

## Theming

Three CSS variables, the same on every component, set on the tag or on anything around it:

| Variable         | Default                        | What it changes                                      |
| ---------------- | ------------------------------ | ---------------------------------------------------- |
| `--mm-accent`    | `light-dark(#111111, #ededed)` | The ink: text, rules, inverted blocks and focus.     |
| `--mm-on-accent` | `light-dark(#fafafa, #111111)` | Text and glyphs written on an inverted block of ink. |
| `--mm-radius`    | `3px`                          | Corner radius of every box; `0` for hard corners.    |

In this library the accent is the ink, so its default flips with the theme: dark ink on a light
page, light ink on a dark one. A site that sets its own `--mm-accent` (any color) gets a one-ink
library in that color; set `--mm-on-accent` with it so text on inverted blocks stays readable.

Every component takes `theme`: `auto` follows the page's `color-scheme`, `light` and `dark` force
one. Components have no background of their own, so they sit on whatever the page has; only the
floating parts (the list of `mm-select-menu`, the note of `mm-hover-tip`) are opaque.

## Components

| Tag                    | What it is                                                                                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mm-badge`             | **Badge.** A small label or count that is not pressed: a ruled tag or an inverted block, its tone said with a glyph (+, !, ×) instead of a color, or only a square dot.                                 |
| `mm-button`            | **Button.** A call-to-action button: brackets close in around the label on hover, an arrow icon jumps a character, and work in progress gives the label's place to a turning-bar spinner, then a check. |
| `mm-check-box`         | **Check box.** One box to tick, for a consent or a single option: [ ] turns to [x] with a faint tint, and a required box holds its form back with [!] and a message.                                    |
| `mm-chip`              | **Chip.** A #tag that is on or off: turning on, it inverts into a block of ink and its # becomes a *. As a plain chip it is a small action.                                                             |
| `mm-divider`           | **Divider.** A rule between content: a dashed line of ink, with an optional short text in the middle between slashes.                                                                                   |
| `mm-hover-tip`         | **Hover tip.** A short note next to a word or an info mark: an inverted block of text that prints itself on hover, focus or a press, on any side, wherever there is room.                               |
| `mm-icon-button`       | **Icon button.** A square button with one icon: ghost, outline or a block of ink, inverting under the pointer, with a named action.                                                                     |
| `mm-number-stepper`    | **Number stepper.** Minus, a number, plus in one ruled box: the digits tick, a held cell repeats and a limit answers with a one-character jolt.                                                         |
| `mm-progress-bar`      | **Progress bar.** A dotted track between two end marks that fills with cells of ink in steps; a full bar closes into one solid line and blinks twice.                                                   |
| `mm-radio-group`       | **Radio group.** One choice from a short list, as plain radios: ( ) turns to (*) with a faint tint, the arrow keys move the choice and a required group holds its form back.                            |
| `mm-range-slider`      | **Range slider.** A slider for one number: a block cursor on a dotted rule, ticks that turn heavy as the value passes and an inverted value block above the thumb while it is held.                     |
| `mm-segmented-control` | **Segmented control.** Two to five options in a ruled box, split by slashes: an inverted block jumps straight to the chosen one.                                                                        |
| `mm-select-menu`       | **Select menu.** A field that picks one option from a list: the list prints itself over the page, an inverted row with a > marks the active option and letters jump to one.                             |
| `mm-skeleton`          | **Skeleton.** A placeholder for content on its way: hatched lines of text, an avatar square or a block, with a block cursor that steps across each line.                                                |
| `mm-spinner`           | **Spinner.** Work in progress with no known end: one character cell between brackets where a bar turns around, a frame at a time.                                                                       |
| `mm-text-field`        | **Text field.** A form field set like a prompt: a comment label, a > and a block caret; validation answers in shapes and words, [ok] or a dashed border with [!], and an optional character counter.    |
| `mm-text-link`         | **Text link.** An inline link in the heaviest cut over a solid rule: it inverts into a block of ink under the pointer and an arrow icon jumps a character.                                              |
| `mm-toggle-switch`     | **Toggle switch.** A switch for one setting: two cells, 0 and 1, and an inverted block that jumps onto the one that holds.                                                                              |
| `mm-user-avatar`       | **User avatar.** The picture of a person in grays, or their initials in the heaviest cut, in a ruled square, with an optional status glyph that reads by shape, a name and a line.                      |

## Events

A value the visitor changed is `change`; an activation is `press` (a button, an icon button, a
plain chip). On a page the DOM event is `<tag>:<event>`, for example `mm-select-menu:change`. The
events never carry what a visitor typed: `mm-text-field:change` says only whether the text is
valid, and `mm-text-field:input` only that it changed.

## Languages

English and Brazilian Portuguese. A component speaks the page's language (`<html lang>`, or `lang`
on an element around it). Every component with wording of its own takes a `texts` prop: one text
per key, on top of the built-in ones, so a site can use any language. A `{placeholder}` such as
`{max}` is filled in the same way in a replacement text.

```html
<mm-spinner texts='{"loading":"Wird geladen"}'></mm-spinner>
```

## Right to left

Under `dir="rtl"` layouts mirror, arrows and chevrons point the other way, and the arrow keys and
drags swap sides.

## Missing props

A prop the page leaves out hides only its own part (an empty field, a switch with no label, a
ruled badge with no text); the component stays on the page. Sample content lives in each
component's `preview.json`, which `taggor dev` and preview links use and no site reads.
