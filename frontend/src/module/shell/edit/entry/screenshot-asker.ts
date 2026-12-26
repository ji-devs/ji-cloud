// When the editor asks for a new screenshot of its activity.
//
// The server starts a browser for each one, and every letter typed is a save: one is asked for when the author pauses, or
// leaves the activity before that. Consumers: state.ts, actions.ts. Cases: screenshot-asker.test.ts.
const PAUSE_MS = 3_000;

export interface ScreenshotAsker {
  /** After a save of a complete activity. */
  readonly ask: () => void;
}

export function createScreenshotAsker(request: () => void): ScreenshotAsker {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const send = (): void => {
    clearTimeout(timer);
    timer = undefined;
    request();
  };
  // The page is the activity's own frame. It has nothing else that ends with it.
  window.addEventListener("pagehide", () => {
    if (timer !== undefined) send();
  });
  return {
    ask: () => {
      clearTimeout(timer);
      timer = setTimeout(send, PAUSE_MS);
    },
  };
}
