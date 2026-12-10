import { describe, expect, it } from "vitest";

import { emailOf, pickedOf, problemOf, problemsOf, storedOf, textOf } from "../src/steps";
import type { Step } from "../src/steps";

const steps: Step[] = [
  {
    heading: "You",
    fields: [
      { id: "name", label: "Name", required: true },
      { id: "email", label: "E-mail", kind: "email", required: true },
      { id: "site", label: "Website", kind: "url" },
    ],
  },
  {
    heading: "Project",
    fields: [
      { id: "kind", label: "Kind", kind: "choice", required: true, options: ["Site", "Shop"] },
      { id: "extras", label: "Extras", kind: "multiple", options: ["Blog", "Search"] },
      { id: "budget", label: "Budget", kind: "number" },
      { id: "terms", label: "Terms", kind: "check", required: true },
    ],
  },
];
const field = (id: string) => {
  const found = steps.flatMap((step) => step.fields).find((entry) => entry.id === id);
  if (found === undefined) throw new Error(`no field ${id}`);
  return found;
};

describe("textOf", () => {
  it("reads an answer as one text", () => {
    expect(textOf("  Ada ")).toBe("Ada");
    expect(textOf(["Blog", "Search"])).toBe("Blog, Search");
    expect(textOf(undefined)).toBe("");
  });
});

describe("problemOf", () => {
  it("asks for an answer to a required field, in the words of its kind", () => {
    expect(problemOf(field("name"), " ")).toBe("required");
    expect(problemOf(field("kind"), undefined)).toBe("choose");
    expect(problemOf(field("terms"), "")).toBe("tick");
    expect(problemOf(field("site"), "")).toBeUndefined();
  });

  it("checks what an e-mail, a web address and a number look like", () => {
    expect(problemOf(field("email"), "ada@example")).toBe("email");
    expect(problemOf(field("email"), "ada@example.com")).toBeUndefined();
    expect(problemOf(field("site"), "example.com")).toBe("url");
    expect(problemOf(field("site"), "https://example.com")).toBeUndefined();
    expect(problemOf(field("budget"), "a lot")).toBe("number");
    expect(problemOf(field("budget"), "1500,50")).toBeUndefined();
  });
});

describe("problemsOf", () => {
  it("lists the problems of one step only, and none for a step that does not exist", () => {
    expect(problemsOf(steps[0], { email: "x" })).toEqual({ name: "required", email: "email" });
    expect(problemsOf(steps[1], { kind: "Site", terms: "Yes" })).toEqual({});
    expect(problemsOf(undefined, {})).toEqual({});
  });
});

const answers = {
  name: " Ada ",
  email: "ada@example.com",
  kind: "Shop",
  extras: ["Blog"],
  terms: "Yes",
};

describe("storedOf", () => {
  it("keeps every answer given, in the order of the form, with its label", () => {
    expect(storedOf(steps, answers)).toEqual([
      { id: "name", label: "Name", value: "Ada" },
      { id: "email", label: "E-mail", value: "ada@example.com" },
      { id: "kind", label: "Kind", value: "Shop" },
      { id: "extras", label: "Extras", value: "Blog" },
      { id: "terms", label: "Terms", value: "Yes" },
    ]);
  });
});

describe("pickedOf", () => {
  it("keeps only what was picked from the page's options, never what was typed", () => {
    expect(pickedOf(steps, answers)).toEqual([
      { id: "kind", value: "Shop" },
      { id: "extras", value: "Blog" },
      { id: "terms", value: "Yes" },
    ]);
  });
});

describe("emailOf", () => {
  it("gives the answer to the first e-mail field, when there is one", () => {
    expect(emailOf(steps, answers)).toBe("ada@example.com");
    expect(emailOf(steps, {})).toBeUndefined();
  });
});
