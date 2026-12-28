// What an address under /user that is no page shows, instead of nothing. Consumers: pages/user/router.tsx.
import type { JSX } from "@solidjs/web";
import { PageNotFound } from "../../ui/page-message/page-message";
import { AuthPage } from "./auth-page";

export function NoPage(): JSX.Element {
  return (
    <AuthPage img="entry/user/side/main.webp">
      <PageNotFound />
    </AuthPage>
  );
}
