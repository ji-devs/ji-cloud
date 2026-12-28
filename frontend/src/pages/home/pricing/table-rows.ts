// What each plan has, row by row (elements/src/entry/home/pricing/table.ts). The rows about courses, ClassMate, the community
// page of a school and training are comments in the old table, so they are not here.
//
// Consumers: pricing-table. Cases: pricing.test.tsx.
import { limit } from "../../../lib/limits";

/** A mark, a slot of the table, nothing at all (a cell that a narrow screen leaves out), or a text, whose lines are parted by \n; a function reads a limit, tracked. */
export type Cell = "check" | "dash" | "empty" | { readonly text: string | (() => string) } | { readonly slot: "basic" | "pro" | "school" | "free" };

export interface TableRow {
  readonly color: "blue" | "white";
  readonly begin?: true;
  readonly end?: true;
  /** undefined: an empty first cell. */
  readonly header?: string;
  /** The header names a group of rows. */
  readonly isTitle?: true;
  /** The table of the schools has no text in this header. */
  readonly individualsOnly?: true;
  readonly school: Cell;
  /** Free, Basic and Pro. */
  readonly individuals: readonly [Cell, Cell, Cell];
}

const count = (number: number, one: string): string => `${number} ${one}${number === 1 ? "" : "s"}`;
const STR_FREE_CONTENT = (plays: number): string => `FREE content only\n(${count(plays, "JIG")} per day)`;
const STR_LIMITED = (what: string): string => `Limited to ${what}`;
const limitedJigs = { text: () => STR_LIMITED(count(limit("jigsWithoutPro"), "JIG")) };
const limitedResources = { text: () => STR_LIMITED(count(limit("resourcesOnBasic"), "resource")) };

const NOTHING = ["empty", "empty", "empty"] as const;
const ALL = ["check", "check", "check"] as const;
const PAID = ["dash", "check", "check"] as const;

export const TABLE_ROWS: readonly TableRow[] = [
  {
    color: "blue",
    begin: true,
    header: "Recommended for",
    isTitle: true,
    individualsOnly: true,
    school: { text: "For schools that want the best for their teachers and students!" },
    individuals: [
      { text: "Access to FREE content that is a productive screen-time alternative. Interactive. Educational. Fun." },
      { text: "Parents and educators who want full-access to high-quality educational content for students." },
      { text: "Full-access educators who also want to create high-quality lessons with their own material." },
    ],
  },
  { color: "blue", end: true, school: { slot: "school" }, individuals: [{ slot: "free" }, { slot: "basic" }, { slot: "pro" }] },
  { color: "white", begin: true, header: "Content", isTitle: true, school: "empty", individuals: NOTHING },
  {
    color: "white",
    header: "Unlimited access to JIGs (Jewish Interactive Games), playlists, & resources",
    school: "check",
    individuals: [{ text: () => STR_FREE_CONTENT(limit("playsPerDayOnFree")) }, "check", "check"],
  },
  { color: "white", header: "Create a playlist of Jigzi content", school: "check", individuals: PAID },
  { color: "white", header: "Share content with students/children ", school: "check", individuals: PAID },
  { color: "white", end: true, header: "Scoring & Assessment - track progress with performance and reporting features", school: "check", individuals: PAID },
  { color: "blue", begin: true, header: "Creation", isTitle: true, school: "empty", individuals: NOTHING },
  { color: "blue", header: "Create your own JIGs", school: "check", individuals: [limitedJigs, limitedJigs, "check"] },
  { color: "blue", header: "Full access to ALL images & themes", school: "check", individuals: [{ text: "FREE images & themes" }, { text: "FREE images & themes" }, "check"] },
  { color: "blue", header: "Print images, posters & flashcards", school: "check", individuals: PAID },
  { color: "blue", header: "Upload & share your own resources", school: "check", individuals: ["dash", limitedResources, "check"] },
  { color: "white", begin: true, header: "Community", isTitle: true, school: "check", individuals: NOTHING },
  { color: "white", end: true, header: "A community profile page displaying your Jigzi creations", school: "check", individuals: ALL },
  { color: "white", end: true, header: "Follow favorite creators & join circles to build your personal community", school: "check", individuals: ALL },
  { color: "white", end: true, header: "Access courses for professional development", school: "check", individuals: PAID },
  { color: "blue", begin: true, header: "Support", isTitle: true, school: "check", individuals: NOTHING },
  { color: "blue", header: "Jigzi tutorials & webinars", school: "check", individuals: ALL },
  { color: "blue", end: true, header: "Account support", school: "check", individuals: [{ text: "via email" }, "check", "check"] },
];
