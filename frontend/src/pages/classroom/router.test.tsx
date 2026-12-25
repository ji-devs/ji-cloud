import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { goToUrl } from "../../lib/routes";
import { mount, unmountAll } from "../../ui/overlay/testing";
import { ClassroomRouter } from "./router";

vi.mock("../../ui/page-header/page-header", () => ({ PageHeader: () => <i>header</i> }));
vi.mock("../../ui/page-footer/page-footer", () => ({ PageFooter: () => <i>footer</i> }));
vi.mock("./jigs/jigs", () => ({ Jigs: () => <b>jigs</b> }));
vi.mock("./jig-codes/jig-codes", () => ({ JigCodes: (props: { jigId: string }) => <b>{props.jigId}</b> }));
vi.mock("./kidzones/kidzones", () => ({ KidZones: (props: { page: unknown }) => <b>{JSON.stringify(props.page)}</b> }));
vi.mock("./code-sessions/code-sessions", () => ({ CodeSessions: (props: { jigId: string; code: number }) => <b>{`${props.jigId} ${props.code}`}</b> }));

const JIG = "00000000-0000-4000-8000-000000000001";
const page = (): string | undefined => document.querySelector("b")?.textContent;

beforeEach(() => {
  window.scrollTo = () => undefined;
});
afterEach(unmountAll);

it("shows the page of each URL below the title, and says when there is none", () => {
  goToUrl("/classroom/codes");
  mount(() => <ClassroomRouter />);
  expect(page()).toBe("jigs");
  goToUrl(`/classroom/codes/${JIG}`);
  flush();
  expect(page()).toBe(JIG);
  goToUrl(`/classroom/codes/${JIG}/000123/sessions`);
  flush();
  expect(page()).toBe(`${JIG} 123`);
  document.querySelector<HTMLElement>("h1 a")?.click();
  flush();
  expect(window.location.pathname).toBe("/classroom/codes");
  expect(page()).toBe("jigs");
  goToUrl("/classroom/");
  flush();
  expect(page()).toBe('"Home"');
  for (const url of ["/classroom/x", "/classroom/codes/damaged", `/classroom/codes/${JIG}/x/sessions`]) {
    goToUrl(url);
    flush();
    expect(document.querySelector("main")?.textContent).toContain("We can’t find this page");
  }
});

it("shows ClassMate's home, the list for a malformed class id too, and a class", () => {
  goToUrl("/classroom");
  mount(() => <ClassroomRouter />);
  const shownAt = (url: string): string | undefined => {
    goToUrl(url);
    flush();
    return page();
  };
  expect(page()).toBe('"Home"');
  expect(shownAt("/classroom/kidzones")).toBe('"List"');
  expect(shownAt("/classroom/kidzones/abc")).toBe('"List"');
  expect(shownAt(`/classroom/kidzones/${JIG}`)).toBe(JSON.stringify({ classId: JIG }));
  // The likes are a page of another bundle, which the plain link of "My likes" opens.
  expect(shownAt("/user/likes")).toBeUndefined();
});
