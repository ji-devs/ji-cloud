# Messages between windows

Jigzi's pages, players, editors and activities run in iframes, and talk to each other with `postMessage`. This page shows who talks to whom. Each message, with its values and when it's sent, is in the **[TypeScript reference](https://ji-devs.github.io/ji-cloud/typescript/modules/contract_wire_iframe.html)**, which is made from the comments in the code.
{ .lead }

| From | To | Messages |
|---|---|---|
| a Custom Activity | the module player around it, and back | [`jiMessage`](#custom-activities) |
| a module player | the JIG player | [`ModuleToJigPlayerMessage`](https://ji-devs.github.io/ji-cloud/typescript/types/contract_wire_iframe.ModuleToJigPlayerMessage.html) |
| the JIG player | a module player | [`JigToModulePlayerMessage`](https://ji-devs.github.io/ji-cloud/typescript/types/contract_wire_iframe.JigToModulePlayerMessage.html) |
| a module player | the JIG player, which plays its sound | [`AudioMessageToTop`](https://ji-devs.github.io/ji-cloud/typescript/types/contract_wire_audio-mixer.AudioMessageToTop.html) |
| the JIG player | a module player, about its sound | [`AudioMessageFromTop`](https://ji-devs.github.io/ji-cloud/typescript/types/contract_wire_audio-mixer.AudioMessageFromTop.html) |
| a module editor | the JIG editor's sidebar | [`ModuleToJigEditorMessage`](https://ji-devs.github.io/ji-cloud/typescript/types/contract_wire_iframe.ModuleToJigEditorMessage.html) |
| a module editor | the editor of any asset | [`ModuleToAssetEditorMessage`](https://ji-devs.github.io/ji-cloud/typescript/types/contract_wire_iframe.ModuleToAssetEditorMessage.html) |
| the preview in a module editor | the module editor, which answers with the content | [`EmptyMessage`](https://ji-devs.github.io/ji-cloud/typescript/types/contract_wire_iframe.EmptyMessage.html) |
| a JIG, playlist or course player | the popup it is shown in | [`AssetPlayerToPlayerPopup`](https://ji-devs.github.io/ji-cloud/typescript/types/contract_wire_iframe.AssetPlayerToPlayerPopup.html) |
| a page of the marketing site | the home page or help center | [`ScrollHeightMessage`](https://ji-devs.github.io/ji-cloud/typescript/types/contract_wire_iframe.ScrollHeightMessage.html) |

## Custom Activities

What a creator's own HTML can use. The other messages on this page are only for Jigzi's own windows.

There is one kind of message, `jiMessage`, in both directions. The activity sends it to its parent window, our module player. That one checks it, adds what an activity can't know, and passes it on to the JIG player as one of the messages above.

```js
parent.postMessage({ type: "jiMessage", id: "1", message: "AddPoints", data: 2 }, "*");

window.addEventListener("message", (event) => {
  if (event.source !== parent || event.data?.type !== "jiMessage") return;
  const { id, ok, message, data, error } = event.data;
  if (id !== undefined) {
    // The answer to the message with this id: ok, and data or error
  } else if (message === "Pause") stop();
  else if (message === "Play") goOn();
});
```

A message with an `id` always gets an answer with the same `id`:

```js
{ type: "jiMessage", id: "1", ok: true }
{ type: "jiMessage", id: "2", ok: true, data: "the value of GetKey" }
{ type: "jiMessage", id: "3", ok: false, error: "what is wrong" }
```

An activity that gets `ok: false` should go on without what it asked for. A module player from before a message existed answers so too.

### From the activity

| `message` | `data` | What happens |
|---|---|---|
| `Next` | | The student has finished: goes to the next activity |
| `Previous` | | Goes to the activity before |
| `JumpToIndex` | a number | Goes to the activity at this place in the JIG. The cover is 0 |
| `SetMaxPoints` | 1 to 100 | The most points it can give. Needed once, before `AddPoints` |
| `AddPoints` | a number | Adds to the score, up to that most |
| `ResetTimer` | seconds, up to 3600 | Shows a timer and starts it |
| `PauseTimer`, `UnpauseTimer` | | Stops the timer, and lets it go on |
| `ModuleAssist` | `{ text, type }`, or `null` | Shows a popup with the text, or takes it away. `type` is `"Instructions"`, which a button opens again, or `"Feedback"`. The JIG's timer waits while it's open |
| `SetNavigationHandler` | `"Module"` or `"Player"` | With `"Module"`, the back and next buttons send the activity `Previous` and `Next`, for pages of its own. When it has no page left, it has to send them back, or the student is stuck |
| `VideoPlaybackChanged` | `{ playing: true }` | The JIG's background music stops while the activity plays its own sound |
| `KeyEvent` | `{ key: event.key }` | An arrow key that it has no use for moves the JIG, as in other activities. The player doesn't see the keys that are pressed inside an activity |
| `SetKey` | `{ key, value }` | [Keeps a value](#shared-memory). `null` removes it |
| `GetKey` | `{ key }` | Answers with the value, or `null` |
| `Loading` | seconds, or nothing | It isn't ready to be seen yet, and will send `Ready`. See [Its picture](#its-picture) |
| `Ready` | | It can be seen now |

`ok` means that the message was right and was passed on. It doesn't promise that something happened: a jump to a place that the JIG doesn't have goes nowhere.

**When the time is up,** the JIG player asks the student what to do, so messages that would move on, show a popup, start a timer or take over the buttons are refused. An activity that wants to go on itself, such as a quiz with a timer for each question, sends `SetNavigationHandler` `"Module"` *before* that. On `TimerDone` it then starts a new timer, which takes the player's question away, or waits for `Next`, when the student chose to go on, and answers with `Next`. A JIG without points offers only to play the activity again.

**Points.** Other activities give 2 for each question, so do the same: then every question of a JIG counts the same. The percentage at the end counts a Custom Activity once the student has opened it. A teacher's results of a JIG with a code don't show Custom Activities yet.

### From the player

| `message` | `data` | When |
|---|---|---|
| `Pause` | | The student paused the JIG. Stop sound, motion and timers of your own. Can come more than once |
| `Play` | | The student goes on |
| `TimerDone` | | The time is up |
| `ModuleAssistDone` | the popup's `type` | The student closed the popup |
| `Next`, `Previous` | | The buttons, with `SetNavigationHandler` `"Module"` |

### Its picture

The picture of an activity, such as on the card of a JIG, is taken by a service that opens it. It waits until the activity looks the same for a second: 5 seconds at least, about 10 at most. An activity that loads for longer, or shows an intro, can say so itself: `Loading` as soon as its script runs (within 5 seconds), and `Ready` when it shows what the picture should show. The service waits for the seconds given with `Loading`, and never longer than 30 (`LOADING_MAX` in `backend/screenshot/index.js`). The safety check waits in the same way before it clicks around. Students notice nothing of it.

### Shared memory

`SetKey` and `GetKey` let the Custom Activities of one JIG work together, such as a key found in one that opens a door in another.

- A value is anything that JSON can hold. All of them together, with their names, have at most 64 KB of text.
- It lives in the JIG player, and is gone when the JIG is closed, reloaded or played again. Nothing is saved or sent anywhere.
- Every Custom Activity of the JIG can read and change every value.
- Students can start anywhere, so an activity has to work with an empty memory.

### Without a JIG player

In the preview of the editor, an activity gets the same answers and nothing moves on. Its memory is its own there. To try several activities together, play the JIG.

### Changing them

The names and values are a promise: an approved activity never changes. Add to them, and never rename or remove one. They are in [`ji-message.ts`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/contract/wire/ji-message.ts), what becomes of them in [`relay.ts`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/module/kinds/html-package/play/base/relay.ts), and the test browser's stand-in in [`player.js`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/html-packages/player.js). Keep this page and the rules for AIs (`rules-for-ai.ts`) in step.

[Custom Activities](../architecture/how-it-runs/html-packages.md) has the other rules for them.

## In our own code

Don't call `postMessage` yourself. [`frontend/src/lib/iframe.ts`](https://ji-devs.github.io/ji-cloud/typescript/modules/lib_iframe.html) has a function for each direction to send, and `useIframeListener` to receive. Sound has `audioMixer` (`frontend/src/lib/audio`).

A message is a plain word, or an object with one field, inside the field `data`: `{ data: "Next" }` or `{ data: { AddPoints: 2 } }`. A message that doesn't have the right form is ignored.

A listener has to check who sent the message (`event.source`), because a Custom Activity runs code that isn't ours. `useIframeListener` and `audioMixer` do. `readIframeMessage` checks only the form.

## Adding or changing a message

Add it to its type and its schema in `frontend/src/contract/wire/iframe.ts` or `audio-mixer.ts`, with a comment that says what it means and when it's sent. The reference shows it after the merge. A module and the page around it can be of different versions for a while after a deploy, so a receiver has to cope without a new message.

Vimeo's and YouTube's players have messages of their own (`frontend/src/module/systems/stickers/embed`), and the Legacy player talks to a worker, not a window (`frontend/src/contract/wire/gif-worker.ts`).

*Checked against the code on 2026-12-26.*
