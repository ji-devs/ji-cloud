// The roots of the Shoresh Wheel: regular ones of three letters, the binyanim that each is used in, and what it means there.
//
// The last letter of none of them has a final form. A new root has to be as regular, since ./patterns.ts knows no others.
// Consumers: ./conjugate.ts, ../common, ../edit. Cases: conjugate.test.ts.
import type { Binyan } from "../../../../contract/index";

/** The English of a verb. A passive one is made with "to be". */
export type Meaning =
  | { readonly isPassive: true; readonly participle: string }
  | { readonly isPassive: false; readonly past: string; readonly base: string; readonly third: string; readonly noun: string };

export interface Root {
  /** Three letters without vowels, as it is saved. */
  readonly letters: string;
  readonly english: string;
  /** Pa'al: "yilmad", and not "yikhtov". */
  readonly hasPatachFuture?: boolean;
  /** Pa'al: "lishkav". */
  readonly hasPatachInfinitive?: boolean;
  readonly binyanim: Readonly<Partial<Record<Binyan, Meaning>>>;
}

const passive = (participle: string): Meaning => ({ isPassive: true, participle });
const active = (past: string, base: string, third: string, noun: string): Meaning => ({ isPassive: false, past, base, third, noun });

export const ROOTS: readonly Root[] = [
  { letters: "כתב", english: "write", binyanim: { Paal: active("wrote", "write", "writes", "writing"), Nifal: passive("written"), Piel: active("addressed", "address", "addresses", "captioning"), Pual: passive("addressed"), Hifil: active("dictated", "dictate", "dictates", "dictation"), Hufal: passive("dictated"), Hitpael: active("corresponded", "correspond", "corresponds", "correspondence") } },
  { letters: "למד", english: "learn", hasPatachFuture: true, binyanim: { Paal: active("learned", "learn", "learns", "learning"), Nifal: passive("learned"), Piel: active("taught", "teach", "teaches", "teaching"), Pual: passive("taught"), Hitpael: active("practiced", "practice", "practices", "practicing") } },
  { letters: "שמר", english: "guard, keep", binyanim: { Paal: active("guarded", "guard", "guards", "guarding"), Nifal: passive("kept"), Hitpael: active("was preserved", "be preserved", "is preserved", "preservation") } },
  { letters: "גדל", english: "grow", hasPatachFuture: true, binyanim: { Paal: active("grew", "grow", "grows", "growing"), Piel: active("raised", "raise", "raises", "raising"), Pual: passive("raised"), Hifil: active("enlarged", "enlarge", "enlarges", "enlargement"), Hufal: passive("enlarged") } },
  { letters: "סגר", english: "close", binyanim: { Paal: active("closed", "close", "closes", "closing"), Nifal: passive("closed"), Hifil: active("handed over", "hand over", "hands over", "extradition"), Hufal: passive("handed over"), Hitpael: active("withdrew", "withdraw", "withdraws", "seclusion") } },
  { letters: "לבש", english: "wear", hasPatachFuture: true, binyanim: { Paal: active("wore", "wear", "wears", "wearing"), Hifil: active("dressed", "dress", "dresses", "dressing"), Hufal: passive("dressed"), Hitpael: active("got dressed", "get dressed", "gets dressed", "getting dressed") } },
  { letters: "שבר", english: "break", binyanim: { Paal: active("broke", "break", "breaks", "breaking"), Nifal: passive("broken"), Piel: active("smashed", "smash", "smashes", "smashing") } },
  { letters: "דבר", english: "speak", binyanim: { Piel: active("spoke", "speak", "speaks", "speech"), Hitpael: active("talked it over", "talk it over", "talks it over", "dialogue") } },
  { letters: "פגש", english: "meet", binyanim: { Paal: active("met", "meet", "meets", "meeting"), Nifal: active("met with", "meet with", "meets with", "meeting") } },
  { letters: "זכר", english: "remember", binyanim: { Paal: active("remembered", "remember", "remembers", "remembering"), Nifal: active("recalled", "recall", "recalls", "recalling"), Hifil: active("reminded", "remind", "reminds", "reminder"), Hufal: passive("mentioned") } },
  { letters: "ספר", english: "count, tell", binyanim: { Paal: active("counted", "count", "counts", "counting"), Nifal: passive("counted"), Piel: active("told", "tell", "tells", "telling"), Pual: passive("told"), Hitpael: active("got a haircut", "get a haircut", "gets a haircut", "haircut") } },
  { letters: "בדק", english: "check", binyanim: { Paal: active("checked", "check", "checks", "checking"), Nifal: passive("checked") } },
  { letters: "קבל", english: "receive", binyanim: { Piel: active("received", "receive", "receives", "receiving"), Pual: passive("accepted"), Hitpael: active("was accepted", "be accepted", "is accepted", "acceptance") } },
  { letters: "גמר", english: "finish", binyanim: { Paal: active("finished", "finish", "finishes", "finishing"), Nifal: passive("finished") } },
  { letters: "שכב", english: "lie down", hasPatachFuture: true, hasPatachInfinitive: true, binyanim: { Paal: active("lay down", "lie down", "lies down", "lying down"), Hifil: active("laid down", "lay down", "lays down", "laying down") } },
  { letters: "זרק", english: "throw", binyanim: { Paal: active("threw", "throw", "throws", "throwing"), Nifal: passive("thrown") } },
  { letters: "פקד", english: "order, visit", binyanim: { Paal: active("ordered", "order", "orders", "ordering"), Nifal: passive("counted in"), Hifil: active("deposited", "deposit", "deposits", "deposit"), Hitpael: active("was counted", "be counted", "is counted", "census") } },
  { letters: "קשר", english: "tie", binyanim: { Paal: active("tied", "tie", "ties", "tying"), Nifal: passive("tied"), Hitpael: active("got in touch", "get in touch", "gets in touch", "contact") } },
];

/** "\u05db.\u05ea.\u05d1" */
export const rootDots = ({ letters }: Root): string => [...letters].join(".");
