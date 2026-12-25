// The JIG curation page: /admin/jig-curation and /admin/jig-curation/{id}
// (frontend/apps/crates/entry/admin/src/jig_curation/dom.rs).
//
// Consumers: pages/admin/router. Cases: ../curation/curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { AdminJigCurationRoute } from "../../../contract/index";
import { CurationPage } from "../curation/curation-page";
import { OpenAsset } from "../curation/open-asset";
import { createCurationState } from "../curation/state";
import { JigDetails } from "./jig-details";
import { JigTable } from "./jig-table";
import { JIG_CURATION } from "./state";

export interface JigCurationPageProps {
  /** Read once: the router makes a new page for another URL. */
  route: AdminJigCurationRoute;
}

export function JigCurationPage(props: JigCurationPageProps): JSX.Element {
  const { route } = props;
  const state = createCurationState(JIG_CURATION, route === "Table" ? null : route.Jig, "publishedAt");
  return (
    <CurationPage
      state={state}
      table={() => <JigTable state={state} />}
      details={(id) => (
        <OpenAsset state={state} id={id}>
          {(jig) => <JigDetails state={state} jig={jig} />}
        </OpenAsset>
      )}
    />
  );
}
