import { PaperWorld } from "./scene.js";
import { DURATION, clamp } from "./timeline.js";
const canvas = document.querySelector("canvas"),
  status = document.querySelector("#status");
const atlas = new Image();
atlas.src = "./assets/vlada-pig.png";
await atlas.decode();
const world = new PaperWorld(canvas, atlas);
let recording = false,
  playing = false,
  offset = 0,
  jumpStart = -100,
  sound = false,
  context,
  buffer,
  source,
  gain;
const keys = new Set();
let last = performance.now(),
  clock = 0,
  paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
const params = new URLSearchParams(location.search);
const still = params.has("t") ? Number(params.get("t")) : null;
function toast(message) {
  status.textContent = message;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (status.textContent = ""), 3500);
}
async function audio() {
  if (!context) {
    context = new AudioContext();
    gain = context.createGain();
    gain.connect(context.destination);
    buffer = await context.decodeAudioData(
      await (await fetch("./assets/paper-worlds.mp3")).arrayBuffer(),
    );
  }
  await context.resume();
  return context;
}
function stopAudio() {
  if (source) {
    source.stop();
    source = null;
  }
}
function startAudio(at = 0, loop = true) {
  stopAudio();
  source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = loop;
  source.connect(gain);
  source.start(0, at % DURATION);
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!recording) {
    if (!paused) clock += dt;
    if (playing) {
      offset +=
        (keys.has("ArrowRight") ? 1 : keys.has("ArrowLeft") ? -1 : 0) *
        dt *
        230;
      world.jump =
        Math.max(0, Math.sin(clamp((now - jumpStart) / 850) * Math.PI)) * 130;
    } else world.jump = 0;
    world.render(still ?? clock, {
      travelOffset: offset,
      collectibles: playing,
    });
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
document.querySelector("#replay").onclick = () => {
  clock = 0;
  offset = 0;
  paused = false;
  world.collected.clear();
  if (sound) startAudio();
};
document.querySelector("#sound").onclick = async (e) => {
  const button = e.currentTarget;
  try {
    await audio();
    sound = !sound;
    button.setAttribute("aria-pressed", String(sound));
    button.setAttribute("aria-label", sound ? "Mute music" : "Enable music");
    if (sound) startAudio(clock);
    else stopAudio();
  } catch (err) {
    toast("Audio could not load. Try again.");
    console.error(err);
  }
};
document.querySelector("#play").onclick = (e) => {
  playing = !playing;
  paused = false;
  e.currentTarget.setAttribute("aria-pressed", String(playing));
  toast(playing ? "← → travel · space / tap to jump" : "Film mode");
  offset = 0;
  world.collected.clear();
};
world.onCollect = () => {
  if (!sound || !context) return;
  const o = context.createOscillator(),
    v = context.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(880, context.currentTime);
  o.frequency.exponentialRampToValueAtTime(1760, context.currentTime + 0.12);
  v.gain.setValueAtTime(0.08, context.currentTime);
  v.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.35);
  o.connect(v);
  v.connect(context.destination);
  o.start();
  o.stop(context.currentTime + 0.36);
};
window.addEventListener("keydown", (e) => {
  if (["ArrowLeft", "ArrowRight", " "].includes(e.key)) {
    e.preventDefault();
    keys.add(e.key);
    if (e.key === " " && playing) jumpStart = performance.now();
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.key));
window.addEventListener("blur", () => keys.clear());
canvas.addEventListener("pointerdown", (e) => {
  if (playing) jumpStart = performance.now();
  else {
    document.body.classList.add("controls");
    setTimeout(() => document.body.classList.remove("controls"), 3500);
  }
});
document.querySelector("#upload").onclick = () =>
  document.querySelector("#character").click();
document.querySelector("#character").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 20e6) {
    toast("Choose a PNG or WebP under 20 MB.");
    return;
  }
  const url = URL.createObjectURL(file),
    im = new Image();
  try {
    im.src = url;
    await im.decode();
    world.setCharacter(im);
    toast("Your paper character is in.");
  } catch {
    toast("This image could not be opened.");
  } finally {
    URL.revokeObjectURL(url);
  }
};
async function localExport() {
  const response = await fetch("/api/render/start", { method: "POST" });
  if (!response.ok) throw new Error("Local export service is unavailable");
  for (let n = 0; n < 450; n++) {
    world.jump = 0;
    world.render(n / 30);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.97),
    );
    const r = await fetch(`/api/render/frame?n=${n}`, {
      method: "POST",
      body: blob,
    });
    if (!r.ok) throw new Error("Frame export failed");
    status.textContent = `Exporting ${Math.round(((n + 1) / 450) * 100)}%`;
  }
  const finished = await fetch("/api/render/finish", { method: "POST" });
  const result = await finished.json();
  if (!finished.ok || !result.ok)
    throw new Error("Encoder failed; check the local render log");
  toast("Film saved");
  return result;
}
async function streamExport() {
  await audio();
  const dest = context.createMediaStreamDestination();
  gain.connect(dest);
  const stream = canvas.captureStream(30);
  dest.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
  const types = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/webm;codecs=vp9,opus",
    "video/webm",
  ];
  const mime = types.find((x) => MediaRecorder.isTypeSupported(x));
  if (!mime) throw new Error("Recording is unavailable in this browser");
  const recorder = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: 16000000,
    }),
    chunks = [];
  const done = new Promise((resolve) => (recorder.onstop = resolve));
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  world.render(0);
  recorder.start();
  startAudio(0, false);
  const began = performance.now();
  await new Promise((resolve) => {
    function tick(now) {
      let t = (now - began) / 1000;
      world.render(Math.min(14.999, t));
      if (t < DURATION) requestAnimationFrame(tick);
      else resolve();
    }
    requestAnimationFrame(tick);
  });
  recorder.stop();
  await done;
  stopAudio();
  gain.disconnect(dest);
  stream.getTracks().forEach((t) => t.stop());
  const blob = new Blob(chunks, { type: mime }),
    url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = `paper-me-three-worlds.${mime.includes("mp4") ? "mp4" : "webm"}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  toast("Film downloaded");
}
document.querySelector("#record").onclick = async () => {
  if (recording) return;
  recording = true;
  playing = false;
  world.sparkles = [];
  document.querySelector("#play").setAttribute("aria-pressed", "false");
  stopAudio();
  document.querySelector("#record").disabled = true;
  try {
    if (
      params.has("export") &&
      ["localhost", "127.0.0.1"].includes(location.hostname)
    )
      await localExport();
    else {
      status.textContent = "Recording 15 seconds…";
      await streamExport();
    }
  } catch (err) {
    toast(err.message);
    console.error(err);
  } finally {
    recording = false;
    clock = 0;
    document.querySelector("#record").disabled = false;
    if (sound) startAudio();
  }
};
window.addEventListener("visibilitychange", () => {
  if (document.hidden && !recording) {
    paused = true;
    stopAudio();
  } else if (!document.hidden) {
    paused = false;
    if (sound && context) startAudio(clock);
  }
});
// A small documented API for remixers; no hidden recording or external services.
window.paperWorld = {
  world,
  seek: (t) => {
    clock = t;
    paused = true;
    world.render(t);
  },
  play: () => {
    paused = false;
  },
  get time() {
    return clock;
  },
};
