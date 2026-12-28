// What an AI has to know to make a folder that passes. Keep it in step with
// documentation/docs/architecture/how-it-runs/html-packages.md.
// Consumers: ./folder-help.tsx, and backend/mcp/src/guide.ts.

/** How much an activity can hold now, which admins set. */
export interface PackageRoom {
  readonly files: number;
  readonly packageMb: number;
  readonly fileMb: number;
  readonly textMb: number;
}

const STR_ROOM = ({ files, packageMb, fileMb, textMb }: PackageRoom): string =>
  `At most ${files} files and ${packageMb} MB, with at most ${fileMb} MB in one file and ${textMb} MB of code and text.`;
const STR_ROOM_UNKNOWN = "Keep it small: the number of files, their size, and the amount of code and text all have a limit.";

/** Without `room`, the limits aren't known. */
export const rulesForAi = (room?: PackageRoom): string => `Make an interactive activity for a lesson on Jigzi, a site where school children play. It is a folder of web files that plays in a sandboxed iframe. Follow these rules, or it will be refused:

- Put index.html at the top of the folder. Refer to every other file by a relative path.
- Everything is inside the folder: nothing may be loaded from or sent to the internet. No CDN links, web fonts, analytics, WebSocket, WebRTC, forms or links to other sites. Put a copy of every library, font, picture and sound in the folder.
- Allowed files: html, js, css, json, txt, md, csv, xml, svg, shaders, png, jpg, gif, webp, avif, mp3, ogg, wav, m4a, woff, woff2, ttf, otf, wasm, glb, gltf, bin, ktx2, hdr. No video files and no zip files.
- ${room === undefined ? STR_ROOM_UNKNOWN : STR_ROOM(room)}
- Leave the code readable: no obfuscated or encoded code.
- Put only what plays in this folder. If there is more to keep for changing the activity later, such as code before it was built, prompts or guidelines, put it in a second folder: the person can add that in the editor as the source, which students never get. No passwords or keys in either.
- WebGL, WebGPU, WebAudio and WebAssembly work. Cookies, localStorage, IndexedDB, the camera, the microphone, pop-ups, alert() and downloads do not, so keep everything in memory. A Web Worker has to be made from a blob.
- The frame has no origin of its own. Set crossOrigin = "anonymous" on an image before its src if it goes into a WebGL texture or a canvas that is read back.
- Everything has to be suitable for children. Don't ask for names or any other personal information.
- It is shown in a 16:9 frame that can be as small as a phone. Fill the frame, resize with it, and work with touch as well as a mouse.
- Start sound only after the student clicks or taps.
- Don't open or close windows, or use the page around the frame, except with the messages below.

Talking to the player. There is one kind of message, in both directions:

parent.postMessage({ type: "jiMessage", id: "1", message: "AddPoints", data: 2 }, "*");
window.addEventListener("message", (event) => { if (event.source === parent && event.data?.type === "jiMessage") ... });

Every message with an id is answered with the same id: { type: "jiMessage", id: "1", ok: true, data }, or { type: "jiMessage", id: "1", ok: false, error: "why" }. An old player may not know a message, so go on without it. What you can send ("message" with its data):

- "Next": the student has finished, and the lesson moves on. Send it once. "Previous": back to the activity before. "JumpToIndex", number: to another activity of the JIG, where the cover is 0.
- "SetMaxPoints", number from 1 to 100: the most points it can give, once at the start. Use 2 for each question, as other activities do. Then "AddPoints", number: adds to the score. Leave both out if it has no score.
- "ResetTimer", seconds: shows a timer and starts it. "PauseTimer", "UnpauseTimer". When it's over, the player asks the student what to do next, and refuses your messages. To go on by yourself instead, such as with a timer for each question, send "SetNavigationHandler", "Module" before the time is up; on "TimerDone", start a new timer, or wait for "Next" and answer it with "Next".
- "ModuleAssist", { text: "Well done!", type: "Feedback" }: shows a text in a popup. Type "Instructions" can be opened again with a button. null takes it away.
- "SetNavigationHandler", "Module": the player's back and next buttons then send you "Previous" and "Next" instead of leaving, so that they can go through your own pages. When there is no page left, send "Next" or "Previous" yourself, or the student is stuck. "Player" gives the buttons back.
- "VideoPlaybackChanged", { playing: true }: your own music or speech starts, so the JIG's background music stops until you send false.
- "KeyEvent", { key: event.key }: an arrow key that you have no use for, so that it moves the lesson.
- "SetKey", { key: "hasKey", value: true } and "GetKey", { key: "hasKey" }: a memory that all activities of the JIG share, until it is closed or played again. Any JSON value, at most 64 KB in all. The answer to GetKey has the value as its data, or null if there is none, so the activity must also work when it is played alone. Never run a value as code.
- "Loading", seconds: send it at once if the activity needs more than 3 seconds to load or draw, with how long it may take (at most 30), and "Ready" when it can be seen. Its picture, which teachers see on the card of the JIG, waits for that.

What the player sends you, without an id:

- "Pause" and "Play": the student pauses and goes on. If it has sound, motion or a timer of its own, stop them and go on. Either can come more than once.
- "TimerDone": the time is over. "ModuleAssistDone": the student closed the popup; data is its type. "Next" and "Previous": see SetNavigationHandler.
`;
