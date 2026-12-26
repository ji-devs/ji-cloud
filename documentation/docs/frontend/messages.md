# Messages between windows

Every message that Jigzi's pages, players, editors and activities send each other with `postMessage`. A module's player and editor each run in an iframe, so this is how they talk to the page around them.

Related: [Module framework](../architecture/code/module-framework.md) · [Custom Activities](../architecture/how-it-runs/html-packages.md) · [API contract](contract.md#frontend-owned-wire-shapes)

| From | To | Messages |
|---|---|---|
| a Custom Activity | the module player around it | [Custom Activities](#custom-activities) |
| a module player | the JIG player | [`ModuleToJigPlayerMessage`](#module-player-to-jig-player) |
| the JIG player | a module player | [`JigToModulePlayerMessage`](#jig-player-to-module-player) |
| a module player | the window around it, which plays the sound | [`AudioMessageToTop`](#sound) |
| the window that plays the sound | a module player | [`AudioMessageFromTop`](#sound) |
| a module editor | the JIG editor | [`ModuleToJigEditorMessage`](#module-editor-to-jig-editor) |
| a module editor | the editor of any asset | [`ModuleToAssetEditorMessage`](#module-editor-to-asset-editor) |
| a module editor | the player in its preview | [Editor preview](#editor-preview) |
| a JIG, playlist or course player | the popup it is shown in | [`AssetPlayerToPlayerPopup`](#player-to-popup) |
| a page of the marketing site | the home page or help center | [Height of a page](#height-of-a-page) |

## The form of a message

Custom Activities use plain words, and the marketing site sends its fields directly. Every other message is wrapped in an object with one field, `data`:

```js
{ data: "Next" }                 // a message without a value
{ data: { AddPoints: 2 } }       // a message with a value
{ data: { Complete: [id, true] } } // a message with several values
```

In our own code, don't call `postMessage` yourself. `frontend/src/lib/iframe.ts` has a function for each direction to send (`postToJigPlayer`, `postToModulePlayer`, `postToJigEditor`, `postToAssetEditor`, `postToPlayerPopup`), and `useIframeListener` or `readIframeMessage` to receive. A message that doesn't have the right form is ignored.

A listener also has to check who sent the message (`event.source`). `useIframeListener` does. `readIframeMessage` checks only the form.

## Custom Activities

What a creator's own HTML can use. The other messages on this page are only for Jigzi's own windows.

| Message | Direction | Meaning |
|---|---|---|
| `"finished"` | activity to player | The student has finished. The JIG moves on. Send it once. |
| `"pause"` | player to activity | The student paused the JIG. Stop sound, motion and timers. |
| `"play"` | player to activity | The student goes on. |

`"pause"` and `"play"` can come more than once.

```js
parent.postMessage("finished", "*");

window.addEventListener("message", (event) => {
  if (event.data === "pause") stop();
  if (event.data === "play") goOn();
});
```

## Module player to JIG player

`ModuleToJigPlayerMessage`, sent with `postToJigPlayer`.

| Message | Value | Meaning |
|---|---|---|
| `Start` | `[{ navigation_handler, timer }, stable module id]` | The module has begun. `navigation_handler` is `"Player"`, or `"Module"` when the module wants the back and next buttons for steps of its own. `timer` is in seconds, or `undefined`. |
| `Next` | | Go to the next module, or to the end of the JIG. |
| `Previous` | | Go to the module before this one. |
| `JumpToIndex` | number | Go to the module at this place, counted from 0. Only Legacy modules send it. |
| `JumpToId` | module id | Go to this module. The player understands it, but nothing sends it now. |
| `AddPoints` | number | Add points to the score. |
| `AddCodeSessionInfo` | `{ <kind>: report }` | How the student did, for the report of a JIG played with a code. The kinds are `Matching`, `CardQuiz`, `DragDrop`, `FindAnswer`, `Tracing` and `WordPuzzles` (`JigPlaySessionModule`). |
| `ResetTimer` | seconds | Start the timer again with this much time. |
| `PauseTimer` | | Stop the timer. |
| `UnpauseTimer` | | Let the timer go on. |
| `ModuleAssist` | `[{ text, audio, always_show }, type]` or `undefined` | Show instructions or feedback, or take them away. `type` is `"Instructions"`, `"Feedback"` or `"InActivity"`. |
| `VideoPlaybackChanged` | `{ session, video, playing }` | A video started or stopped, so the background music stops or goes on. Send it with `VideoPlaybackReporter`. |
| `KeyEvent` | `{ is_osx, shift, alt, ctrl_cmd, key }` | The student pressed an arrow key that the module didn't use, so the JIG player moves. |

A module player also sends an empty message, `{ data: {} }`, when it's ready to listen. The JIG player ignores it; the [editor preview](#editor-preview) waits for it.

## JIG player to module player

`JigToModulePlayerMessage`, sent with `postToModulePlayer`.

| Message | Value | Meaning |
|---|---|---|
| `Pause` | | The student pressed the pause button. Also sent after `Start` when the JIG was paused while the module loaded. |
| `Play` | | The student goes on after `Pause`. |
| `Next` | | The next button was pressed. Sent only to a module whose `navigation_handler` is `"Module"`. |
| `Previous` | | The same for the back button. |
| `TimerDone` | | The time is up. |
| `ModuleAssistDone` | `"Instructions"`, `"Feedback"` or `"InActivity"` | The instructions or feedback were closed, or their sound ended. After the instructions, the activity begins. |

## Sound

A browser allows sound only in a window the student has clicked in, so a module player asks the window around it to play. In our code, use `audioMixer` (`frontend/src/lib/audio/mixer.ts`), which sends these. A `handle` is the id of one playing sound.

`AudioMessageToTop`, to the window that plays:

| Message | Value | Meaning |
|---|---|---|
| `Play` | `{ url, auto_play, is_loop, settle_on_error, handle_id }` | Play this file. With `settle_on_error`, a file that fails counts as finished. |
| `PauseHandleCalled` | handle | Pause this sound. |
| `PlayHandleCalled` | handle | Let this sound go on. |
| `HandleDropped` | handle | Stop this sound and forget it. |
| `PauseAll` | `{ except: list of handles }` | Pause every sound but these. |
| `PlayAll` | `{ except: list of handles }` | Let every sound but these go on. |
| `InitSilently` | | Unlock the sound without playing anything. |
| `BroadcastContextAvailable` | | Ask whether sound is unlocked. |

`AudioMessageFromTop`, the answers:

| Message | Value | Meaning |
|---|---|---|
| `DonePlaying` | handle | This sound has ended. |
| `ContextAvailable` | true or false | Whether sound is unlocked. |

## Module editor to JIG editor

`ModuleToJigEditorMessage`, sent with `postToJigEditor`.

| Message | Value | Meaning |
|---|---|---|
| `Complete` | `[module id, true or false]` | Whether the module has everything it needs. The sidebar marks the ones that don't. |
| `AppendModule` | `{ id, stable_id, kind, is_complete }` | A module was made from this one. Add it to the sidebar. |
| `Next` | | The teacher is done here. Go back to the JIG's overview. |

## Module editor to asset editor

`ModuleToAssetEditorMessage`, sent with `postToAssetEditor`.

| Message | Value | Meaning |
|---|---|---|
| `Publish` | | Open the publish page. |
| `OpenQuestionBank` | | Open the question bank of an Assess & Review JIG. |

## Editor preview

The preview in a module editor is the module's player with `?iframe_data=true` in its address:

1. The player sends `{ data: {} }`: it's ready.
2. The editor answers once with `{ data: <the module's content> }`, so that the preview shows what isn't saved yet.

## Player to popup

`AssetPlayerToPlayerPopup`, sent with `postToPlayerPopup`.

| Message | Value | Meaning |
|---|---|---|
| `Close` | | Close the popup. |
| `CloseButtonShown` | true or false | Show or hide the popup's own close button. |

## Height of a page

The marketing site's pages send `{ kind: "scrollHeight", height }`, without the `data` around it, so that the iframe on the home page or in the help center can be as tall as the page.

## Not covered here

Kidzone's first screen takes any message of the activity it shows as a sign that it's drawn (`frontend/src/ui/kidzone/first-screen.tsx`). Vimeo's and YouTube's players have messages of their own (`frontend/src/module/systems/stickers/embed`), and the Legacy player talks to a worker, not a window (`frontend/src/contract/wire/gif-worker.ts`).

## Adding or changing a message

The types are in `frontend/src/contract/wire/iframe.ts` and `audio-mixer.ts`. Add the message to its type and its schema there, then to this page: `frontend/src/lib/messages-doc.test.ts` fails when one is missing here. A module and the page around it can be of different versions for a while after a deploy, so a receiver has to cope without a new message.

*Checked against the code on 2026-12-26.*
