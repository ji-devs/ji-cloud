// The package in its frame.
//
// Security: a package is code from a stranger. What it is told by its own server keeps it from the internet; this page
// adds what only the page around a frame can do:
// - `sandbox` without allow-same-origin: it has no origin, so no cookies or storage, and can't reach this page, open
//   windows or leave the frame.
// - a policy for this page's frames: the package can't take its frame to another address, which would carry data out.
// - `allow` without the camera and the like.
// Consumers: ../index.ts. Cases: ../index.test.tsx.
// Dev book: documentation/docs/architecture/how-it-runs/html-packages.md.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { readIframeMessage } from "../../../../../lib/iframe";
import { onWindowCapture } from "../../../../../lib/listen";
import { HTML_PACKAGE_JOINED } from "../../../../../ui/module-kind/html-package-icon";
import { hasStarted, packagesUrl, pageOf, type Base } from "./state";
import styles from "./view.module.css";

const STR_FRAME = "Activity";

/** Once per page, before its first frame of a package. A policy can't be taken back, so it covers all packages. */
export function allowOnlyPackages(): void {
  const content = `frame-src ${packagesUrl()}`;
  if (document.head.querySelector(`meta[content="${content}"]`) !== null) return;
  const meta = document.createElement("meta");
  meta.httpEquiv = "Content-Security-Policy";
  meta.content = content;
  document.head.append(meta);
}

/** External contract: the screenshot service waits for "ready" after "loading" or a number of seconds (backend/screenshot/index.js). */
function readinessMark(base: Base): string | undefined {
  const readiness = base.readiness.signal();
  return typeof readiness === "object" ? String(readiness.loading ?? "loading") : readiness?.toLowerCase();
}

export function HtmlPackageView(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  allowOnlyPackages();
  onWindowCapture("message", (event: MessageEvent<unknown>) => {
    if (event.source === null) return;
    if (event.source === base.frame?.contentWindow) {
      base.relay.onPackageMessage(event.data);
    } else if (event.source === window.parent) {
      const message = readIframeMessage("module-player-action", event);
      if (message !== undefined) base.relay.onPlayerMessage(message);
    }
  });
  return (
    <span class={styles["stage"]} data-slot="main" data-readiness={readinessMark(base)} data-testid="htmlPackage.stage">
      <Show when={hasStarted(base) ? base.packageId : undefined} fallback={<img class={styles["waiting"]} src={HTML_PACKAGE_JOINED} alt="" />}>
        {(id) => (
          <iframe
            ref={(element) => { base.frame = element; }}
            class={[styles["frame"], base.isPictured && styles["pictured"]]}
            title={STR_FRAME}
            sandbox="allow-scripts"
            allow="autoplay; fullscreen"
            referrerpolicy="no-referrer"
            src={pageOf(id())}
            onLoad={() => base.relay.onPackageLoad()}
            data-testid="htmlPackage.frame"
          />
        )}
      </Show>
    </span>
  );
}
