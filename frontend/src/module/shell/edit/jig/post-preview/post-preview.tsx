// The page after a JIG module's preview: use the content in another activity, print, publish, or add an activity.
//
// Owns: components/src/module/_common/edit/jig/post_preview/dom.rs, elements/src/module/_common/edit/post-preview/post-preview-container.ts and
// post-preview.ts. Printing is print/.
// Consumers: entry/base/preview.tsx. Cases: post-preview.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { ModuleKind } from "../../../../../contract/index";
import { event as analyticsEvent } from "../../../../../lib/analytics";
import { onCapture } from "../../../../../lib/listen";
import type { BodyExt } from "../../../../../lib/module-body/body";
import { MODULE_KIND_STR } from "../../../../../lib/module-kind";
import { canPrint } from "../../../../../lib/paywall";
import { isModuleVisible } from "../../../../../lib/visibility";
import { hostAttrs } from "../../../../../ui/host";
import { moduleKindText, STR_MODULE_DISPLAY_NAME } from "../../../../../ui/module-kind/module-kind";
import { dialogLimit } from "../../../../../ui/paywall-dialog/paywall-dialog";
import { WindowLoaderBlock } from "../../../../../ui/window-loader-block/window-loader-block";
import type { ModuleEditStrategy } from "../../entry/strategy";
import { createActivity, duplicateModule, next, printCards, printDesign, publish } from "./actions";
import { PostPreviewAction } from "./post-preview-action";
import styles from "./post-preview.module.css";
import type { PostPreviewState } from "./state";

const STR_ACTION_HEADER = "What do you want to do next?";
const STR_USE_IN = "Use this content in:";
const STR_HEADER_PREFIX = "Your";
const STR_HEADER_SUFFIX = "activity is ready!";
const STR_PRINT_LIMIT = `
                                            Looking to print content?
                                            Upgrade now for UNLIMITED printing options.
                                        `;

export interface PostPreviewProps<RawData, Mode, Step> {
  /** Read once, like the other props. */
  readonly state: PostPreviewState;
  readonly body: BodyExt<RawData, Mode, Step>;
  /** ModuleEditStrategy.prints. */
  readonly prints: ModuleEditStrategy<RawData, Mode, Step, never>["prints"];
  readonly otherModes?: ModuleEditStrategy<RawData, Mode, Step, never>["otherModes"] | undefined;
  /** Draws a mode: the ChooseModeFallback of the strategy. */
  readonly ModePicture?: ModuleEditStrategy<RawData, Mode, Step, never>["ChooseModeFallback"] | undefined;
  /** The content when the page opened. */
  readonly rawData: RawData;
}

/** Whether the plan includes printing; opens the dialog when it does not. */
function checkPrint(): boolean {
  if (canPrint()) return true;
  dialogLimit(STR_PRINT_LIMIT);
  return false;
}

export function PostPreview<RawData, Mode, Step>(props: PostPreviewProps<RawData, Mode, Step>): JSX.Element {
  const { state, body, prints, rawData } = untrack(() => ({ state: props.state, body: props.body, prints: props.prints, rawData: props.rawData }));
  const { allModes, ModePicture } = untrack(() => ({ allModes: props.otherModes?.(rawData) ?? [], ModePicture: props.ModePicture }));
  const cards = typeof prints === "object" ? prints : undefined;
  // What an admin has hidden cannot be made.
  const convertable = (): readonly ModuleKind[] => body.convertableList.filter(isModuleVisible);
  const otherModes = (): typeof allModes => (isModuleVisible(body.kind) ? allModes : []);

  const actions = (): JSX.Element => (
    <>
      <PostPreviewAction kind="continue" host={{ "data-slot": "action-continue", ref: onCapture("click", () => next(state)) }} />
      <Show when={cards !== undefined}>
        <PostPreviewAction
          kind="print-cards"
          host={{
            "data-slot": "action-print",
            ref: onCapture("click", () => {
              analyticsEvent("Jig Edit Print Cards");
              if (checkPrint() && cards !== undefined) printCards(body, cards, rawData);
            }),
          }}
        />
      </Show>
      <Show when={prints === "design"}>
        <PostPreviewAction
          kind="print"
          host={{
            "data-slot": "action-print",
            ref: onCapture("click", () => {
              analyticsEvent("Jig Edit Print Design");
              if (checkPrint()) printDesign(state);
            }),
          }}
        />
      </Show>
      <PostPreviewAction kind="publish" host={{ "data-slot": "action-publish", ref: onCapture("click", () => publish(state)) }} />
    </>
  );

  const heading = (): JSX.Element => (
    <>
      <div class={styles["message"]}>
        {STR_HEADER_PREFIX} {moduleKindText(STR_MODULE_DISPLAY_NAME, MODULE_KIND_STR[body.kind])} {STR_HEADER_SUFFIX}
      </div>
      <h3 class={styles["actionHeader"]}>{STR_ACTION_HEADER}</h3>
    </>
  );

  const root = hostAttrs("PostPreview", styles["host"], () => undefined);
  return (
    <span class={styles["container"]} data-component="PostPreviewContainer">
      <span {...root}>
        <Show
          when={convertable().length > 0 || otherModes().length > 0}
          fallback={
            <div class={styles["bottomSectionCentered"]}>
              {heading()}
              <div class={styles["actions"]}>{actions()}</div>
            </div>
          }
        >
          <div class={styles["bottomSection"]}>
            {heading()}
            <div class={styles["actions"]}>
              <div class={[styles["row"], styles["middlePlane"]]}>
                <h4 class={styles["actionUseInHeader"]}>{STR_USE_IN}</h4>
                {/* The page has three places (post-preview.ts:180-182). */}
                <For each={convertable().slice(0, 3)}>
                  {(kind, at) => (
                    <PostPreviewAction
                      kind={MODULE_KIND_STR[kind]}
                      host={{ "data-slot": `module-${at() + 1}`, ref: onCapture("click", () => duplicateModule(state, body, kind, rawData)) }}
                    />
                  )}
                </For>
                <For each={otherModes()}>
                  {({ mode, make }) => (
                    <PostPreviewAction
                      kind={MODULE_KIND_STR[body.kind]}
                      mode={{
                        label: body.modes.label(mode),
                        picture: (
                          <Show when={ModePicture} keyed>
                            {(Picture) => <Picture mode={body.modes.asStrId(mode)} />}
                          </Show>
                        ),
                      }}
                      host={{ "data-slot": "other-mode", ref: onCapture("click", () => createActivity(state, body.asBody(make()))) }}
                    />
                  )}
                </For>
              </div>
              <div class={styles["row"]}>{actions()}</div>
            </div>
          </div>
        </Show>
        <WindowLoaderBlock visible={state.loader.isLoading()} host={{ "data-slot": "loader" }} />
      </span>
    </span>
  );
}
