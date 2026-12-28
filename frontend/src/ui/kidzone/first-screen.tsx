// Fills a card's picture with the first screen of a student's JIG
// (frontend/apps/crates/components/src/kidzone/student_jig.rs:42-171).
//
// Other JIGs have a screenshot, which anyone can open. These are private, so this is the activity itself, opened with
// the viewer's own pass and never started. It is only there while the card is on or near the screen, to be light on a
// tablet. Until it's ready, or if it can't be opened, there is a picture of the activity.
//
// Owns: when a card opens the activity, and the address it opens. The pass goes nowhere but into that address and the
// header of the request for the JIG.
// Consumers: pages/kids, pages/classroom/kidzones. Cases: first-screen.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { Client, JigId, ModuleKind } from "../../contract/index";
import { apiWithJigPass } from "../../lib/api";
import { createAsyncLoader } from "../../lib/async-loader";
import { rethrowIfCrash } from "../../lib/crash";
import { spaIframe } from "../../lib/env";
import { addPassTo, jigPassFromAddress } from "../../lib/jig-pass";
import { onWindowCapture } from "../../lib/listen";
import { createMutable } from "../../lib/mutable";
import { routedOnCleanup, routedOnSettled } from "../../lib/routed";
import { routeToString } from "../../lib/routes";
import { SCREENSHOT_PARAM } from "../../lib/screenshot";
import { SETTINGS } from "../../lib/settings";
import { ActivityPicture } from "./activity-picture";

/** How long the activity's pictures get to load before its first screen is shown (student_jig.rs:40). */
const SETTLE_MS = 1_000;
/** How far from the screen a card counts as near (student_jig.rs:106). */
const NEAR = "200px";

export interface FirstScreenProps {
  /** Everything is read once. */
  id: JigId;
  kind: ModuleKind;
  /** Gets the player's address, which has a pass in it. Asked once, when the card first comes near the screen. */
  playUrl: (client: Client) => Promise<string | undefined>;
}

/** Goes straight into the card's picture, which needs a position. */
export function FirstScreen(props: FirstScreenProps): JSX.Element {
  const { id, kind, playUrl } = props;
  const isNear = createMutable(false);
  const address = createMutable<string | undefined>(undefined);
  const loader = createAsyncLoader();
  let picture: HTMLElement | undefined;
  let hasAsked = false;
  const watch: IntersectionObserverCallback = (entries) => {
    const entry = entries.at(-1);
    if (entry === undefined) return;
    isNear.setNeq(entry.isIntersecting);
    if (!entry.isIntersecting || hasAsked) return;
    hasAsked = true;
    loader.load(async (run, client) => {
      const url = await run(playUrl(client));
      if (url !== undefined) address.set(await run(firstScreenAddress(id, url)));
    });
  };
  // The card went away, and with it what is still being asked for it.
  routedOnCleanup(() => loader.cancel());
  routedOnSettled(() => {
    const card = picture?.parentElement;
    if (!card) return;
    const observer = new IntersectionObserver(watch, { rootMargin: NEAR });
    observer.observe(card);
    return () => observer.disconnect();
  });
  return (
    <>
      <ActivityPicture kind={kind} host={{ ref: (element) => (picture = element) }} />
      <Show when={isNear.signal() ? address.signal() : undefined} keyed>
        {(src) => <Activity src={src} />}
      </Show>
    </>
  );
}

/** The address that shows the JIG's only activity the way screenshots are taken of it. */
async function firstScreenAddress(id: JigId, playUrl: string): Promise<string | undefined> {
  const pass = jigPassFromAddress(playUrl);
  if (pass === undefined) return undefined;
  const answer = await apiWithJigPass(pass, "jig.GetDraft", { jig_id: id });
  if (!answer.ok) return undefined;
  const activity = answer.value.jigData.modules[0];
  if (activity === undefined) return undefined;
  const route = routeToString({ Module: { Play: [activity.kind, { JigId: id }, activity.id] } });
  try {
    const url = new URL(spaIframe(SETTINGS.remoteTarget, route));
    url.searchParams.set("draft_or_live", "draft");
    url.searchParams.set(SCREENSHOT_PARAM, "true");
    addPassTo(url, pass);
    return url.href;
  } catch (error) {
    rethrowIfCrash(error);
    return undefined;
  }
}

function Activity(props: { /** Read once. */ readonly src: string }): JSX.Element {
  const isReady = createMutable(false);
  let frame: HTMLIFrameElement | undefined;
  // The activity sends a message once it's drawn.
  onWindowCapture("message", ({ source }) => {
    if (source === null || source !== frame?.contentWindow) return;
    setTimeout(() => isReady.setNeq(true), SETTLE_MS);
  });
  return (
    <iframe
      aria-hidden="true"
      tabindex="-1"
      src={props.src}
      ref={(element) => {
        frame = element;
      }}
      style={{
        // Drawn large and then shrunk, so that it looks like it does when it's played.
        position: "absolute",
        top: "0",
        left: "0",
        width: "400%",
        height: "400%",
        transform: "scale(0.25)",
        "transform-origin": "top left",
        border: "0",
        "pointer-events": "none",
        transition: "opacity 0.3s",
        opacity: isReady.signal() ? "1" : "0",
      }}
    />
  );
}
