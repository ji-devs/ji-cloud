// The state shared by a select and its options: which one is active (keyboard) and which are selected
// (elements/src/core/inputs/primitives/select/{options-collection-mixin,option-item-mixin,base-option,
// base-select}.ts). Consumers: BaseSelect, BaseOption.
// Cases: input-select/input-select.test.tsx.
import { createContext } from "solid-js";
import { type Mutable } from "../../lib/mutable";

export interface OptionItem {
  readonly active: Mutable<boolean>;
  readonly selected: Mutable<boolean>;
  setActive(): void;
  setInactive(): void;
  toggleSelected(): void;
  /** Deselected because another option was chosen. */
  deselect(): void;
}

export interface OptionsContainer {
  isMultiple(): boolean;
  /** Returns what takes the option out again. */
  register(item: OptionItem): () => void;
  optionSelected(): void;
  optionDeselected(): void;
  optionActivated(): void;
  optionDeactivated(): void;
}

/** The select an option is in; null outside one. */
export const OptionsContext = createContext<OptionsContainer | null>(null);

/** The options of a select. */
interface OptionCollection {
  /** Returns what takes the option out again. */
  register(item: OptionItem): () => void;
  clearActive(): void;
  up(): void;
  down(): void;
  toggleSelected(): void;
  deselectAll(): void;
}

function createOptionCollection(): OptionCollection {
  const items: OptionItem[] = [];
  return {
    register(item) {
      items.push(item);
      return () => {
        if (item.active.get()) item.setInactive();
        const at = items.indexOf(item);
        if (at !== -1) items.splice(at, 1);
      };
    },
    clearActive() {
      // At most one is active.
      items.find((item) => item.active.get())?.setInactive();
    },
    up() {
      for (const [at, item] of items.entries()) {
        if (at === 0 || !item.active.get()) continue;
        item.setInactive();
        items[at - 1]?.setActive();
        return;
      }
      if (items[0]?.active.get() === false) items.at(-1)?.setActive();
    },
    down() {
      for (const [at, item] of items.slice(0, -1).entries()) {
        if (!item.active.get()) continue;
        item.setInactive();
        items[at + 1]?.setActive();
        return;
      }
      if (items.at(-1)?.active.get() === false) items[0]?.setActive();
    },
    toggleSelected() {
      items.find((item) => item.active.get())?.toggleSelected();
    },
    deselectAll() {
      for (const item of items) if (item.selected.get()) item.deselect();
    },
  };
}

/** The active mark of an option (option-item-mixin.ts:17-34): its select hears of it first. */
function activation(active: Mutable<boolean>, container: OptionsContainer | null): { setActive(): void; setInactive(): void } {
  return {
    setActive() {
      container?.optionActivated();
      active.setNeq(true);
    },
    setInactive() {
      container?.optionDeactivated();
      active.setNeq(false);
    },
  };
}

export function createOption(active: Mutable<boolean>, selected: Mutable<boolean>, container: OptionsContainer | null, onSelected: (detail: { selected: boolean }) => void): OptionItem {
  const notify = (): void => onSelected({ selected: selected.get() });
  return {
    active,
    selected,
    ...activation(active, container),
    toggleSelected() {
      // An option is deselected by hand only in a multiple select.
      if (selected.get() && container?.isMultiple() !== true) return;
      if (container !== null) {
        if (!selected.get()) {
          container.optionSelected();
          selected.setNeq(true);
        } else {
          container.optionDeselected();
          selected.setNeq(false);
        }
      }
      notify();
    },
    deselect() {
      selected.setNeq(false);
      notify();
    },
  };
}

export interface SelectCallbacks {
  isMultiple(): boolean;
  /** The list opened or closed; also called when a closed list is closed again. */
  onOpenChange(detail: { open: boolean }): void;
  onOptionSelected(): void;
  onOptionDeselected(): void;
}

export interface SelectModel extends OptionsContainer {
  close(): void;
  toggleOpen(): void;
  /** `code` of a keydown inside the select; true when it did something. */
  keyDown(code: string): boolean;
}

export function createSelectModel(open: Mutable<boolean>, callbacks: SelectCallbacks): SelectModel {
  const items = createOptionCollection();
  let hasActiveWithin = false;

  const setOpen = (value: boolean): void => {
    open.setNeq(value);
    if (!value) items.clearActive();
    callbacks.onOpenChange({ open: value });
  };
  const model: SelectModel = {
    isMultiple: () => callbacks.isMultiple(),
    register: items.register,
    optionSelected() {
      callbacks.onOptionSelected();
      if (callbacks.isMultiple()) return;
      model.close();
      items.deselectAll();
    },
    optionDeselected: () => callbacks.onOptionDeselected(),
    optionActivated() {
      items.clearActive();
      hasActiveWithin = true;
    },
    optionDeactivated() {
      hasActiveWithin = false;
    },
    close: () => setOpen(false),
    toggleOpen: () => setOpen(!open.get()),
    keyDown(code) {
      switch (code) {
        case "ArrowDown":
          items.down();
          break;
        case "ArrowUp":
          items.up();
          break;
        case "Space":
        case "Enter":
          if (hasActiveWithin) items.toggleSelected();
          else model.toggleOpen();
          break;
        case "Escape":
          if (!open.get()) return false;
          model.close();
          break;
        default:
          return false;
      }
      return true;
    },
  };
  return model;
}
