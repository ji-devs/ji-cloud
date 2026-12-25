// Registration step 3: the ages, subjects and affiliations a teacher is interested in, and the end of the registration
// (frontend/apps/crates/entry/user/src/register/pages/step_3/dom.rs, elements/src/entry/user/register/pages/step3.ts).
// Consumers: RegisterPage.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { AffiliationId, AgeRangeId, MetadataResponse, SubjectId } from "../../../../contract/index";
import { createAsyncLoader } from "../../../../lib/async-loader";
import { onCapture } from "../../../../lib/listen";
import { createMutable } from "../../../../lib/mutable";
import { routedOnCleanup } from "../../../../lib/routed";
import { ButtonRectIcon } from "../../../../ui/button-rect-icon/button-rect-icon";
import { hostAttrs } from "../../../../ui/host";
import { InputCheckbox } from "../../../../ui/input-checkbox/input-checkbox";
import { ListVertical } from "../../../../ui/list-vertical/list-vertical";
import { error as toastError } from "../../../../ui/toasts/toasts";
import { WindowLoaderBlock } from "../../../../ui/window-loader-block/window-loader-block";
import { AuthPage } from "../../auth-page";
import { STR_SUBMIT } from "../../strings";
import { RegisterFooter } from "../footer";
import type { Step1Data, Step2Data } from "../state";
import { createProfile, createProfileRequest } from "./actions";
import styles from "./step-3.module.css";

const STR_TITLE = "Sign Up - Step 3";
const STR_SUBTITLE = "We want to provide content that is tailored to your needs and interests.";
const STR_SUBSUBTITLE = "Select as many as you like now. You can always edit this later under Jigzi Filters in your profile page.";
const STR_AGES_LABEL = "I'm interested in content for this age group:";
const STR_AFFILIATIONS_LABEL = "I want to see content for these affiliations:";
const STR_SUBJECTS_LABEL = "I'm interested in teaching these subjects:";
const STR_NO_LISTS = "We couldn’t load the interests. You can choose them later in your settings.";
const STR_FILTER_MESSAGE =
  "A note about our filters: Ji believes in making Jewish education accessible to ALL Jews, of all ages and affiliations. If you would like to see only what Jigzi tags as relevant to you, use these filters to fine-tune your search results. If you would like to see ALL our images, resources and JIGs leave these blank.";

export function RegisterStep3(props: { readonly step1: Step1Data; readonly step2: Step2Data }): JSX.Element {
  const root = hostAttrs("RegisterStep3", styles["host"], () => undefined);
  const ages = new Set<AgeRangeId>();
  const affiliations = new Set<AffiliationId>();
  const subjects = new Set<SubjectId>();
  const options = createMutable<MetadataResponse | null>(null);
  // `.future`, and a loader whose task did not hold the page's state: both end with the page.
  const metadata = createAsyncLoader();
  const register = createAsyncLoader();
  routedOnCleanup(() => {
    metadata.cancel();
    register.cancel();
  });
  // Asked for here and not through lib/metadata, which asks for the categories too. The interests can also be chosen later,
  // so without the lists the registration can still end.
  metadata.load(async (run, client) => {
    const answer = await run(client.noAuth("meta.Get", {}));
    if (answer.ok) options.set(answer.value);
    else toastError(STR_NO_LISTS);
  });
  const submit = (): void => {
    if (register.isLoading()) return;
    const request = createProfileRequest(props.step1, props.step2, { ages, affiliations, subjects });
    register.load((run, client) => createProfile(run, client, request));
  };
  return (
    <span {...root}>
      <WindowLoaderBlock visible={register.isLoading() || metadata.isLoading()} />
      <AuthPage img="entry/user/side/step-3.webp">
        <h1 class={styles["title"]}>{STR_TITLE}</h1>
        <h4 class={styles["subtitle"]}>
          {STR_SUBTITLE}
          <br />
          {STR_SUBSUBTITLE}
        </h4>
        <p class={styles["filterMessage"]}>{STR_FILTER_MESSAGE}</p>
        <div class={styles["grid"]}>
          <div class={styles["card"]}>
            <ListVertical label={STR_AGES_LABEL}>
              <Options items={options.signal()?.age_ranges ?? []} chosen={ages} />
            </ListVertical>
          </div>
          <div class={styles["card"]}>
            <ListVertical label={STR_SUBJECTS_LABEL}>
              <Options items={options.signal()?.subjects ?? []} chosen={subjects} />
            </ListVertical>
          </div>
          <div class={[styles["card"], styles["affiliations"]]}>
            <ListVertical label={STR_AFFILIATIONS_LABEL}>
              <Options items={options.signal()?.affiliations ?? []} chosen={affiliations} />
            </ListVertical>
          </div>
        </div>
        <div class={styles["submit"]}>
          <Show when={!metadata.isLoading()}>
            <ButtonRectIcon color="red" size="regular" iconAfter="arrow" testId="register.submit" host={{ ref: onCapture("click", submit) }}>
              {STR_SUBMIT}
            </ButtonRectIcon>
          </Show>
        </div>
        <RegisterFooter />
      </AuthPage>
    </span>
  );
}

/** A checkbox for each item; `chosen` gets and loses the ids. */
function Options(props: { readonly items: readonly { readonly id: string; readonly display_name: string }[]; readonly chosen: Set<string> }): JSX.Element {
  const toggle = (id: string, chosen: boolean): void => {
    if (chosen) props.chosen.add(id);
    else props.chosen.delete(id);
  };
  return <For each={props.items}>{(item) => <InputCheckbox label={item.display_name} onToggle={({ value }) => toggle(item.id, value)} host={{ class: styles["option"] }} />}</For>;
}
