import { advance, expectedCylinder, newGame, press, rpm, START_DPS, TOP_DPS } from "./rules.js";
import { createStage } from "./stage.js";

const $ = (id) => document.getElementById(id);
const pads = [...document.querySelectorAll("#pads button")];
const FIRES_AT = [0, 540, 180, 360];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const store = { // the game also works where the browser blocks storage
  get: (key) => { try { return localStorage.getItem(key); } catch { return null; } },
  set: (key, value) => { try { localStorage.setItem(key, value); } catch { /* not kept */ } },
};

let stage = null;
try { stage = createStage($("stage"), calm); } catch (error) { console.warn("No 3D here, the buttons still work:", error.message); }

let mode = "menu"; // menu, play or pause
let game = newGame();
let idle = 0; // crank angle while the engine runs by itself
let best = Number(store.get("firing-order-best")) || 0;
const burn = [0, 0, 0, 0];
const flash = [0, 0, 0, 0];

// Sound
let sound = store.get("firing-order-sound") !== "off";
let audio;
let noise;
function thump(from, to, length, hiss) {
  if (!sound || !audio) return;
  const t = audio.currentTime;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.32, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  gain.connect(audio.destination);
  const tone = audio.createOscillator();
  tone.type = "triangle";
  tone.frequency.setValueAtTime(from, t);
  tone.frequency.exponentialRampToValueAtTime(to, t + length);
  tone.connect(gain);
  tone.start(t);
  tone.stop(t + length);
  const air = audio.createBufferSource();
  air.buffer = noise;
  const filter = audio.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = hiss;
  air.connect(filter).connect(gain);
  air.start(t);
  air.stop(t + length);
}
function openAudio() {
  if (audio || !window.AudioContext) return;
  audio = new AudioContext();
  noise = audio.createBuffer(1, audio.sampleRate / 2, audio.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}
function showSound() {
  $("sound").textContent = sound ? "Sound on" : "Sound off";
  $("sound").setAttribute("aria-pressed", sound);
}

const number = (value) => value.toLocaleString("en-US");
function showLives() {
  [...$("lives").children].forEach((dot, i) => dot.classList.toggle("gone", i >= game.lives));
  $("lives").setAttribute("aria-label", `${game.lives} misfires left`);
}
function card(title, text, button) {
  $("title").textContent = title;
  $("text").innerHTML = text;
  $("start").textContent = button;
  $("best").textContent = best ? `Your best: ${number(best)} rpm` : "";
  $("card").hidden = false;
}

function start() {
  openAudio();
  audio?.resume();
  if (mode !== "pause") {
    game = newGame();
    showLives();
    $("say").textContent = "Get ready for cylinder 1";
  }
  mode = "play";
  $("card").hidden = true;
  $("start").blur();
}

function end() {
  const top = rpm(game.peak);
  const record = best > 0 && top > best;
  if (top > best) { best = top; store.set("firing-order-best", best); }
  idle = game.degrees;
  mode = "menu";
  $("say").textContent = "";
  const fires = `You fired ${game.fires} ${game.fires === 1 ? "cylinder" : "cylinders"}`;
  if (game.won) card("Redline!", `${fires} and reached ${number(top)} rpm. The engine can't go any faster.`, "Play again");
  else card(record ? "New record" : "Engine stalled", `${fires} and reached <b>${number(top)} rpm</b>. The redline is at ${number(rpm(TOP_DPS))}.`, "Start it again");
  setTimeout(() => { if (mode === "menu") $("start").focus({ preventScroll: true }); }, 700); // not at once: the player may still be tapping keys
}

function react(event) {
  if (!event) return;
  if (event.type === "fire") {
    burn[event.cylinder] = 1;
    flash[event.cylinder] = 0.16;
    pads[event.cylinder].classList.add("hit");
    $("say").textContent = event.perfect ? "Perfect" : "";
    thump(event.perfect ? 130 : 105, 42, 0.17, 900);
  } else {
    const name = event.expected + 1;
    $("say").textContent = { late: `Misfire: too late on ${name}`, early: `Misfire: too early on ${name}`, wrong: `Misfire: ${name} was next` }[event.reason];
    flash[event.expected] = 0.45;
    pads[event.expected].classList.add("bad");
    stage?.jolt();
    thump(330, 70, 0.3, 4000);
    showLives();
  }
  if (game.over) end();
}

function fire(cylinder) {
  if (mode !== "play") return;
  react(advance(game, Math.min((performance.now() - last) / 1000, 0.05))); // the exact moment, not the last picture
  last = performance.now();
  if (mode === "play") react(press(game, cylinder));
}

pads.forEach((pad, i) => {
  pad.addEventListener("pointerdown", (event) => { event.preventDefault(); fire(i); });
  pad.addEventListener("click", (event) => { if (event.detail === 0) fire(i); }); // keyboard and screen readers
});
addEventListener("keydown", (event) => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  if (/^[1-4]$/.test(event.key)) fire(Number(event.key) - 1);
});
$("start").addEventListener("click", start);
$("sound").addEventListener("click", () => {
  sound = !sound;
  store.set("firing-order-sound", sound ? "on" : "off");
  showSound();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden || mode !== "play" || auto) return;
  mode = "pause";
  card("Paused", "The engine waits for you.", "Continue");
});

const auto = new URLSearchParams(location.search).has("auto"); // plays by itself, for the picture on my profile
let last = performance.now();
function frame(now) {
  const dt = Math.min(Math.max(now - last, 0) / 1000, 0.05);
  last = Math.max(now, last);
  if (mode === "play") {
    react(advance(game, dt));
    if (auto && mode === "play" && game.degrees >= game.next * 180) react(press(game, expectedCylinder(game)));
  } else if (mode === "menu" && !calm) {
    const before = Math.floor(idle / 180);
    idle += START_DPS * dt;
    const after = Math.floor(idle / 180);
    if (after > before) burn[[0, 2, 3, 1][((after % 4) + 4) % 4]] = 1;
  }
  const angle = mode === "menu" ? idle : game.degrees;
  const speed = mode === "menu" ? START_DPS : game.dps;
  pads.forEach((pad, i) => {
    burn[i] = Math.max(0, burn[i] - dt * Math.max(speed / 120, 1.5));
    if (flash[i] > 0 && (flash[i] -= dt) <= 0) pad.classList.remove("hit", "bad");
    const cycle = (((angle - FIRES_AT[i]) % 720) + 720) % 720;
    pad.style.setProperty("--charge", cycle > 540 && mode !== "menu" ? ((cycle - 540) / 180).toFixed(3) : 0);
    pad.classList.toggle("now", mode === "play" && expectedCylinder(game) === i);
  });
  $("rpm").textContent = number(rpm(speed));
  $("needle").style.transform = `scaleX(${(speed / TOP_DPS).toFixed(3)})`;
  stage?.draw(angle, burn, mode !== "play" || auto, dt);
  requestAnimationFrame(frame);
}
showSound();
$("best").textContent = best ? `Your best: ${number(best)} rpm` : "";
if (auto) start();
requestAnimationFrame(frame);
