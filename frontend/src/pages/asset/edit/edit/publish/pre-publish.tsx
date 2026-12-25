// The form that publishes an asset (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/dom/mod.rs).
//
// Every type of asset has the same form; a JIG has two more switches, a course has a duration and no keywords and age
// ranges, a resource has its content at the top. Consumer: publish.tsx. Cases: publish.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { Asset } from "../../../../../contract/index";
import { event as analyticsEvent } from "../../../../../lib/analytics";
import { asJig, editableAssetId, type EditableCourse } from "../../../../../lib/editable-asset/index";
import { isDebugLog, REMOTE_TARGET } from "../../../../../lib/env";
import { onCapture } from "../../../../../lib/listen";
import { createMutable } from "../../../../../lib/mutable";
import { routedOnCleanup, routedOnSettled } from "../../../../../lib/routed";
import { ButtonRect } from "../../../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../../../ui/fa-icon/fa-icon";
import { HebrewButtons } from "../../../../../ui/hebrew-buttons/hebrew-buttons";
import { InputHoursMinutes } from "../../../../../ui/input-hours-minutes/input-hours-minutes";
import { InputSwitch } from "../../../../../ui/input-switch/input-switch";
import { InputSwitchDirection } from "../../../../../ui/input-switch-direction/input-switch-direction";
import { InputWrapper } from "../../../../../ui/input-wrapper/input-wrapper";
import { ModuleThumbnail } from "../../../../../ui/module-thumbnail/module-thumbnail";
import { OverlayTooltipError } from "../../../../../ui/overlay-tooltip-error/overlay-tooltip-error";
import { WindowLoaderBlock } from "../../../../../ui/window-loader-block/window-loader-block";
import type { AssetEditState } from "../state";
import { isReadyToPublish, loadPublishData, navigateToCover, publish, publishLater, saveDraft } from "./actions";
import { AgeSelect } from "./age-select";
import { CategoriesSelect, CategoryPills } from "./categories-select";
import { EditPublish } from "./edit-publish";
import { LanguageSelect } from "./language-select";
import { Resources } from "./resources/resources";
import { createPublishForm, prefilledTag, STR_TAG_FROM_BRIEF, STR_TAG_WRITTEN_BY_AI, type PublishForm } from "./state";

const STR_PUBLISH = "Publish ";
const STR_PUBLISH_LATER = "Publish later";
const STR_PUBLIC_LABEL_1 = "My ";
const STR_PUBLIC_LABEL_2 = " is public";
const STR_SCORING = "Scoring & Assessment";
const STR_NAME_LABEL = "’s name";
const STR_NAME_PLACEHOLDER_1 = "Type your ";
const STR_NAME_PLACEHOLDER_2 = "’s name here";
const STR_DESCRIPTION_LABEL = "Description";
const STR_DESCRIPTION_PLACEHOLDER_1 = "What's this ";
const STR_DESCRIPTION_PLACEHOLDER_2 = " about?";
const STR_DURATION_LABEL = "Course duration";
const STR_PUBLIC_POPUP_TITLE = "Sharing is Caring!";
const STR_MISSING_INFO = "Please fill in the missing information.";
// Read in Mixpanel.
const EVENT_PUBLISH = "Jig Edit Publish";

export interface PrePublishProps {
  /** Both read once. */
  readonly editor: AssetEditState;
  readonly onPublished: (asset: Asset) => void;
}

export function PrePublish(props: PrePublishProps): JSX.Element {
  const { editor, onPublished } = props;
  const form = createMutable<PublishForm | null>(null);
  // The load belongs to the page: leaving it drops the requests.
  const loader = editor.deps.createLoader();
  routedOnSettled(() =>
    loader.load(async (run, client) => {
      const data = await loadPublishData(editor, run, client);
      form.set(createPublishForm(editor, data, onPublished));
    }),
  );
  routedOnCleanup(() => loader.cancel());
  return (
    <span data-slot="main">
      <Show when={form.signal()} keyed>
        {(loaded) => <Form form={loaded} />}
      </Show>
      <WindowLoaderBlock visible={form.signal() === null} />
    </span>
  );
}

interface FormProps {
  /** Read once. */
  readonly form: PublishForm;
}

function Form(props: FormProps): JSX.Element {
  const { form } = props;
  const { asset } = form;
  routedOnCleanup(() => form.isShown.set(false));
  return (
    <EditPublish
      assetDisplayName={form.assetName}
      savedAsDraft={form.isAssessReview}
      resourceOnTop={asset.kind === "resource"}
      // Legacy behavior: a JIG's cover is its first module, whatever its kind (frontend/apps/crates/utils/src/
      // editable_asset/editable_jig.rs:68, PB-Q-asset-edit-44).
      img={<ModuleThumbnail assetId={editableAssetId(asset)} module={asset.cover.get()} fallback="Asset" draftOrLive="draft" live host={{ "data-slot": "img" }} />}
      editCover={<FaIcon icon="fa-thin fa-pen" host={{ "data-slot": "edit-cover", ref: onCapture("click", () => navigateToCover(form)) }} />}
      publicSwitches={
        <>
          <PublicSwitch form={form} />
          <Show when={asset.kind === "jig"}>
            <JigSwitches form={form} />
          </Show>
        </>
      }
      name={<NameField form={form} />}
      description={<DescriptionField form={form} />}
      language={<LanguageSelect form={form} />}
      age={
        <Show when={asset.kind !== "course"}>
          <AgeSelect form={form} />
        </Show>
      }
      duration={
        <Show when={asset.kind === "course" ? asset : undefined} keyed>
          {(course) => <DurationField course={course} />}
        </Show>
      }
      categoriesSelect={
        <Show when={asset.kind !== "course"}>
          <CategoriesSelect form={form} />
        </Show>
      }
      categoryLabels={<CategoryPills form={form} />}
      resources={<Resources form={form} />}
      publishLater={
        <ButtonRect color="blue" kind="text" host={{ "data-slot": "publish-later", ref: onCapture("click", () => publishLater(form)) }}>
          {STR_PUBLISH_LATER}
        </ButtonRect>
      }
      publish={<PublishButton form={form} />}
    />
  );
}

function PublicSwitch(props: FormProps): JSX.Element {
  const { form } = props;
  const { privacyLevel } = form.asset;
  // Legacy behavior: "not public" is unlisted, never private (frontend/apps/crates/entry/asset/edit/src/edit/publish/
  // pre_publish/dom/mod.rs:120-130, PB-Q-asset-edit-35).
  const toggle = (isPublic: boolean): void => {
    privacyLevel.set(isPublic ? "public" : "unlisted");
    form.showPublicPopup.set(!isPublic);
    saveDraft(form);
  };
  // for="": the switch was no control the label could activate, so only the switch itself toggles.
  return (
    <label for="" data-slot="public">
      <InputSwitch enabled={privacyLevel.signal() === "public"} onToggle={({ value }) => toggle(value)} testId="publish.public" />
      {`${STR_PUBLIC_LABEL_1}${form.assetName}${STR_PUBLIC_LABEL_2}`}
      {/* Legacy behavior: the question whether to keep the asset private is an element that does not exist, so nothing of
          it shows but its title on an empty box, and it never closes itself (frontend/apps/crates/entry/asset/edit/src/edit/
          publish/pre_publish/dom/mod.rs:138-163, PB-AUD-001). */}
      <Show when={form.showPublicPopup.signal()}>
        <span title={STR_PUBLIC_POPUP_TITLE} aria-label={STR_PUBLIC_POPUP_TITLE} data-testid="publish.publicPopup" />
      </Show>
    </label>
  );
}

function JigSwitches(props: FormProps): JSX.Element {
  const { form } = props;
  const { direction, scoring } = asJig(form.asset);
  return (
    <>
      <InputSwitchDirection
        direction={direction.signal()}
        onDirection={(detail) => {
          direction.set(detail.direction);
          saveDraft(form);
        }}
        host={{ "data-slot": "public" }}
      />
      <label for="" data-slot="public">
        <InputSwitch
          enabled={scoring.signal()}
          onToggle={({ value }) => {
            scoring.set(value);
            saveDraft(form);
          }}
          testId="publish.scoring"
        />
        {STR_SCORING}
      </label>
    </>
  );
}

function NameField(props: FormProps): JSX.Element {
  const { form } = props;
  const { displayName } = form.asset;
  // The whole draft is saved at every key (PB-Q-asset-edit-13).
  const type = (value: string): void => {
    displayName.set(value);
    saveDraft(form);
  };
  return (
    <InputWrapper
      label={form.assetName + STR_NAME_LABEL}
      tag={prefilledTag(form, STR_TAG_FROM_BRIEF)}
      error={form.submissionTried.signal() && displayName.signal() === ""}
      hebrewInputs={<HebrewButtons kind="reveal" host={{ "data-slot": "hebrew-inputs" }} />}
      host={{ "data-slot": "name" }}
    >
      <input
        dir="auto"
        data-testid="publish.name"
        placeholder={STR_NAME_PLACEHOLDER_1 + form.assetName + STR_NAME_PLACEHOLDER_2}
        value={displayName.signal()}
        ref={(input) => onCapture("input", () => type(input.value))(input)}
      />
    </InputWrapper>
  );
}

function DescriptionField(props: FormProps): JSX.Element {
  const { form } = props;
  const { description } = form.asset;
  const type = (value: string): void => {
    description.set(value);
    saveDraft(form);
  };
  return (
    <InputWrapper
      label={STR_DESCRIPTION_LABEL}
      tag={prefilledTag(form, STR_TAG_WRITTEN_BY_AI)}
      hebrewInputs={<HebrewButtons kind="reveal" host={{ "data-slot": "hebrew-inputs" }} />}
      host={{ "data-slot": "description" }}
    >
      <textarea
        dir="auto"
        data-testid="publish.description"
        placeholder={STR_DESCRIPTION_PLACEHOLDER_1 + form.assetName + STR_DESCRIPTION_PLACEHOLDER_2}
        defaultValue={description.signal()}
        ref={(textarea) => onCapture("input", () => type(textarea.value))(textarea)}
      />
    </InputWrapper>
  );
}

/** evt.value() as u32. A part of a minute is an uncaught error and changes nothing, as in the embed clip (PB-Q-embed-28). */
function toU32(value: number): number {
  if (!Number.isSafeInteger(value)) throw new Error("called `Result::unwrap_throw()` on an `Err` value");
  return value >>> 0;
}

/**
 * Legacy behavior: the duration is never saved, and never shown again
 * (frontend/apps/crates/utils/src/editable_asset/editable_course.rs:137-149, PB-Q-asset-edit-06).
 */
function DurationField(props: { /** Read once. */ readonly course: EditableCourse }): JSX.Element {
  const { duration } = props.course;
  const type = (value: number | null): void => {
    const minutes = value === null ? null : toU32(value);
    if (isDebugLog(REMOTE_TARGET)) {
      console.info("Here2");
      console.info(minutes === null ? "None" : `Some(${minutes})`);
    }
    duration.set(minutes);
  };
  return (
    <InputWrapper label={STR_DURATION_LABEL} host={{ "data-slot": "duration" }}>
      <InputHoursMinutes value={duration.signal()} onInputNumber={({ value }) => type(value)} />
    </InputWrapper>
  );
}

function PublishButton(props: FormProps): JSX.Element {
  const { form } = props;
  let root: HTMLElement | undefined;
  // Legacy behavior: read once, so the button does not follow a change of the modules or the cover
  // (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/dom/mod.rs:311, PB-Q-asset-edit-04).
  const disabled = !isReadyToPublish(form);
  const click = (): void => {
    analyticsEvent(EVENT_PUBLISH);
    publish(form);
  };
  return (
    <div data-slot="publish" ref={(element) => { root = element; }}>
      <ButtonRect disabled={disabled} testId="publish.submit" host={{ ref: onCapture("click", click) }}>
        {STR_PUBLISH + form.assetName}
        <FaIcon icon="fa-light fa-rocket-launch" host={{ style: { color: "var(--main-yellow)" } }} />
      </ButtonRect>
      {/* Beside the button and not in the page's overlay container. */}
      <Show when={form.showMissingInfo.signal()}>
        <OverlayTooltipError target={() => root} targetAnchor="tm" contentAnchor="bm" strategy="track" onClose={() => form.showMissingInfo.set(false)}>
          <span data-testid="publish.error">{STR_MISSING_INFO}</span>
        </OverlayTooltipError>
      </Show>
    </div>
  );
}
