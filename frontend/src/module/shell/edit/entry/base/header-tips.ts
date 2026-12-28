// The title and the help texts of a kind's edit steps, a JSON file on the CDN.
//
// Owns: HeaderConfig, its file and the choice of a tip (components/src/module/_common/edit/entry/base/dom/regular.rs:97-183).
// External contract: <config CDN>/module/_header/tips/<kind>.json. A file that cannot be loaded or read gives no title
// and no help. Consumers: regular.tsx. Cases: header-tips.test.ts.
import type { ModuleKind } from "../../../../../contract/index";
import { rethrowIfCrash } from "../../../../../lib/crash";
import { MODULE_KIND_STR } from "../../../../../lib/module-kind";
import { configCdnUrl } from "../../../../../lib/path";
import { STR_MODULE_CHOOSE_HEADER } from "../../../../../ui/module-kind/module-kind";
import { menuTabKindToString, type MenuTabKind } from "../../../../../ui/tabs/state";

export interface HeaderTip {
  readonly title: string;
  readonly body: string;
}

interface HeaderStep {
  readonly default: HeaderTip | undefined;
  readonly tabs: ReadonlyMap<string, HeaderTip>;
}

export interface HeaderConfig {
  readonly title: string;
  readonly steps: readonly HeaderStep[];
}

export const EMPTY_HEADER_CONFIG: HeaderConfig = { title: "", steps: [] };

function isObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseTip(value: unknown): HeaderTip | undefined {
  if (!isObject(value)) return undefined;
  const { title, body } = value;
  return typeof title === "string" && typeof body === "string" ? { title, body } : undefined;
}

function parseStep(value: unknown): HeaderStep | undefined {
  if (!isObject(value)) return undefined;
  const hasDefault = value["default"] !== undefined && value["default"] !== null;
  const defaultTip = parseTip(value["default"]);
  if (hasDefault && defaultTip === undefined) return undefined;
  const tabs = new Map<string, HeaderTip>();
  const rawTabs = value["tabs"] === undefined ? {} : value["tabs"];
  if (!isObject(rawTabs)) return undefined;
  for (const [tab, rawTip] of Object.entries(rawTabs)) {
    const tip = parseTip(rawTip);
    if (tip === undefined) return undefined;
    tabs.set(tab, tip);
  }
  return { default: defaultTip, tabs };
}

/** serde's reading of the file: one wrong value anywhere makes the whole file the default. */
export function parseHeaderConfig(text: string): HeaderConfig {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    rethrowIfCrash(error);
    return EMPTY_HEADER_CONFIG;
  }
  if (!isObject(json)) return EMPTY_HEADER_CONFIG;
  const { title, steps } = json;
  if (typeof title !== "string" || !Array.isArray(steps)) return EMPTY_HEADER_CONFIG;
  const parsed: HeaderStep[] = [];
  for (const rawStep of steps) {
    const step = parseStep(rawStep);
    if (step === undefined) return EMPTY_HEADER_CONFIG;
    parsed.push(step);
  }
  return { title, steps: parsed };
}

/** The kinds that have their texts here instead of on the CDN. */
const OWN_CONFIGS: Partial<Readonly<Record<ModuleKind, HeaderConfig>>> = {
  HtmlPackage: {
    title: STR_MODULE_CHOOSE_HEADER["html-package"],
    steps: [
      {
        default: { title: "Add your folder", body: "Choose the folder with your activity. We check that it's safe for students, and then it's ready to play." },
        tabs: new Map(),
      },
      { default: { title: "Add a quick intro", body: "These instructions come before the activity. Tell your students what to do." }, tabs: new Map() },
    ],
  },
  DigSite: {
    title: STR_MODULE_CHOOSE_HEADER["dig-site"],
    steps: [
      { default: { title: "Choose a period", body: "Start from a ready-made set, or choose your own period. You can change every word." }, tabs: new Map() },
      {
        default: { title: "Make the artifacts yours", body: "Choose an artifact to change how it looks and what it says. Record your voice, and students hear you when they find it." },
        tabs: new Map(),
      },
      {
        default: { title: "Set up the dig", body: "Choose the size of the site, and how many artifacts are hidden in it. Each round hides others." },
        tabs: new Map([["instructions", { title: "Add a quick intro", body: "Students read or hear this before they start to dig." }]]),
      },
    ],
  },
  SayIt: {
    title: "Say It",
    steps: [
      {
        default: { title: "What should they say?", body: "Type each word or sentence, and record yourself saying it. Students hear you, say it and get a score." },
        tabs: new Map(),
      },
      { default: { title: "Make it look good", body: "Choose a theme, a background picture or a color." }, tabs: new Map() },
      {
        default: { title: "How strict is it?", body: "Choose the pronunciation you teach, how many tries students get, and the score they need." },
        tabs: new Map([
          ["instructions", { title: "Tell students what to do", body: "They read and hear this before they start." }],
          ["feedback", { title: "Cheer them on", body: "What students read and hear after they say a word." }],
        ]),
      },
    ],
  },
};

/** Loads the file of a kind. An error status is not looked at: its body is just not a tips file. */
export async function loadHeaderConfig(kind: ModuleKind, signal: AbortSignal): Promise<HeaderConfig> {
  const own = OWN_CONFIGS[kind];
  if (own !== undefined) return own;
  try {
    const response = await fetch(configCdnUrl(`module/_header/tips/${MODULE_KIND_STR[kind]}.json`), { signal });
    return parseHeaderConfig(await response.text());
  } catch (error) {
    rethrowIfCrash(error);
    return EMPTY_HEADER_CONFIG;
  }
}

/**
 * The tip of a step and its open tab: the tab's own, else the step's default. A tip without a title or a text shows
 * no help.
 * Legacy behavior: regular.rs:143 (PB-Q-base-31): the file's steps are in the order of the step numbers, from 1.
 */
export function headerTip(config: HeaderConfig, stepNumber: number, tabKind: MenuTabKind | undefined): HeaderTip | undefined {
  const step = config.steps[stepNumber - 1];
  const tip = (tabKind === undefined ? undefined : step?.tabs.get(menuTabKindToString(tabKind))) ?? step?.default;
  return tip === undefined || tip.title === "" || tip.body === "" ? undefined : tip;
}
