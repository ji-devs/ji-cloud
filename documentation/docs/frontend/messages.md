# Messages between windows

Jigzi's pages, players, editors and activities run in iframes, and talk to each other with `postMessage`. This page shows who talks to whom. Each message, with its values and when it's sent, is in the **[TypeScript reference](https://ji-devs.github.io/ji-cloud/typescript/modules/contract_wire_iframe.html)**, which is made from the comments in the code.
{ .lead }

| From | To | Messages |
|---|---|---|
| a Custom Activity | the module player around it, and back | [three plain words](#custom-activities) |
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

[Custom Activities](../architecture/how-it-runs/html-packages.md) has the other rules for them.

## In our own code

Don't call `postMessage` yourself. [`frontend/src/lib/iframe.ts`](https://ji-devs.github.io/ji-cloud/typescript/modules/lib_iframe.html) has a function for each direction to send, and `useIframeListener` to receive. Sound has `audioMixer` (`frontend/src/lib/audio`).

A message is a plain word, or an object with one field, inside the field `data`: `{ data: "Next" }` or `{ data: { AddPoints: 2 } }`. A message that doesn't have the right form is ignored.

A listener has to check who sent the message (`event.source`), because a Custom Activity runs code that isn't ours. `useIframeListener` and `audioMixer` do. `readIframeMessage` checks only the form.

## Adding or changing a message

Add it to its type and its schema in `frontend/src/contract/wire/iframe.ts` or `audio-mixer.ts`, with a comment that says what it means and when it's sent. The reference shows it after the merge. A module and the page around it can be of different versions for a while after a deploy, so a receiver has to cope without a new message.

Vimeo's and YouTube's players have messages of their own (`frontend/src/module/systems/stickers/embed`), and the Legacy player talks to a worker, not a window (`frontend/src/contract/wire/gif-worker.ts`).

*Checked against the code on 2026-12-26.*
