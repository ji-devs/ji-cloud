// "Scan my card": looks for a card's QR code with the camera (frontend/apps/crates/entry/kids/src/kidzone/scan.rs).
//
// Owns: Scanner, createScanner, watch, parseScanned. Consumers: actions (opens and closes it), scanner-dialog.
// Cases: scanner.test.tsx.
import { rethrowIfCrash } from "../../../lib/crash";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { spawn } from "./spawn";
import { parseCode } from "./parse-code";
import { createQrReader } from "./read-qr-code";

const STR_HOLD = "Hold the square on your card in front of the camera.";
const STR_NO_CAMERA = "The camera isn’t available here. Close this and type your code instead.";
const STR_WRONG = "That isn’t a KidZone card. Try the square on your card.";

const LOOK_EVERY_MS = 200;

const CARD_MARK = "/kids#card=";
const CLASS_MARK = "/kids/";

export type Scanned =
  /** The secret in a student's card */
  | { readonly kind: "Card"; readonly token: string }
  /** A class's own QR code */
  | { readonly kind: "Code"; readonly code: number };

/** What follows the first `mark` in the text; undefined without one. */
function after(text: string, mark: string): string | undefined {
  const at = text.indexOf(mark);
  return at === -1 ? undefined : text.slice(at + mark.length);
}

/** Scanned::parse; undefined for any other QR code. */
export function parseScanned(text: string): Scanned | undefined {
  const token = after(text, CARD_MARK);
  if (token !== undefined) return { kind: "Card", token };
  const digits = after(text, CLASS_MARK);
  const code = digits?.length === 6 ? parseCode(digits) : undefined;
  return code === undefined ? undefined : { kind: "Code", code };
}

export interface Scanner {
  readonly message: Mutable<string>;
  /** There is no camera, so nothing to look at. */
  readonly hasNoCamera: Mutable<boolean>;
  readonly onFound: (found: Scanned) => void;
  /** Turns the camera off and ends the search (the drop of the old Scanner). */
  close(): void;
  isClosed(): boolean;
  /** The camera's stream, once there is one. */
  hold(stream: MediaStream): void;
}

function stopTracks(stream: MediaStream): void {
  for (const track of stream.getTracks()) track.stop();
}

export function createScanner(onFound: (found: Scanned) => void): Scanner {
  let stream: MediaStream | undefined;
  let closed = false;
  return {
    message: createMutable(STR_HOLD),
    hasNoCamera: createMutable(false),
    onFound,
    close: () => {
      closed = true;
      if (stream !== undefined) stopTracks(stream);
      stream = undefined;
    },
    isClosed: () => closed,
    hold: (opened) => {
      // Closed while the browser was asking for permission.
      if (closed) stopTracks(opened);
      else stream = opened;
    },
  };
}

async function openCamera(): Promise<MediaStream | undefined> {
  try {
    // On a tablet or phone, the camera on the back. Elsewhere, whichever there is.
    return await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
  } catch (error) {
    rethrowIfCrash(error);
    return undefined;
  }
}

/** Shows the camera in the video and looks for a code until the scanner is closed. */
export function watch(scanner: Scanner, video: HTMLVideoElement): void {
  spawn(async () => {
    const stream = await openCamera();
    if (stream === undefined) {
      scanner.message.set(STR_NO_CAMERA);
      scanner.hasNoCamera.set(true);
      return;
    }
    video.srcObject = stream;
    scanner.hold(stream);
    if (scanner.isClosed()) return;
    try {
      await video.play();
    } catch (error) {
      rethrowIfCrash(error);
      // A video that does not play is looked at all the same (scan.rs:104-106).
    }
    const readQrCode = createQrReader();
    for (;;) {
      await new Promise((resolve) => setTimeout(resolve, LOOK_EVERY_MS));
      if (scanner.isClosed()) return;
      const text = readQrCode(video);
      if (text === undefined) continue;
      const found = parseScanned(text);
      if (found !== undefined) {
        scanner.onFound(found);
        return;
      }
      scanner.message.set(STR_WRONG);
    }
  });
}
