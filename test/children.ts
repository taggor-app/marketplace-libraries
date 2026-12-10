/**
 * Helpers for testing a component that draws other components.
 *
 * On a site the loader loads a child when its parent draws the tag. In a test nothing does, so a
 * child tag would stay an empty, unknown element. `registerChildren` defines the children's tags
 * first, so the parent mounts with real children, as on a page.
 */
import { cleanup, mountComponent } from "@taggor/component/testing";

type Definition = Parameters<typeof mountComponent>[0];

/**
 * Defines the tags of child components for the tests of a file. Call it in `beforeAll`, with every
 * component the parent draws, at any depth.
 *
 * @param definitions - The children's definitions (their `src/index` default exports).
 */
export const registerChildren = async (...definitions: readonly Definition[]): Promise<void> => {
  for (const definition of definitions) await mountComponent(definition);
  await cleanup();
};

/**
 * The first child component with a tag inside a root, with its own shadow root.
 *
 * @param root - Where to look: a parent's shadow root.
 * @param tag - The child's tag.
 * @param index - Which one, when the parent draws several.
 * @returns The child element and its shadow root; throws when the child is missing or not mounted.
 */
export const child = (
  root: ParentNode,
  tag: string,
  index = 0,
): { element: HTMLElement; shadowRoot: ShadowRoot } => {
  const element = root.querySelectorAll<HTMLElement>(tag)[index];
  if (element === undefined) throw new Error(`No <${tag}> number ${String(index)} in the parent.`);
  if (element.shadowRoot === null) throw new Error(`<${tag}> is not mounted: register it first.`);
  return { element, shadowRoot: element.shadowRoot };
};
