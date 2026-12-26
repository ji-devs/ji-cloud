// A step sequencer with WebAudio: notes are made here, and the drums come from sound files in this folder.
const STEPS = 8;
const TRACKS = [
  { name: "Do", color: "#ff7a8a", pitch: 1046.5, beat: [0, 4] },
  { name: "La", color: "#ffa65c", pitch: 880, beat: [3] },
  { name: "Sol", color: "#ffd75e", pitch: 783.99, beat: [2, 6] },
  { name: "Mi", color: "#73d08f", pitch: 659.25, beat: [1] },
  { name: "Do", color: "#5cc4e6", pitch: 523.25, beat: [0, 5] },
  { name: "Shaker", color: "#a48cf0", file: "sounds/shaker.wav", beat: [1, 3, 5, 7] },
  { name: "Drum", color: "#6ea3ff", file: "sounds/drum.wav", beat: [0, 4, 6] },
];
/** Seconds that notes are planned ahead, so that a busy page doesn't make them late. */
const AHEAD = 0.12;

const [grid, playButton, speed] = ["grid", "play", "speed"].map((id) => document.getElementById(id));

const cells = TRACKS.map(({ name, color, beat }) => {
  const label = document.createElement("span");
  label.className = "label";
  label.textContent = name;
  grid.append(label);
  return Array.from({ length: STEPS }, (_, step) => {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "cell";
    cell.style.setProperty("--color", color);
    cell.setAttribute("aria-label", `${name}, ${step + 1}`);
    cell.setAttribute("aria-pressed", String(beat.includes(step)));
    grid.append(cell);
    return cell;
  });
});
const isOn = (cell) => cell.getAttribute("aria-pressed") === "true";

let audio;
let output;
let isPlaying = false;
let nextStep = 0;
let nextTime = 0;

/** Browsers allow sound only after a click, so nothing is made before the first one. */
async function wake() {
  if (audio === undefined) {
    audio = new AudioContext();
    output = audio.createDynamicsCompressor();
    output.connect(audio.destination);
    for (const track of TRACKS.filter(({ file }) => file !== undefined)) {
      fetch(track.file)
        .then((response) => response.arrayBuffer())
        .then((data) => audio.decodeAudioData(data))
        .then((sound) => { track.sound = sound; });
    }
  }
  await audio.resume();
}

function playNote({ pitch, sound }, time) {
  const volume = audio.createGain();
  volume.connect(output);
  if (sound !== undefined) {
    const source = audio.createBufferSource();
    source.buffer = sound;
    source.connect(volume);
    source.start(time);
  } else if (pitch !== undefined) {
    volume.gain.setValueAtTime(0, time);
    volume.gain.linearRampToValueAtTime(0.35, time + 0.005);
    volume.gain.exponentialRampToValueAtTime(0.001, time + 0.6);
    for (const [times, type] of [[1, "triangle"], [2, "sine"]]) {
      const source = audio.createOscillator();
      source.type = type;
      source.frequency.value = pitch * times;
      source.connect(volume);
      source.start(time);
      source.stop(time + 0.65);
    }
  }
}

function light(step) {
  for (const row of cells) row.forEach((cell, i) => cell.classList.toggle("now", i === step));
}

function plan() {
  if (!isPlaying) return;
  while (nextTime < audio.currentTime + AHEAD) {
    const step = nextStep;
    TRACKS.forEach((track, row) => {
      if (isOn(cells[row][step])) playNote(track, nextTime);
    });
    setTimeout(() => { if (isPlaying) light(step); }, Math.max(0, (nextTime - audio.currentTime) * 1000));
    nextStep = (nextStep + 1) % STEPS;
    nextTime += 30 / Number(speed.value);
  }
  setTimeout(plan, 30);
}

playButton.addEventListener("click", async () => {
  if (isPlaying) {
    isPlaying = false;
    light(-1);
  } else {
    await wake();
    isPlaying = true;
    nextStep = 0;
    nextTime = audio.currentTime + 0.05;
    plan();
  }
  playButton.textContent = isPlaying ? "Stop" : "Play";
});

cells.forEach((row, track) => {
  for (const cell of row) {
    cell.addEventListener("click", async () => {
      cell.setAttribute("aria-pressed", String(!isOn(cell)));
      await wake();
      if (isOn(cell) && !isPlaying) playNote(TRACKS[track], audio.currentTime);
    });
  }
});

document.getElementById("clear").addEventListener("click", () => {
  for (const cell of cells.flat()) cell.setAttribute("aria-pressed", "false");
});
