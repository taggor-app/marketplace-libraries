/**
 * Tab bar (`nd-tab-bar`): tabs over their panels.
 *
 * - an indicator (a line or a raised pill) that glides to the selected tab and stretches on the
 *   way: it is measured from the tab itself, so tabs of any width work, and measured again when
 *   the bar is resized;
 * - panels that cross-fade with a short slide from the side the selection moved to, stacked in one
 *   cell so the height never jumps;
 * - the WAI-ARIA tabs pattern: `tablist`, one tab stop, left and right arrows that wrap, Home and
 *   End, each panel tied to its tab;
 * - a bar that scrolls sideways inside itself when the tabs do not fit;
 * - panels of plain text from `tabs`, and panels of any content written inside the bar as
 *   `nd-tab-panel` elements, which come after them: each one's `label` names its tab.
 *
 * A tab of `tabs` and its panel point at each other by id (`aria-controls`, `aria-labelledby`).
 * A written panel lives in the page, and ids do not cross a shadow root: it is named after its
 * tab instead (`aria-label`).
 */
import { defineTaggorComponent, prop } from "@taggor/component";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";

import { css, cx } from "../../../shared/css";
import { focusNth, rovingIndex } from "../../../shared/keys";
import { useSeen } from "../../../shared/motion";
import { givenText } from "../../../shared/text";
import { directedKey } from "../../../shared/direction";
import { baseStyles, ND_CSS_VARS, rootClass, THEME_PROP } from "../../../shared/theme";

import { indexOfTab, inkInsets, VARIANTS } from "./tabs";
import type { Insets, Tab } from "./tabs";

/** The `nd-tab-panel` elements written inside the bar, in order; anything else there is left out. */
const writtenPanels = (slot: HTMLSlotElement | null): HTMLElement[] =>
  (slot?.assignedElements() ?? []).filter(
    (element): element is HTMLElement => element.localName === "nd-tab-panel",
  );

/** A tab of the bar: from `tabs`, or from a written panel (`panel`). */
interface Shown extends Tab {
  readonly panel?: HTMLElement;
}

export default defineTaggorComponent({
  name: "nd-tab-bar",
  tag: "nd-tab-bar",
  title: "Tab bar",
  description:
    "Tabs with an indicator that glides and stretches between them, over panels that cross-fade with a short slide.",
  props: {
    tabs: prop.array({
      description:
        "Tabs with a plain text panel: an id, a label and the text. For panels with links, lists or pictures, write nd-tab-panel elements inside the bar; they come after these.",
      items: {
        type: "object",
        fields: {
          id: { type: "string", minLength: 1, maxLength: 40 },
          label: { type: "string", minLength: 1, maxLength: 30 },
          text: { type: "string", maxLength: 600 },
        },
        required: ["id", "label"],
      },
      maxItems: 8,
    }),
    selected: prop.string({
      maxLength: 40,
      description:
        "The id of the selected tab (a written panel's id attribute); the first when missing.",
    }),
    variant: prop.enum({
      values: [...VARIANTS],
      default: "underline",
      description: "A line under the selected tab or a raised pill behind it.",
    }),
    label: prop.string({
      maxLength: 60,
      description: "What the tabs are about, read by screen readers only (it shows nowhere).",
    }),
    theme: THEME_PROP,
  },
  events: {
    change: {
      description: "The visitor selected another tab.",
      detail: {
        type: "object",
        fields: { selected: { type: "string", maxLength: 40 } },
        required: ["selected"],
      },
    },
  },
  slots: {
    default: {
      description:
        "nd-tab-panel elements, each with a label and any content; they come after the tabs of tabs.",
    },
  },
  parts: {
    list: { description: "The bar of tabs." },
    tab: { description: "Each tab." },
    indicator: { description: "The line or pill on the selected tab." },
    panel: { description: "Each panel." },
  },
  cssVars: { ...ND_CSS_VARS },
  styles: ({ cssVar }) => [
    baseStyles(cssVar),
    css`
      .root {
        display: grid;
        gap: 4px;
        width: 100%;
        max-width: 532px;
        padding: 6px;
        margin-inline: auto;
        container-type: inline-size;
      }
      .list {
        overflow-x: auto;
        scrollbar-width: none;
        overscroll-behavior-x: contain;
      }
      .list::-webkit-scrollbar {
        display: none;
      }
      .row {
        --l: 0px;
        --r: 0px;
        position: relative;
        display: flex;
        gap: 2px;
        width: max-content;
        min-width: 100%;
      }
      .root.v-underline .row {
        box-shadow: inset 0 -1px 0 var(--g-line);
      }
      .root.v-pill .list {
        border-radius: 999px;
        background-color: var(--g-fill2);
        box-shadow: inset 0 0 0 1px var(--g-line);
      }
      .root.v-pill .row {
        padding: 4px;
      }
      .tab {
        position: relative;
        flex: none;
        display: grid;
        place-items: center;
        height: 44px;
        padding: 0 14px;
        font: inherit;
        font-size: 14.5px;
        font-weight: 600;
        letter-spacing: -0.005em;
        white-space: nowrap;
        color: var(--g-ink2);
        background-color: transparent;
        border: 0;
        border-radius: var(--g-r3) var(--g-r3) 0 0;
        cursor: pointer;
        transition:
          color 0.25s linear,
          background-color 0.2s linear;
      }
      .tab span {
        display: block;
        transition: transform 0.4s var(--g-spring);
      }
      .tab:active span {
        transform: scale(0.94);
      }
      .tab:hover,
      .tab[aria-selected="true"] {
        color: var(--g-ink);
      }
      .root.v-underline .tab:hover {
        background-color: var(--g-fill);
      }
      .tab:focus-visible {
        outline-offset: -3px;
      }
      .root.v-pill .tab {
        flex: 1 0 auto;
        height: 38px;
        border-radius: 999px;
      }
      /* Each edge of the indicator has its own timing, set by the direction of the move: the leading edge is quick, the trailing one lands late with the spring, so it stretches as it glides. */
      .ink {
        position: absolute;
        left: var(--l);
        right: var(--r);
        bottom: 0;
        height: 2.5px;
        border-radius: 2.5px 2.5px 0 0;
        background-color: var(--g-a);
        box-shadow: 0 -4px 12px var(--g-a-glow);
        opacity: 0;
        transition:
          left 0.65s var(--g-spring) 0.1s,
          right 0.24s var(--g-out),
          opacity 0.3s linear;
        pointer-events: none;
      }
      .root.back .ink {
        transition:
          left 0.24s var(--g-out),
          right 0.65s var(--g-spring) 0.1s,
          opacity 0.3s linear;
      }
      .root.v-pill .ink {
        top: 4px;
        bottom: 4px;
        height: auto;
        border-radius: 999px;
        background-color: var(--g-raise);
        box-shadow:
          var(--g-shadow),
          inset 0 0 0 0.5px var(--g-line);
      }
      .root.placed .ink {
        opacity: 1;
      }
      .root.nd-wait .ink {
        opacity: 0;
      }
      .panels {
        display: grid;
        overflow: hidden;
      }
      .panel {
        grid-area: 1 / 1;
        min-width: 0;
        padding: 14px 8px 6px;
        border-radius: var(--g-r3);
        opacity: 0;
        visibility: hidden;
        transform: translateX(calc(18px * var(--nd-dir)));
        transition:
          opacity 0.22s linear,
          transform 0.5s var(--g-out),
          visibility 0s 0.22s;
      }
      .panel.before {
        transform: translateX(calc(-18px * var(--nd-dir)));
      }
      .panel.on {
        opacity: 1;
        visibility: visible;
        transform: translateX(0);
        transition:
          opacity 0.4s 0.1s var(--g-out),
          transform 0.6s 0.06s var(--g-spring),
          visibility 0s;
      }
      .root.nd-wait .panel.on {
        opacity: 0;
        transform: translateY(10px);
      }
      .panel p {
        margin: 0;
        font-size: 15px;
        line-height: 1.55;
        color: var(--g-ink2);
      }
      .panel:focus-visible {
        outline-offset: -2px;
      }
      ::slotted(nd-tab-panel) {
        grid-area: 1 / 1;
        min-width: 0;
      }
      ::slotted(:not(nd-tab-panel)) {
        display: none;
      }
      @container (max-width: 340px) {
        .tab {
          padding: 0 11px;
          font-size: 14px;
        }
      }
    `,
  ],
  render: (props, context) => {
    const { part, emit } = context;
    const root = useRef<HTMLDivElement>(null);
    const row = useRef<HTMLDivElement>(null);
    const seen = useSeen(root);

    const slot = useRef<HTMLSlotElement>(null);
    // Panels written inside the bar, read again when one is added, removed or renamed.
    const [written, setWritten] = useState<readonly HTMLElement[]>([]);
    const [renames, setRenames] = useState(0);
    useEffect(() => {
      const box = slot.current;
      if (box === null) return;
      const read = () => {
        setWritten(writtenPanels(box));
      };
      read();
      box.addEventListener("slotchange", read);
      return () => {
        box.removeEventListener("slotchange", read);
      };
    }, []);
    useEffect(() => {
      if (written.length === 0 || typeof MutationObserver === "undefined") return;
      const watcher = new MutationObserver(() => {
        setRenames((count) => count + 1);
      });
      for (const panel of written) {
        watcher.observe(panel, { attributes: true, attributeFilter: ["label", "id"] });
      }
      return () => {
        watcher.disconnect();
      };
    }, [written]);

    // The tabs in order: those of `tabs`, then one per written panel that has a label.
    const drawn: readonly Tab[] = props.tabs ?? [];
    const tabs: readonly Shown[] = [
      ...drawn,
      ...written.flatMap((panel, at) => {
        const label = givenText(panel.getAttribute("label") ?? undefined);
        if (label === undefined) return [];
        return [{ id: panel.id || `panel-${String(drawn.length + at + 1)}`, label, panel }];
      }),
    ];
    const fromProps = indexOfTab(tabs, props.selected);
    const [choice, setChoice] = useState({ index: fromProps, back: false });
    const [ink, setInk] = useState<Insets | undefined>(undefined);
    // The page owns the starting tab: a new `selected` (or new tabs) moves the selection.
    useEffect(() => {
      setChoice((current) => ({ index: fromProps, back: fromProps < current.index }));
    }, [fromProps]);
    const index = Math.max(0, Math.min(choice.index, tabs.length - 1));

    // A written panel is the page's element: the bar tells it where it stands.
    useEffect(() => {
      tabs.forEach((tab, at) => {
        if (tab.panel === undefined) return;
        const state = tab.panel as HTMLElement & { state?: string };
        state.state = at === index ? "on" : at < index ? "before" : "after";
      });
    }, [written, renames, index]);

    // The indicator is measured from the selected tab, after every render that could move it and
    // whenever the row changes size (a resize, a late font).
    const labels = tabs.map((tab) => tab.label).join("\n");
    useLayoutEffect(() => {
      const element = row.current;
      if (element === null) return;
      const measure = () => {
        const tab = element.querySelectorAll<HTMLElement>("[role=tab]")[index];
        if (tab === undefined) return;
        const next = inkInsets(tab.offsetLeft, tab.offsetWidth, element.offsetWidth);
        setInk((current) =>
          current?.left === next.left && current.right === next.right ? current : next,
        );
      };
      measure();
      if (typeof ResizeObserver === "undefined") return;
      const watcher = new ResizeObserver(measure);
      watcher.observe(element);
      return () => {
        watcher.disconnect();
      };
    }, [index, labels, props.variant]);

    const select = (next: number) => {
      const tab = tabs[next];
      if (tab === undefined || next === index) return;
      setChoice({ index: next, back: next < index });
      emit("change", { selected: tab.id });
    };
    return (
      <div
        class={rootClass(
          props.theme,
          seen,
          "root",
          `v-${props.variant}`,
          choice.back && "back",
          ink !== undefined && "placed",
        )}
        ref={root}
      >
        <div class="list" part={part("list")}>
          <div
            class="row"
            ref={row}
            role="tablist"
            aria-label={givenText(props.label)}
            style={
              ink === undefined
                ? undefined
                : { "--l": `${String(ink.left)}px`, "--r": `${String(ink.right)}px` }
            }
            onKeyDown={(event) => {
              const next = rovingIndex(directedKey(event), index, tabs.length, "horizontal");
              if (next === undefined) return;
              event.preventDefault();
              select(next);
              focusNth(event.currentTarget, "[role=tab]", next);
            }}
          >
            <span class="ink" part={part("indicator")} aria-hidden="true" />
            {tabs.map((tab, at) => (
              <button
                type="button"
                class="tab"
                part={part("tab")}
                key={tab.id}
                role="tab"
                id={`tab-${String(at)}`}
                aria-selected={at === index ? "true" : "false"}
                aria-controls={tab.panel === undefined ? `panel-${String(at)}` : undefined}
                tabIndex={at === index ? 0 : -1}
                onClick={() => {
                  select(at);
                }}
              >
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>
        <div class="panels">
          {drawn.map((tab, at) => (
            <div
              class={cx("panel", at === index ? "on" : at < index && "before")}
              part={part("panel")}
              key={tab.id}
              role="tabpanel"
              id={`panel-${String(at)}`}
              aria-labelledby={`tab-${String(at)}`}
              aria-hidden={at === index ? undefined : "true"}
              tabIndex={at === index ? 0 : undefined}
            >
              {tab.text === undefined ? null : <p>{tab.text}</p>}
            </div>
          ))}
          <slot ref={slot} />
        </div>
      </div>
    );
  },
});
