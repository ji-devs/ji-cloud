// The files of a folder that a person picked, or the zip it comes in.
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

/** The name that the API gives to a zip among the files to send (ZIP_FILE of shared/rust/src/domain/html_package.rs). */
export const ZIP_FILE = "package.zip";

/** The check unpacks it. */
export interface Zip {
  readonly name: string;
  readonly zip: File;
}

/** What systems and tools leave in a folder, and what a browser never asks for: not worth an error, so it stays behind. */
const LEFT_OUT = /^(?:thumbs\.db|desktop\.ini|license|licence|readme|.+\.map)$/i;
const LEFT_OUT_FOLDER = "__MACOSX";
/** A source is taken as it is, but for what no person put there (backend/api/src/service/html_package/zip.rs). */
const LEFT_OUT_OF_SOURCE: ReadonlySet<string> = new Set([".DS_Store", "Thumbs.db", "desktop.ini"]);
const FOLDERS_LEFT_OUT_OF_SOURCE: ReadonlySet<string> = new Set([LEFT_OUT_FOLDER, "node_modules", ".git"]);

function isLeftOut(path: string, isSource: boolean): boolean {
  const parts = path.split("/");
  if (isSource) return parts.some((part) => FOLDERS_LEFT_OUT_OF_SOURCE.has(part)) || LEFT_OUT_OF_SOURCE.has(parts.at(-1) ?? "");
  return parts.some((part) => part.startsWith(".") || part === LEFT_OUT_FOLDER) || LEFT_OUT.test(parts.at(-1) ?? "");
}

/** The folder that an <input webkitdirectory> gives: its name is the first part of the path of every file. */
export function readFolder(list: Iterable<File>, isSource = false): Folder | undefined {
  let name: string | undefined;
  const files: FolderFile[] = [];
  for (const file of list) {
    const [top, ...rest] = file.webkitRelativePath.split("/");
    name ??= top;
    // Macs store accents apart from their letters, but the page that names the file has them together.
    const path = rest.join("/").normalize("NFC");
    if (!isLeftOut(path, isSource)) files.push({ path, size: file.size, file });
  }
  return name === undefined || name === "" ? undefined : { name, files };
}

export function readZip(zip: File): Zip {
  return { name: zip.name.replace(/\.zip$/i, ""), zip };
}
