import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { click, component, createHarness, find, loadedPlayer, makeJig, mount, settle, type Harness } from "../testing";
import { SidebarReport } from "./sidebar-report";
import { createSidebarState, type SidebarState } from "./state";

let harness: Harness;
let state: SidebarState;
let page: ReturnType<typeof mount>;
beforeEach(() => {
  harness = createHarness();
  state = createSidebarState(loadedPlayer(harness, makeJig(["Memory"])));
  page = mount(() => <SidebarReport state={state} />);
});
afterEach(() => {
  page.dispose();
  document.body.innerHTML = "";
});

const openForm = (): Promise<void> => click(find(page.container, `${component("ButtonRect")} button`));

it("offers the six reasons after an empty one, with their JSON as values", async () => {
  await openForm();
  const options = [...page.container.querySelectorAll("option")].map((option) => [option.value, option.textContent]);
  expect(options).toEqual([
    ["", ""],
    ['"offensive"', "Offensive"],
    ['"copyrightInfringement"', "Copyright Infringement"],
    ['"spam"', "Spam"],
    ['"privacy"', "Privacy"],
    ['"jiTapGameNotPlaying"', "JIG Not Playing"],
    ['"other"', "Other"],
  ]);
});

it("sends the reason without submitting the form, and says so", async () => {
  await openForm();
  const submit = vi.fn();
  page.container.addEventListener("submit", submit, true);
  const select = find(page.container, "select") as HTMLSelectElement;
  select.value = '"spam"';
  select.dispatchEvent(new Event("change", { bubbles: true }));
  await click(find(page.container, 'button[data-slot="button"]'));
  expect(submit).not.toHaveBeenCalled();
  expect(harness.requests).toMatchObject([{ auth: "withAuth", key: "jig.report.Create", data: { reportType: "spam" } }]);
  await harness.answer("jig.report.Create", null);
  flush();
  expect(find(page.container, '[data-slot="report-sent"]').textContent).toBe("Your report has been sent.");
  expect(page.container.querySelector("form")).toBeNull();
});

it("stays open when the request fails, and leaves a load of the player alone", async () => {
  const finished = vi.fn();
  state.player.loader.load(async (run) => {
    await run(new Promise((resolve) => setTimeout(resolve, 0)));
    finished();
  });
  await openForm();
  const select = find(page.container, "select") as HTMLSelectElement;
  select.value = '"other"';
  select.dispatchEvent(new Event("change", { bubbles: true }));
  await click(find(page.container, 'button[data-slot="button"]'));
  await harness.fail("jig.report.Create");
  await new Promise((resolve) => setTimeout(resolve, 5));
  await settle();
  expect(finished).toHaveBeenCalled();
  expect(page.container.querySelector("form")).not.toBeNull();
});

it("needs a reason, also when the form before had one", async () => {
  state.reportType = "spam";
  await openForm();
  expect((find(page.container, "select") as HTMLSelectElement).value).toBe("");
  await click(find(page.container, 'button[data-slot="button"]'));
  expect(harness.requests).toEqual([]);
});
