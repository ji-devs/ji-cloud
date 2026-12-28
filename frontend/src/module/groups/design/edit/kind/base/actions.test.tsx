import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { expect, it } from "vitest";
import { createMutable } from "../../../../../../lib/mutable";
import type { BaseExt, BaseInitFromRawArgs, InitSource } from "../../../../../shell/edit/entry/strategy";
import { createHistoryState } from "../../../../../shell/edit/history/state";
import { JIG_ASSET, JIG_ID, MODULE } from "../../../../../shell/edit/testing";
import { initFromRaw } from "./actions";

type Step = "One" | "Two";
interface Base extends BaseExt<Step> {
  readonly name: string;
}

function init(source: InitSource) {
  const args: BaseInitFromRawArgs<string, Step> = {
    step: createMutable<Step>("One"),
    stepsCompleted: createMutable<ReadonlySet<Step>>(new Set()),
    themeId: createMutable("Blank"),
    assetId: JIG_ID,
    moduleId: MODULE,
    asset: JIG_ASSET,
    raw: "raw",
    source,
    history: createHistoryState("raw", () => undefined, () => undefined),
    moduleKind: "Cover",
  };
  return initFromRaw<string, Step, Base>(
    {
      debugStep: () => "Two",
      createBase: ({ raw }) => ({
        name: raw,
        allowedStepChange: () => true,
        canContinueNext: () => true,
        continueNext: () => false,
        getAssetId: () => JIG_ID,
        getModuleId: () => MODULE,
      }),
      Main: (props) => <p>main {props.base.name}</p>,
      MainBackground: (props) => <p>bg {props.base.name}</p>,
      Sidebar: (props) => <button onClick={() => props.state.tabKind.set("text")}>sidebar {props.state.base.name}</button>,
    },
    args,
  );
}

it("forces the fixture's step only on the fixture's data", () => {
  expect(init("ForceRaw").forceStep).toBe("Two");
  for (const source of ["Load", "History", "ChooseMode"] as const) expect(init(source).forceStep).toBeUndefined();
});

it("draws the kind's stage, background and sidebar over one base, and nothing for header, footer and overlay", () => {
  const { main, sidebar, header, footer, overlay } = init("Load");
  const root = document.createElement("div");
  document.body.append(root);
  const dispose = render(() => [main.renderBg?.(), main.render(), sidebar.render(), header.render(), footer.render(), overlay.render()], root);
  flush();
  expect(root.innerHTML).toBe("<p>bg raw</p><p>main raw</p><button>sidebar raw</button>");
  expect(sidebar.tabKind()).toBeUndefined();
  root.querySelector("button")?.click();
  flush();
  expect(sidebar.tabKind()).toBe("text");
  dispose();
  root.remove();
});
