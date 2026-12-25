// Test support of the account pages: a made-up user and account, a fetch that answers from a table and keeps what was
// sent. Consumers: the tests of likes, settings, school-start, school-end, subscribe1 and subscribe2.
import { flush } from "solid-js";
import { vi } from "vitest";
import { fixtures, type Account, type Subscription, type UserAccountSummary, type UserProfile } from "../../contract/index";
import { initUser, setUser } from "../../lib/auth";
import type * as Toasts from "../../ui/toasts/toasts";

export const uuid = (at: number): string => `00000000-0000-4000-8000-${String(at).padStart(12, "0")}`;
export const SCHOOL = uuid(40);

export function makeSummary(summary: Partial<UserAccountSummary> = {}): UserAccountSummary {
  return {
    account_id: uuid(41),
    school_id: null,
    school_name: null,
    plan_type: null,
    plan_tier: "Free",
    overridden: false,
    subscription_status: null,
    is_admin: true,
    overdue: false,
    verified: true,
    ...summary,
  };
}

export function makeProfile(profile: Partial<UserProfile> = {}): UserProfile {
  const { organization: _organization, location: _location, ...rest } = fixtures.r2UserProfileListsFull;
  return {
    ...rest,
    id: uuid(1),
    username: "uma",
    email: "uma@example.org",
    is_oauth: false,
    given_name: "Uma",
    family_name: "One",
    profile_image: null,
    language_app: "en",
    language_emails: "en",
    subjects: [],
    age_ranges: [],
    affiliations: [],
    persona: [],
    ...profile,
  };
}

export function makeAccount(subscription: Partial<Subscription> | null, payment: Account["payment_method"] = undefined): Account {
  const made: Subscription = {
    subscription_id: uuid(42),
    stripe_subscription_id: "sub_1",
    subscription_plan_type: "individual-basic-monthly",
    auto_renew: true,
    status: "Active",
    is_trial: false,
    current_period_end: "2026-03-05T10:00:00Z",
    account_id: uuid(41),
    latest_invoice_id: null,
    amount_due_in_cents: null,
    price: 1799,
    applied_coupon: null,
    created_at: "2026-01-01T00:00:00Z",
    ...subscription,
  };
  return {
    account_id: uuid(41),
    account_type: "Individual",
    stripe_customer_id: "cus_1",
    created_at: "2026-01-01T00:00:00Z",
    ...(subscription === null ? {} : { subscription: made }),
    ...(payment === undefined ? {} : { payment_method: payment }),
  };
}

/** The user of the bundle; null signs out. */
export async function signIn(user: UserProfile | null): Promise<void> {
  const answer = { result: { ok: false, error: { kind: "Connection" } }, status: 0 } as const;
  await initUser({ client: { withAuth: () => Promise.reject(new Error("unused")), withAuthStatus: () => Promise.resolve(answer) } });
  setUser(user);
}

/** "PATCH /v1/user/me/profile", with the query, to a status and a body; a function answers when it likes. */
export type Answers = Record<string, readonly [number, unknown?] | (() => Promise<Response>)>;

export interface Sent {
  readonly request: string;
  /** There once the request's text has been read. */
  body: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly signal: AbortSignal;
}

export const respond = ([status, body]: readonly [number, unknown?]): Response => new Response(body === undefined ? null : JSON.stringify(body), { status });

/** Answers from the table, which a test may change; a request that is not in it answers 500. */
export function stubApi(answers: Answers): Sent[] {
  const sent: Sent[] = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const made = new Request(input, init);
    const { pathname, search } = new URL(made.url);
    const request = `${made.method} ${pathname}${search}`;
    const entry: Sent = { request, body: "", headers: Object.fromEntries(made.headers), signal: made.signal };
    sent.push(entry);
    entry.body = await made.text();
    const answer = answers[request] ?? [500, {}];
    return typeof answer === "function" ? answer() : respond(answer);
  });
  return sent;
}

export async function settle(): Promise<void> {
  for (let turn = 0; turn < 4; turn++) {
    await new Promise((resolve) => setTimeout(resolve, 2));
    flush();
  }
}

export const requests = (sent: readonly Sent[]): string[] => sent.map(({ request }) => request);

/** ui/toasts/toasts for a vi.mock: each toast goes into `shown` instead of the page. */
export function recordToasts(real: typeof Toasts, shown: string[]): typeof Toasts {
  const record = (kind: string) => (text: string) => {
    shown.push(`${kind}: ${text}`);
  };
  const error = record("error");
  return {
    ...real,
    success: record("success"),
    notice: record("notice"),
    error,
    toastOnErr: (answer) => {
      if (!answer.ok) error(real.fetchErrorMessage(answer.error));
      return answer;
    },
  };
}

export const hasCrashed = (): boolean => document.querySelector("panic-message") !== null;
