// More about one plan, a page of the marketing site between the header and the footer
// (frontend/apps/crates/entry/home/src/plan/dom.rs). Consumers: pages/home/router. Cases: router.test.tsx.
import type { JSX } from "@solidjs/web";
import type { HomePlanRoute } from "../../contract/index";
import { PageFooter } from "../../ui/page-footer/page-footer";
import { PageHeader } from "../../ui/page-header/page-header";

// The pages are not numbered in the order of the plans.
const URLS: Readonly<Record<HomePlanRoute, string>> = {
  Basic: "https://corinne4371.editorx.io/basic/home-2",
  Pro: "https://corinne4371.editorx.io/basic/home-1",
  School: "https://corinne4371.editorx.io/basic/home-3",
};

export interface PlanProps {
  plan: HomePlanRoute;
}

export function Plan(props: PlanProps): JSX.Element {
  return (
    <div>
      <PageHeader />
      <iframe style={{ display: "block", width: "100%", height: "100vh", border: "0" }} src={URLS[props.plan]} />
      <PageFooter />
    </div>
  );
}
