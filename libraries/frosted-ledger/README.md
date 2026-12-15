# Frosted Ledger

A UI library for [Taggor](https://taggor.dev): 19 components made of frosted glass, with tight
corners, hairline edges and one cobalt accent, for a light or a dark page. Every tag starts with
`fl-`.

Styles on the marketplace: Glassmorphism · Neumorphism · Clean & Corporate.

## How it looks

Every control is a pane of frosted glass: it blurs whatever the page has behind it, carries a
hairline edge and a lit top, and casts a soft shadow. What a hand presses is carved into the glass
instead: fields, tracks, boxes and wells sit lower, and buttons sink into the glass when pressed.
Motion is short and exact: things settle, they do not bounce.

The glass stays opaque enough for its text to read on any page, and every edge that tells a
control apart (a box, a track, a field) keeps a contrast of 3:1 or more against a light or a dark
page. Lists and notes that float over the page go through the browser's top layer, so their blur
reaches whatever sits under them.

## How it is built

1. **Shared code** ([`shared/`](shared)): the design tokens and base styles, motion helpers,
   icons, number, keyboard and form helpers. Not components: code every component imports.
2. **Components** ([`components/`](components)): small pieces that each mean something alone.
   None of them draws another, so any of them can be put on a site by itself.

A page uses any component the same way: the tag, with its props as attributes.

```html
<fl-button label="Start free" link="https://example.com/signup"></fl-button>
<fl-select-menu label="Country" options='[{"id":"de","label":"Germany"}]'></fl-select-menu>
```

## Theming

Three CSS variables, the same on every component, set on the tag or on anything around it:

| Variable         | Default   | What it changes                                                                                                                     |
| ---------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `--fl-accent`    | `#2952e3` | Fills, highlights and focus.                                                                                                        |
| `--fl-on-accent` | `#ffffff` | Text and icons on top of the accent.                                                                                                |
| `--fl-radius`    | `14px`    | Corner radius of the large surfaces; the controls scale from it. Pills and round controls follow it too: 0 makes everything square. |

Every component takes `theme`: `auto` follows the page's `color-scheme`, `light` and `dark` force
one. Components have no background of their own: the glass blurs and tints whatever the page has
behind it, so they look their best over a page with some content or color under them.

## Components

| Tag                    | What it is                                                                                                                                                                   |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fl-badge`             | **Badge.** A small label or count on a pill of frosted glass, in five tones, or only a dot; past its most it shows 99+.                                                      |
| `fl-button`            | **Button.** A call-to-action button: a light follows the pointer, an arrow icon slides on hover, and work in progress folds the label into a spinner and then a drawn check. |
| `fl-check-box`         | **Check box.** One box to tick, for a consent or a single option: the accent floods the box, the check draws itself, and a required box holds its form back.                 |
| `fl-chip`              | **Chip.** A pill that is on or off: turning on, it grows to fit a check that slides in. As a plain chip it is a small action.                                                |
| `fl-divider`           | **Divider.** A rule between content: a groove engraved into the glass, across or between items of a row, with an optional label.                                             |
| `fl-hover-tip`         | **Hover tip.** A short note next to a word or an info mark: it springs in on hover, focus or a press, on any side, wherever there is room.                                   |
| `fl-icon-button`       | **Icon button.** A square glass button with one icon: ghost, outline or raised, that sinks when pressed, with a named action.                                                |
| `fl-number-stepper`    | **Number stepper.** Minus, a number, plus: the digits roll, a held button repeats and a limit answers with a rubber-band nudge.                                              |
| `fl-progress-bar`      | **Progress bar.** A track that fills with a spring; a full bar turns green and a light sweeps across it once.                                                                |
| `fl-radio-group`       | **Radio group.** One choice from a short list, as plain radios: a lit cobalt bead drops into the chosen well while the arrow keys move the choice.                           |
| `fl-range-slider`      | **Range slider.** A slider for one number: ticks light up as the value passes and a value bubble pops above the thumb and leans with the drag.                               |
| `fl-segmented-control` | **Segmented control.** Two to five options in a pill track: a raised thumb glides to the chosen one and stretches on the way.                                                |
| `fl-select-menu`       | **Select menu.** A field that picks one option from a list: the list springs open over the page, a highlight glides between rows and letters jump to an option.              |
| `fl-skeleton`          | **Skeleton.** A placeholder for content on its way: lines of text, a circle or a block, with a cool light that sweeps across in a wave.                                      |
| `fl-spinner`           | **Spinner.** Work in progress with no known end: a lit cobalt arc runs around a ring carved into the glass.                                                                  |
| `fl-text-field`        | **Text field.** A form field with a floating label, a focus ring that grows from the pointer, live validation with a drawn check and a rolling character counter.            |
| `fl-text-link`         | **Text link.** A link inside a line of text: cobalt words over a hairline that fills in under the pointer, with an optional icon.                                            |
| `fl-toggle-switch`     | **Toggle switch.** A switch for one setting: the thumb stretches as it travels, the accent floods the track and a check draws inside the thumb.                              |
| `fl-user-avatar`       | **User avatar.** The round picture of a person, or their initials on a tint that comes from the name, with an optional status dot, name and line.                            |

## Events

On a page the DOM event is `<tag>:<event>`, for example `fl-select-menu:change`.

- `change`: the visitor changed a value. The detail carries the new state: `checked`, `pressed`,
  `selected` or `value`.
- `press`: the visitor pressed `fl-button`, `fl-icon-button` or a `plain` `fl-chip`.
- `fl-text-field` keeps the typed text out of its events: `change` carries only `valid`, and
  `input` carries nothing and only says that the text changed.

## Languages

English and Brazilian Portuguese. A component speaks the page's language (`<html lang>`, or `lang`
on an element around it).

For any other language, or other wording, every component with texts of its own takes a `texts`
prop: one text per key, on top of the built-in ones. The keys are listed in the prop's
description.

```html
<fl-spinner texts='{"loading":"Wird geladen"}'></fl-spinner>
```

## Forms

`fl-text-field`, `fl-check-box`, `fl-toggle-switch`, `fl-select-menu`, `fl-radio-group`,
`fl-range-slider` and `fl-number-stepper` are form fields: inside a `<form>` they submit their
value under the element's `name`, each takes `disabled` and follows a disabled `<fieldset>`, and
the ones with `required` (`fl-text-field`, `fl-check-box`, `fl-select-menu`, `fl-radio-group`)
hold their form back while empty. `fl-button` with `submit` submits the form it is in.

## Right to left

Under `dir="rtl"` layouts mirror, arrows and chevrons point the other way, and the arrow keys and
drags swap sides.

## Missing props

A prop the page leaves out hides only its own part: the rest of the component still shows, a bare
control at least (an empty field, a switch with no label). Sample content lives in each
component's `preview.json`, which previews use and no site reads.
