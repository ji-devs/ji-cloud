// The start of every bundle (frontend/apps/crates/utils/src/init.rs).
//
// Owns: the order pass, analytics, user; which pages are for students; the automatic text direction of the document. Settings need no step
// (lib/settings). The Mixpanel library is part of every bundle, as it was (utils/js/mixpanel.js), and not a lazy chunk:
// it has started before the page renders and sends its first event.
// Consumers: every entry, which renders its page only after this has settled.
// Cases: init.test.ts.
import mixpanel from "mixpanel-browser";
import { init as initAnalytics, setAnalyticsProvider } from "./analytics";
import { getJigPass, takeJigPass } from "./jig-pass";
import { supportOlderBrowsers } from "./older-browsers";
import { init as initUser } from "./user";

/**
 * Chromium looks at dir="auto" only in a document where a script has set a `dir`, or the markup has one. Solid clones its
 * elements from templates, which belong to another document, so a field with dir="auto" kept the direction of its first
 * text, or ltr. The old pages switched it on without knowing: lit imports its templates into the page's document.
 */
function switchAutoDirectionOn(): void {
  document.createElement("span").setAttribute("dir", "auto");
}

/**
 * init::is_students_page (utils/src/init.rs:16-21): the KidZone and students' own JIGs, which hold children's names and
 * work. Nothing about them goes to an outside service.
 */
export function isStudentsPage(): boolean {
  return getJigPass() !== undefined || window.location.pathname.startsWith("/kids");
}

export async function init(): Promise<void> {
  supportOlderBrowsers();
  switchAutoDirectionOn();
  takeJigPass();
  if (!isStudentsPage()) {
    setAnalyticsProvider(mixpanel);
    initAnalytics();
  }
  // Nothing renders until the profile request has settled; the empty #root shows a spinner (ui/styles/tokens.css).
  await initUser();
}
