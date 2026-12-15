/**
 * Typed child tags. A component draws another by writing its tag (`<nd-button label="Save" />`),
 * and the SDK accepts any hyphenated tag with free props. This file narrows the Night Drive tags
 * to the props each component declares, so a wrong prop name or value is a type error in the
 * editor and in `npm run typecheck`.
 *
 * It only describes: nothing here is imported by a component or sent on publish. `npm run sync`
 * rewrites the list below from the folders on disk.
 */
import type { ComponentPropsOf } from "@taggor/component";
import type { ComponentChildren, Ref } from "preact";

/** What a parent may write on a child tag: the child's props, all optional, and host attributes. */
type Tag<Definition> = {
  readonly [Name in keyof ComponentPropsOf<Definition>]?:
    ComponentPropsOf<Definition>[Name] | undefined;
} & {
  readonly key?: string | number | undefined;
  readonly ref?: Ref<HTMLElement> | undefined;
  readonly id?: string | undefined;
  readonly class?: string | undefined;
  /** Exposes the child to the page's CSS as a part of the parent (`::part(name)`). */
  readonly part?: string | undefined;
  readonly style?: string | Readonly<Record<string, string | number>> | undefined;
  readonly slot?: string | undefined;
  /** The child's parts the parent passes on to the page: `EXPORT_PARTS["nd-…"]`. */
  readonly exportparts?: string | undefined;
  readonly hidden?: boolean | undefined;
  /** The language the child speaks; a parent passes its own so both agree. */
  readonly locale?: string | undefined;
  /** Fallback content, shown while the child has not loaded. */
  readonly children?: ComponentChildren;
  /** Listeners written with `on()` from the shared folder. */
  readonly [listener: `on${string}-${string}:${string}`]:
    ((event: CustomEvent<never>) => void) | undefined;
};

declare module "preact" {
  namespace JSX {
    interface IntrinsicElements {
      "nd-accordion-list": Tag<typeof import("./blocks/accordion-list/src/index").default>;
      "nd-action-menu": Tag<typeof import("./blocks/action-menu/src/index").default>;
      "nd-article-card": Tag<typeof import("./blocks/article-card/src/index").default>;
      "nd-aurora-headline": Tag<typeof import("./blocks/aurora-headline/src/index").default>;
      "nd-bar-chart": Tag<typeof import("./blocks/bar-chart/src/index").default>;
      "nd-breadcrumb-trail": Tag<typeof import("./blocks/breadcrumb-trail/src/index").default>;
      "nd-button": Tag<typeof import("./pieces/button/src/index").default>;
      "nd-card-slider": Tag<typeof import("./blocks/card-slider/src/index").default>;
      "nd-cart-summary": Tag<typeof import("./blocks/cart-summary/src/index").default>;
      "nd-check-box": Tag<typeof import("./pieces/check-box/src/index").default>;
      "nd-check-list": Tag<typeof import("./pieces/check-list/src/index").default>;
      "nd-chip": Tag<typeof import("./pieces/chip/src/index").default>;
      "nd-choice-group": Tag<typeof import("./pieces/choice-group/src/index").default>;
      "nd-code-field": Tag<typeof import("./blocks/code-field/src/index").default>;
      "nd-countdown-timer": Tag<typeof import("./blocks/countdown-timer/src/index").default>;
      "nd-data-table": Tag<typeof import("./blocks/data-table/src/index").default>;
      "nd-date-field": Tag<typeof import("./pieces/date-field/src/index").default>;
      "nd-delta-chip": Tag<typeof import("./pieces/delta-chip/src/index").default>;
      "nd-dial-knob": Tag<typeof import("./blocks/dial-knob/src/index").default>;
      "nd-disclosure-row": Tag<typeof import("./pieces/disclosure-row/src/index").default>;
      "nd-donut-chart": Tag<typeof import("./blocks/donut-chart/src/index").default>;
      "nd-empty-state": Tag<typeof import("./blocks/empty-state/src/index").default>;
      "nd-feature-grid": Tag<typeof import("./blocks/feature-grid/src/index").default>;
      "nd-file-drop": Tag<typeof import("./blocks/file-drop/src/index").default>;
      "nd-filter-chips": Tag<typeof import("./blocks/filter-chips/src/index").default>;
      "nd-heatmap-calendar": Tag<typeof import("./blocks/heatmap-calendar/src/index").default>;
      "nd-hover-tip": Tag<typeof import("./blocks/hover-tip/src/index").default>;
      "nd-icon-button": Tag<typeof import("./pieces/icon-button/src/index").default>;
      "nd-icon-marquee": Tag<typeof import("./blocks/icon-marquee/src/index").default>;
      "nd-image-gallery": Tag<typeof import("./blocks/image-gallery/src/index").default>;
      "nd-kpi-card": Tag<typeof import("./blocks/kpi-card/src/index").default>;
      "nd-line-chart": Tag<typeof import("./blocks/line-chart/src/index").default>;
      "nd-modal-dialog": Tag<typeof import("./blocks/modal-dialog/src/index").default>;
      "nd-notice-banner": Tag<typeof import("./blocks/notice-banner/src/index").default>;
      "nd-number-stepper": Tag<typeof import("./pieces/number-stepper/src/index").default>;
      "nd-orbit-rings": Tag<typeof import("./blocks/orbit-rings/src/index").default>;
      "nd-page-steps": Tag<typeof import("./blocks/page-steps/src/index").default>;
      "nd-plan-card": Tag<typeof import("./pieces/plan-card/src/index").default>;
      "nd-plan-slider": Tag<typeof import("./blocks/plan-slider/src/index").default>;
      "nd-price-tag": Tag<typeof import("./pieces/price-tag/src/index").default>;
      "nd-pricing-plans": Tag<typeof import("./blocks/pricing-plans/src/index").default>;
      "nd-product-card": Tag<typeof import("./blocks/product-card/src/index").default>;
      "nd-progress-bar": Tag<typeof import("./pieces/progress-bar/src/index").default>;
      "nd-progress-rings": Tag<typeof import("./blocks/progress-rings/src/index").default>;
      "nd-quote-card": Tag<typeof import("./blocks/quote-card/src/index").default>;
      "nd-radial-gauge": Tag<typeof import("./blocks/radial-gauge/src/index").default>;
      "nd-range-slider": Tag<typeof import("./pieces/range-slider/src/index").default>;
      "nd-rolling-number": Tag<typeof import("./blocks/rolling-number/src/index").default>;
      "nd-score-survey": Tag<typeof import("./blocks/score-survey/src/index").default>;
      "nd-search-suggest": Tag<typeof import("./blocks/search-suggest/src/index").default>;
      "nd-segmented-control": Tag<typeof import("./pieces/segmented-control/src/index").default>;
      "nd-select-menu": Tag<typeof import("./pieces/select-menu/src/index").default>;
      "nd-side-drawer": Tag<typeof import("./blocks/side-drawer/src/index").default>;
      "nd-signup-inline": Tag<typeof import("./blocks/signup-inline/src/index").default>;
      "nd-site-footer": Tag<typeof import("./blocks/site-footer/src/index").default>;
      "nd-site-nav": Tag<typeof import("./blocks/site-nav/src/index").default>;
      "nd-skeleton": Tag<typeof import("./blocks/skeleton/src/index").default>;
      "nd-sparkline": Tag<typeof import("./pieces/sparkline/src/index").default>;
      "nd-star-rating": Tag<typeof import("./blocks/star-rating/src/index").default>;
      "nd-step-form": Tag<typeof import("./blocks/step-form/src/index").default>;
      "nd-step-timeline": Tag<typeof import("./blocks/step-timeline/src/index").default>;
      "nd-success-panel": Tag<typeof import("./pieces/success-panel/src/index").default>;
      "nd-tab-bar": Tag<typeof import("./blocks/tab-bar/src/index").default>;
      "nd-tab-panel": Tag<typeof import("./blocks/tab-panel/src/index").default>;
      "nd-text-field": Tag<typeof import("./pieces/text-field/src/index").default>;
      "nd-tilt-card": Tag<typeof import("./blocks/tilt-card/src/index").default>;
      "nd-toast-stack": Tag<typeof import("./blocks/toast-stack/src/index").default>;
      "nd-toggle-switch": Tag<typeof import("./blocks/toggle-switch/src/index").default>;
      "nd-user-avatar": Tag<typeof import("./pieces/user-avatar/src/index").default>;
      "nd-vote-poll": Tag<typeof import("./blocks/vote-poll/src/index").default>;
    }
  }
}
