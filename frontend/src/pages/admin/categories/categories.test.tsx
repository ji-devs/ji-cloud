import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get, mount, stubBrowser } from "../../../ui/overlay/testing";
import { buttonOf, cleanUp, press, settle, startServer, takeSent, type FakeServer } from "../users/testing";
import { CATEGORIES, isLoading, partOf, textOf, uuid } from "../images/testing";
import { CategoriesPage } from "./categories";

let server: FakeServer;
beforeEach(async () => {
  stubBrowser();
  server = startServer();
  server.answers = { "GET /v1/category": CATEGORIES };
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  mount(() => <CategoriesPage />);
  await settle();
  takeSent(server);
});
afterEach(() => {
  cleanUp();
  vi.restoreAllMocks();
});

const trees = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-component="DropdownTree"]')];
const nameField = (tree: HTMLElement): HTMLElement => partOf("InputTextContent", tree);
const nameOf = (tree: HTMLElement): string => textOf(nameField(tree).querySelector("span"));
const names = (): string[] => trees().map(nameOf);
const row = (name: string): HTMLElement => {
  const found = trees().find((tree) => nameOf(tree) === name);
  if (found === undefined) throw new Error(`no category ${name}`);
  return found;
};
/** Clicks a line of the row's menu. */
const choose = (name: string, line: string): Promise<void> => press(buttonOf(line, get('[data-slot="menu-content"]', HTMLElement, row(name))));

it("adds at the top and below a category, with the name open", async () => {
  server.answers["POST /v1/category"] = { id: uuid(309) };
  await press(get('[data-component="CategoryButtonAdd"]', HTMLElement));
  expect([takeSent(server), names(), isLoading()]).toEqual([[`POST /v1/category {"name":"New Category","parent_id":null}`], ["Holidays", "Passover", "Seder", "Purim", "Hebrew", "New Category"], false]);
  expect(document.activeElement).toBe(get("input", HTMLElement, nameField(row("New Category"))));
  server.answers["POST /v1/category"] = { id: uuid(310) };
  await choose("Purim", "Add");
  expect([takeSent(server), names().indexOf("New Category")]).toEqual([[`POST /v1/category {"name":"New Category","parent_id":"${uuid(304)}"}`], 4]);
});

it("moves within its own list, and not past the ends", async () => {
  await choose("Holidays", "Move up");
  await choose("Purim", "Move down");
  expect(takeSent(server)).toEqual([]);
  await choose("Purim", "Move up");
  await choose("Holidays", "Move down");
  expect(takeSent(server)).toEqual([`PATCH /v1/category/${uuid(304)} {"name":null,"index":0}`, `PATCH /v1/category/${uuid(301)} {"name":null,"index":1}`]);
  // They stay moved though both saves failed.
  expect(names()).toEqual(["Hebrew", "Holidays", "Purim", "Passover", "Seder"]);
});

it("renames through the menu, also to nothing", async () => {
  await choose("Hebrew", "Rename");
  const input = get("input", HTMLInputElement, nameField(row("Hebrew")));
  expect(document.activeElement).toBe(input);
  input.value = "";
  input.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", bubbles: true }));
  await settle();
  expect([takeSent(server), names().at(-1)]).toEqual([[`PATCH /v1/category/${uuid(305)} {"name":"","index":null}`], ""]);
});

it("deletes after a question; the row stays when it fails", async () => {
  await choose("Passover", "Delete");
  expect(textOf(partOf("ModalConfirm"))).toContain('Deleting the category "Passover" will also remove it');
  await press(buttonOf("Don't delete"));
  expect(takeSent(server)).toEqual([]);
  await choose("Passover", "Delete");
  await press(buttonOf("Yes, delete"));
  expect(names()).toContain("Passover");
  server.answers[`DELETE /v1/category/${uuid(302)}`] = null;
  await choose("Passover", "Delete");
  await press(buttonOf("Yes, delete"));
  expect(names()).toEqual(["Holidays", "Purim", "Hebrew"]);
});

it("the buttons open all categories, or those of one", async () => {
  const open = (): string[] => trees().filter((tree) => tree.querySelector("img")?.src.includes("chevron-circle-down")).map(nameOf);
  const all = get('[data-slot="expand"] img', HTMLElement);
  await press(all);
  expect(open()).toEqual(["Holidays", "Passover"]);
  await press(all);
  expect(open()).toEqual([]);
  await press(get('[data-component="ButtonExpand"] img', HTMLElement, row("Holidays")));
  expect(open()).toEqual(["Holidays", "Passover"]);
});
