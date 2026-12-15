/**
 * The pure parts of the text field: what is wrong with a typed value, its length in
 * characters and the cut at the limit. No DOM, so the tests read values. Nothing here keeps or
 * sends the value.
 */
import {
  looksLikeEmail,
  looksLikeNumber,
  looksLikePhone,
  looksLikeUrl,
} from "../../../shared/text";

/** The kinds of field. */
export const KINDS = ["text", "email", "tel", "url", "number", "password"] as const;

/** One of `KINDS`. */
export type Kind = (typeof KINDS)[number];

/**
 * What is wrong with a value: nothing, a required field left empty, or text that is not what the
 * kind asks for (an email address, a web address, a phone number, a number).
 */
export type Problem = "none" | "required" | "email" | "url" | "tel" | "number";

/** What the browser fills each kind with, when the page does not say. */
export const AUTOCOMPLETE: Readonly<Record<Kind, string>> = {
  text: "on",
  email: "email",
  tel: "tel",
  url: "url",
  number: "off",
  password: "current-password",
};

/** The keyboard a phone shows for each kind. */
export const INPUT_MODE: Readonly<Record<Kind, string>> = {
  text: "text",
  email: "email",
  tel: "tel",
  url: "url",
  number: "decimal",
  password: "text",
};

/**
 * What is wrong with a value.
 *
 * @param value - The typed text.
 * @param kind - The kind of field.
 * @param required - Whether an empty field is an error.
 * @returns `required` for an empty (or blank) required field, the kind for a filled field whose
 * text is not what the kind asks for, else `none`. Free text and passwords are never malformed.
 */
export const problemOf = (value: string, kind: Kind, required: boolean): Problem => {
  const text = value.trim();
  if (text === "") return required ? "required" : "none";
  if (kind === "email") return looksLikeEmail(text) ? "none" : "email";
  if (kind === "url") return looksLikeUrl(text) ? "none" : "url";
  if (kind === "tel") return looksLikePhone(text) ? "none" : "tel";
  if (kind === "number") return looksLikeNumber(text) ? "none" : "number";
  return "none";
};

/**
 * Whether the field earns its check: filled and with nothing wrong.
 *
 * @param value - The typed text.
 * @param problem - What `problemOf` found.
 * @returns True for a non-blank value with no problem.
 */
export const isComplete = (value: string, problem: Problem): boolean =>
  problem === "none" && value.trim() !== "";

/**
 * The length of a text as a person counts it.
 *
 * @param value - The typed text.
 * @returns Its length in code points (an emoji counts once, unlike `String.length`).
 */
export const lengthOf = (value: string): number => Array.from(value).length;

/**
 * A text cut at the limit.
 *
 * @param value - The typed text.
 * @param max - The most characters allowed, or `undefined` for no limit.
 * @returns `value`, or its first `max` code points when it is longer.
 */
export const clip = (value: string, max: number | undefined): string => {
  if (max === undefined) return value;
  const points = Array.from(value);
  return points.length <= max ? value : points.slice(0, max).join("");
};
