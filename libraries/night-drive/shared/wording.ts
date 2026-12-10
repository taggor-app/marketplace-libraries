/**
 * The `texts` prop: a site replaces any of a component's own texts, in any language. The texts a
 * component ships (its `messages`) come in a few languages only; `texts` takes one text per
 * message key and wins over them, so a site in German or Japanese loses nothing.
 *
 * ```html
 * <nd-pricing-plans texts='{"monthly":"Monatlich","yearly":"Jährlich"}'></nd-pricing-plans>
 * ```
 */
import { prop, useLocale } from "@taggor/component";
import type {
  Locale,
  LocaleAnchor,
  MessageKey,
  MessagesDeclaration,
  MessageVars,
} from "@taggor/component";

import { givenText } from "./text";

/**
 * The declaration of the `texts` prop of a component.
 *
 * @param messages - One of the component's message catalogs (the English one): its keys are the
 * texts a site may replace.
 * @returns An object prop with one optional text per key.
 */
export const textsProp = (messages: Readonly<Record<string, unknown>>) =>
  prop.object({
    description:
      "Replaces the component's own texts, one text per key (the keys are this prop's fields). A text keeps its {placeholders}; one text stands for every plural form.",
    fields: Object.fromEntries(
      Object.keys(messages).map((key) => [key, { type: "string" as const, maxLength: 300 }]),
    ),
  });

/** Puts the values of a message's `{placeholders}` in a text of the site. */
const fill = (text: string, vars: MessageVars | undefined): string =>
  vars === undefined
    ? text
    : text.replace(/\{(\w+)\}/g, (whole, name: string) =>
        Object.hasOwn(vars, name) ? String(vars[name]) : whole,
      );

/**
 * The component's language and its texts, with the site's `texts` on top. A hook: call it once,
 * at the top of `render`, in place of `useLocale`.
 *
 * @param context - The render context (`render`'s second argument).
 * @param texts - The `texts` prop.
 * @returns The language, and a `t(key)` that answers the site's text for that key when it gave
 * one (blank counts as not given), else the component's own.
 */
export const useTexts = <M extends MessagesDeclaration>(
  context: LocaleAnchor<M>,
  texts: Readonly<Record<string, string | undefined>> | undefined,
): Locale<M> => {
  const own = useLocale(context);
  return {
    locale: own.locale,
    t: (key: MessageKey<M>, vars?: MessageVars) => {
      const given = givenText(texts?.[key]);
      return given === undefined ? own.t(key, vars) : fill(given, vars);
    },
  };
};
