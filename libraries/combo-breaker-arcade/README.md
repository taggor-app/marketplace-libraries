# Combo Breaker Arcade

A UI library for [Taggor](https://taggor.dev): 19 components that work like the keys of an arcade
cabinet. Chunky rounded caps with a thick outline sit on a hard, flat edge, and a press pushes them
down onto it. A finished job pays out coins, a ticked box earns a few stars, and the switch has eyes.
Every tag starts with `cb-`.

Styles on the marketplace: Neo-brutalism · Vibrant · Playful & Gamified.

Each component stands alone and draws no other: a page uses it by its tag, with its props as
attributes.

```html
<cb-button label="Start playing" icon="arrow-right"></cb-button>
<cb-progress-bar progress="70" label="Level 7"></cb-progress-bar>
```

## Theming

Three CSS variables, the same on every component, set on the tag or on anything around it:

| Variable         | Default   | What it changes                                                                                                                                  |
| ---------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `--cb-accent`    | `#5b45ff` | The key color, fills and focus. The play colors are rotated from it.                                                                             |
| `--cb-on-accent` | `#ffffff` | Text and icons on top of the accent.                                                                                                             |
| `--cb-radius`    | `16px`    | Corner radius of the keys and the large surfaces; smaller ones scale from it. Pills and round controls follow it too: 0 makes everything square. |

The four play colors (lime, tangerine, bubblegum and aqua) are not variables of their own. They are
turned from `--cb-accent` in OKLCH, so a site that sets one color gets a whole set that matches it.
In a browser that cannot rotate a color, they fall back to fixed colors.

Every component takes `theme`: `auto` follows the page's `color-scheme`, `light` and `dark` force
one. Components have no background of their own around their controls, so they sit on whatever the
page has.

## Motion

Keys press down onto their edge, and things land with a spring that overshoots once. Coins and
stars fly only when a state changes after the component is on the page:

- a button that reaches `done`;
- a box the visitor ticks;
- a chip that turns on;
- a progress bar that fills.

They never fly for a component that mounts already in that state, and they stay inside the
component. Under `prefers-reduced-motion` every state rests on its final look,
no particles fly, and the spinner's tokens only pulse.

## Components

| Tag                    | What it is                                                                                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cb-badge`             | **Badge.** A small label or count on a chunky outlined pill, in five tones, or only a dot; a new count pops in, and past its most it shows 99+.                                                         |
| `cb-button`            | **Button.** A call-to-action button shaped like an arcade key: it presses down onto its edge, an arrow hops ahead on hover, and work in progress folds into hopping dots, then a check and a few coins. |
| `cb-check-box`         | **Check box.** One box to tick, for a consent or a single option: a small key that presses down, turns lime with a popping check and a few stars, and a required box holds its form back.               |
| `cb-chip`              | **Chip.** A small key that is on or off: it presses down, and turning on it goes lime, grows to fit a check that pops in and throws a few stars. As a plain chip it is a small action.                  |
| `cb-divider`           | **Divider.** A rule between content: a thick rounded bar in the edge color, with an optional label on a chunky pill.                                                                                    |
| `cb-hover-tip`         | **Hover tip.** A short note next to a word or a round info key: a small outlined card pops out on hover, focus or a press, on any side, wherever there is room.                                         |
| `cb-icon-button`       | **Icon button.** A round arcade key with one icon: ghost, outline or raised, pressed down onto its edge, with a named action.                                                                           |
| `cb-number-stepper`    | **Number stepper.** Minus, a number, plus: two round keys press down and repeat while held, the digits roll in a sunken well, and a limit answers with a rubber-band nudge.                             |
| `cb-progress-bar`      | **Progress bar.** An XP bar: a thick outlined track that fills with a bounce, ticked every tenth at the larger sizes; a bar that fills up turns lime and throws coins and stars.                        |
| `cb-radio-group`       | **Radio group.** One choice from a short list, as plain radios: small round keys that press down, and the chosen one turns the accent as a white pip pops in.                                           |
| `cb-range-slider`      | **Range slider.** A slider for one number: a round key rides a thick filled track, tick pegs pop up as the value passes and a value tag pops above the thumb and leans with the drag.                   |
| `cb-segmented-control` | **Segmented control.** Two to five options in a sunken well: the chosen one is an accent key that hops to it with a spring and lands on its edge.                                                       |
| `cb-select-menu`       | **Select menu.** A field that picks one option from a list: the key presses down, the list pops out over the page, an accent key glides between rows and letters jump to an option.                     |
| `cb-skeleton`          | **Skeleton.** A placeholder for content on its way: lines of text, an avatar tile or a block, in sunken wells where arcade loading stripes march along.                                                 |
| `cb-spinner`           | **Spinner.** Work in progress with no known end: three outlined tokens in the accent and the play colors hop in turn, like a game that is loading.                                                      |
| `cb-text-field`        | **Text field.** A form field with a bold label over an inset slot: the outline lights up on focus, a lime check pops in when the value is right, a wrong value shakes, and a counter rolls.             |
| `cb-text-link`         | **Text link.** A link inside a line of text: bold accent words over a thick underline that the accent floods on hover, with an optional icon that hops the way it points.                               |
| `cb-toggle-switch`     | **Toggle switch.** A switch for one setting: a round thumb with eyes looks the way it goes, hops across the track with a spring and smiles when the switch is on, as the accent fills the track.        |
| `cb-user-avatar`       | **User avatar.** The picture of a person as a player tile, or their initials on a bright color that comes from the name, on a hard edge, with an optional status dot, name and line.                    |

## Events, forms and languages

Every component follows the same rules:

- A value the visitor changed is `change`, a press is `press`, and the DOM event on a page is
  `<tag>:<event>` (`cb-chip:change`). `cb-text-field` never sends its text: its `change` carries
  only whether the text is valid, and `input` says that the text changed.
- Form fields (`text-field`, `check-box`, `toggle-switch`, `select-menu`, `radio-group`,
  `range-slider`, `number-stepper`) submit with their `<form>`, under the element's `name`.
- Components speak English and Brazilian Portuguese, following `<html lang>`. Every text of a
  component's own can be replaced through its `texts` prop.

## Missing props

A prop the page leaves out hides only its own part; a component never fills in sample content.
Sample content in English lives in each component's `preview.json`, which the `taggor dev` test
page and preview links use and sites never read.
