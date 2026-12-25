// The discounts, promotion codes and texts of the pricing page, a JSON file on the CDN
// (frontend/apps/crates/entry/home/src/pricing/{state,dom}.rs, Variables).
//
// External contract: <config CDN>/pricing.json, nine fields. Consumers: state. Cases: config.test.ts.
import { rethrowIfCrash } from "../../../lib/crash";

export interface PricingConfig {
  /** Whole percentages; 0 for none. */
  readonly discountBasic: number;
  readonly discountPro: number;
  readonly discountSchool: number;
  /** "" for none. */
  readonly promoCodeBasic: string;
  readonly promoCodePro: string;
  readonly promoCodeSchool: string;
  readonly bubbleTitle: string;
  readonly bubbleMessage: string;
  /** A CSS color. */
  readonly bubbleColor: string;
}

export const DEFAULT_PRICING_CONFIG: PricingConfig = {
  discountBasic: 0,
  discountPro: 0,
  discountSchool: 0,
  promoCodeBasic: "",
  promoCodePro: "",
  promoCodeSchool: "",
  bubbleTitle: "Sign up now!",
  bubbleMessage: "Thousands of educators around the world use Jigzi for their lessons.",
  bubbleColor: "var(--light-orange-3)",
};

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isU32(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 0xffff_ffff;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    rethrowIfCrash(error);
    return undefined;
  }
}

/** The file as serde reads it: undefined when a field is missing or of another type. Empty bubble texts give the default. */
export function parsePricingConfig(text: string): PricingConfig | undefined {
  const json = parseJson(text);
  if (!isRecord(json)) return undefined;
  const numbers = [json["discount_percentage_basic"], json["discount_percentage_pro"], json["discount_percentage_school"]].filter(isU32);
  const [discountBasic, discountPro, discountSchool] = numbers;
  const strings = [json["promo_code_basic"], json["promo_code_pro"], json["promo_code_school"], json["bubble_title"], json["bubble_message"], json["bubble_color"]].filter(
    (value) => typeof value === "string",
  );
  const [promoCodeBasic, promoCodePro, promoCodeSchool, bubbleTitle, bubbleMessage, bubbleColor] = strings;
  if (discountBasic === undefined || discountPro === undefined || discountSchool === undefined) return undefined;
  if (promoCodeBasic === undefined || promoCodePro === undefined || promoCodeSchool === undefined) return undefined;
  if (bubbleTitle === undefined || bubbleMessage === undefined || bubbleColor === undefined) return undefined;
  const defaults = DEFAULT_PRICING_CONFIG;
  return {
    discountBasic,
    discountPro,
    discountSchool,
    promoCodeBasic,
    promoCodePro,
    promoCodeSchool,
    bubbleTitle: bubbleTitle === "" ? defaults.bubbleTitle : bubbleTitle,
    bubbleMessage: bubbleMessage === "" ? defaults.bubbleMessage : bubbleMessage,
    bubbleColor: bubbleColor === "" ? defaults.bubbleColor : bubbleColor,
  };
}
