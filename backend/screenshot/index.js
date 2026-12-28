const fetch = require("node-fetch");
const { Storage } = require("@google-cloud/storage");
const { CloudTasksClient } = require("@google-cloud/tasks");
const { Firestore } = require("@google-cloud/firestore");
const storage = new Storage();
const puppeteer = require("puppeteer");
const _gm = require("gm");
const gm = _gm.subClass({ imageMagick: true });
const validateUuid = require("uuid-validate");

const BROWSER_WIDTH = 1024;
const BROWSER_HEIGHT = 576;
// Two pixels for each one of the page: a cover or poster is also printed from this picture.
const PIXEL_DENSITY = 2;

// A Custom Activity is a site of its own, which goes on loading and drawing after the network is quiet.
const CUSTOM_ACTIVITY = "html-package";
// One that says "Loading" is waited for until it says "Ready", but never longer than this.
const LOADING_MAX = 30000;
const SETTLE_MIN = 4000;
const SETTLE_MAX = 10000;
const SETTLE_EVERY = 1000;

const THUMB_HEIGHT = 168;
const THUMB_WIDTH = BROWSER_WIDTH * (THUMB_HEIGHT / BROWSER_HEIGHT);

const FINAL_URL_SANDBOX = "https://uploads.sandbox.jigzi.org";
const FINAL_URL_RELEASE = "https://uploads.jigzi.org";

require("dotenv").config();

//TEST URL: http://localhost:8081/?asset=d46ca2d2-eeef-11eb-8c76-77f818ce2b73&asset_type=jig&module=d9f674c6-eeef-11eb-b38c-e75f7ef16f01&kind=tapping-board&draft_or_live=live

exports.showScreenshotRelease = makeShowScreenshot("https://jigzi.org");
exports.showScreenshotSandbox = makeShowScreenshot("https://sandbox.jigzi.org");
exports.saveScreenshotRelease = makeSaveScreenshot(
  "https://jigzi.org",
  "ji-cloud-uploads-origin-eu-001",
  FINAL_URL_RELEASE
);
exports.saveScreenshotSandbox = makeSaveScreenshot(
  "https://sandbox.jigzi.org",
  "ji-cloud-sandbox-uploads-origin-eu-001",
  FINAL_URL_SANDBOX
);
exports.queueScreenshotRelease = queueScreenshot(
  "us-central1",
  "ji-cloud",
  "https://europe-west1-ji-cloud.cloudfunctions.net",
  "saveScreenshotRelease",
  FINAL_URL_RELEASE
);
exports.queueScreenshotSandbox = queueScreenshot(
  "europe-west1",
  "ji-cloud-developer-sandbox",
  "https://europe-west1-ji-cloud-developer-sandbox.cloudfunctions.net",
  "saveScreenshotSandbox",
  FINAL_URL_SANDBOX
);

/*** Factory functions for release vs. sandbox ***/

let _tasksClient;
let _firestore;
//The task location unfortunately MUST be in the app-engine region, and the app-engine region can't be changed
//We aren't even using an app engine instance at this point... not sure why the release has it set to us-central1
//But it's only for queing tasks, the actual heavy lifting of generating and writing the screenshot is all in europe-west1
//i.e. same region as storage (and cloud run etc.)
//So no biggie, just a slight inconvenience
function queueScreenshot(location, project, baseUrl, endpoint, finalUrl) {
  return wrapCors((req, res) => {
    const { respondError, respondJson } = makeResponders(res);

    return parseQuery(req.query)
      .then(({ asset, assetType, module, kind, draftOrLive }) => {
        if (_tasksClient == undefined) {
          _tasksClient = new CloudTasksClient();
        }

        const client = _tasksClient;

        const QUEUE = "screenshot";
        const parent = client.queuePath(project, location, QUEUE);

        const url = `${baseUrl}/${endpoint}?asset=${asset}&asset_type=${assetType}&module=${module}&kind=${kind}&draft_or_live=${draftOrLive}`;

        const task = {
          httpRequest: {
            httpMethod: "POST",
            url,
          },
        };

        //task.httpRequest.body = Buffer.from(payload).toString('base64');
        //task.scheduleTime = { seconds: inSeconds + Date.now() / 1000, };

        const request = { parent, task };
        return client.createTask(request).then(([response]) => {
          return {
            jpg: `${finalUrl}/screenshot/${asset}/${module}/full.jpg`,
            taskUrl: url,
            taskName: response.name,
          };
        });
      })
      .then((resp) => {
        respondJson(resp);
      })
      .catch((err) => {
        respondError(err);
      });
  });
}

function makeShowScreenshot(baseUrl) {
  return wrapCors((req, res) => {
    const { respondError, respondBuffer } = makeResponders(res);

    getScreenshotUrl(req, baseUrl)
      .then((url) => doScreenshot(url, req.query.kind))
      .then(({ fullBuffer, thumbBuffer }) => {
        respondBuffer({ contentType: "image/jpeg", data: thumbBuffer });
      })
      .catch((err) => {
        respondError(err);
      });
  });
}

function makeSaveScreenshot(baseUrl, bucketName, finalUrl) {
  return wrapCors((req, res) => {
    const { respondError, respondJson } = makeResponders(res);

    getScreenshotUrl(req, baseUrl)
      .then((url) => doScreenshot(url, req.query.kind))
      .then(({ fullBuffer, thumbBuffer }) => {
        return parseQuery(req.query).then(({ asset, assetType, module, kind, draftOrLive }) => {
          const bucket = new Storage().bucket(bucketName);
          const fullFile = bucket.file(`screenshot/${asset}/${module}/full.jpg`);
          const thumbFile = bucket.file(
            `screenshot/${asset}/${module}/thumb.jpg`
          );

          return writeJpegToFile({ file: fullFile, data: fullBuffer }).then(
            () => writeJpegToFile({ file: thumbFile, data: thumbBuffer })
          );
        });
      })
      .then(() =>
        parseQuery(req.query).then(({ asset, module, kind }) => {
          const db = initFirestore();

          const data = {
            updated: Date.now(),
          };

          return db
            .collection("screenshot")
            .doc(asset)
            .collection("modules")
            .doc(module)
            .set(data)
            .then(() => {
              return Object.assign(data, {
                jpg: `${finalUrl}/screenshot/${asset}/${module}/full.jpg`,
              });
            });
        })
      )
      .then((data) => {
        respondJson(
          Object.assign(data, {
            saved: true,
          })
        );
      })
      .catch((err) => {
        respondError(err);
      });
  });
}

/*** Heavy Lifting ***/

// Waits for an activity that says when it's ready (frontend/src/module/kinds/html-package/play/base/view.tsx). For any
// other, until two looks in a row show the same. One that never stops moving is taken as it is at the end.
async function waitUntilDrawn(page) {
  const look = () => page.screenshot({ type: "jpeg", quality: 30, encoding: "base64" });
  const start = Date.now();
  let before;
  for (;;) {
    const passed = Date.now() - start;
    const said = await page.evaluate(() => document.querySelector("[data-readiness]")?.dataset.readiness);
    // Its last change may still have to be drawn.
    if (said === "ready") return sleep(500);
    if (said !== undefined) {
      const wanted = Number(said) * 1000 || LOADING_MAX;
      if (passed >= Math.min(wanted, LOADING_MAX)) return;
    } else if (passed >= SETTLE_MIN) {
      const now = await look();
      if (now === before || passed >= SETTLE_MAX) return;
      before = now;
    }
    await sleep(said === undefined ? SETTLE_EVERY : 250);
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

//Take a screenshot
function doScreenshot(url, kind) {
  const DEBUG_BROWSER_OPEN = false;

  return puppeteer
    .launch({
      headless: !DEBUG_BROWSER_OPEN,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--font-render-hinting=none",
      ],
      defaultViewport: {
        width: BROWSER_WIDTH,
        height: BROWSER_HEIGHT,
        deviceScaleFactor: PIXEL_DENSITY,
      },
    })
    .then(async (browser) => {
      try {
        const page = await browser.newPage();
        await page.setRequestInterception(true);
        page.on('request', req => {
          // block HubSpot so that it doesn't show the cookies banner
          if (req.url().startsWith("https://js.hs-scripts.com")) {
            req.abort();
          } else {
            req.continue();
          }
        });
        if(url.startsWith("https://sandbox.")) {
          await page.authenticate({'username':'jigzi', 'password': ''});
        }
        await page.goto(url, { waitUntil: "networkidle0" });
        //removing this seems to be okay:
        //await page.waitFor(5000);
        await page.evaluateHandle("document.fonts.ready");
        if (kind === CUSTOM_ACTIVITY) await waitUntilDrawn(page);

        let crashed = await page.evaluate(() => {
          return Boolean(document.body.querySelector("panic-message"));
        });
        if (crashed)
          throw new Error(`Page crashed, found <panic-message>, url: ${url}`)

        const imageBuffer = await page.screenshot({
          type: "jpeg",
          quality: 90,
        });
        if (!DEBUG_BROWSER_OPEN) {
          await browser.close();
        }
        return imageBuffer;
      } catch (error) {
        if (!DEBUG_BROWSER_OPEN) {
          await browser.close();
        }
        throw error;
      }
    })
    // can be useful in development as it doesn't require imageMagick
    // .then((fullBuffer) => {
    //   return {
    //     fullBuffer,
    //     thumbBuffer: fullBuffer
    //   }
    // })
    .then((fullBuffer) => {
      return gmToBuffer(gm(fullBuffer).resize(THUMB_WIDTH, THUMB_HEIGHT)).then(
        (thumbBuffer) => {
          return { fullBuffer, thumbBuffer };
        }
      );
    });
}

// Cloud file writers
function writeToFileWithMeta({ meta, file, data }) {
  return new Promise((resolve, reject) => {
    //NOTE: Setting resumable to true breaks things...
    file.save(data, { resumable: false }, (err) => {
      if (err) {
        reject(err);
      } else {
        resolve(null);
      }
    });
  }).then(
    () =>
      new Promise((resolve, reject) => {
        file.setMetadata(meta, null, (err) => {
          if (err) {
            reject(err);
          } else {
            resolve(file);
          }
        });
      })
  );
}

function writeJsonToFile({ file, data }) {
  return writeToFileWithMeta({
    meta: { contentType: "application/json" },
    file,
    data: JSON.stringify(data),
  });
}

function writeJpegToFile({ file, data }) {
  return writeToFileWithMeta({
    meta: { contentType: "image/jpeg" },
    file,
    data,
  });
}

function writePngToFile({ file, data }) {
  return writeToFileWithMeta({
    meta: { contentType: "image/png" },
    file,
    data,
  });
}

/*** utils ***/

//Convert a gm stream to buffer
function initFirestore() {
  if (_firestore == undefined) {
    _firestore = new Firestore();
  }

  return _firestore;
}

function gmToBuffer(data) {
  return new Promise((resolve, reject) => {
    data.stream((err, stdout, stderr) => {
      if (err) {
        return reject(err);
      }
      const chunks = [];
      stdout.on("data", (chunk) => {
        chunks.push(chunk);
      });
      // these are 'once' because they can and do fire multiple times for multiple errors,
      // but this is a promise so you'll have to deal with them one at a time
      stdout.once("end", () => {
        resolve(Buffer.concat(chunks));
      });
      stderr.once("data", (data) => {
        reject(String(data));
      });
    });
  });
}

function getScreenshotUrl(req, baseUrl) {
  return parseQuery(req.query).then(({ asset, assetType, module, kind, draftOrLive }) => {
    return `${baseUrl}/module/${kind}/play/${assetType}/${asset}/${module}?screenshot=true&draft_or_live=${draftOrLive}`;
  });
}
function parseQuery(query) {
  return new Promise((resolve, reject) => {
    const { asset, asset_type, module, kind, draft_or_live } = query;
    if (!asset || !module || !kind || !draft_or_live || asset == "" || asset_type == "" || module == "" || kind == "" || draft_or_live == "") {
      reject("not enough data!");
    } else if (!validateUuid(asset) || !validateUuid(module)) {
      reject("invalid uuid");
    } else {
      resolve({ asset, assetType: asset_type, module, kind, draftOrLive: draft_or_live });
    }
  });
}

//Allow CORS
function wrapCors(fn) {
  return (req, res) => {
    // Set CORS headers for preflight requests
    // Allows GETs from any origin with the Content-Type header
    // and caches preflight response for 3600s

    res.set("Access-Control-Allow-Origin", "*");

    if (req.method === "OPTIONS") {
      // Send response to OPTIONS requests
      res.set("Access-Control-Allow-Methods", "GET");
      res.set("Access-Control-Allow-Headers", "Content-Type");
      res.set("Access-Control-Max-Age", "3600");
      res.status(204).send("");
    } else {
      return fn(req, res);
    }
  };
}

//Response handlers
function makeResponders(res) {
  return {
    respondError: (error) => {
      console.error(error);
      res.status(400);
      res.json({ error: true, message: error.message });
      res.end();
    },

    respondJson: (data) => {
      res.json(data);
    },

    respondBuffer: ({ contentType, data }) => {
      res.contentType(contentType);
      res.status(200);
      res.send(data);
      res.end();
    },
    respondBufferSave: ({ contentType, data, filename }) => {
      res.contentType(contentType);
      //res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${filename}"`
      );
      res.status(200);
      res.send(data);
      res.end();
    },
  };
}
