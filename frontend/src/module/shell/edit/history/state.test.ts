import { flush } from "solid-js";
import { expect, it } from "vitest";
import { createHistoryState } from "./state";

interface Raw {
  n: number;
  list: number[];
}

function setup() {
  const log: string[] = [];
  const history = createHistoryState<Raw>(
    { n: 0, list: [] },
    (raw) => log.push(`save ${raw.n}`),
    (raw) => log.push(`rebuild ${raw.n}`),
  );
  const can = () => {
    flush();
    return [history.undoable(), history.redoable()];
  };
  const setTo = (n: number) => history.pushModify((raw) => void (raw.n = n));
  return { log, history, can, setTo };
}

it("saves every push once and not the first value", () => {
  const { log, setTo, can } = setup();
  expect(log).toEqual([]);
  expect(can()).toEqual([false, false]);
  setTo(1);
  setTo(2);
  expect(log).toEqual(["save 1", "save 2"]);
  expect(can()).toEqual([true, false]);
});

it("undo and redo save the value first, then rebuild from it, and stop at the ends", () => {
  const { log, history, setTo, can } = setup();
  setTo(1);
  log.length = 0;
  history.undo();
  history.undo();
  expect(log).toEqual(["save 0", "rebuild 0"]);
  expect(can()).toEqual([false, true]);
  log.length = 0;
  history.redo();
  history.redo();
  expect(log).toEqual(["save 1", "rebuild 1"]);
  expect(can()).toEqual([true, false]);
});

it("a push after an undo drops what could be redone", () => {
  const { history, setTo, can } = setup();
  setTo(1);
  setTo(2);
  history.undo();
  setTo(3);
  expect(can()).toEqual([true, false]);
  history.undo();
  expect(history.getCurrent().n).toBe(1);
});

it("maybePushModify without a value neither pushes nor saves", () => {
  const { log, history, can } = setup();
  history.maybePushModify(() => undefined);
  expect(log).toEqual([]);
  expect(can()).toEqual([false, false]);
});

it("saveCurrentModify saves without an entry, and the next push starts from the saved value", () => {
  const { log, history, can } = setup();
  history.saveCurrentModify((raw) => void (raw.n = 7));
  expect(log).toEqual(["save 7"]);
  expect(can()).toEqual([false, false]);
  history.pushModify((raw) => void raw.list.push(1));
  expect(history.getCurrent()).toEqual({ n: 7, list: [1] });
  history.undo();
  expect(history.getCurrent()).toEqual({ n: 0, list: [] });
});

it("changeCurrent saves nothing until the next push, and undo and redo keep what they are told to", () => {
  const saves: Raw[] = [];
  const history = createHistoryState<Raw>({ n: 0, list: [] }, (raw) => saves.push(raw), () => undefined, (current, moved) => void (moved.n = current.n));
  history.changeCurrent((raw) => void (raw.n = 7));
  expect([saves, history.getCurrent().n]).toEqual([[], 7]);
  history.pushModify((raw) => void raw.list.push(1));
  history.changeCurrent((raw) => void (raw.n = 8));
  history.undo();
  history.redo();
  expect(saves).toEqual([{ n: 7, list: [1] }, { n: 8, list: [] }, { n: 8, list: [1] }]);
});

it("hands out copies", () => {
  const { history, setTo } = setup();
  history.getCurrent().list.push(9);
  const pushed = { n: 5, list: [5] };
  history.push(pushed);
  pushed.list.push(6);
  expect(history.getCurrent()).toEqual({ n: 5, list: [5] });
  setTo(6);
  history.undo();
  expect(history.getCurrent().list).toEqual([5]);
});

it("goes back to an empty value only while nothing more was done", () => {
  const history = createHistoryState<number>(0, () => undefined, () => undefined, undefined, (value) => value === 0);
  const can = () => {
    flush();
    return [history.undoable(), history.redoable()];
  };
  history.push(1);
  expect(can()).toEqual([true, false]);
  history.undo();
  expect(history.getCurrent()).toBe(0);
  history.push(1);
  history.push(2);
  history.undo();
  expect(can()).toEqual([false, true]);
  history.undo();
  expect(history.getCurrent()).toBe(1);
});
