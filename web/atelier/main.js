import { AtelierWorld, W, H } from "./world.js";
const canvas = document.querySelector("canvas"),
  status = document.querySelector("#status");
const buttons = [...document.querySelectorAll("button")];
const keys = new Set();
let jumpQueued = false;
let world,
  time = 0,
  prev = performance.now(),
  paused = matchMedia("(prefers-reduced-motion: reduce)").matches,
  recording = false,
  sound = false,
  ctx,
  buffer,
  gain,
  source;
const query = new URLSearchParams(location.search),
  fixed = query.has("t") ? Number(query.get("t")) : null;
function message(s) {
  status.textContent = s;
  clearTimeout(message.timer);
  message.timer = setTimeout(() => (status.textContent = ""), 3500);
}
try {
  const entries = await Promise.all(
    ["runner"].map(async (name) => {
      const im = new Image();
      im.src = new URL(
        `assets/${name === "runner" ? "runner-gentle" : name}.png`,
        import.meta.url,
      ).href;
      await im.decode();
      return [name, im];
    }),
  );
  world = new AtelierWorld(canvas, Object.fromEntries(entries));
  world.showCharacter = !query.has("landscape");
  document
    .querySelector("#character")
    .setAttribute("aria-pressed", String(world.showCharacter));
  document
    .querySelector("#character")
    .setAttribute(
      "aria-label",
      world.showCharacter ? "Hide character" : "Show character",
    );
  buttons.forEach((b) => (b.disabled = false));
} catch (e) {
  status.textContent = "The scene could not load. Please reload.";
  throw e;
}
function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;
  if (!recording) {
    if (!paused) {
      time += dt;
      world.step(
        dt,
        {
          x:
            Number(keys.has("ArrowRight") || keys.has("KeyD")) -
            Number(keys.has("ArrowLeft") || keys.has("KeyA")),
          z:
            Number(keys.has("ArrowDown") || keys.has("KeyS")) -
            Number(keys.has("ArrowUp") || keys.has("KeyW")),
        },
        jumpQueued,
      );
      jumpQueued = false;
    }
    world.render(fixed ?? time);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
function stopAudio() {
  if (source) {
    source.stop();
    source = null;
  }
}
async function prepareAudio() {
  if (!ctx) {
    ctx = new AudioContext();
    gain = ctx.createGain();
    gain.gain.value = 0.7;
    gain.connect(ctx.destination);
    buffer = await ctx.decodeAudioData(
      await (
        await fetch(new URL("../assets/paper-worlds.mp3", import.meta.url))
      ).arrayBuffer(),
    );
  }
  await ctx.resume();
}
function playAudio(start = 0, loop = true) {
  stopAudio();
  source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = loop;
  source.loopEnd = 15;
  source.connect(gain);
  source.start(0, start % 15);
}
function syncControls() {
  const play = document.querySelector("#play"),
    pause = document.querySelector("#pause");
  play.setAttribute("aria-pressed", String(world.manual));
  play.setAttribute("aria-label", world.manual ? "Watch demo" : "Take control");
  play.title = world.manual ? "Watch demo" : "Take control";
  pause.setAttribute(
    "aria-label",
    paused ? "Play animation" : "Pause animation",
  );
  pause.title = paused ? "Play" : "Pause";
  document
    .querySelector("#overview")
    .setAttribute("aria-pressed", String(world.overview));
}
function takeControl() {
  if (recording) return;
  world.takeControl(fixed ?? time);
  if (paused && sound) playAudio(time);
  paused = false;
  syncControls();
}
function clearInput() {
  keys.clear();
  jumpQueued = false;
}
document.querySelector("#play").onclick = () => {
  if (world.manual) {
    time = 0;
    world.reset();
    paused = false;
    if (sound) playAudio();
  } else takeControl();
  syncControls();
};
document.querySelector("#overview").onclick = () => {
  world.overview = !world.overview;
  syncControls();
};
document.querySelector("#interact").onclick = () => {
  world.interactNearest(fixed ?? time);
};
window.addEventListener("keydown", (e) => {
  if (recording || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  if (
    [
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "KeyW",
      "KeyA",
      "KeyS",
      "KeyD",
      "Space",
    ].includes(e.code)
  ) {
    e.preventDefault();
    takeControl();
    keys.add(e.code);
    if (e.code === "Space" && !e.repeat) jumpQueued = true;
  }
  if (e.code === "KeyE") {
    e.preventDefault();
    world.interactNearest(fixed ?? time);
  }
  if (e.code === "KeyV" && !e.repeat) {
    world.overview = !world.overview;
    syncControls();
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", clearInput);
for (const button of document.querySelectorAll("[data-key]")) {
  const release = () => keys.delete(button.dataset.key);
  button.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    takeControl();
    button.setPointerCapture(e.pointerId);
    keys.add(button.dataset.key);
    if (button.dataset.key === "Space") jumpQueued = true;
  });
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}
canvas.addEventListener("pointermove", (e) => {
  const r = canvas.getBoundingClientRect();
  canvas.style.cursor = world.hit(
    ((e.clientX - r.left) / r.width) * W,
    ((e.clientY - r.top) / r.height) * H,
  )
    ? "pointer"
    : "default";
});
syncControls();
document.querySelector("#pause").onclick = (e) => {
  paused = !paused;
  clearInput();
  e.currentTarget.setAttribute(
    "aria-label",
    paused ? "Play animation" : "Pause animation",
  );
  e.currentTarget.setAttribute("title", paused ? "Play" : "Pause");
  if (paused) stopAudio();
  else if (sound) playAudio(time);
};
document.querySelector("#character").onclick = (e) => {
  world.showCharacter = !world.showCharacter;
  e.currentTarget.setAttribute("aria-pressed", String(world.showCharacter));
  e.currentTarget.setAttribute(
    "aria-label",
    world.showCharacter ? "Hide character" : "Show character",
  );
};
document.querySelector("#sound").onclick = async (e) => {
  const button = e.currentTarget;
  try {
    await prepareAudio();
    sound = !sound;
    button.setAttribute("aria-pressed", String(sound));
    button.setAttribute("aria-label", sound ? "Mute music" : "Enable music");
    if (sound && !paused) playAudio(time);
    else stopAudio();
  } catch {
    message("Music could not load. Try again.");
  }
};
document.querySelector("#replay").onclick = () => {
  time = 0;
  paused = false;
  world.reset();
  clearInput();
  syncControls();
  document
    .querySelector("#pause")
    .setAttribute("aria-label", "Pause animation");
  document.querySelector("#pause").setAttribute("title", "Pause");
  if (sound) playAudio();
};
canvas.addEventListener("pointerdown", (e) => {
  if (recording) return;
  const r = canvas.getBoundingClientRect();
  world.scatter(
    ((e.clientX - r.left) / r.width) * W,
    ((e.clientY - r.top) / r.height) * H,
    fixed ?? time,
  );
});
async function exactExport() {
  let r = await fetch("/api/render/start", { method: "POST" });
  if (!r.ok) throw new Error("Local exporter is unavailable");
  for (let i = 0; i < 450; i++) {
    world.render(i / 30);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.97),
    );
    r = await fetch(`/api/render/frame?n=${i}`, { method: "POST", body: blob });
    if (!r.ok) throw new Error("Frame export failed");
    status.textContent = `Exporting ${Math.round((i + 1) / 4.5)}%`;
  }
  r = await fetch("/api/render/finish", { method: "POST" });
  if (!r.ok) throw new Error("Encoder failed");
  message("Film saved");
}
async function browserExport() {
  await prepareAudio();
  const dest = ctx.createMediaStreamDestination();
  gain.connect(dest);
  const stream = canvas.captureStream(30);
  dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
  const mime = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/webm;codecs=vp9,opus",
    "video/webm",
  ].find((t) => MediaRecorder.isTypeSupported(t));
  if (!mime) throw new Error("Recording is unavailable in this browser");
  const chunks = [],
    recorder = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: 16000000,
    });
  const finished = new Promise((resolve) => (recorder.onstop = resolve));
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  world.render(0);
  recorder.start();
  playAudio(0, false);
  const start = performance.now();
  await new Promise((resolve) => {
    function tick(now) {
      const t = (now - start) / 1000;
      world.render(Math.min(t, 14.999));
      if (t < 15) requestAnimationFrame(tick);
      else resolve();
    }
    requestAnimationFrame(tick);
  });
  recorder.stop();
  await finished;
  stopAudio();
  gain.disconnect(dest);
  stream.getTracks().forEach((t) => t.stop());
  const url = URL.createObjectURL(new Blob(chunks, { type: mime })),
    a = document.createElement("a");
  a.href = url;
  a.download = `paper-garden.${mime.includes("mp4") ? "mp4" : "webm"}`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  message("Film downloaded");
}
document.querySelector("#record").onclick = async () => {
  if (recording) return;
  recording = true;
  world.reset();
  world.overview = false;
  clearInput();
  syncControls();
  buttons.forEach((b) => (b.disabled = true));
  stopAudio();
  try {
    if (
      query.has("export") &&
      ["localhost", "127.0.0.1"].includes(location.hostname)
    )
      await exactExport();
    else {
      status.textContent = "Recording 15 seconds…";
      await browserExport();
    }
  } catch (e) {
    message(e.message);
  } finally {
    recording = false;
    time = 0;
    world.reset();
    syncControls();
    buttons.forEach((b) => (b.disabled = false));
    if (sound && !paused) playAudio();
  }
};
let wasPaused = paused;
document.addEventListener("visibilitychange", () => {
  if (recording) return;
  if (document.hidden) {
    clearInput();
    wasPaused = paused;
    paused = true;
    stopAudio();
  } else {
    paused = wasPaused;
    if (sound && !paused) playAudio(time);
  }
});
