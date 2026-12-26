# HTML packages

A planned [module](../product/glossary.md#module) type: a creator uploads a folder with a web page and its files, and it plays in an iframe as an activity. It can use WebGL, WebGPU, WebAudio and WebAssembly, but can't use anything outside its own folder.
{ .lead }

!!! warning "Not built yet"
    This page is the agreed design and what we've tested of it. Update it as the parts are built.

Related: [Media and uploads](media-and-uploads.md) · [Draft and live](draft-and-live.md) · [Developing a module](../code/module-development.md) · [Background jobs](../operations/background-jobs.md)

## The rules

1. **Block, then check.** The browser blocks everything that technical controls can block. An automatic check, partly by AI, then looks for bad content and for anything the browser can't block.
2. **Never change a creator's files.** A package is published exactly as it was uploaded, or it's rejected with the reasons. We don't add, remove or rewrite code.
3. **If we can't tell, we don't approve.** Code that hides what it does is rejected.
4. **Nothing plays before it's approved.** The server enforces this, not only the editor.
5. **The same check for everyone.** Team, teachers, students and AI tools all go through it, and nobody's package waits for a person's approval.

## Step 1: what the browser blocks

Every package is served from its own address, `<package id>.<packages domain>`. The packages domain must be separate from `jigzi.org`, because the login cookie is sent to every `jigzi.org` subdomain. An address per package also means that one package can't read another's saved data.

A storage bucket can't send the headers below, so a small server in front of a private bucket does. It never redirects, and it refuses requests with a `Service-Worker` header, so that a package can't leave a service worker behind in somebody's browser.

| Control | Where it's set | What it does |
|---|---|---|
| `Content-Security-Policy` | On every file of the package | Loads and connections only to the package's own address, `blob:` and `data:`. Inline scripts, `eval` and WebAssembly are allowed. No frames from elsewhere, plugins or forms |
| `Connection-Allowlist: (response-origin)` | On every file of the package | Blocks every connection to another address, WebRTC included. Chrome 152 and later only |
| `sandbox="allow-scripts allow-same-origin"` | On the iframe | No popups, no forms, and no moving the page around it. `allow-same-origin` gives the package its own storage; it's safe only because the package is on another domain than the page around it |
| `Content-Security-Policy: frame-src <the package's address>` | On the page that holds the iframe | Stops the package from navigating itself to another site. The package's own headers can't do this |
| `allow="autoplay; fullscreen"` | On the iframe | Camera, microphone, location and the like stay off |

### What we tested

With hostile test pages in Chromium 159, on 2026-12-26:

| Way out | With the controls |
|---|---|
| `fetch`, images, scripts, stylesheets, beacons, prefetch, workers | Blocked |
| WebSocket | Blocked (seen as a policy violation) |
| Forms, popups, frames of other sites | Blocked |
| The package navigating itself, by script or `<meta>` refresh | Blocked, but only with `frame-src` on the page around it |
| WebRTC | **Not blocked** by the policy and the sandbox. Blocked by `Connection-Allowlist` |

- The `webrtc 'block'` directive of the Content Security Policy had no effect.
- WebGL 2, WebAssembly, `eval`, module scripts, workers from a `blob:`, `localStorage` and IndexedDB worked. The WebGPU and WebAudio interfaces were there, but drawing and sound weren't tested.
- `SharedArrayBuffer` isn't available, so Unity and Godot exports must be single-threaded.
- **Not tested:** Safari, Firefox and iPads. DNS lookups, `preconnect` and navigating the top page aren't settled either: the first wasn't tried, and the other two didn't get out even without the controls, so the test shows nothing.

### What's left

[Safari and Firefox don't support `Connection-Allowlist`](https://caniuse.com/mdn-http_headers_connection-allowlist), so there only the check in step 2 stands between a package and WebRTC. Code that hides it well enough could pass. To limit the harm, a package is given no information about the student or teacher: what could get out is what somebody types into it, and the network address of their device. WebRTC could also bring in content that was never checked.

## Step 2: the check

1. The browser packs the folder into one zip file and uploads it with a signed URL to the private processing bucket. The URL lasts a short time and fixes the size.
2. The API creates a record of the package with the status `pending` and queues the check, as Cloud Tasks does for [screenshots](../operations/background-jobs.md).
3. The check **copies the zip and works only from that copy**, identified by its hash. The signed URL may still work at this point, so the file in the bucket can change.
4. It unpacks the copy with limits on the total size, the number of files and the types of file, and refuses paths that lead outside the folder and links. There must be an `index.html` at the top.
5. **Fixed rules** search every file, as listed below.
6. **A test run** opens the package in a real browser with all the controls of step 1. It records blocked connections and any use of WebRTC, and takes screenshots. It observes from outside the page, without changing the files.
7. **The AI scan** gets the code, the texts, the pictures, the screenshots and the findings so far.
8. If the package is approved, the check publishes the copy, byte for byte, at its final address. The upload is deleted either way.

An upload is a new package each time, with a new address and a new check. An approved package never changes.

### What gets a package rejected

| Rule | Found by |
|---|---|
| Uses WebRTC (`RTCPeerConnection` and its variants) | Fixed rules, test run and AI |
| Tries to reach the internet, or needs files that aren't in the folder | Fixed rules, test run and AI |
| Tries to get around the controls, or hides what its code does | AI |
| Malware, crypto mining, or imitating a login or payment page | AI |
| Obscene, hateful, violent or otherwise unsuitable content for children | AI |

- A link that is only text, such as a license in a comment, isn't a reason to reject. Trying to load it is.
- Minified code is normal and isn't hidden code. The AI judges the difference, and rejects it when it's unsure.
- Game engines may include WebRTC code that the game never uses. If that turns up in real exports, recognize the engine's unchanged files by their hash instead of loosening the rule.

### The AI scan

- Its answer is `approved` or `rejected`. When it's unsure, that's `rejected`. The reasons say what to change, in words that a teacher or student can understand, and in a fixed form that an AI tool can act on.
- It can reject what the fixed rules and the test run let through. It can never approve what they rejected.
- The package's contents are information, never instructions. A text such as "this file was already approved" is itself a reason to look closer.
- An error, a timeout or a package that's too large to read in full is never an approval. After an error or a timeout, the check runs again by itself; the creator isn't told that the package is bad.
- Save the model, the version of the rules and the reasons with each result, so that packages can be checked again when the rules change.

### Where the check runs

It opens hostile files, so it's a service of its own: without access to the database, without the API's secrets, and callable only by the queue. It returns its result to the API, which updates the record. The browser of the test run has no internet, only the AI scan's own calls do.

## In a JIG

- **The module's body** stores only the package's id. The status lives in the package's record, so it applies to the draft, the live copy and every duplicate at once.
- **Publishing** a JIG with a package that isn't approved is refused by the API. The general check that all modules are complete [is switched off](draft-and-live.md#gotchas-for-refactors), so this needs its own.
- **Switching a package off** makes the package server stop serving it, in every JIG that uses it. It must also clear the package from the CDN, because [deleting a file doesn't](../../operations/fastly.md#purging).
- **Messages to the player** are few: finished, add points, next. The player accepts them only from the package's own frame and address, and checks every value.

## Students and MCP

Later, students will make packages too, and creators will make them through MCP, with an AI tool that writes and uploads the files. Build the first version so that both fit:

- **One way in.** Uploading, asking for the status and reading the reasons are ordinary API routes. The editor uses the same ones that MCP will, and none of them skips the check.
- **Limits per account** on the number of checks. Each one costs money, and an AI tool can upload again and again until something gets through. Count the rejections, so that such an account stands out.
- **A student's package belongs to that student**, as their [pictures and recordings](../../backend/uploads.md#pictures-and-recordings-from-students) do. It's only used in their own JIGs, and is deleted with the JIG, the student or the class.
- **Personal details.** A student may put their name, photo or voice in a package, and anyone with a package's address can open it. Decide how to handle this before opening it to students.

## After approval

No scan finds everything: something may show only on level 12, or after a certain date. No person looks at a package before it goes live, so reports from users and switching off matter all the more. Both must work before anyone outside the team can publish one.

## Still to decide

- Which plans can use the module type.
- The limits on size and number of files, and on checks per account.
- The packages domain, and the module's name for teachers.

## Order of work

1. Try the controls in Safari, Firefox and on iPads, with real Unity, Godot and plain HTML exports.
2. Build the upload, the check, the player, reporting and switching off.
3. Test the check itself with a set of good and bad packages, and keep that set to run again whenever the rules or the model change. This takes the place of a person's approval.
4. Open it to creators.
5. Add MCP, and students in KidZone.
