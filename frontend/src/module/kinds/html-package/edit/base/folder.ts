// The files of a folder that a person picked.
//
// Consumers: ./upload.ts, ./folder-button.tsx. Cases: folder.test.ts.
import type { HtmlPackageFile } from "../../../../../contract/index";

/** Most files in one package (MAX_FILES of shared/rust/src/domain/html_package.rs). */
export const MAX_FILES = 500;

export interface Folder {
  readonly name: string;
  readonly files: readonly FolderFile[];
}

export interface FolderFile extends HtmlPackageFile {
  readonly file: File;
}

/** What systems and tools leave in a folder, and what a browser never asks for: not worth an error, so it stays behind. */
const LEFT_OUT = /^(?:thumbs\.db|desktop\.ini|(?:license|licence|readme)(?:\.\w+)?|.+\.(?:map|md))$/i;
const LEFT_OUT_FOLDER = "__MACOSX";

function isLeftOut(path: string): boolean {
  const parts = path.split("/");
  return parts.some((part) => part.startsWith(".") || part === LEFT_OUT_FOLDER) || LEFT_OUT.test(parts.at(-1) ?? "");
}

/** The folder that an <input webkitdirectory> gives: its name is the first part of the path of every file. */
export function readFolder(list: Iterable<File>): Folder | undefined {
  let name: string | undefined;
  const files: FolderFile[] = [];
  for (const file of list) {
    const [top, ...rest] = file.webkitRelativePath.split("/");
    name ??= top;
    // Macs store accents apart from their letters, but the page that names the file has them together.
    const path = rest.join("/").normalize("NFC");
    if (!isLeftOut(path)) files.push({ path, size: file.size, file });
  }
  return name === undefined || name === "" ? undefined : { name, files };
}
