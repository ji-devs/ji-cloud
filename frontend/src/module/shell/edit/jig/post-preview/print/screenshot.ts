// Prints a design module: its screenshot on one page, with the Ji logo in the corner.
//
// Owns: print (components/src/module/_common/edit/jig/post_preview/print/screenshot.rs).
// External contract: the screenshot service writes screenshot/<asset>/<module>/full.jpg on the uploads host. `cb` gets a
// fresh copy past the caches.
// Consumers: actions.ts. Cases: print.test.tsx.
import type { AssetId, ModuleId } from "../../../../../../contract/index";
import { assetIdUuid } from "../../../../../../lib/asset-id";
import { uploadsUrl } from "../../../../../../lib/path";
import { random } from "../../../../../../lib/random";
import { signatureLogoUrl } from "./print-card-side";
import { LOGO_IMAGE_CSS } from "./print-styles";
import { printInFrame } from "./print";

/** screenshot.rs:19-47. The child selectors leave out the image inside the logo, which was in a shadow tree. */
const PRINT_DESIGN_CSS = `
body {
  place-content: center;
  display: grid;
  height: 100vh;
  width: 100vw;
  margin: 0;
}
.page { display: grid; }
.page > img {
  max-width: 100vw;
  max-height: 100vh;
  grid-column: 1;
  grid-row: 1;
}
.corner {
  grid-column: 1;
  grid-row: 1;
  align-self: end;
  color: #fff;
  display: flex;
  align-items: center;
  padding: 1vh 1vw;
}
.logo { height: 16px; }
${LOGO_IMAGE_CSS}`;

export function printScreenshot(assetId: AssetId, moduleId: ModuleId): void {
  const screenshot = uploadsUrl(`screenshot/${assetIdUuid(assetId)}/${moduleId}/full.jpg?cb=${random.idString()}`);
  void printInFrame(({ document: page }) => {
    // Every part of the URLs is an id, a number or a constant.
    page.body.innerHTML = `
<style>${PRINT_DESIGN_CSS}</style>
<div class="page">
  <img src="${screenshot}">
  <span class="corner">
    <span class="logo"><img draggable="true" crossorigin="anonymous" src="${signatureLogoUrl()}"></span>
  </span>
</div>`;
  });
}
