/**
 * App startup: view switching, the game loop and button wiring.
 * Views: map / tech / yard (menus) and orbit / land / mine (gameplay views).
 */
import "./style.css";
import { $, fmt, fmt1, toast } from "./core/util";
import { bindHold, bindTap, onKey, setKeyboardEnabled, suppressTouchMenus } from "./core/input";
import { commit, freshState, replaceState, state, subscribe } from "./state/gameState";
import { stats } from "./state/stats";
import { initCloudSave } from "./api/cloudSave";
import { MapScene } from "./scenes/mapScene";
import { OrbitScene } from "./scenes/orbitScene";
import { LanderScene } from "./scenes/landerScene";
import { MineScene } from "./scenes/mineScene";
import type { Scene } from "./scenes/scene";
import { renderTechTree } from "./ui/techTree";
import { renderYard } from "./ui/yard";
import { initWhatsNew } from "./ui/whatsNew";

type View = "map" | "tech" | "yard" | "orbit" | "land" | "mine";
const VIEWS: View[] = ["map", "tech", "yard", "orbit", "land", "mine"];
const PLAY_VIEWS: View[] = ["orbit", "land", "mine"];
let view: View = "map";

const map = new MapScene({
  fly: (id) => { orbit.start(id); show("orbit"); },
  autopilot: (id) => { lander.start(id); show("land"); },
  testMine: import.meta.env.VITE_TEST_KIT === "1" ? (id) => { mine.start(id); show("mine"); } : undefined,
});
const orbit = new OrbitScene({
  toMap: () => show("map"),
  toLander: (id) => { lander.start(id); show("land"); },
});
const lander = new LanderScene({
  toMap: () => show("map"),
  toMine: (id) => { mine.start(id); show("mine"); },
});
const mine = new MineScene({ toMap: () => show("map") });

const SCENES: Partial<Record<View, Scene>> = { map, orbit, land: lander, mine };
const active = (): Scene | null => SCENES[view] ?? null;

function refreshHeader(): void {
  $("cr").textContent = fmt(state.credits);
  $("tp").textContent = fmt(state.research);
  $("rng").textContent = fmt1(stats().range);
}

function show(v: View): void {
  view = v;
  for (const id of VIEWS) $("view-" + id).hidden = id !== v;
  if (v !== "mine") $("brief").hidden = true;
  const playing = PLAY_VIEWS.includes(v);
  $("tabs").hidden = playing;
  setKeyboardEnabled(playing);
  document.querySelectorAll<HTMLElement>(".tab").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === v)));
  if (v === "map") map.render();
  if (v === "tech") renderTechTree();
  if (v === "yard") renderYard();
  refreshHeader();
}

/* ---- buttons ---- */
document.querySelectorAll<HTMLElement>(".tab").forEach((b) => (b.onclick = () => show(b.dataset.tab as View)));

bindHold($("cL"), "left"); bindHold($("cR"), "right"); bindHold($("cT"), "thrust");
bindHold($("oL"), "left"); bindHold($("oR"), "right"); bindHold($("oT"), "thrust");
bindHold($("oPro"), "pro"); bindHold($("oRetro"), "retro");
bindTap($("oWarp"), () => orbit.cycleWarp());
bindTap($("oZoomIn"), () => orbit.zoom(1));
bindTap($("oZoomOut"), () => orbit.zoom(-1));
bindHold($("mU"), "up"); bindHold($("mD"), "down"); bindHold($("mL"), "left"); bindHold($("mR"), "right");
bindHold($("mB"), "bomb");
for (const id of ["landc", "orbitc", "mapc", "minec"]) suppressTouchMenus($(id));
$("orbitc").addEventListener("wheel", (e) => { e.preventDefault(); orbit.zoom(e.deltaY < 0 ? 1 : -1); }, { passive: false });

$("abort").onclick = () => show("map");
$("orbitAbort").onclick = () => show("map");
$("mineLift").onclick = () => mine.liftOff();

onKey((code) => {
  if (code === "Escape") show("map");
  if (view === "orbit") {
    if (code === "KeyT") orbit.cycleWarp();
    if (code === "Equal" || code === "NumpadAdd") orbit.zoom(1);
    if (code === "Minus" || code === "NumpadSubtract") orbit.zoom(-1);
  }
});

// iOS: prevent text selection in gameplay views
document.addEventListener("selectionchange", () => {
  if (PLAY_VIEWS.includes(view)) window.getSelection()?.removeAllRanges();
});

const easy = $<HTMLInputElement>("easy");
easy.onchange = () => {
  commit((s) => { s.easy = easy.checked; });
  if (view === "map") map.render();
  toast(state.easy ? "Easy mode on: lighter gravity, bigger pads, more fuel." : "Easy mode off.");
};

let resetArm = 0;
const resetBtn = $("reset");
resetBtn.onclick = () => {
  if (Date.now() - resetArm < 3000) {
    replaceState(freshState(state.playerId));
    easy.checked = false;
    map.selected = "moon";
    show("map");
    resetBtn.textContent = "Start over";
    resetArm = 0;
    toast("A new career has begun.");
    return;
  }
  resetArm = Date.now();
  resetBtn.textContent = "Press again to confirm";
  window.setTimeout(() => { if (Date.now() - resetArm >= 3000) resetBtn.textContent = "Start over"; }, 3100);
};

subscribe(() => refreshHeader());

/* ---- game loop ---- */
let last = performance.now();
function loop(now: number): void {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  const s = active();
  if (s) { s.update(dt); s.draw(); }
  requestAnimationFrame(loop);
}

easy.checked = state.easy;
show("map");
// Start straight in a mine:
// - dev server: open http://localhost:5173/#mine-moon
// - test builds: VITE_START_MINE=moon npm run build
const startMine = import.meta.env.DEV && location.hash.startsWith("#mine-")
  ? location.hash.slice(6)
  : (import.meta.env.VITE_START_MINE as string | undefined);
// Test builds: VITE_TEST_KIT=1 gives a fresh career resources to try the upgrades right away.
if (import.meta.env.VITE_TEST_KIT === "1" && !state.tech.length && !state.credits && !state.research && !Object.keys(state.ore).length) {
  commit((s) => {
    s.credits = 600; s.research = 500; s.visits.moon ??= 1;
    s.ore = { ilmenite: 40, helium3: 16, hematite: 12, waterice: 12 };
  });
  window.setTimeout(() => toast("Test build: you start with 600 CR, 500 RP and ore for research. Every planet has a Test: open mine button."), 400);
}
const startedInMine = !!startMine && MineScene.available(startMine);
if (startedInMine) {
  mine.start(startMine!);
  show("mine");
}
const returning = Object.keys(state.visits).length > 0 || state.tech.length > 0 || state.credits > 0;
initWhatsNew(returning, !startedInMine);
requestAnimationFrame(loop);
void initCloudSave((msg) => ($("syncStatus").textContent = msg)).then(() => { easy.checked = state.easy; if (view === "map") map.render(); });
