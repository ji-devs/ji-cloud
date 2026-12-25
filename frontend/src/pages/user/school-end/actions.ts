// Saving the school's page (frontend/apps/crates/entry/user/src/school_end/actions.rs).
// Cases: school-end.test.tsx.
import { unwrapOkJi } from "../../../lib/crash";
import { uploadUserImage } from "../../../lib/image-upload";
import { goToUrl, routeToString } from "../../../lib/routes";
import type { SchoolEndState } from "./state";

/**
 * Uploads the logo, then saves all four fields. Legacy behavior: an empty one is sent as null and clears what the school had
 * (school_end/actions.rs:31-36, PB-Q-user-account-38); a failure is a crash without a message (PB-Q-user-account-37).
 */
export function save(state: SchoolEndState): void {
  state.loader.load(async (run, client) => {
    const logo = state.profileImage.get();
    const imageId = logo === null ? null : unwrapOkJi(await run(uploadUserImage("UserProfile", logo, null, client)));
    unwrapOkJi(
      await run(
        client.withAuth(
          "account.UpdateSchoolAccount",
          { school_id: state.schoolId },
          { description: state.description.get(), profile_image: imageId, website: state.website.get(), organization_type: state.organizationType.get() },
        ),
      ),
    );
    goToWelcome();
  });
}

export function goToWelcome(): void {
  goToUrl(routeToString({ User: { Welcome: { subscribed: false } } }));
}
