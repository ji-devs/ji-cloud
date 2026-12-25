import { flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { goTo } from "../../../lib/routes";
import { JIG_ID, moduleId, mount, OPTIONS } from "./jig/testing";
import { AssetPlayRouter } from "./router";

const players = vi.hoisted(() => [] as unknown[]);
vi.mock("./jig/jig-player", () => ({
  JigPlayer: (props: { jigId: string; moduleId: string | null; options: unknown }) => {
    players.push([props.jigId, props.moduleId, props.options]);
    return <i>player</i>;
  },
}));
vi.mock("./playlist/playlist-player", () => ({ PlaylistPlayer: (props: object) => (players.push({ ...props }), <i>player</i>) }));
vi.mock("./course/course-player", () => ({ CoursePlayer: (props: object) => (players.push({ ...props }), <i>player</i>) }));

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  players.length = 0;
  document.body.innerHTML = "";
});

function open(): HTMLElement {
  const page = mount(() => <AssetPlayRouter />);
  dispose = page.dispose;
  return page.container;
}

it("shows the JIG player of the URL, a new one for another URL", () => {
  const page = open();
  expect(page.querySelector("i")).toBeNull();
  expect(page.querySelector('main > [data-component="OverlayContainer"]')).not.toBeNull();
  goTo({ Asset: { Play: { Jig: [JIG_ID, moduleId(1), { ...OPTIONS, is_student: true }] } } });
  flush();
  const first = page.querySelector("i");
  expect(first).not.toBeNull();
  expect(players).toEqual([[JIG_ID, moduleId(1), { ...OPTIONS, is_student: true }]]);
  goTo({ Asset: { Play: { Jig: [JIG_ID, null, OPTIONS] } } });
  flush();
  expect(page.querySelector("i")).not.toBe(first);
});

it("shows the playlist player and the course player, with a unit or without", () => {
  const page = open();
  players.length = 0;
  const playlist = { draft_or_live: "Draft", is_student: true } as const;
  const course = { draft_or_live: "Live", is_student: false } as const;
  goTo({ Asset: { Play: { Playlist: [JIG_ID, playlist] } } });
  flush();
  goTo({ Asset: { Play: { Course: [JIG_ID, null, course] } } });
  flush();
  history.pushState(null, "", `/asset/play/course/${JIG_ID}/unit/${moduleId(1)}`);
  window.dispatchEvent(new PopStateEvent("popstate"));
  flush();
  expect(players).toEqual([
    { playlistId: JIG_ID, options: playlist },
    { courseId: JIG_ID, unitId: null, options: course },
    { courseId: JIG_ID, unitId: moduleId(1), options: course },
  ]);
  expect(page.querySelectorAll("i")).toHaveLength(1);
});

it("shows nothing at the address the routes write for a course unit, which has no /unit", () => {
  const page = open();
  goTo({ Asset: { Play: { Course: [JIG_ID, moduleId(1), { draft_or_live: "Draft", is_student: false }] } } });
  flush();
  expect(location.pathname).toBe(`/asset/play/course/${JIG_ID}/${moduleId(1)}`);
  expect(page.querySelector("i")).toBeNull();
});
