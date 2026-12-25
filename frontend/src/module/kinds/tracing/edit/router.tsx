// The start of the tracing editor's bundle: the editor, or with ?debug=gallery the gallery of the built-in glyphs.
//
// Owns: entry/module/tracing/edit/src/{router,lib}.rs. Consumers: entries/module/tracing/edit. Cases: gallery.test.tsx.
import { render } from "@solidjs/web";
import { init } from "../../../../lib/init";
import { getParam } from "../../../../lib/routes";
import { CrashBoundary } from "../../../../ui/crash-boundary";
import { loadFontAwesome } from "../../../../ui/fa-icon/fa-icon";
import { applyThemeRootVars } from "../../../../ui/styles/theme-vars";
import { startEditor } from "../../../shell/edit/kind/start";
import { Gallery } from "./gallery";
import { createState } from "./state";

export async function startTracingEdit(): Promise<void> {
  if (getParam("debug") !== "gallery") return startEditor({ kind: "Tracing", createState });
  loadFontAwesome();
  applyThemeRootVars();
  await init();
  // The page's loading spinner is in there.
  const root = document.getElementById("root");
  root?.replaceChildren();
  render(
    () => (
      <CrashBoundary>
        <Gallery />
      </CrashBoundary>
    ),
    root ?? document.body,
  );
}
