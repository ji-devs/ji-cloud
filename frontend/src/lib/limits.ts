// The limits that pages tell people about or check themselves, as admins set them now (Admin → Limits,
// shared/rust/src/domain/limits.rs). The API refuses more than its limits all the same.
//
// Owns: the answer of the API, asked for once per page load, by the first who wants a limit. Until it is there, and where
// the API can't say, a limit is its default.
// Consumers: every upload, the plan checks, the pricing page, the player, KidZones and the kids' pages.
// Cases: limits.test.ts. Tests of a consumer set a limit with setLimits.
import { LIMIT_DEFAULTS } from "../contract/index";
import { api } from "./api";
import { handleCrash } from "./crash";
import { createMutable } from "./mutable";

export type PublicLimit = keyof typeof LIMIT_DEFAULTS;
type Limits = Readonly<Record<PublicLimit, number>>;

export const BYTES_IN_MB = 1024 * 1024;

const limits = createMutable<Limits>(LIMIT_DEFAULTS);
let loading: Promise<void> | undefined;

/** What the API answered, or a test wants: the API isn't asked any more. A limit that is left out has its default. */
export function setLimits(known: Partial<Limits>): void {
  loading = Promise.resolve();
  limits.set({ ...LIMIT_DEFAULTS, ...known });
}

async function askApi(): Promise<void> {
  const { result } = await api.noAuthStatus("limits.Get", {});
  if (result.ok) setLimits(result.value.limits);
}

/** Asks the API, the first time only. It has answered, or can't, once the promise is done. */
export function loadLimits(): Promise<void> {
  // It starts in a microtask, so a component can ask while it is being made.
  loading ??= Promise.resolve().then(askApi).then(undefined, handleCrash);
  return loading;
}

/** Tracked: the limit, for what shows it. */
export function limit(name: PublicLimit): number {
  void loadLimits();
  return limits.signal()[name];
}

/** The limit, once it is known, for what checks it. */
export async function askLimit(name: PublicLimit): Promise<number> {
  await loadLimits();
  return limits.get()[name];
}
