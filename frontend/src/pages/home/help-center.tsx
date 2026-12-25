// The help center: a page of the marketing site between the header and the footer
// (frontend/apps/crates/entry/home/src/help_center/{mod,dom}.rs). Consumers: pages/home/router. Cases: router.test.tsx.
import type { JSX } from "@solidjs/web";
import { PageFooter } from "../../ui/page-footer/page-footer";
import { PageHeader } from "../../ui/page-header/page-header";
import { HeightIframe } from "./height-iframe";

const HELP_URL = "https://jewishinteractive.org/jigzi-help-center";

export function HelpCenter(): JSX.Element {
  return (
    <div>
      <PageHeader />
      <HeightIframe src={HELP_URL} />
      <PageFooter />
    </div>
  );
}
