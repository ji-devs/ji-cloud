// What an AI has to know to make a folder that passes. Keep it in step with
// documentation/docs/architecture/how-it-runs/html-packages.md.
// Consumers: ./folder-help.tsx.
export const STR_RULES_FOR_AI = `Make an interactive activity for a lesson on Jigzi, a site where school children play. It is a folder of web files that plays in a sandboxed iframe. Follow these rules, or it will be refused:

- Put index.html at the top of the folder. Refer to every other file by a relative path.
- Everything is inside the folder: nothing may be loaded from or sent to the internet. No CDN links, web fonts, analytics, WebSocket, WebRTC, forms or links to other sites. Put a copy of every library, font, picture and sound in the folder.
- Allowed files: html, js, css, json, txt, md, csv, xml, svg, shaders, png, jpg, gif, webp, avif, mp3, ogg, wav, m4a, woff, woff2, ttf, otf, wasm, glb, gltf, bin, ktx2, hdr. No video files and no zip files.
- At most 500 files and 60 MB, with at most 25 MB in one file and 3 MB of code and text.
- Leave the code readable: no obfuscated or encoded code.
- WebGL, WebGPU, WebAudio and WebAssembly work. Cookies, localStorage, IndexedDB, the camera, the microphone, pop-ups, alert() and downloads do not, so keep everything in memory. A Web Worker has to be made from a blob.
- The frame has no origin of its own. Set crossOrigin = "anonymous" on an image before its src if it goes into a WebGL texture or a canvas that is read back.
- Everything has to be suitable for children. Don't ask for names or any other personal information.
- It is shown in a 16:9 frame that can be as small as a phone. Fill the frame, resize with it, and work with touch as well as a mouse.
- Start sound only after the student clicks or taps.
- Don't open or close windows, or use the page around the frame, with one exception: when the student has finished, call parent.postMessage("finished", "*") once, and the lesson moves on.
- If it has sound, motion or a timer, stop them when the window gets the message "pause", and go on at "play": window.addEventListener("message", (event) => { if (event.data === "pause") ... }). Either can come more than once.
`;
