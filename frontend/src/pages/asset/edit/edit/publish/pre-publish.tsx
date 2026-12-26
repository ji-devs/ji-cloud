// The form that publishes an asset (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/dom/mod.rs).
//
// Every type of asset has the same form; a JIG has two more switches, a course has a duration and no keywords and age
// ranges, a resource has its content at the top. Consumer: publish.tsx. Cases: publish.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { Asset } from "../../../../../contract/index";
import { event as analyticsEvent } from "../../../../../lib/analytics";
import { asJig, editableAssetId, type EditableAsset, type EditableCourse } from "../../../../../lib/editable-asset/index";
import { onCapture } from "../../../../../lib/listen";
import { createMutable } from "../../../../../lib/mutable";
import { routedEffect, routedOnCleanup } from "../../../../../lib/routed";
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
import { isReadyToPublish, loadPublishData, navigateToCover, publish, publishLater } from "./actions";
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
const STR_NAME_LABEL: Readonly<Record<EditableAsset["kind"], string>> = {
  jig: "JIG’s name",
  resource: "Resource name",
  playlist: "Playlist name",
  course: "Course name",
};
const STR_NAME_PLACEHOLDER: Readonly<Record<EditableAsset["kind"], string>> = {
  jig: "Type your JIG’s name here",
  resource: "Type your resource name here",
  playlist: "Type your playlist name here",
  course: "Type your course name here",
};
const STR_DESCRIPTION_LABEL = "Description";
const STR_DESCRIPTION_PLACEHOLDER_1 = "What's this ";
const STR_DESCRIPTION_PLACEHOLDER_2 = " about?";
const STR_DURATION_LABEL = "Course duration";
const STR_PUBLIC_HINT = "It won’t show up in search, but anyone with the link can open it.";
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
  routedEffect(
    () => editor.isLoaded.signal(),
    (isLoaded) => {
      if (!isLoaded) return;
      loader.load(async (run, client) => {
        const data = await loadPublishData(editor, run, client);
        form.set(createPublishForm(editor, data, onPublished));
      });
    },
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
  return (
    <EditPublish
      assetDisplayName={form.assetName}
      savedAsDraft={form.prefilled !== undefined}
      resourceOnTop={asset.kind === "resource"}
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
          {(course) => <DurationField form={form} course={course} />}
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
  // "Not public" is unlisted: the API has no private assets, and pupils open them by their link.
  const toggle = (isPublic: boolean): void => {
    privacyLevel.set(isPublic ? "public" : "unlisted");
    form.saveDraft();
  };
  // for="": the switch was no control the label could activate, so only the switch itself toggles.
  return (
    <div data-slot="public-box">
      <label for="" data-slot="public">
        <InputSwitch enabled={privacyLevel.signal() === "public"} onToggle={({ value }) => toggle(value)} testId="publish.public" />
        {`${STR_PUBLIC_LABEL_1}${form.assetName}${STR_PUBLIC_LABEL_2}`}
      </label>
      <Show when={privacyLevel.signal() !== "public"}>
        <p data-slot="public-hint" data-testid="publish.publicHint" role="status">{STR_PUBLIC_HINT}</p>
      </Show>
    </div>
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
          form.saveDraft();
        }}
        host={{ "data-slot": "public" }}
      />
      <label for="" data-slot="public">
        <InputSwitch
          enabled={scoring.signal()}
          onToggle={({ value }) => {
            scoring.set(value);
            form.saveDraft();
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
  const type = (value: string): void => {
    displayName.set(value);
    form.saveDraft();
  };
  return (
    <InputWrapper
      label={STR_NAME_LABEL[form.asset.kind]}
      tag={prefilledTag(form, "name", displayName.signal(), STR_TAG_FROM_BRIEF)}
      error={form.submissionTried.signal() && displayName.signal() === ""}
      hebrewInputs={<HebrewButtons kind="reveal" host={{ "data-slot": "hebrew-inputs" }} />}
      host={{ "data-slot": "name" }}
    >
      <input
        dir="auto"
        data-testid="publish.name"
        placeholder={STR_NAME_PLACEHOLDER[form.asset.kind]}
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
    form.saveDraft();
  };
  return (
    <InputWrapper
      label={STR_DESCRIPTION_LABEL}
      tag={prefilledTag(form, "description", description.signal(), STR_TAG_WRITTEN_BY_AI)}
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

/** Hours of any course; the API takes no more than 32 bits. */
const MAX_DURATION_MINUTES = 60_000;

function DurationField(props: FormProps & { /** Read once. */ readonly course: EditableCourse }): JSX.Element {
  const { form, course: { duration } } = props;
  const type = (value: number | null): void => {
    duration.set(value === null ? null : Math.min(Math.max(Math.round(value), 0), MAX_DURATION_MINUTES));
    form.saveDraft();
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
  const click = (): void => {
    analyticsEvent(EVENT_PUBLISH);
    publish(form);
  };
  return (
    <div data-slot="publish" ref={(element) => { root = element; }}>
      <ButtonRect disabled={!isReadyToPublish(form)} testId="publish.submit" host={{ ref: onCapture("click", click) }}>
        {STR_PUBLISH + form.assetName}
        <FaIcon icon="fa-light fa-rocket-launch" host={{ style: { color: "var(--main-yellow)" } }} />
      </ButtonRect>
      {/* Beside the button and not in the page's overlay container. */}
      <Show when={form.missingInfo.signal()}>
        <OverlayTooltipError target={() => root} targetAnchor="tm" contentAnchor="bm" strategy="track" onClose={() => form.missingInfo.set(null)}>
          <span data-testid="publish.error">{form.missingInfo.signal()}</span>
        </OverlayTooltipError>
      </Show>
    </div>
  );
}
