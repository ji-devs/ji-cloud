// The page of a module editor: the page element of the phase and the step, with its sections.
//
// Owns: render_page_body (components/src/module/_common/edit/entry/dom.rs) and the choice of the sections
// (entry/base/dom.rs). Pages with a stage of their own show their sections after its first size.
// Legacy behavior: components/src/module/_common/edit/entry/dom.rs:36-120 (PB-Q-base-07, PB-Q-shared-board-114): every change of the
// phase, the step or the post-preview flag makes the whole page again, with the help timer, the tips request and the
// fonts.
// Consumers: kind/router.tsx. Cases: entry.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, Show, untrack } from "solid-js";
import { isPreview } from "../../../../lib/module-body/body";
import { emitted, routedMemo } from "../../../../lib/routed";
import { setResizeInfo, type ResizeInfo } from "../../../../lib/stage";
import { ModulePageGridPlain } from "../../../../ui/module-page-grid-plain/module-page-grid-plain";
import { ModulePageGridResize } from "../../../../ui/module-page-grid-resize/module-page-grid-resize";
import { ModulePagePreview } from "../../../../ui/module-page-preview/module-page-preview";
import { OverlayContainer } from "../../../../ui/overlay-container/overlay-container";
import { PageFailed } from "../../../../ui/page-message/page-message";
import { isResizePage, isScrollablePage, type ModulePageKind } from "../../page-kind";
import { Preview } from "./base/preview";
import { Regular, type RegularSection } from "./base/regular";
import { Choose } from "./choose/choose";
import { Init } from "./init/init";
import { currentStep, isPostPreview, type GenericState, type Phase } from "./state";
import type { BaseExt } from "./strategy";

interface Page<RawData, Mode, Step, Base extends BaseExt<Step>> {
  readonly kind: ModulePageKind;
  readonly phase: Phase<RawData, Mode, Step, Base>;
}

/** The page element of a phase, step and post-preview flag. */
export function pageKind(at: { base: boolean; previewStep: boolean; postPreview: boolean; mainScrollable: boolean }): ModulePageKind {
  if (!at.base) return "GridPlain";
  if (at.previewStep) return at.postPreview ? "GridPlain" : "GridResizePreview";
  return at.mainScrollable ? "GridResizeScrollable" : "GridResize";
}

export interface PageBodyProps<RawData, Mode, Step, Base extends BaseExt<Step>> {
  /** Read once. */
  readonly state: GenericState<RawData, Mode, Step, Base>;
}

export function PageBody<RawData, Mode, Step, Base extends BaseExt<Step>>(props: PageBodyProps<RawData, Mode, Step, Base>): JSX.Element {
  const state = untrack(() => props.state);
  // A new object for every change, so each change is a new page.
  const page = routedMemo((): Page<RawData, Mode, Step, Base> => {
    const phase = state.phase.signal();
    const step = currentStep(state);
    return {
      phase,
      kind: pageKind({
        base: phase.kind === "Base",
        previewStep: step !== undefined && isPreview(state.strategy.body.steps, step),
        postPreview: isPostPreview(state),
        mainScrollable: state.opts.isMainScrollable,
      }),
    };
  });
  return (
    <Show when={emitted(page)} keyed>
      {(now) => <PageOf kind={now.kind} phase={now.phase} />}
    </Show>
  );
}

function beforeEditing<RawData, Mode, Step, Base extends BaseExt<Step>>(phase: Exclude<Phase<RawData, Mode, Step, Base>, { readonly kind: "Base" }>): JSX.Element {
  if (phase.kind === "Choose") return <Choose state={phase.choose} />;
  return phase.kind === "Failed" ? <PageFailed onRetry={() => window.location.reload()} /> : <Init />;
}

function PageOf<RawData, Mode, Step, Base extends BaseExt<Step>>(props: Page<RawData, Mode, Step, Base>): JSX.Element {
  const { kind, phase } = untrack(() => ({ kind: props.kind, phase: props.phase }));
  const [hasResizedOnce, setHasResizedOnce] = createSignal(!isResizePage(kind) || kind === "GridResizePreview");
  const onModuleResize = (info: ResizeInfo): void => {
    setResizeInfo(info);
    setHasResizedOnce(true);
  };
  const overlayLayer = (): JSX.Element => <OverlayContainer host={{ "data-slot": "overlay" }} />;

  if (phase.kind !== "Base") {
    return <ModulePageGridPlain main={beforeEditing(phase)} overlay={overlayLayer()} />;
  }

  const { appBase } = phase;
  const regular = (section: RegularSection): JSX.Element => (
    <Show when={hasResizedOnce()}>
      <Regular state={appBase} section={section} />
    </Show>
  );
  const previewOverlay = (): JSX.Element => (
    <>
      <Show when={hasResizedOnce()}>
        <Preview state={appBase} section="overlay" />
      </Show>
      {overlayLayer()}
    </>
  );

  if (kind === "GridPlain") return <ModulePageGridPlain overlay={previewOverlay()} />;
  if (kind === "GridResizePreview") {
    return (
      <ModulePagePreview
        header={<Preview state={appBase} section="header" />}
        main={<Preview state={appBase} section="main" />}
        overlay={previewOverlay()}
      />
    );
  }
  return (
    <ModulePageGridResize
      scrollable={isScrollablePage(kind)}
      onModuleResize={onModuleResize}
      main={regular("main")}
      sidebar={regular("sidebar")}
      header={regular("header")}
      footer={regular("footer")}
      overlay={
        <>
          {regular("overlay")}
          {overlayLayer()}
        </>
      }
    />
  );
}
