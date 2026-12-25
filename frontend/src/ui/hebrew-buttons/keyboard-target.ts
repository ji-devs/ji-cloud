// What the Hebrew keyboard types into when the focus is not in a native control: the rich-text editor.
//
// Owns: the way from the focused element to the editor around it, which `activeElement.closest("wysiwyg-base")` and a
// look for the element's own methods were (elements/src/core/hebrew-buttons/hebrew-keyboard/hebrew-keyboard.ts:177-248).
// Consumers: ./hebrew-keyboard.tsx asks; module/systems/text/slate/slate-editor.tsx registers its root while it is mounted.
// Cases: keyboard-target.test.ts.

export interface KeyboardTarget {
  setTextAtSelection(text: string): void;
  triggerBackspace(): void;
}

const targets = new WeakMap<Element, KeyboardTarget>();

/** @returns the removal */
export function registerKeyboardTarget(element: Element, target: KeyboardTarget): () => void {
  targets.set(element, target);
  return () => {
    if (targets.get(element) === target) targets.delete(element);
  };
}

/** The target around `active`, the nearest first. */
export function keyboardTargetOf(active: Element | null): KeyboardTarget | undefined {
  for (let element = active; element !== null; element = element.parentElement) {
    const target = targets.get(element);
    if (target !== undefined) return target;
  }
  return undefined;
}
