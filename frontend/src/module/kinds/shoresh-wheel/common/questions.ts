// The verbs that a game asks for.
//
// Without a choice of the teacher's a game stays easy: each root in its first binyan, in the past, the present or the future.
// Consumers: the games. Cases: questions.test.ts.
import type { Binyan, Tense } from "../../../../contract/index";
import type { Random } from "../../../../lib/random";
import { binyanimOf, conjugate, isImpersonal, PERSONS } from "../verbs/conjugate";
import type { Root } from "../verbs/roots";
import { allowedBinyanim, playableRoots, type GameContent } from "./choices";

export interface VerbQuestion {
  readonly root: Root;
  readonly binyan: Binyan;
  /** A place in PERSONS. */
  readonly person: number;
  readonly tense: Tense;
}

const EASY_TENSES: readonly Tense[] = ["Past", "Present", "Future"];

function questionsOf(root: Root, { binyanim, tenses }: GameContent): readonly VerbQuestion[] {
  const chosenBinyanim = binyanim.length === 0 ? [] : allowedBinyanim(root, binyanim);
  const asked = chosenBinyanim.length === 0 ? binyanimOf(root).slice(0, 1) : chosenBinyanim;
  const make = (times: readonly Tense[]): readonly VerbQuestion[] =>
    asked.flatMap((binyan) =>
      times.flatMap((tense) => PERSONS.map((_person, person) => ({ root, binyan, person, tense })).filter((question) => conjugate(root, binyan, question.person, tense).words.length > 0)),
    );
  const chosen = make(tenses.length === 0 ? EASY_TENSES : tenses);
  // A passive binyan has no commands.
  return chosen.length === 0 ? make(EASY_TENSES) : chosen;
}

const isSame = (a: VerbQuestion, b: VerbQuestion): boolean => a.root === b.root && a.binyan === b.binyan && a.tense === b.tense && (a.person === b.person || isImpersonal(a.tense));

/** Each root once as long as there are others, and no verb twice as long as there are others. */
export function drawQuestions(content: GameContent, count: number, random: Random): readonly VerbQuestion[] {
  const drawn: VerbQuestion[] = [];
  const roots = random.shuffle([...playableRoots(content)]);
  while (drawn.length < count) {
    const root = roots[drawn.length % roots.length];
    if (root === undefined) return drawn;
    const all = questionsOf(root, content);
    const fresh = all.filter((question) => !drawn.some((each) => isSame(each, question)));
    const open = fresh.length === 0 ? all : fresh;
    // A tense first, so that the ones with fewer forms come as often.
    const tense = random.choose([...new Set(open.map((question) => question.tense))]);
    const question = random.choose(open.filter((each) => each.tense === tense));
    if (question === undefined) return drawn;
    drawn.push(question);
  }
  return drawn;
}

/** What has to be on the star. With one tense that is the same for everyone, every place would be the answer. */
export function tensesToTurn({ tenses }: GameContent): readonly Tense[] {
  const [only] = tenses;
  return tenses.length === 1 && only !== undefined && isImpersonal(only) ? [] : tenses;
}
