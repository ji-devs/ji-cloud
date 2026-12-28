// The state of a Dig Site while it is edited: its period, its artifacts, its settings and its instructions.
//
// Consumers: ../state.ts, ./main, ./sidebar. Cases: ../editor.test.tsx.
import type { DigSiteArtifact, DigSiteContent, DigSitePeriod, DigSitePlaySettings, DigSiteStarter, ModuleAssist } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { DIG_SITE_SET_SIZE, digSiteHiddenCount, isDigSiteArtifactComplete, isDigSiteContentComplete } from "../../../../../lib/module-body/dig-site";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { createContinueNext, type ContinueNext } from "../../../../groups/design/edit/kind/base/continue-next";
import type { BaseExt, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import type { HistoryState } from "../../../../shell/edit/history/state";
import { hasTeachersWork, newArtifact, originalOf, setOf } from "../../common/starter-sets";
import type { RawData, Step } from "../../body";

export interface Base extends BaseExt<Step> {
  readonly history: HistoryState<RawData>;
  readonly step: Pick<Mutable<Step>, "get" | "signal">;
  readonly starter: Mutable<DigSiteStarter>;
  readonly period: Mutable<DigSitePeriod>;
  readonly artifacts: Mutable<readonly DigSiteArtifact[]>;
  readonly playSettings: Mutable<DigSitePlaySettings>;
  readonly instructions: Mutable<ModuleAssist>;
  /** The id of the artifact that the sidebar edits. */
  readonly selected: Mutable<string>;
  /** The teacher wanted to go on, and could not yet. */
  readonly isRefused: Mutable<boolean>;
  /** The settings step's next tab. */
  readonly continueNextFn: ContinueNext;
}

/** Undo and redo make the base again over the same history, and the teacher stays at the same artifact. */
const lastSelected = new WeakMap<HistoryState<RawData>, string>();

/** A new activity has no artifacts yet. It gets those of its starter set, which is no step to undo. */
function filled(content: DigSiteContent, history: HistoryState<RawData>): DigSiteContent {
  if (content.artifacts.length > 0) return content;
  const { period, artifacts } = setOf(content.starter);
  const change = (into: DigSiteContent): DigSiteContent => Object.assign(into, { period, artifacts: [...artifacts] });
  history.saveCurrentModify((data) => {
    if (data.content !== null) change(data.content);
  });
  return change(content);
}

/** Without a name, the period is not chosen yet. */
export const hasPeriod = ({ name }: DigSitePeriod): boolean => name.trim() !== "";

export function createBase({ history, step, assetId, moduleId, raw }: BaseInitFromRawArgs<RawData, Step>): Base {
  const content = filled(unwrapJi(raw.content), history);
  const artifacts = createMutable<readonly DigSiteArtifact[]>(content.artifacts);
  const period = createMutable(content.period);
  const playSettings = createMutable(content.play_settings);
  const continueNextFn = createContinueNext();
  const before = lastSelected.get(history);

  const isReady = (now: "get" | "signal"): boolean =>
    isDigSiteContentComplete({ ...content, period: period[now](), artifacts: [...artifacts[now]()], play_settings: playSettings[now]() });

  const isRefused = createMutable(false);
  // Nobody can dig for an artifact without a name, so the preview and the settings come after the artifacts.
  const canGoTo = (to: Step): boolean => to === "One" || (to === "Two" ? hasPeriod(period.get()) : isReady("get"));

  return {
    history,
    step,
    starter: createMutable(content.starter),
    period,
    artifacts,
    playSettings,
    instructions: createMutable(content.instructions),
    selected: createMutable((content.artifacts.find(({ id }) => id === before) ?? unwrapJi(content.artifacts[0])).id),
    isRefused,
    continueNextFn,

    allowedStepChange: (_from, to) => {
      const isAllowed = canGoTo(to);
      isRefused.setNeq(!isAllowed);
      return isAllowed;
    },
    canContinueNext: () => (step.signal() === "One" ? hasPeriod(period.signal()) : isReady("signal")),
    continueNext: () => (step.get() === "Three" ? continueNextFn.run() : false),
    getAssetId: () => assetId,
    getModuleId: () => moduleId,
  };
}

/** Changes the content, as a step of the history; `isSmall` saves it without one, so that undo does not go letter by letter. */
export function modifyContent({ history }: Base, modify: (content: DigSiteContent) => void, isSmall = false): void {
  const change = ({ content }: RawData): void => {
    if (content !== null) modify(content);
  };
  if (isSmall) history.saveCurrentModify(change);
  else history.pushModify(change);
}

/** Whether choosing another set would take away something that the teacher did. */
export const hasOwnWork = ({ starter, period, artifacts }: Base): boolean => hasTeachersWork(starter.get(), { period: period.get(), artifacts: artifacts.get() });

/** Another period with its artifacts, in place of those there are now. */
export function chooseStarter(base: Base, starter: DigSiteStarter): void {
  const { period, artifacts } = setOf(starter);
  base.starter.set(starter);
  base.isRefused.setNeq(false);
  base.period.set(period);
  base.artifacts.set(artifacts);
  select(base, unwrapJi(artifacts[0]).id);
  modifyContent(base, (content) => Object.assign(content, { starter, period, artifacts: [...artifacts] }));
}

export function changePeriod(base: Base, change: Partial<DigSitePeriod>, isSmall = false): void {
  const period = { ...base.period.get(), ...change };
  base.period.set(period);
  base.isRefused.setNeq(false);
  modifyContent(base, (content) => void (content.period = period), isSmall);
}

export function select(base: Base, id: string): void {
  base.selected.set(id);
  lastSelected.set(base.history, id);
}

function setArtifacts(base: Base, artifacts: readonly DigSiteArtifact[], isSmall = false): void {
  base.artifacts.set(artifacts);
  modifyContent(base, (content) => void (content.artifacts = [...artifacts]), isSmall);
}

export function changeArtifact(base: Base, id: string, change: Partial<Omit<DigSiteArtifact, "id">>, isSmall = false): void {
  setArtifacts(base, base.artifacts.get().map((artifact) => (artifact.id === id ? { ...artifact, ...change } : artifact)), isSmall);
}

export function addArtifact(base: Base): void {
  const artifact = newArtifact(base.artifacts.get());
  // Before it is shown, so that nothing is selected in between.
  setArtifacts(base, [...base.artifacts.get(), artifact]);
  select(base, artifact.id);
}

/** The one after it is selected, or the one before it if it was the last. */
export function removeArtifact(base: Base, id: string): void {
  const before = base.artifacts.get();
  if (before.length <= DIG_SITE_SET_SIZE.min) return;
  const at = before.findIndex((artifact) => artifact.id === id);
  const artifacts = before.filter((artifact) => artifact.id !== id);
  select(base, unwrapJi(artifacts[Math.min(at, artifacts.length - 1)]).id);
  setArtifacts(base, artifacts);
}

export function restoreArtifact(base: Base, id: string): void {
  const original = originalOf(id);
  if (original !== undefined) changeArtifact(base, id, original);
}

export function updateSettings(base: Base, change: Partial<DigSitePlaySettings>): void {
  const settings = { ...base.playSettings.get(), ...change };
  base.playSettings.set(settings);
  modifyContent(base, (content) => void (content.play_settings = settings));
}

/** Reactive: how many artifacts a round hides. */
export const hiddenCount = ({ playSettings, artifacts }: Base): number => digSiteHiddenCount(playSettings.signal(), artifacts.signal().length);

/** Reactive: the artifacts that students can't be given yet. */
export const unfinished = ({ artifacts }: Base): number => artifacts.signal().filter((artifact) => !isDigSiteArtifactComplete(artifact)).length;
