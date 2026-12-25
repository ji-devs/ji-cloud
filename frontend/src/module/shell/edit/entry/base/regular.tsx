// The sections of an edit step (every step but the preview): one component per area of the page.
//
// Owns: components/src/module/_common/edit/entry/base/dom/regular.rs. Consumers: entry.tsx.
// Each section is made once per page body, so a step change makes the kind's sections again (PB-Q-base-07).
// Cases: entry.test.tsx, continue.test.ts, header-tips.test.ts.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { onCapture } from "../../../../../lib/listen";
import { createMutable } from "../../../../../lib/mutable";
import { emitted, routedMemo, routedOnSettled } from "../../../../../lib/routed";
import { ButtonRect } from "../../../../../ui/button-rect/button-rect";
import { ImgUi } from "../../../../../ui/img-ui/img-ui";
import { JigziHelp } from "../../../../../ui/jigzi-help/jigzi-help";
import { Controller } from "../../header/controller/controller";
import type { BaseExt } from "../strategy";
import { tryChangeStep } from "./actions";
import styles from "./base.module.css";
import { goOn } from "./continue";
import { EMPTY_HEADER_CONFIG, headerTip, loadHeaderConfig, type HeaderConfig } from "./header-tips";
import { ModuleFooter } from "./module-footer";
import { ModuleHeader } from "./module-header";
import { ModuleSidebar } from "./module-sidebar";
import { Nav } from "./nav/nav";
import type { AppBase } from "./state";

const STR_CONTINUE = "Continue";
const CONTINUE_ICON = "core/buttons/rect/arrow-right-yellow.svg";

export type RegularSection = "main" | "sidebar" | "header" | "footer" | "overlay";

export interface RegularProps<RawData, Mode, Step, Base extends BaseExt<Step>> {
  /** Read once. */
  readonly state: AppBase<RawData, Mode, Step, Base>;
  /** Read once: the area of the page to render. */
  readonly section: RegularSection;
}

export function Regular<RawData, Mode, Step, Base extends BaseExt<Step>>(props: RegularProps<RawData, Mode, Step, Base>): JSX.Element {
  const { state, section } = untrack(() => ({ state: props.state, section: props.section }));
  switch (section) {
    case "main":
      return (
        <>
          <span data-slot="main" class={styles["section"]}>
            {state.main.renderBg?.()}
          </span>
          <span data-slot="main" class={styles["section"]}>
            {state.main.render()}
          </span>
        </>
      );
    case "sidebar":
      return (
        <ModuleSidebar
          host={{ "data-slot": "sidebar" }}
          nav={<Nav state={state} />}
          content={
            <span data-slot="content" class={styles["section"]}>
              {state.sidebar.render()}
            </span>
          }
        />
      );
    case "header":
      return <Header state={state} />;
    case "footer":
      return <Footer state={state} />;
    case "overlay":
      return (
        <span data-slot="overlay" class={styles["section"]}>
          {state.overlay.render()}
        </span>
      );
  }
}

interface SectionProps<RawData, Mode, Step, Base extends BaseExt<Step>> {
  readonly state: AppBase<RawData, Mode, Step, Base>;
}

function Header<RawData, Mode, Step, Base extends BaseExt<Step>>(props: SectionProps<RawData, Mode, Step, Base>): JSX.Element {
  const state = untrack(() => props.state);
  const { body, mode } = state;
  const subtitle = (): string | undefined => state.base.modeLabel?.() ?? (mode === undefined ? undefined : body.modes.label(mode));
  const config = createMutable<HeaderConfig>(EMPTY_HEADER_CONFIG);
  routedOnSettled(() => {
    const abort = new AbortController();
    void loadHeaderConfig(body.kind, abort.signal).then((loaded) => {
      if (!abort.signal.aborted) config.set(loaded);
    });
    return () => abort.abort();
  });
  // A copy, so that another tab makes the help again also when its tip is the same.
  const tip = routedMemo(() => {
    const step = state.step.signal();
    const found = headerTip(config.signal(), body.steps.asNumber(step), state.sidebar.tabKind());
    return found === undefined || state.base.hidesStepHelp?.(step) === true ? undefined : { ...found };
  });
  return (
    <ModuleHeader
      host={{ "data-slot": "header" }}
      headerTitle={config.signal().title}
      subtitle={subtitle()}
      controller={<Controller history={state.history} onPreview={() => tryChangeStep(state, body.steps.preview)} />}
      help={
        <Show when={emitted(tip)} keyed>
          {(shown) => <JigziHelp title={shown.title} body={shown.body} showId={`module-header-${body.kind}`} host={{ "data-slot": "help" }} />}
        </Show>
      }
    >
      {state.header.render()}
    </ModuleHeader>
  );
}

function Footer<RawData, Mode, Step, Base extends BaseExt<Step>>(props: SectionProps<RawData, Mode, Step, Base>): JSX.Element {
  const state = untrack(() => props.state);
  return (
    <ModuleFooter
      host={{ "data-slot": "footer" }}
      btn={
        <ButtonRect
          disabled={!state.base.canContinueNext()}
          testId="moduleEditor.continue"
          host={{ "data-slot": "btn", ref: onCapture("click", () => goOn(state)) }}
        >
          {STR_CONTINUE}
          <ImgUi path={CONTINUE_ICON} />
        </ButtonRect>
      }
    >
      {state.footer.render()}
    </ModuleFooter>
  );
}
