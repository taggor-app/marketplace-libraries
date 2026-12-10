import { describe, expect, it } from "vitest";

import { cleanWords, FIRST_TURN, MAX_WORDS, nextTurn, sentence, wordState } from "../src/rotation";

describe("cleanWords", () => {
  it("trims the words, drops empty ones and stops at the limit", () => {
    expect(cleanWords([" a ", "", "b"], ["x"])).toEqual(["a", "b"]);
    expect(
      cleanWords(
        Array.from({ length: 20 }, () => "w"),
        ["x"],
      ),
    ).toHaveLength(MAX_WORDS);
  });

  it("falls back when no word is left", () => {
    expect(cleanWords(undefined, ["x", "y"])).toEqual(["x", "y"]);
    expect(cleanWords(["  "], ["x"])).toEqual(["x"]);
  });
});

describe("nextTurn", () => {
  it("moves to the next word, remembers the last and wraps around", () => {
    const second = nextTurn(FIRST_TURN, 3);
    expect(second).toEqual({ current: 1, previous: 0 });
    expect(nextTurn({ current: 2, previous: 1 }, 3)).toEqual({ current: 0, previous: 2 });
  });

  it("stays put with fewer than two words", () => {
    expect(nextTurn(FIRST_TURN, 1)).toBe(FIRST_TURN);
  });
});

describe("wordState", () => {
  it("brings the current word in, sends the last one out and keeps the rest waiting", () => {
    const turn = { current: 1, previous: 0 };
    expect(wordState(1, turn, 3)).toBe("in");
    expect(wordState(0, turn, 3)).toBe("out");
    expect(wordState(2, turn, 3)).toBe("wait");
    expect(wordState(0, FIRST_TURN, 0)).toBe("wait");
  });
});

describe("sentence", () => {
  it("is the lead and every word, once", () => {
    expect(sentence("Coffee that tastes ", ["brighter", "bolder"])).toBe(
      "Coffee that tastes brighter, bolder",
    );
    expect(sentence("", ["a"])).toBe("a");
  });
});
