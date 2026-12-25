import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, expect, it } from "vitest";
import { createMutable } from "../../../../../../../lib/mutable";
import type { MenuTabKind } from "../../../../../../../ui/tabs/state";
import { keepTab } from "../../../../../../shell/edit/kept-tab";
import { StepTabs } from "./step-tabs";

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

function mount(options: { sizeable: boolean; inheritOverflow?: boolean }) {
  type Tab = { kind: "text" | "image"; made: number };
  let made = 0;
  const tab = createMutable<Tab>({ kind: "text", made });
  const tabKind = createMutable<MenuTabKind | undefined>(undefined);
  dispose = render(
    () => (
      <StepTabs tab={tab} tabKind={tabKind} kinds={["text", "image"]} onOpenTab={(kind) => tab.set({ kind, made: ++made })} {...options}>
        {(open) => <p>{`${open.kind} ${open.made}`}</p>}
      </StepTabs>
    ),
    document.body,
  );
  flush();
  const tabs = () => [...document.querySelectorAll<HTMLElement>('[data-component="MenuTabWithTitle"]')];
  const click = (at: number): void => {
    tabs()[at]?.click();
    flush();
  };
  return { tabKind, tabs, click, body: () => document.querySelector("p")?.textContent };
}

it("tells the sidebar which tab is open, and makes the body anew on every click, also on the open tab", () => {
  const { tabKind, click, body } = mount({ sizeable: false });
  expect(tabKind.get()).toBe("text");
  expect(body()).toBe("text 0");
  click(1);
  expect(tabKind.get()).toBe("image");
  expect(body()).toBe("image 1");
  click(1);
  expect(tabKind.get()).toBe("image");
  expect(body()).toBe("image 2");
});

it("shows only the icon of a closed tab when the tabs are sizeable", () => {
  const small = (tabs: HTMLElement[]) => tabs.map((tab) => tab.querySelector('[data-component="MenuTabTitle"] div') === null);
  const sizeable = mount({ sizeable: true, inheritOverflow: true });
  expect(small(sizeable.tabs())).toEqual([false, true]);
  sizeable.click(1);
  expect(small(sizeable.tabs())).toEqual([true, false]);
  expect(document.querySelector<HTMLElement>('[data-component="ModuleSidebarBody"]')?.style.overflow).toBe("inherit");
  dispose?.();
  document.body.innerHTML = "";
  expect(small(mount({ sizeable: false }).tabs())).toEqual([false, false]);
  expect(document.querySelector<HTMLElement>('[data-component="ModuleSidebarBody"]')?.style.overflow).toBe("");
});

it("opens the tab that was open before an undo, once", () => {
  keepTab("image");
  expect(mount({ sizeable: false }).body()).toBe("image 1");
  dispose?.();
  expect(mount({ sizeable: false }).body()).toBe("text 0");
  dispose?.();
  // Another step's tab.
  keepTab("audio");
  expect(mount({ sizeable: false }).body()).toBe("text 0");
  keepTab(undefined);
});
