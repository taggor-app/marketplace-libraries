/**
 * The `exportparts` of every component, written by `npm run sync`: do not edit. A parent writes
 * `exportparts={EXPORT_PARTS["nd-button"]}` on a child's tag, and the page reaches the child's
 * parts through the parent: `nd-cart-summary::part(button-button)`. A part is exported as
 * `<component>-<part>`.
 */
export const EXPORT_PARTS = {
  "nd-accordion-list":
    "row: accordion-list-row, disclosure-row-row, disclosure-row-button, disclosure-row-panel",
  "nd-action-menu": "button: action-menu-button, menu: action-menu-menu, item: action-menu-item",
  "nd-article-card":
    "card: article-card-card, picture: article-card-picture, button: article-card-button, button-button",
  "nd-aurora-headline":
    "headline: aurora-headline-headline, word: aurora-headline-word, text: aurora-headline-text, primary: aurora-headline-primary, secondary: aurora-headline-secondary, button-button",
  "nd-bar-chart":
    "value: bar-chart-value, plot: bar-chart-plot, bar: bar-chart-bar, tooltip: bar-chart-tooltip",
  "nd-breadcrumb-trail": "item: breadcrumb-trail-item, link: breadcrumb-trail-link",
  "nd-button": "button: button-button",
  "nd-card-slider":
    "viewport: card-slider-viewport, card: card-slider-card, image: card-slider-image, button: card-slider-button, progress: card-slider-progress, icon-button-button",
  "nd-cart-summary":
    "line: cart-summary-line, shipping: cart-summary-shipping, promo: cart-summary-promo, total: cart-summary-total, button: cart-summary-button, number-stepper-label, number-stepper-pill, number-stepper-value, number-stepper-button, price-tag-price, progress-bar-track, progress-bar-fill, text-field-box, text-field-input, text-field-label, text-field-message, button-button, icon-button-button",
  "nd-check-box": "box: check-box-box, label: check-box-label",
  "nd-check-list": "item: check-list-item",
  "nd-chip": "chip: chip-chip",
  "nd-choice-group": "label: choice-group-label, tile: choice-group-tile",
  "nd-code-field": "label: code-field-label, box: code-field-box, message: code-field-message",
  "nd-countdown-timer": "unit: countdown-timer-unit, digits: countdown-timer-digits",
  "nd-data-table":
    "table: data-table-table, head: data-table-head, row: data-table-row, cell: data-table-cell",
  "nd-date-field":
    "label: date-field-label, field: date-field-field, calendar: date-field-calendar, day: date-field-day, icon-button-button",
  "nd-delta-chip": "chip: delta-chip-chip",
  "nd-dial-knob": "dial: dial-knob-dial, value: dial-knob-value, label: dial-knob-label",
  "nd-disclosure-row":
    "row: disclosure-row-row, button: disclosure-row-button, panel: disclosure-row-panel",
  "nd-donut-chart":
    "ring: donut-chart-ring, value: donut-chart-value, legend: donut-chart-legend, row: donut-chart-row",
  "nd-empty-state":
    "art: empty-state-art, title: empty-state-title, text: empty-state-text, button: empty-state-button, button-button",
  "nd-feature-grid": "tile: feature-grid-tile, glyph: feature-grid-glyph, link: feature-grid-link",
  "nd-file-drop":
    "label: file-drop-label, zone: file-drop-zone, file: file-drop-file, icon-button-button",
  "nd-filter-chips": "chip: filter-chips-chip, clear: filter-chips-clear, chip-chip",
  "nd-heatmap-calendar":
    "value: heatmap-calendar-value, grid: heatmap-calendar-grid, cell: heatmap-calendar-cell, tooltip: heatmap-calendar-tooltip, legend: heatmap-calendar-legend",
  "nd-hover-tip": "mark: hover-tip-mark, tip: hover-tip-tip",
  "nd-icon-button": "button: icon-button-button",
  "nd-icon-marquee": "pill: icon-marquee-pill, button: icon-marquee-button, icon-button-button",
  "nd-image-gallery":
    "thumb: image-gallery-thumb, viewer: image-gallery-viewer, caption: image-gallery-caption, icon-button-button",
  "nd-kpi-card":
    "value: kpi-card-value, chip: kpi-card-chip, switch: kpi-card-switch, spark: kpi-card-spark, segmented-control-track, segmented-control-thumb, segmented-control-option, delta-chip-chip, sparkline-line, sparkline-tooltip",
  "nd-line-chart":
    "value: line-chart-value, chip: line-chart-chip, plot: line-chart-plot, tooltip: line-chart-tooltip, delta-chip-chip",
  "nd-modal-dialog":
    "trigger: modal-dialog-trigger, dialog: modal-dialog-dialog, heading: modal-dialog-heading, actions: modal-dialog-actions, button-button, icon-button-button",
  "nd-notice-banner":
    "banner: notice-banner-banner, mark: notice-banner-mark, action: notice-banner-action, icon-button-button",
  "nd-number-stepper":
    "label: number-stepper-label, pill: number-stepper-pill, value: number-stepper-value, button: number-stepper-button",
  "nd-orbit-rings": "center: orbit-rings-center, node: orbit-rings-node",
  "nd-page-steps": "page: page-steps-page, arrow: page-steps-arrow",
  "nd-plan-card": "card: plan-card-card, price-tag-price, check-list-item, button-button",
  "nd-plan-slider":
    "name: plan-slider-name, price: plan-slider-price, slider: plan-slider-slider, features: plan-slider-features, price-tag-price, range-slider-track, range-slider-thumb, range-slider-bubble, range-slider-value, check-list-item",
  "nd-price-tag": "price: price-tag-price",
  "nd-pricing-plans":
    "switch: pricing-plans-switch, plan: pricing-plans-plan, segmented-control-track, segmented-control-thumb, segmented-control-option, plan-card-card, price-tag-price, check-list-item, button-button",
  "nd-product-card":
    "picture: product-card-picture, price: product-card-price, swatch: product-card-swatch, sizes: product-card-sizes, button: product-card-button, price-tag-price, segmented-control-track, segmented-control-thumb, segmented-control-option, button-button",
  "nd-progress-bar": "track: progress-bar-track, fill: progress-bar-fill",
  "nd-progress-rings":
    "rings: progress-rings-rings, value: progress-rings-value, legend: progress-rings-legend, row: progress-rings-row",
  "nd-quote-card":
    "card: quote-card-card, quote: quote-card-quote, author: quote-card-author, user-avatar-picture, user-avatar-name",
  "nd-radial-gauge":
    "dial: radial-gauge-dial, value: radial-gauge-value, chip: radial-gauge-chip, delta-chip-chip",
  "nd-range-slider":
    "track: range-slider-track, thumb: range-slider-thumb, bubble: range-slider-bubble, value: range-slider-value",
  "nd-rolling-number": "number: rolling-number-number",
  "nd-score-survey":
    "scale: score-survey-scale, comment: score-survey-comment, button: score-survey-button, thanks: score-survey-thanks, text-field-box, text-field-input, text-field-label, text-field-message, button-button, success-panel-mark, success-panel-heading, success-panel-text",
  "nd-search-suggest":
    "panel: search-suggest-panel, input: search-suggest-input, option: search-suggest-option, chip: search-suggest-chip, icon-button-button, chip-chip",
  "nd-segmented-control":
    "track: segmented-control-track, thumb: segmented-control-thumb, option: segmented-control-option",
  "nd-select-menu":
    "label: select-menu-label, field: select-menu-field, list: select-menu-list, option: select-menu-option",
  "nd-side-drawer":
    "trigger: side-drawer-trigger, drawer: side-drawer-drawer, heading: side-drawer-heading, button-button, icon-button-button",
  "nd-signup-inline":
    "field: signup-inline-field, button: signup-inline-button, status: signup-inline-status, button-button",
  "nd-site-footer":
    "brand: site-footer-brand, column: site-footer-column, link: site-footer-link, note: site-footer-note",
  "nd-site-nav":
    "bar: site-nav-bar, brand: site-nav-brand, link: site-nav-link, action: site-nav-action, menu: site-nav-menu, button-button",
  "nd-skeleton": "bone: skeleton-bone",
  "nd-sparkline": "line: sparkline-line, tooltip: sparkline-tooltip",
  "nd-star-rating": "star: star-rating-star, caption: star-rating-caption",
  "nd-step-form":
    "note: step-form-note, progress: step-form-progress, step: step-form-step, back: step-form-back, button: step-form-button, done: step-form-done, choice-group-label, choice-group-tile, select-menu-label, select-menu-field, select-menu-list, select-menu-option, date-field-label, date-field-field, date-field-calendar, date-field-day, icon-button-button, check-box-box, check-box-label, text-field-box, text-field-input, text-field-label, text-field-message, success-panel-mark, success-panel-heading, success-panel-text, button-button",
  "nd-step-timeline": "step: step-timeline-step, marker: step-timeline-marker",
  "nd-success-panel":
    "mark: success-panel-mark, heading: success-panel-heading, text: success-panel-text",
  "nd-tab-bar":
    "list: tab-bar-list, tab: tab-bar-tab, indicator: tab-bar-indicator, panel: tab-bar-panel",
  "nd-tab-panel": "panel: tab-panel-panel",
  "nd-text-field":
    "box: text-field-box, input: text-field-input, label: text-field-label, message: text-field-message",
  "nd-tilt-card": "card: tilt-card-card, art: tilt-card-art, title: tilt-card-title",
  "nd-toast-stack":
    "stage: toast-stack-stage, toast: toast-stack-toast, close: toast-stack-close, icon-button-button",
  "nd-toggle-switch": "switch: toggle-switch-switch, track: toggle-switch-track",
  "nd-user-avatar": "picture: user-avatar-picture, name: user-avatar-name",
  "nd-vote-poll": "option: vote-poll-option, bar: vote-poll-bar, total: vote-poll-total",
} as const;
