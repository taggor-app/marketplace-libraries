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
      "nd-accordion-list": Tag<typeof import("./components/accordion-list/src/index").default>;
      "nd-action-menu": Tag<typeof import("./components/action-menu/src/index").default>;
      "nd-article-card": Tag<typeof import("./components/article-card/src/index").default>;
      "nd-aurora-headline": Tag<typeof import("./components/aurora-headline/src/index").default>;
      "nd-bar-chart": Tag<typeof import("./components/bar-chart/src/index").default>;
      "nd-breadcrumb-trail": Tag<typeof import("./components/breadcrumb-trail/src/index").default>;
      "nd-button": Tag<typeof import("./components/button/src/index").default>;
      "nd-card-slider": Tag<typeof import("./components/card-slider/src/index").default>;
      "nd-cart-summary": Tag<typeof import("./components/cart-summary/src/index").default>;
      "nd-check-box": Tag<typeof import("./components/check-box/src/index").default>;
      "nd-check-list": Tag<typeof import("./components/check-list/src/index").default>;
      "nd-chip": Tag<typeof import("./components/chip/src/index").default>;
      "nd-choice-group": Tag<typeof import("./components/choice-group/src/index").default>;
      "nd-code-field": Tag<typeof import("./components/code-field/src/index").default>;
      "nd-countdown-timer": Tag<typeof import("./components/countdown-timer/src/index").default>;
      "nd-data-table": Tag<typeof import("./components/data-table/src/index").default>;
      "nd-date-field": Tag<typeof import("./components/date-field/src/index").default>;
      "nd-delta-chip": Tag<typeof import("./components/delta-chip/src/index").default>;
      "nd-dial-knob": Tag<typeof import("./components/dial-knob/src/index").default>;
      "nd-disclosure-row": Tag<typeof import("./components/disclosure-row/src/index").default>;
      "nd-donut-chart": Tag<typeof import("./components/donut-chart/src/index").default>;
      "nd-empty-state": Tag<typeof import("./components/empty-state/src/index").default>;
      "nd-feature-grid": Tag<typeof import("./components/feature-grid/src/index").default>;
      "nd-file-drop": Tag<typeof import("./components/file-drop/src/index").default>;
      "nd-filter-chips": Tag<typeof import("./components/filter-chips/src/index").default>;
      "nd-heatmap-calendar": Tag<typeof import("./components/heatmap-calendar/src/index").default>;
      "nd-hover-tip": Tag<typeof import("./components/hover-tip/src/index").default>;
      "nd-icon-button": Tag<typeof import("./components/icon-button/src/index").default>;
      "nd-icon-marquee": Tag<typeof import("./components/icon-marquee/src/index").default>;
      "nd-image-gallery": Tag<typeof import("./components/image-gallery/src/index").default>;
      "nd-kpi-card": Tag<typeof import("./components/kpi-card/src/index").default>;
      "nd-line-chart": Tag<typeof import("./components/line-chart/src/index").default>;
      "nd-modal-dialog": Tag<typeof import("./components/modal-dialog/src/index").default>;
      "nd-notice-banner": Tag<typeof import("./components/notice-banner/src/index").default>;
      "nd-number-stepper": Tag<typeof import("./components/number-stepper/src/index").default>;
      "nd-orbit-rings": Tag<typeof import("./components/orbit-rings/src/index").default>;
      "nd-page-steps": Tag<typeof import("./components/page-steps/src/index").default>;
      "nd-plan-card": Tag<typeof import("./components/plan-card/src/index").default>;
      "nd-plan-slider": Tag<typeof import("./components/plan-slider/src/index").default>;
      "nd-price-tag": Tag<typeof import("./components/price-tag/src/index").default>;
      "nd-pricing-plans": Tag<typeof import("./components/pricing-plans/src/index").default>;
      "nd-product-card": Tag<typeof import("./components/product-card/src/index").default>;
      "nd-progress-bar": Tag<typeof import("./components/progress-bar/src/index").default>;
      "nd-progress-rings": Tag<typeof import("./components/progress-rings/src/index").default>;
      "nd-quote-card": Tag<typeof import("./components/quote-card/src/index").default>;
      "nd-radial-gauge": Tag<typeof import("./components/radial-gauge/src/index").default>;
      "nd-range-slider": Tag<typeof import("./components/range-slider/src/index").default>;
      "nd-rolling-number": Tag<typeof import("./components/rolling-number/src/index").default>;
      "nd-score-survey": Tag<typeof import("./components/score-survey/src/index").default>;
      "nd-search-suggest": Tag<typeof import("./components/search-suggest/src/index").default>;
      "nd-segmented-control": Tag<
        typeof import("./components/segmented-control/src/index").default
      >;
      "nd-select-menu": Tag<typeof import("./components/select-menu/src/index").default>;
      "nd-side-drawer": Tag<typeof import("./components/side-drawer/src/index").default>;
      "nd-signup-inline": Tag<typeof import("./components/signup-inline/src/index").default>;
      "nd-site-footer": Tag<typeof import("./components/site-footer/src/index").default>;
      "nd-site-nav": Tag<typeof import("./components/site-nav/src/index").default>;
      "nd-skeleton": Tag<typeof import("./components/skeleton/src/index").default>;
      "nd-sparkline": Tag<typeof import("./components/sparkline/src/index").default>;
      "nd-star-rating": Tag<typeof import("./components/star-rating/src/index").default>;
      "nd-step-form": Tag<typeof import("./components/step-form/src/index").default>;
      "nd-step-timeline": Tag<typeof import("./components/step-timeline/src/index").default>;
      "nd-success-panel": Tag<typeof import("./components/success-panel/src/index").default>;
      "nd-tab-bar": Tag<typeof import("./components/tab-bar/src/index").default>;
      "nd-tab-panel": Tag<typeof import("./components/tab-panel/src/index").default>;
      "nd-text-field": Tag<typeof import("./components/text-field/src/index").default>;
      "nd-tilt-card": Tag<typeof import("./components/tilt-card/src/index").default>;
      "nd-toast-stack": Tag<typeof import("./components/toast-stack/src/index").default>;
      "nd-toggle-switch": Tag<typeof import("./components/toggle-switch/src/index").default>;
      "nd-user-avatar": Tag<typeof import("./components/user-avatar/src/index").default>;
      "nd-vote-poll": Tag<typeof import("./components/vote-poll/src/index").default>;
    }
  }
}
