// Tries what activities are made with, one thing at a time, and shows what works on this device.
const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/** Each gives a few words about what it found, or throws. */
const CHECKS = {
  "Files in the folder": async () => {
    const { works } = await (await fetch("data.json")).json();
    if (works !== true) throw new Error("The file has other content");
    return "Reads data.json";
  },
  "3D graphics (WebGL2)": () => {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (gl === null) throw new Error("Not on this device");
    return `Pictures up to ${gl.getParameter(gl.MAX_TEXTURE_SIZE)} pixels wide`;
  },
  "New 3D graphics (WebGPU)": async () => {
    const adapter = await navigator.gpu?.requestAdapter();
    if (!adapter) throw new Error("Not on this device");
    await adapter.requestDevice();
    return "Ready";
  },
  "Compiled code (WebAssembly)": async () => {
    const { instance } = await WebAssembly.instantiateStreaming(fetch("add.wasm"));
    return `2 + 3 = ${instance.exports.add(2, 3)}`;
  },
  "Sound (WebAudio)": async () => {
    const audio = new OfflineAudioContext(1, 4410, 44100);
    const source = audio.createOscillator();
    source.connect(audio.destination);
    source.start();
    const samples = (await audio.startRendering()).getChannelData(0);
    if (!samples.some((sample) => sample !== 0)) throw new Error("Silent");
    return "Makes a tone";
  },
  "Background work (Web Worker)": async () => {
    const address = URL.createObjectURL(new Blob(["postMessage(6 * 7)"], { type: "text/javascript" }));
    const answer = await new Promise((resolve, reject) => {
      const worker = new Worker(address);
      worker.onmessage = ({ data }) => resolve(data);
      worker.onerror = () => reject(new Error("Didn’t start"));
    });
    return `6 × 7 = ${answer}`;
  },
  "Full screen": () => {
    if (!document.fullscreenEnabled) throw new Error("Not on this device");
    return "Allowed";
  },
  "Touch": () => (navigator.maxTouchPoints > 0 ? `${navigator.maxTouchPoints} fingers at once` : "Mouse only, which is fine"),
};

document.getElementById("device").textContent = navigator.userAgent;
const results = document.getElementById("results");
for (const [name, check] of Object.entries(CHECKS)) {
  const row = document.createElement("li");
  const [title, answer, more] = ["", "answer", "more"].map((className) => {
    const part = document.createElement("span");
    part.className = className;
    row.append(part);
    return part;
  });
  title.textContent = name;
  answer.textContent = "Checking…";
  results.append(row);
  const tooSlow = wait(5000).then(() => { throw new Error("No answer"); });
  Promise.race([Promise.resolve().then(check), tooSlow]).then(
    (found) => { row.dataset.works = "true"; answer.textContent = "Works"; more.textContent = found; },
    (error) => { row.dataset.works = "false"; answer.textContent = "Doesn’t work"; more.textContent = error.message; },
  );
}
