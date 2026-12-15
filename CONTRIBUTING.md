# Contributing

This repository holds UI component libraries for [Taggor](https://taggor.dev). Each library is a
folder with its own look; all of them share one `package.json`, one `taggor.json` and the rules
below.

```
libraries/<library>/         a library, with its own tag prefix
  components/<name>/         or pieces/<name>/ and blocks/<name>/, in a library split into groups
    src/index.tsx            the component: default export of defineTaggorComponent
    src/<logic>.ts           pure logic, no DOM (optional)
    src/messages/*.json      the component's own wording, one file per language
    __tests__/*.test.ts(x)   tests; never sent on publish
  shared/                    the library's shared folder: tokens, helpers, icons
  tests/                     tests of the library as a whole
  tags.ts                    typed props for the library's tags, for parents that draw them
test/                        test setup and helpers for every library (imported as #test/…)
scripts/                     repository scripts
taggor.json                  every component and shared folder (written by `npm run sync`)
```

A library with a group keeps a `taggor.json` of its own: its `group`, its shared folder and its
components (`components/<name>`). A larger one splits them into `pieces/` and `blocks/` with
`include: ["pieces", "blocks"]`, and each of those folders has a `taggor.json` of its `group` and
components. A piece is a component another one draws; a block is one nothing draws. `npm run sync`
fills the component lists and stops if a component sits in the wrong folder. A group is written in
lowercase: `frosted ledger`, `night drive`, `pieces`, `blocks`.

## Commands

```sh
npm install
npx playwright install chromium   # once: the browser of the *.browser.test.tsx files
npm run dev          # taggor dev: every component on a local page, with hot reload
npm run typecheck    # tsc over every library
npm test             # vitest: happy-dom, and Chromium for *.browser.test.tsx
npm run check        # taggor check: the publication gates, offline
npm run format       # prettier
npm run verify       # format check, then the three above
npm run sync         # rewrite taggor.json, tags.ts, the parts and the README tables
```

Restart `npm run dev` after adding a component: it reads `taggor.json` when it starts.

## The formula of a component

1. **One folder, one tag.** `libraries/night-drive/pieces/price-tag/` is `nd-price-tag`: the
   folder has no prefix, the `name` and `tag` have the library's.
2. **Build from the library.** Draw another component by writing its tag (`<nd-button />`); never
   copy its markup or styles. A piece becomes its own component when it means something alone (a
   button, a price, a plan card). What cannot be split stays in one component: a radio group with
   its radios, tabs with their panels, a combobox with its list, because ARIA references do not
   cross a shadow root.
3. **Shared code lives in `shared/`.** Tokens, base styles and the entrance (`theme`), opt-in style
   classes (`surfaces`: tile, title, chip, big number, error, tooltip, field, fold), motion
   (`motion`), icons and glyphs (`icons`, `glyphs`), the odometer (`roll`), numbers and formatting
   (`numbers`, `format`, `price`), charts (`charts`, `highlight`, `table`), text and wording
   (`text`, `wording`), keyboard (`keys`), state that follows a prop (`state`), child events and
   fields (`events`, `fields`), forms (`submit`, `honeypot`), pictures and links (`picture`),
   headings (`heading`), right-to-left (`direction`), popups in the top layer (`popup`) and the
   children's exported parts (`parts`, generated). Import by relative path; named exports only. If
   two components need the same helper, it moves there. Its tests live in `shared/__tests__/`; test
   files are never published.
4. **Props.** Text the site may change is a prop; the component's own wording is a message. Never
   name a prop `name`, `value`, `type`, `href`, `src` or `title`: use `heading`, `label`,
   `selected`, `amount`, `link`. A list of choices is `options`; the chosen id is `selected`, in the
   prop and in the detail of `change`; help under a field is `hint`. The exception is a form field
   (`formAssociated`), whose `value` is the value it starts with and submits, as on an `<input>`.
   Every component takes `theme` (`THEME_PROP`). A boolean defaults to false. A component with
   wording of its own (button texts, announcements, errors) takes `texts` (`textsProp(en)`) and
   reads it through `useTexts(context, props.texts)`, so a site can replace any of it. Every word
   the component writes by itself, visible or for screen readers, is a message (a navigation's name,
   a placeholder, an empty table's line), never a prop with a hidden default: props are the page's
   content and have none. Defaults are neutral, as in any library: a prop left out hides only its
   own part, never the whole component (an empty card or the bare control still shows), and a
   component never draws content of its own (`tests/visible.browser.test.ts` checks it). Sample
   content lives in the component's `preview.json` (props, slot HTML, CSS variables, in English),
   which only the test page of `taggor dev` and preview links read; a test renders every preview.
   A component never carries a mode for previews (a fake load, a form that stores nothing). The
   shared declarations keep the library uniform: `IMAGE_PROP` and `ALT_PROP` (a drawing of the
   component is the fallback of `image`), `levelProp` with `<Heading>`, `DISABLED_PROP`,
   `UNIT_PROP`, `DECIMALS_PROP`, `CURRENCY_PROP`, and `sizeProp` for any `size`: the same five
   steps everywhere (`xs` to `xl`, `md` by default), the controls on the heights of `CONTROL_PX`
   (28, 36, 46, 56, 66). A tag name is always written out: never build one at run time.
5. **Events.** A value the visitor changed is `change`; an activation is `press` (a button) or
   `select` (a choice among things); an action with a name of its own keeps it (`add`, `submit`,
   `toggle`). The detail names what changed, and never carries what a visitor typed. A component
   that other components draw declares its events `composed: false`, so they stop at the parent,
   which emits its own.
   A command from the page is a method (`show()`, `open()`, `close()`), never a prop that stands
   for one: its handler goes to `handle` on every render, and what the component tells the page
   still goes through events (a method answers only whether it ran). `change` says where a value
   or a position stands now, so it fires whoever moved it, the visitor or a method; every other
   event tells the page what the visitor did (`select`, `close` with its reason, `step`), so a
   method never fires it: the page knows what it called. State stays a prop (`selected`,
   `value`); a prop that only places the start (`start`) is read once.
6. **Children.** Write `exportparts={EXPORT_PARTS["nd-child"]}` on every child tag (`npm run sync`
   keeps `shared/parts.ts`), so the page can style the child through the parent. Pass props as on
   a page; listen with `on("nd-child:event", handler)`; pass
   `locale={locale}` so parent and child speak the same language; write fallback text inside the
   tag, for a child that never loads; stagger entrances with `style={{ "--nd-i": index }}`. A
   child that is a form field answers `value` on its element: read it with `fieldValue(ref)`. A
   parent that stops passing an optional text leaves an empty one behind, so a child treats a
   blank optional text as absent (`givenText`).
7. **Styles.** `styles: ({ cssVar }) => [baseStyles(cssVar), css(...)]`, where `css` is the
   template tag of `shared/css`. Class names need no prefix: the shadow root scopes them. Colors,
   radii and easings come from the tokens (`--g-…`), never literals. Public CSS variables are the
   library's three (`ND_CSS_VARS`); expose elements with `parts`. A class in the markup has a
   rule in the styles: a default state needs no class. A piece fills the width it is given; a
   block may set its own `max-width`.
   Use logical properties (`margin-inline-start`, `inset-inline-end`), never `left` or `right`;
   what shifts along x multiplies by `--nd-dir`, and arrow keys go through `directedKey`
   (`shared/direction`), so the component works right to left.
8. **Motion.** Entrances play once, on first sight (`useSeen` and `.nd-wait`); loops run only on
   screen (`useVisible`); every state rests on its final look under `prefers-reduced-motion`.
9. **Accessibility.** Follow the WAI-ARIA pattern of the widget; one tab stop per group; visible
   focus; a live region for what changes by itself; decorative graphics are `aria-hidden`.
10. **Tests.** Pure logic is tested as values (`__tests__/<logic>.test.ts`); the component is
    mounted with `mountComponent` and tested through what a visitor gets: roles, names, text,
    events. A parent's test registers its children (`registerChildren`) and reads through them.
    Tests run in happy-dom; what only a browser has (a real `File`, layout) goes in
    `__tests__/<name>.browser.test.tsx`, which runs in Chromium.
11. **Register it.** `npm run sync` adds it to `taggor.json`, to the library's `tags.ts` and to
    the tables of its `README.md` (from its `title` and `description`).

## Before a pull request

`npm run verify` passes, and the component was looked at in `npm run dev`, on the light and the
dark background.
