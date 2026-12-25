// What the shipped editor and renderer did with stored values, for the tests here and in ./slate.
// The file is src/contract/wire/fixtures/wysiwyg.json, captured from the old build.
import fs from "node:fs";
import path from "node:path";

export interface GoldenOp {
  readonly key?: string;
  readonly value?: unknown;
  readonly type?: string;
}
export interface GoldenEditorEntry {
  readonly name: string;
  readonly initial: string | null;
  readonly ops: readonly GoldenOp[];
  readonly value: string;
  readonly changes: readonly string[];
  readonly thrown: readonly string[];
  readonly renderer: { readonly textValue: string; readonly html: string };
}
export interface GoldenReaderEntry {
  readonly name: string;
  readonly value: string;
  readonly renderer: { readonly textValue?: string; readonly thrown?: string };
}

const FILE = path.resolve(__dirname, "../../../contract/wire/fixtures/wysiwyg.json");
export const golden = JSON.parse(fs.readFileSync(FILE, "utf8")) as { readonly editor: readonly GoldenEditorEntry[]; readonly readers: readonly GoldenReaderEntry[] };
