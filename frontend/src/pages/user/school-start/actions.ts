// Creating the school's account (frontend/apps/crates/entry/user/src/school_start/actions.rs).
// Cases: school-start.test.tsx.
import { getUser, setUser } from "../../../lib/auth";
import { unwrapJi } from "../../../lib/crash";
import { goToUrl, routeToString } from "../../../lib/routes";
import { toastOnErr } from "../../../ui/toasts/toasts";
import { toastOnAccountErr } from "../../../ui/payment-toasts/payment-toasts";
import type { SchoolStartState } from "./state";

/**
 * Creates the account, reads the profile again (it has an account now) and goes on to the payment.
 * Legacy behavior: nothing checks the name and nothing stops a second click, which sends a second request
 * (school_start/dom.rs:64-69, PB-Q-user-account-34).
 */
export function save(state: SchoolStartState): void {
  const { email } = unwrapJi(getUser());
  state.loader.load(async (run, client) => {
    const location = state.location.get();
    const school = toastOnAccountErr(
      await run(client.withAuth("account.CreateSchoolAccount", {}, { name: state.name.get(), email, ...(location === null ? {} : { location: location.value }) })),
    );
    if (!school.ok) return;
    const profile = toastOnErr(await run(client.withAuth("user.profile.Get", {})));
    if (!profile.ok) return;
    setUser(profile.value);
    goToUrl(routeToString({ User: { Subscribe1: [state.planType, state.promo] } }));
  });
}
