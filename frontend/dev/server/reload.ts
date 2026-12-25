// Tells the open pages of an app that a new build of it is on disk. A page holds a WebSocket at RELOAD_PATH<app>
// (shell.ts) and reloads at its first message. A WebSocket, and not an event stream: a browser allows six open streams
// for an address, and a JIG on screen holds a frame, so a stream, for each of its modules.
// Cases: server.test.ts.
import crypto from "node:crypto";
import fs from "node:fs";
import type { IncomingMessage } from "node:http";
import path from "node:path";
import type { Duplex } from "node:stream";

export const RELOAD_PATH = "/__reload/";

// RFC 6455: the fixed text a server hashes with the key of the request.
const WEBSOCKET_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
// One unmasked text frame that says "reload".
const RELOAD_FRAME = Buffer.concat([Buffer.from([0x81, 6]), Buffer.from("reload")]);
// A build writes its files one after the other: it is done when nothing has changed for this long.
const QUIET_MS = 300;

export interface Reloader {
  readonly upgrade: (request: IncomingMessage, socket: Duplex) => void;
  readonly close: () => void;
}

/** Watches {dir}/{app}/js of every app, also of those another process builds. */
export function watchBuilds(dir: string): Reloader {
  const pages = new Map<Duplex, string>();
  const waiting = new Map<string, NodeJS.Timeout>();

  const announce = (app: string): void => {
    waiting.delete(app);
    // The files are deleted before a build writes them: then the entry follows, and another change with it.
    if (!fs.existsSync(path.join(dir, app, "js/index.js"))) return;
    for (const [socket, of] of pages) if (of === app) socket.write(RELOAD_FRAME);
  };

  const watcher = fs.watch(dir, { recursive: true }, (_event, name) => {
    const app = name === null ? undefined : /^(.+)\/js(?:\/|$)/.exec(name.split(path.sep).join("/"))?.[1];
    if (app === undefined) return;
    clearTimeout(waiting.get(app));
    waiting.set(app, setTimeout(announce, QUIET_MS, app));
  });

  return {
    upgrade: (request, socket) => {
      const key = request.headers["sec-websocket-key"];
      const url = request.url ?? "";
      if (key === undefined || !url.startsWith(RELOAD_PATH)) {
        socket.destroy();
        return;
      }
      const accept = crypto.createHash("sha1").update(key + WEBSOCKET_GUID).digest("base64");
      socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
      pages.set(socket, url.slice(RELOAD_PATH.length));
      // A page sends nothing but the frame that closes the connection.
      socket.on("data", () => socket.end());
      socket.on("error", () => socket.destroy());
      socket.on("close", () => pages.delete(socket));
    },
    close: () => {
      watcher.close();
      for (const timer of waiting.values()) clearTimeout(timer);
      for (const socket of pages.keys()) socket.destroy();
    },
  };
}
