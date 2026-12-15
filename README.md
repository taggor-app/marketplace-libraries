# Taggor marketplace libraries

Component libraries for [Taggor](https://taggor.dev), each with its own look. A library is a
folder of components that share tokens, helpers and a tag prefix, ready to publish to a Taggor
workspace and to list on the [marketplace](https://taggor.dev/marketplace) as a bundle.

| Library                                                | Prefix | Components | Look                                                               |
| ------------------------------------------------------ | ------ | ---------- | ------------------------------------------------------------------ |
| [Night Drive](libraries/night-drive)                   | `nd-`  | 70         | Physical depth, soft glows and spring motion in one accent.        |
| [Monospace Manifesto](libraries/monospace-manifesto)   | `mm-`  | 19         | Plain text set well: one monospace family, one ink, hard corners.  |
| [Frosted Ledger](libraries/frosted-ledger)             | `fl-`  | 19         | Frosted glass with tight corners, hairline edges and one accent.   |
| [Combo Breaker Arcade](libraries/combo-breaker-arcade) | `cb-`  | 19         | Arcade keys: chunky outlined caps that press down onto their edge. |
| [Third Axis](libraries/third-axis)                     | `ta-`  | 1          | Any element, wrapped, becomes a solid, lit 3D object.              |
| [Wandercat](libraries/wandercat)                       | `wc-`  | 1          | A cat that walks on the page, naps, hunts the pointer and purrs.   |
| [Micro Weather](libraries/micro-weather)               | `mw-`  | 2          | Snow and rain that settle on letters, boxes and pictures.          |

## Use it

```sh
npm install
npm run dev        # every component on a local page, with hot reload
```

`npm run dev` is `taggor dev`: it mounts each component with the real Taggor runtime, on a light
and a dark background, with panels for its props, its CSS variables and the events it emits. Open
one component with `npx taggor dev nd-pricing-plans`: the page then shows it with the components
it draws.

To put a library on your own sites, sign in (`npx taggor login`) and publish it to your
workspace:

```sh
npx taggor publish libraries/night-drive
```

That sends the library's shared folder first, then its components, and moves the `staging`
channel of each one; nothing reaches a live site until you attach and promote it. `taggor.json`
names no workspace on purpose: the CLI uses the one you are signed in to.

## How the repository is laid out

```
libraries/<library>/         a library, with its own tag prefix
  components/<name>/         or, in a library split into groups, pieces/<name>/ and blocks/<name>/
    src/index.tsx            the component
    src/<logic>.ts           pure logic, no DOM
    src/messages/*.json      its wording, one file per language
    preview.json             the sample content of its preview
    __tests__/               its tests; never sent on publish
  shared/                    the library's shared folder: tokens, helpers, icons
  tests/                     tests of the library as a whole
  tags.ts                    typed props of the library's tags, for the parents that draw them
  README.md                  the library's components and how to use them
test/                        test setup and helpers for every library (imported as #test/…)
scripts/                     repository scripts
taggor.json                  every component and shared folder (written by `npm run sync`)
```

One `package.json` and one `taggor.json` serve every library. A library with a group has a
`taggor.json` of its own, which the root one includes: it names the library's group and shared
folder and lists its components, or, in a library split into `pieces/` and `blocks/` (Night Drive),
includes those folders, each with a `taggor.json` of its group and components. `npm run sync` keeps
all of them in step with the folders. A component's folder has no prefix (`price-tag`); its tag
has the library's (`nd-price-tag`).

## Work on it

```sh
npm run verify       # format check, types, tests and the publication gates
npm test             # the tests alone (vitest)
npm run check        # taggor check: the publication gates, offline
npm run sync         # register the components found on disk
npm run format       # prettier
```

[CONTRIBUTING.md](CONTRIBUTING.md) has the formula every component follows: structure, props and
events, shared code, children, styles, motion, accessibility and tests.

## Add a library

Create its folder in `libraries/` with `components/`, `shared/`, a `tags.ts` and a `README.md`
(copy their outline from an existing library), add the folder and its tag prefix to `LIBRARIES` in
[`scripts/sync.mjs`](scripts/sync.mjs), and run `npm run sync`. Types, tests and `taggor dev` pick
it up from there.

## License

Free to use, change and share, in personal and commercial projects: MIT with the
[Commons Clause](https://commonsclause.com/). The one thing it does not allow is selling the
components themselves, or a product whose value is mostly them. See [LICENSE](LICENSE).
