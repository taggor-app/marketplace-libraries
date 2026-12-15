import { cleanup, mountComponent } from "@taggor/component/testing";
import { afterEach, describe, expect, it } from "vitest";

import checkList from "../src/index";

afterEach(cleanup);

describe("nd-check-list", () => {
  it("renders one list item per line, in order", async () => {
    const view = await mountComponent(checkList, {
      props: { items: ["One site", "Five components"] },
    });
    const lines = view.queryAll("li");
    expect(lines.map((line) => line.textContent)).toEqual(["One site", "Five components"]);
    expect(lines.map((line) => line.style.getPropertyValue("--row"))).toEqual(["0", "1"]);
  });

  it("is an empty list without items", async () => {
    const view = await mountComponent(checkList);
    expect(view.queryAll("li")).toHaveLength(0);
    expect(view.failures).toHaveLength(0);
  });

  it("names the list for screen readers and hides the checks from them", async () => {
    const view = await mountComponent(checkList, {
      attrs: { label: "Included" },
      props: { items: ["One site"] },
    });
    expect(view.query("ul").getAttribute("aria-label")).toBe("Included");
    expect(view.query("svg").getAttribute("aria-hidden")).toBe("true");
  });

  it("updates when the lines change", async () => {
    const view = await mountComponent(checkList, { props: { items: ["One site"] } });
    await view.setProps({ items: ["25 sites", "Audit log", "Roles"] });
    expect(view.queryAll("li")).toHaveLength(3);
  });

  it("asks for two columns on request", async () => {
    const view = await mountComponent(checkList, {
      attrs: { columns: "2" },
      props: { items: ["One site", "Five components"] },
    });
    expect(view.query("ul").classList.contains("two")).toBe(true);
  });
});
