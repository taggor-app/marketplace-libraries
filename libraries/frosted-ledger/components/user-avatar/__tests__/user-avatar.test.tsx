import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import userAvatar from "../src/index";
import { hueOf, initialsOf } from "../src/initials";

afterEach(cleanup);

describe("initialsOf", () => {
  it("takes the first letter of the first and of the last word", () => {
    expect(initialsOf("Grace Brewster Hopper")).toBe("GH");
    expect(initialsOf("  ada ")).toBe("A");
    expect(initialsOf("Élodie durand")).toBe("ÉD");
    expect(initialsOf(" ")).toBe("");
  });
});

describe("hueOf", () => {
  it("gives the same name the same hue, whatever its case", () => {
    expect(hueOf("Grace Hopper")).toBe(hueOf(" grace hopper "));
    expect(hueOf("Grace Hopper")).not.toBe(hueOf("Ada Lovelace"));
    expect(hueOf("Grace Hopper")).toBeLessThan(360);
  });
});

describe("fl-user-avatar", () => {
  it("shows the initials when there is no picture, named after the person", async () => {
    const view = await mountComponent(userAvatar, { attrs: { person: "Grace Hopper" } });
    expect(view.query(".pic").textContent).toBe("GH");
    expect(view.query("[role=img]").getAttribute("aria-label")).toBe("Grace Hopper");
    expect(view.queryAll("img")).toHaveLength(0);
  });

  it("shows the picture, and falls back to the initials when it fails to load", async () => {
    const view = await mountComponent(userAvatar, {
      attrs: { person: "Grace Hopper", image: "/grace.jpg" },
    });
    expect(view.query("img").getAttribute("src")).toBe("/grace.jpg");
    await view.act(() => view.query("img").dispatchEvent(new Event("error")));
    expect(view.queryAll("img")).toHaveLength(0);
    expect(view.query(".pic").textContent).toBe("GH");
  });

  it("says the status with the name", async () => {
    const view = await mountComponent(userAvatar, {
      attrs: { person: "Grace Hopper", status: "away" },
    });
    expect(view.query("[role=img]").getAttribute("aria-label")).toBe("Grace Hopper, away");
    expect(view.query(".dot").classList.contains("away")).toBe(true);
  });

  it("shows the name and a line beside the picture, which then only says the status", async () => {
    const view = await mountComponent(userAvatar, {
      attrs: { person: "Grace Hopper", line: "Rear admiral", "show-name": "", status: "online" },
    });
    expect(view.query(".name").textContent).toBe("Grace Hopper");
    expect(view.query(".line").textContent).toBe("Rear admiral");
    expect(view.query("[role=img]").getAttribute("aria-label")).toBe("online");
  });
});
