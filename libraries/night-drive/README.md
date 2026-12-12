# Night Drive

A UI library for [Taggor](https://taggor.dev): 70 components with physical depth, soft glows
and spring motion, in one warm accent on a dark or a light page. Every tag starts with `nd-`.

Styles on the marketplace: 3D, Depth & Motion · Gradient & Aurora · Dark.

## How it is built

The library has three layers, and each one only uses the layers under it.

1. **Shared code** ([`shared/`](shared)): the design tokens and base styles, motion helpers, icons
   and glyphs, number, price, keyboard and form helpers. Not components: code every component
   imports.
2. **Pieces**: small components that mean something alone and that other components draw by
   writing their tag (`<nd-button />`, `<nd-price-tag />`).
3. **Blocks**: larger components built from pieces, or whole on purpose when their parts cannot be
   split (a radio group, tabs with their panels, a chart).

A page uses any of them the same way: the tag, with its props as attributes.

```html
<nd-pricing-plans currency="EUR" selected="monthly"></nd-pricing-plans>
<nd-button label="Start free" link="https://example.com/signup"></nd-button>
```

A component that draws others needs them on the same site: attach its pieces too (the "Built
from" column says which).

## Theming

Three CSS variables, the same on every component, set on the tag or on anything around it:

| Variable         | Default   | What it changes                                                  |
| ---------------- | --------- | ---------------------------------------------------------------- |
| `--nd-accent`    | `#ff6a1f` | Fills, highlights and focus.                                     |
| `--nd-on-accent` | `#1b0f06` | Text and icons on top of the accent.                             |
| `--nd-radius`    | `22px`    | Corner radius of the large surfaces; smaller ones scale from it. |

Every component takes `theme`: `auto` follows the page's `color-scheme`, `light` and `dark` force
one. Components have no background of their own, so they sit on whatever the page has.

## Pieces

| Tag                    | What it is                                                                                                                                                                                   |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nd-button`            | **Button.** A call-to-action button: a light follows the pointer, an arrow icon slides on hover, and work in progress folds the label into a spinner and then a drawn check.                 |
| `nd-check-box`         | **Check box.** One box to tick, for a consent or a single option: the accent floods the box, the check draws itself, and a required box holds its form back.                                 |
| `nd-check-list`        | **Check list.** A list of short lines whose checks draw themselves one after the other on first sight.                                                                                       |
| `nd-chip`              | **Chip.** A pill that is on or off: turning on, it grows to fit a check that slides in. As a plain chip it is a small action.                                                                |
| `nd-choice-group`      | **Choice group.** Choices as tiles, one or many: the tint spreads from the press, the check strokes itself in and the radio dot springs.                                                     |
| `nd-date-field`        | **Date field.** A field that picks a day from a calendar: it springs open over the page, the month slides as it changes and the arrow keys walk the days.                                    |
| `nd-delta-chip`        | **Delta chip.** How much a number changed: a small pill, green or red, with a triangle that points up or down.                                                                               |
| `nd-disclosure-row`    | **Disclosure row.** A heading that opens the text under it with a spring: the text rises in, an accent line draws down its side and the plus turns into a minus.                             |
| `nd-icon-button`       | **Icon button.** A round button with one icon: ghost, outline or raised, with a named action.                                                                                                |
| `nd-number-stepper`    | **Number stepper.** Minus, a number, plus: the digits roll, a held button repeats and a limit answers with a rubber-band nudge.                                                              |
| `nd-plan-card`         | **Plan card.** One plan of a pricing table: name, pitch, a price that rolls, what it includes and a button. A featured plan is ringed by a moving light.                                     |
| `nd-price-tag`         | **Price tag.** A price with a small currency symbol, digits that roll when the amount changes and a short text after them.                                                                   |
| `nd-progress-bar`      | **Progress bar.** A track that fills with a spring; a full bar turns green and a light sweeps across it once.                                                                                |
| `nd-range-slider`      | **Range slider.** A slider for one number: ticks light up as the value passes and a value bubble pops above the thumb and leans with the drag.                                               |
| `nd-segmented-control` | **Segmented control.** Two to five options in a pill track: a raised thumb glides to the chosen one and stretches on the way.                                                                |
| `nd-select-menu`       | **Select menu.** A field that picks one option from a list: the list springs open over the page, a highlight glides between rows and letters jump to an option.                              |
| `nd-sparkline`         | **Sparkline.** The shape of a series in one small line: it draws itself on first sight, bends into the new shape when the series changes, and the pointer or the arrow keys show each point. |
| `nd-success-panel`     | **Success panel.** What a form shows once it is done: a round mark that lands with a spring while its check draws itself, a heading and a line of text.                                      |
| `nd-text-field`        | **Text field.** A form field with a floating label, a focus ring that grows from the pointer, live validation with a drawn check and a rolling character counter.                            |
| `nd-user-avatar`       | **User avatar.** The round picture of a person, or their initials on a tint that comes from the name, with an optional status dot, name and line.                                            |

## Blocks built from pieces

| Tag                  | What it is                                                                                                                                                                                                    | Built from                                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `nd-accordion-list`  | **Accordion list.** Rows of questions that open with a spring to show their answers, one at a time or several at once.                                                                                        | `nd-disclosure-row`                                                                                                    |
| `nd-article-card`    | **Article card.** A card for a post or a guide: it rises on first sight, its picture wakes up with a rising sun and its title, text and button come in one after the other.                                   | `nd-button`                                                                                                            |
| `nd-aurora-headline` | **Aurora headline.** A hero headline whose last word rotates in a flowing accent gradient, with a supporting line and one or two buttons.                                                                     | `nd-button`                                                                                                            |
| `nd-card-slider`     | **Card slider.** A horizontal slider of cards with SVG pictures: drag, swipe or use the arrows; the cards scale and shift with their distance from the center.                                                | `nd-icon-button`                                                                                                       |
| `nd-cart-summary`    | **Cart summary.** A small cart: quantity steppers, totals that roll, a promo code that applies with a drawn check and a bar toward free shipping.                                                             | `nd-button`, `nd-icon-button`, `nd-number-stepper`, `nd-price-tag`, `nd-progress-bar`, `nd-text-field`                 |
| `nd-empty-state`     | **Empty state.** An empty state with a small SVG scene that assembles itself on first sight and floats on hover, a title, a text and an action button.                                                        | `nd-button`                                                                                                            |
| `nd-file-drop`       | **File drop.** A field that takes files, dropped on it or chosen from the device: the zone lifts under a file, each file lists with its size, and it submits with its form.                                   | `nd-icon-button`                                                                                                       |
| `nd-filter-chips`    | **Filter chips.** Selectable chips: a selected chip grows to fit a check that slides in, and a clear chip with a rolling count appears.                                                                       | `nd-chip`                                                                                                              |
| `nd-icon-marquee`    | **Icon marquee.** Two rows of pills with small SVG icons that drift in opposite directions between faded edges, only while on screen, and pause on hover and focus.                                           | `nd-icon-button`                                                                                                       |
| `nd-image-gallery`   | **Image gallery.** A grid of pictures that open large over the page: arrows, keys and a swipe move through them, and a press zooms in where it lands.                                                         | `nd-icon-button`                                                                                                       |
| `nd-kpi-card`        | **KPI card.** A metric tile: a number that rolls, a change chip and a sparkline that draws; a period switch morphs the sparkline and rolls the number to that period's value.                                 | `nd-delta-chip`, `nd-segmented-control`, `nd-sparkline`                                                                |
| `nd-line-chart`      | **Line chart.** A line chart of one series: the line draws itself, the area fades up, and the pointer or the arrow keys scrub a point with a tooltip that follows.                                            | `nd-delta-chip`                                                                                                        |
| `nd-modal-dialog`    | **Modal dialog.** A window over the page for a question or a short task: it springs in over a blurred backdrop, keeps the focus inside and closes on Escape.                                                  | `nd-button`, `nd-icon-button`                                                                                          |
| `nd-notice-banner`   | **Notice banner.** A message that stays on the page: four tones with a mark that draws itself, an optional action and a close control that folds it away.                                                     | `nd-icon-button`                                                                                                       |
| `nd-plan-slider`     | **Plan slider.** A usage slider with one stop per tier: the price rolls, the plan name slides and the included features redraw their checks as it moves.                                                      | `nd-check-list`, `nd-price-tag`, `nd-range-slider`                                                                     |
| `nd-pricing-plans`   | **Pricing plans.** Plan cards under a monthly and yearly switch: prices roll digit by digit and the featured plan is ringed by a moving light.                                                                | `nd-plan-card`, `nd-segmented-control`                                                                                 |
| `nd-product-card`    | **Product card.** A product card with a picture drawn in code: swatches recolor it, sizes resize it, the price rolls and the add button confirms with a check.                                                | `nd-button`, `nd-price-tag`, `nd-segmented-control`                                                                    |
| `nd-quote-card`      | **Quote card.** What a customer said, with who said it: the words rise and the optional stars fill one after the other.                                                                                       | `nd-user-avatar`                                                                                                       |
| `nd-radial-gauge`    | **Radial gauge.** A dial for one number on a scale: the arc sweeps, the ticks light up and the number counts up on first sight.                                                                               | `nd-delta-chip`                                                                                                        |
| `nd-score-survey`    | **Score survey.** A 0 to 10 recommendation scale with a gliding selection; a follow-up question slides open and sending folds into a thanks.                                                                  | `nd-button`, `nd-success-panel`, `nd-text-field`                                                                       |
| `nd-search-suggest`  | **Search suggest.** A search field with suggestions: the list filters as you type, or shows the results the site finds; the match is highlighted and an active row glides with the arrow keys.                | `nd-chip`, `nd-icon-button`                                                                                            |
| `nd-side-drawer`     | **Side drawer.** A panel that slides over the page from an edge, for a menu, filters or a cart: it slides in against its edge over a blurred backdrop, keeps the focus inside and closes on Escape or a drag. | `nd-button`, `nd-icon-button`                                                                                          |
| `nd-signup-inline`   | **Inline signup.** An e-mail field and a button in one pill: on submit the button folds into a spinner and a check and the field becomes a confirmation line.                                                 | `nd-button`                                                                                                            |
| `nd-site-nav`        | **Site nav.** The bar at the top of a site: brand, main links and one call to action; on a narrow bar the links fold into a panel behind a menu button.                                                       | `nd-button`                                                                                                            |
| `nd-step-form`       | **Step form.** A form in steps the page defines: the progress bar morphs, steps slide in the travel direction, answers are checked before moving on and a drawn check closes it.                              | `nd-button`, `nd-check-box`, `nd-choice-group`, `nd-date-field`, `nd-select-menu`, `nd-success-panel`, `nd-text-field` |
| `nd-toast-stack`     | **Toast stack.** Notifications the page raises with show(): they spring in and pile up as a depth stack at an edge of the screen, with a draining time line, a close button and swipe to dismiss.             | `nd-icon-button`                                                                                                       |

## Blocks in one piece

| Tag                   | What it is                                                                                                                                                                                                            |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nd-action-menu`      | **Action menu.** A button that opens a short list of actions: the menu springs open over the page, the arrows move between items and Escape closes it.                                                                |
| `nd-bar-chart`        | **Bar chart.** A bar chart of one series: the bars grow one after the other with a spring, the tallest in the accent, and a hovered or focused bar lifts and shows its value.                                         |
| `nd-breadcrumb-trail` | **Breadcrumb trail.** Where a page sits in the site, as a row of links that come in one after the other; the last item is the page itself.                                                                            |
| `nd-code-field`       | **Code field.** A short code in a row of boxes, for a verification or a coupon: each character springs into its box, a pasted or filled-in code lands at once, and the page's check shows as a spinner, then a check. |
| `nd-countdown-timer`  | **Countdown timer.** The time left until a moment: days, hours, minutes and seconds on tiles whose digits roll as they change, lighting up when the moment comes.                                                     |
| `nd-data-table`       | **Data table.** Rows and columns of the page's data: headings that sort on a press, figures that line up, rows that rise in turn and a region that scrolls sideways.                                                  |
| `nd-dial-knob`        | **Dial knob.** A rotary knob for one number: drag around it or use the arrow keys, the ticks light up to the value and the number rolls in the center.                                                                |
| `nd-donut-chart`      | **Donut chart.** A donut chart of the parts of a whole: segments sweep in while the total counts up, and a hovered, focused or pinned segment shows its value and share in the center.                                |
| `nd-feature-grid`     | **Feature grid.** A grid of what a product does: each tile has a glyph, a heading and a sentence, rises in turn and lights up under the pointer.                                                                      |
| `nd-heatmap-calendar` | **Heatmap calendar.** A calendar heatmap: a grid of weeks by weekdays whose cells light up in a diagonal wave, with a ring and a tooltip that follow the pointer or the arrow keys.                                   |
| `nd-hover-tip`        | **Hover tip.** A short note next to a word or an info mark: it springs in on hover, focus or a press, on any side, wherever there is room.                                                                            |
| `nd-orbit-rings`      | **Orbit rings.** A center node with rings of small icon nodes that orbit it slowly; a node under the pointer or focus comes forward and shows its label.                                                              |
| `nd-page-steps`       | **Page steps.** The pagination of a list: previous, next and the page numbers, with gaps for the pages left out and an accent that marks the current one.                                                             |
| `nd-progress-rings`   | **Progress rings.** Up to three goals as concentric rings that sweep to their values with a spring; a hovered, focused or pinned legend row brings its ring forward.                                                  |
| `nd-rolling-number`   | **Rolling number.** A number shown as an odometer: each digit rolls to its place with a spring when the amount changes.                                                                                               |
| `nd-site-footer`      | **Site footer.** The foot of a site: brand, a line about it, columns of links that come in one after the other and a closing note with the year.                                                                      |
| `nd-skeleton`         | **Skeleton.** A placeholder for content on its way: lines of text, a circle or a block, with a warm light that sweeps across in a wave.                                                                               |
| `nd-star-rating`      | **Star rating.** Five stars that fill in sequence with a spring pop; choosing bursts a few sparks, changes the caption and stores the score.                                                                          |
| `nd-step-timeline`    | **Step timeline.** The steps of a process: the line draws itself up to the current step, done steps get a check that strokes in and the current one a ring that breathes.                                             |
| `nd-tab-bar`          | **Tab bar.** Tabs with an indicator that glides and stretches between them, over panels that cross-fade with a short slide.                                                                                           |
| `nd-tab-panel`        | **Tab panel.** One panel of a tab bar, written inside it: its label names the tab and its content can be anything; it slides in when its tab is chosen.                                                               |
| `nd-tilt-card`        | **Tilt card.** A card that leans in 3D toward the pointer, with a moving glare and inner layers that shift at different depths.                                                                                       |
| `nd-toggle-switch`    | **Toggle switch.** A switch for one setting: the thumb stretches as it travels, the accent floods the track and a check draws inside the thumb.                                                                       |
| `nd-vote-poll`        | **Vote poll.** A one-question poll: choosing an option turns the list into bars that fill to their share while the percentages count up.                                                                              |

## Events

A value the visitor changed is `change`; an activation is `press` (a button) or `select` (a choice
among things); an action with a name of its own keeps it (`add`, `submit`, `toggle`, `checkout`).
On a page the DOM event is `<tag>:<event>`, for example `nd-pricing-plans:select`. The events of a
piece stop at the block that draws it; the block emits its own.

## Methods

What the page tells a component to do is a method on its element. Each answers a promise of
`{ ok: true }`, or `{ ok: false, error }` when it could not run.

```js
const toasts = document.querySelector("nd-toast-stack");
await toasts.show({ kind: "success", heading: "Order sent" });
```

- `nd-toast-stack`: `show({ kind, heading, text })`
- `nd-modal-dialog` and `nd-side-drawer`: `open()`, `close()`
- `nd-image-gallery`: `open({ index })`, `close()`
- `nd-card-slider`: `next()`, `previous()`, `go({ index })`
- `nd-code-field`: `clear()`
- `nd-step-form`: `reset()`

`change` fires whoever moved the value, the visitor or a method; the other events tell what the
visitor did, so a method never fires them.

## Languages

English and Brazilian Portuguese. A component speaks the page's language (`<html lang>`, or `lang`
on an element around it).

For any other language, or other wording, every component with texts of its own takes a `texts`
prop: one text per key, on top of the built-in ones. The keys are listed in the prop's description;
a text that counts something ("{n} votes") keeps its `{placeholders}`: one that leaves any out is
not used, so the number never disappears from the page, and the component's own text shows
instead.

```html
<nd-pricing-plans texts='{"monthly":"Monatlich","yearly":"Jährlich"}'></nd-pricing-plans>
```

## Pictures and links

A component that ships a drawing of its own (`nd-tilt-card`, `nd-empty-state`,
`nd-article-card`, `nd-product-card`, the cards of `nd-card-slider`) keeps it, and takes
`image` and `alt` for a picture of the page in its place. `nd-tilt-card` picks among its drawings
with `art`, `nd-empty-state` with `variant`. The pills of `nd-icon-marquee` and the nodes of
`nd-orbit-rings` take an `image` (a logo) in place of a built-in icon.

Buttons and cards take `link`, relative (`/pricing`) or absolute.

## Headings, slots and parts

- `level` (1 to 6) sets the level of a component's heading, to fit the page's outline.
- `nd-accordion-list` takes `nd-disclosure-row` elements written inside it, after the rows of
  `items`, and each written row takes any content (links, lists, pictures) in place of its
  `text`.
- `nd-tab-bar` takes `nd-tab-panel` elements written inside it, after the tabs of `tabs`: each
  one's `label` names its tab, and it takes any content.
- A block passes the parts of its pieces on: `nd-cart-summary::part(button-button)` styles the
  button inside the cart. The name is `<piece>-<part>`.

## Forms and numbers

Every form field takes `disabled` and follows a disabled `<fieldset>`. `nd-text-field` has the
kinds text, email, tel, url, number and password, and `autocomplete`. Numbers take `unit` (a sign
sticks to the number, a word gets a space) and, in charts, `decimals`; percentages and plurals
follow the page's language.

## Right to left

Under `dir="rtl"` layouts mirror, arrows and chevrons point the other way, and the arrow keys
and drags swap sides. The charts keep their left-to-right axis.

## Previews

A prop the page leaves out hides only its own part: the rest of the component still shows, an
empty card or a bare control at least (an empty field, a switch with no label), and nothing of
its own ends up on a page that forgot its data. Only a closed overlay, or a component that is
nothing but its list, shows nothing until it has something to show. Each component has a
`preview.json` beside it with sample content in English, which the test page of `taggor dev` and
preview links start from and no site reads. Nothing exists only for previews: a form stores what
it is sent, and `taggor dev` keeps that in its own local data.
