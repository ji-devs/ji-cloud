// Loading Stripe.js, as the package @stripe/stripe-js 4 does it (dist/index.mjs, version "4.6.0" in its text).
//
// Owns: the one script tag, its listeners and the one promise of the page. Consumers: the bundle's start (preload),
// subscribe1/stripe. Cases: stripe-js.test.ts.
// External contract: https://js.stripe.com/v3 defines window.Stripe, and Stripe's _registerWrapper is told which package
// loaded it. The script comes from Stripe's own host always (their terms), so it is not part of this bundle.
import { rethrowIfCrash } from "../../../lib/crash";

export interface StripePaymentElement {
  mount(element: HTMLElement): void;
  /** "loaderror" when the form cannot be loaded, "ready" once it shows. */
  on(event: "ready" | "loaderror", handler: () => void): void;
}

export interface StripeElements {
  create(type: "payment", options: { readonly layout: { readonly type: "tabs"; readonly defaultCollapsed: boolean } }): StripePaymentElement;
}

export interface StripeJs {
  elements(options: { readonly clientSecret: string; readonly appearance: { readonly theme: "flat" } }): StripeElements;
  confirmSetup(options: { readonly elements: StripeElements; readonly confirmParams: { readonly return_url: string } }): Promise<{ readonly error?: { readonly type?: string; readonly message?: string } }>;
  _registerWrapper?(wrapper: { readonly name: string; readonly version: string; readonly startTime: number }): void;
}

type StripeConstructor = (publishableKey: string) => StripeJs;

declare global {
  interface Window {
    Stripe?: StripeConstructor;
  }
}

const SCRIPT_URL = "https://js.stripe.com/v3";
const SCRIPT_URL_PATTERN = /^https:\/\/js\.stripe\.com\/v3\/?(\?.*)?$/;
const WRAPPER = { name: "stripe-js", version: "4.6.0" } as const;

let loading: Promise<StripeConstructor> | undefined;
let listeners: { readonly load: () => void; readonly error: () => void } | undefined;
let isWanted = false;

function findScript(): HTMLScriptElement | undefined {
  return [...document.querySelectorAll<HTMLScriptElement>(`script[src^="${SCRIPT_URL}"]`)].find(({ src }) => SCRIPT_URL_PATTERN.test(src));
}

function addScript(): HTMLScriptElement {
  const script = document.createElement("script");
  script.src = SCRIPT_URL;
  document.head.appendChild(script);
  return script;
}

function loadScript(): Promise<StripeConstructor> {
  return new Promise((resolve, reject) => {
    if (window.Stripe !== undefined) {
      resolve(window.Stripe);
      return;
    }
    let script = findScript();
    if (script === undefined) script = addScript();
    else if (listeners !== undefined) {
      // An earlier load failed: a new tag asks again.
      script.removeEventListener("load", listeners.load);
      script.removeEventListener("error", listeners.error);
      script.remove();
      script = addScript();
    }
    listeners = {
      load: () => {
        if (window.Stripe !== undefined) resolve(window.Stripe);
        else reject(new Error("Stripe.js not available"));
      },
      error: () => reject(new Error("Failed to load Stripe.js")),
    };
    script.addEventListener("load", listeners.load);
    script.addEventListener("error", listeners.error);
  });
}

function stripeConstructor(): Promise<StripeConstructor> {
  loading ??= loadScript().catch((error: unknown) => {
    rethrowIfCrash(error);
    // The next caller tries again.
    loading = undefined;
    throw error;
  });
  return loading;
}

/**
 * Asks for the script on every page of the bundle, whether or not it takes a payment: the package does it one tick after
 * it is imported.
 */
export async function preloadStripe(): Promise<void> {
  await Promise.resolve();
  try {
    await stripeConstructor();
  } catch (error) {
    rethrowIfCrash(error);
    if (!isWanted) console.warn(error);
  }
}

/** loadStripe */
export async function loadStripe(publishableKey: string): Promise<StripeJs> {
  isWanted = true;
  const startTime = Date.now();
  const stripe = (await stripeConstructor())(publishableKey);
  stripe._registerWrapper?.({ ...WRAPPER, startTime });
  return stripe;
}
