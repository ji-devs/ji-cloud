import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ThemeId } from "../../../contract/index";
import { createMutable } from "../../../lib/mutable";
import { canUseTheme } from "../../../lib/paywall";
import { THEME_IDS, themePremium } from "../../../lib/themes";
import { dialogImageTheme } from "../../../ui/paywall-dialog/paywall-dialog";
import { createThemeSelector } from "./state";
import { Theme } from "./theme";

vi.mock(import("../../../lib/paywall"), async (original) => ({ ...(await original()), canUseTheme: vi.fn() }));
vi.mock("../../../ui/paywall-dialog/paywall-dialog");

let dispose: (() => void) | undefined;
beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(() => {
  dispose?.();
  document.body.innerHTML = "";
});

function mount(optionType?: "cards") {
  const theme = createMutable<ThemeId>("Blank");
  const made = vi.fn();
  const Action = () => {
    made();
    return <b>act</b>;
  };
  const onChange = vi.fn((id: ThemeId) => theme.set(id));
  const state = createThemeSelector(theme.signal, { onChange });
  dispose = render(() => <Theme state={state} optionType={optionType} action={<Action />} />, document.body);
  flush();
  const options = [...document.querySelectorAll<HTMLElement>('[data-component="ThemeSelectorOption"]')];
  const selected = () => THEME_IDS.filter((_, at) => options[at]?.hasAttribute("data-selected") === true);
  expect(made).toHaveBeenCalledTimes(1);
  return { onChange, options, selected };
}

it("lists every theme in enum order and marks the selected one", () => {
  vi.mocked(canUseTheme).mockReturnValue(true);
  const { onChange, options, selected } = mount("cards");
  expect(options).toHaveLength(THEME_IDS.length);
  expect(selected()).toEqual(["Blank"]);
  expect(options[5]?.querySelector("img")?.src).toBeDefined();
  expect(options[5]?.innerHTML).toContain("theme/chalkboard/icon-cards.jpg");
  expect(document.querySelector('[data-slot="action"]')?.textContent).toBe("act");
  options[5]?.click();
  flush();
  expect(onChange).toHaveBeenCalledExactlyOnceWith("Chalkboard");
  expect(selected()).toEqual(["Chalkboard"]);
});

it("a theme the plan does not include opens the plans dialog instead", () => {
  vi.mocked(canUseTheme).mockImplementation((premium) => !premium);
  const { onChange, options } = mount();
  const premium = THEME_IDS.findIndex((id) => themePremium(id));
  expect(options[premium]?.textContent).toContain("Pro");
  options[premium]?.click();
  expect(onChange).not.toHaveBeenCalled();
  expect(vi.mocked(dialogImageTheme).mock.calls[0]?.[0]).toMatch(/^\n\s+Looking to access our premium themes and images\?\n\s+Upgrade now for UNLIMITED premium assets\.\n {24}$/);
});
