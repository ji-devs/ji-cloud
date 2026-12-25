import fs from "node:fs";
import http, { type IncomingHttpHeaders, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { discoverBundles } from "../../build-utils/bundles.mjs";
import { localCookie } from "./api-proxy.ts";
import { mediaHandler } from "./media.ts";
import { appOf, requestHandler, serveBundles } from "./server.ts";

const APPS = discoverBundles(path.resolve(__dirname, "../../src/entries"));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ji-dev-server-"));
const write = (file: string, text: string): void => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), text);
};

beforeAll(() => {
  for (const app of ["home", "user", "kids", "module/memory/play"]) write(`dist/${app}/js/index.js`, `// ${app}`);
  write("dist/static/head.css", ":root{}");
  write("secret.txt", "outside");
  write("media/sound & light.mp3", "0123456789");
  write("media/fonts/a.woff2", "font");
  write("media/game/index.html", "<p>game</p>");
  write("media/empty.txt", "");
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const closing: (() => void)[] = [];
afterEach(() => {
  for (const close of closing.splice(0)) close();
});

interface Answer {
  readonly status: number | undefined;
  readonly headers: IncomingHttpHeaders;
  readonly body: string;
}

/** Sends the path as it is written: fetch would resolve its `..` steps first. */
function request(port: number, requested: string, { body: sent, ...options }: { method?: string; headers?: Record<string, string>; body?: string } = {}): Promise<Answer> {
  return new Promise((resolve, reject) => {
    http
      .request({ host: "127.0.0.1", port, path: requested, agent: false, ...options }, (response) => {
        let body = "";
        response.setEncoding("utf8").on("data", (part: string) => (body += part));
        response.on("end", () => resolve({ status: response.statusCode, headers: response.headers, body }));
      })
      .on("error", reject)
      .end(sent);
  });
}

async function portOf(handler: RequestListener): Promise<number> {
  const server = http.createServer(handler);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  closing.push(() => server.close());
  return (server.address() as AddressInfo).port;
}

describe("the app of a path", () => {
  it.each([
    ["/", "home"],
    ["/home/search", "home"],
    ["/user/login", "user"],
    ["/user", "user"],
    ["/users", "home"],
    ["/asset/edit/jig/1", "asset/edit"],
    ["/module/memory/play/jig/debug", "module/memory/play"],
    ["/module/nothing/play", "home"],
  ])("%s is %s", (pathname, app) => {
    expect(appOf(pathname, APPS)).toBe(app);
  });
});

describe("the dev server of the bundles", () => {
  const handler = requestHandler(path.join(dir, "dist"), APPS);

  it("gives the page of the app, with its script, the styles and the reload", async () => {
    const port = await portOf(handler);
    const page = await request(port, "/module/memory/play/jig/debug?x=1");
    expect(page.status).toBe(200);
    expect(page.headers["content-type"]).toBe("text/html; charset=utf-8");
    expect(page.body).toContain('<div id="root"></div>');
    expect(page.body).toContain('<script src="/module/memory/play/js/index.js" type="module">');
    expect(page.body).toContain('href="/static/head.css"');
    expect(page.body).toContain('"/__reload/module/memory/play"');
    expect(page.body).not.toMatch(/firebase|maps\.googleapis/);
    expect((await request(port, "/")).body).toContain('src="/home/js/index.js"');
  });

  it("gives the pages of `user` the outside scripts the pages server gives them", async () => {
    const { body } = await request(await portOf(handler), "/user/login");
    expect(body).toContain("firebase-auth.js");
    expect(body).toContain("maps.googleapis.com/maps/api/js?key=");
  });

  it("serves the files of the build to any origin, and lets no cache keep them", async () => {
    const port = await portOf(handler);
    const script = await request(port, "/user/js/index.js?v=2");
    expect(script).toMatchObject({ status: 200, body: "// user", headers: { "content-type": "text/javascript; charset=utf-8", "access-control-allow-origin": "*", "cache-control": "no-store" } });
    expect((await request(port, "/static/head.css")).headers["content-type"]).toBe("text/css; charset=utf-8");
    expect(await request(port, "/user/js/index.js", { method: "HEAD" })).toMatchObject({ status: 200, body: "", headers: { "content-length": "7" } });
    expect(await request(port, "/user/js/index.js", { method: "OPTIONS", headers: { "access-control-request-headers": "x-test" } })).toMatchObject({ status: 204, headers: { "access-control-allow-headers": "x-test" } });
    expect((await request(port, "/user/js/index.js", { method: "POST" })).status).toBe(405);
  });

  it("says how to build an app that is not built", async () => {
    const port = await portOf(handler);
    for (const missing of ["/asset/play/jig/1", "/asset/play/js/index.js"]) {
      const answer = await request(port, missing);
      expect(answer.status).toBe(404);
      expect(answer.body).toContain("The app asset/play is not built.");
      expect(answer.body).toContain("task frontend:bundles TARGET=local ONLY=asset/play");
    }
  });

  it("answers 404 for a build file that is missing, and never a file outside the build", async () => {
    const port = await portOf(handler);
    expect(await request(port, "/home/js/later-12345678.js")).toMatchObject({ status: 404, body: "No file /home/js/later-12345678.js in the build.\n" });
    expect((await request(port, "/static/none.css")).status).toBe(404);
    for (const outside of ["/../secret.txt", "/home/../../secret.txt", "/%2e%2e/secret.txt", "/..%2fsecret.txt"]) expect((await request(port, outside)).body, outside).not.toContain("outside");
    expect((await request(port, "/%")).status).toBe(400);
  });
});

describe("the reload after a rebuild", () => {
  /** A free port: the server takes a number, because the tasks name it. */
  async function freePort(): Promise<number> {
    const server = http.createServer();
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    const { port } = server.address() as AddressInfo;
    await new Promise((done) => server.close(done));
    return port;
  }

  async function open(port: number, app: string): Promise<{ readonly messages: unknown[] }> {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/__reload/${app}`);
    const messages: unknown[] = [];
    socket.onmessage = ({ data }) => messages.push(data);
    await new Promise((done, failed) => {
      socket.onopen = done;
      socket.onerror = failed;
    });
    closing.push(() => socket.close());
    return { messages };
  }

  it("tells the pages of the app that was built, once and only when its entry is there", async () => {
    const port = await freePort();
    const dist = path.join(dir, "dist");
    const running = await serveBundles(dist, APPS, port);
    closing.push(running.close);
    const memory = await open(port, "module/memory/play");
    const user = await open(port, "user");
    // The system may still report the files written before the server started.
    await new Promise((done) => setTimeout(done, 1000));
    memory.messages.length = user.messages.length = 0;

    // As Vite does: the directory is emptied, and the files follow.
    fs.rmSync(path.join(dist, "module/memory/play/js"), { recursive: true });
    await new Promise((done) => setTimeout(done, 1000));
    expect(memory.messages).toEqual([]);
    write("dist/module/memory/play/js/later-12345678.js", "");
    write("dist/module/memory/play/js/index.js", "// again");
    await expect.poll(() => memory.messages, { timeout: 10_000 }).toEqual(["reload"]);
    await new Promise((done) => setTimeout(done, 600));
    expect(memory.messages).toEqual(["reload"]);
    expect(user.messages).toEqual([]);
  }, 20_000);

  it("says so when the port is taken", async () => {
    const port = await portOf(() => undefined);
    await expect(serveBundles(path.join(dir, "dist"), APPS, port)).rejects.toThrow(`port ${port} is in use`);
  });
});

describe("the students' pages and the API", () => {
  it("passes a request on as it is, and makes the cookies of the answer local", async () => {
    const seen: unknown[] = [];
    const api = await portOf((received, response) => {
      let body = "";
      received.setEncoding("utf8").on("data", (part: string) => (body += part));
      received.on("end", () => {
        seen.push([received.method, received.url, received.headers.host, received.headers.cookie, body]);
        response.writeHead(201, { "content-type": "application/json", "x-test": "1", "set-cookie": ["X-STUDENT=a; Domain=.jigzi.org; HttpOnly; Secure; SameSite=Lax", "b=2; Path=/"] }).end('{"ok":1}');
      });
    });
    const port = await portOf(requestHandler(path.join(dir, "dist"), APPS, `http://127.0.0.1:${api}/`));
    const answer = await request(port, "/local-api/v1/kids/session?x=%20a", { method: "POST", headers: { cookie: "X-STUDENT=c" }, body: "{}" });
    expect(answer).toMatchObject({ status: 201, body: '{"ok":1}', headers: { "x-test": "1", "set-cookie": ["X-STUDENT=a; HttpOnly; SameSite=Lax", "b=2; Path=/"] } });
    await request(port, "/local-api//elsewhere.test/x", { method: "DELETE" });
    expect(seen).toEqual([
      ["POST", "/v1/kids/session?x=%20a", `127.0.0.1:${api}`, "X-STUDENT=c", "{}"],
      ["DELETE", "//elsewhere.test/x", `127.0.0.1:${api}`, undefined, ""],
    ]);
    expect((await request(port, "/local-apis", { method: "POST" })).status).toBe(405);
  });

  it("says so when the API does not answer", async () => {
    const gone = http.createServer();
    await new Promise<void>((done) => gone.listen(0, "127.0.0.1", done));
    const { port: free } = gone.address() as AddressInfo;
    await new Promise((done) => gone.close(done));
    const answer = await request(await portOf(requestHandler(path.join(dir, "dist"), APPS, `http://127.0.0.1:${free}`)), "/local-api/v1/kids/session");
    expect(answer.status).toBe(502);
    expect(answer.body).toContain(`The API at http://127.0.0.1:${free} cannot be reached`);
  });

  it.each([
    ["a=1; Secure", "a=1"],
    ["a=1; secure; domain=x.org; Path=/", "a=1; Path=/"],
    ["a=1; SecureThing=2", "a=1; SecureThing=2"],
  ])("cookie %s becomes %s", (from, to) => {
    expect(localCookie(from)).toBe(to);
  });

  it("only the students' pages send their API requests that way, with method, headers and body", async () => {
    const port = await portOf(requestHandler(path.join(dir, "dist"), APPS, "https://api.test/"));
    expect((await request(port, "/user/login")).body).not.toContain("/local-api");
    const script = /<script>([^]*?local-api[^]*?)<\/script>/.exec((await request(port, "/kids")).body)?.[1] ?? "";
    const sent: [string, string | undefined, string | null, string | undefined][] = [];
    const page = {
      fetch: async (input: string | Request, init?: RequestInit) => {
        const body = init?.body;
        sent.push([typeof input === "string" ? input : input.url, init?.method, new Headers(init?.headers).get("x-a"), body instanceof Blob ? await body.text() : undefined]);
      },
    };
    new Function("window", script)(page);
    await page.fetch("https://api.test/v1/a?b=1", { headers: { "x-a": "1" } });
    await page.fetch(new Request("https://api.test/v1/c", { method: "POST", body: "{}" }));
    await page.fetch("https://api.test.elsewhere.test/");
    expect(sent).toEqual([
      ["/local-api/v1/a?b=1", "GET", "1", undefined],
      ["/local-api/v1/c", "POST", null, "{}"],
      ["https://api.test.elsewhere.test/", undefined, null, undefined],
    ]);
  });
});

describe("the local media server", () => {
  it("serves files, parts of files, and lists of folders", async () => {
    const port = await portOf(mediaHandler(path.join(dir, "media")));
    const sound = "/sound%20&%20light.mp3";
    expect(await request(port, sound)).toMatchObject({ status: 200, body: "0123456789", headers: { "content-type": "audio/mpeg", "accept-ranges": "bytes", "access-control-allow-origin": "*" } });
    expect(await request(port, sound, { headers: { range: "bytes=2-4" } })).toMatchObject({ status: 206, body: "234", headers: { "content-range": "bytes 2-4/10" } });
    expect(await request(port, sound, { headers: { range: "bytes=7-" } })).toMatchObject({ status: 206, body: "789" });
    expect(await request(port, sound, { headers: { range: "bytes=-2" } })).toMatchObject({ status: 206, body: "89" });
    expect(await request(port, sound, { headers: { range: "bytes=10-" } })).toMatchObject({ status: 416, headers: { "content-range": "bytes */10" } });
    expect(await request(port, "/empty.txt")).toMatchObject({ status: 200, body: "" });
    expect((await request(port, "/")).body).toContain('<li><a href="/sound%20&amp;%20light.mp3">sound &amp; light.mp3</a></li>');
    expect((await request(port, "/fonts/")).body).toContain('<a href="/fonts/a.woff2">');
    expect((await request(port, "/game/")).body).toBe("<p>game</p>");
    const folder = await request(port, "/game");
    expect([folder.status, folder.headers["location"]]).toEqual([301, "/game/"]);
    expect((await request(port, "/none.png")).status).toBe(404);
  });
});
