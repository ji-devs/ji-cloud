// Saving the school's page (frontend/apps/crates/entry/user/src/school_end/actions.rs).
// Cases: school-end.test.tsx.
import type { UpdateSchoolAccountRequest } from "../../../contract/index";
import { uploadUserImage } from "../../../lib/image-upload";
import { goToUrl, routeToString } from "../../../lib/routes";
import { toastOnAccountErr } from "../../../ui/payment-toasts/payment-toasts";
import { error } from "../../../ui/toasts/toasts";
import type { SchoolEndState } from "./state";

const STR_NO_WEBSITE = "Please check the address of the website, such as www.example.org.";
const STR_IMAGE_FAILED = "Your image could not be uploaded. Please try again.";

/** The address of a website, which may be typed without "https://"; undefined for a text that is none. */
function webAddress(text: string): string | undefined {
  const typed = text.trim();
  const address = /^https?:\/\//i.test(typed) ? typed : `https://${typed}`;
  const url = URL.canParse(address) ? new URL(address) : undefined;
  return url === undefined || !url.hostname.includes(".") ? undefined : address;
}

/** What the school has already, for the fields. */
export function loadSchool(state: SchoolEndState): void {
  state.loader.load(async (run, client) => {
    const answer = toastOnAccountErr(await run(client.withAuth("account.GetSchoolAccount", { school_id: state.schoolId })));
    if (answer.ok) state.saved.set(answer.value.school);
  });
}

/** Uploads a new logo, then saves the fields that were changed. */
export function save(state: SchoolEndState): void {
  state.loader.load(async (run, client) => {
    const changes: UpdateSchoolAccountRequest = {};
    const [description, website, organizationType] = [state.description.get(), state.website.get(), state.organizationType.get()];
    if (description !== undefined) changes.description = description;
    if (website !== undefined) {
      const address = website === null ? null : webAddress(website);
      if (address === undefined) {
        error(STR_NO_WEBSITE);
        return;
      }
      changes.website = address;
    }
    if (organizationType !== undefined) changes.organization_type = organizationType;
    const logo = state.profileImage.get();
    if (logo !== null) {
      const image = await run(uploadUserImage("UserProfile", logo, null, client));
      if (!image.ok) {
        // A picture that is too large has its own message.
        if (image.error !== "TooLarge") error(STR_IMAGE_FAILED);
        return;
      }
      changes.profile_image = image.value;
    }
    if (Object.keys(changes).length > 0) {
      const saved = toastOnAccountErr(await run(client.withAuth("account.UpdateSchoolAccount", { school_id: state.schoolId }, changes)));
      if (!saved.ok) return;
    }
    goToWelcome();
  });
}

export function goToWelcome(): void {
  goToUrl(routeToString({ User: { Welcome: { subscribed: false } } }));
}
