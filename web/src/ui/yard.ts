import { HULLS } from "../data/ships";
import { GEAR } from "../data/gear";
import { MINERALS } from "../data/mines";
import { gearLevel } from "../state/mining";
import { $, canvas2d, fmt, fmt1, rng, toast } from "../core/util";
import { commit, state } from "../state/gameState";
import { engineName, flameColor, G_SCALE, stats } from "../state/stats";
import { drawShip } from "../render/ship";

let ctx: CanvasRenderingContext2D | null = null;

export function renderYard(): void {
  ctx ??= canvas2d("shipc");
  const st = stats();
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, 24, 24);
  for (let i = 0; i < 12; i++) { const R = rng(i + 3); ctx.fillStyle = "#2a3050"; ctx.fillRect((R() * 24) | 0, (R() * 24) | 0, 1, 1); }
  drawShip(ctx, 12, 10, 0, state.hull, true);

  $("yardName").textContent = `${HULLS[state.hull].name} · class ${["I", "II", "III", "IV"][state.hull]}`;
  $("yardStats").innerHTML = `
    <dt>Thrust</dt><dd>${fmt1(st.thrust / G_SCALE)} m/s²</dd>
    <dt>Tank</dt><dd>${fmt(st.tank)} units</dd>
    <dt>Consumption</dt><dd>${fmt1(st.burn)} units/s</dd>
    <dt>Range</dt><dd>${fmt1(st.range)}</dd>
    <dt>Control</dt><dd>${[st.assist ? "gyro stabilizer" : "manual control", st.predictor ? "long trajectory prediction" : "", st.oberth ? "Oberth burns" : ""].filter(Boolean).join(", ")}</dd>
    <dt>Engine flame</dt><dd><span style="color:${flameColor()}">■</span> ${engineName()}</dd>`;

  $("hulls").innerHTML = HULLS.map((h, i) => {
    const own = i <= state.hull, next = i === state.hull + 1;
    const right = i === state.hull ? `<span class="label amber">In use</span>`
      : own ? `<span class="label">Owned</span>`
      : `<button class="btn" data-h="${i}" ${next && state.credits >= h.cost ? "" : "disabled"}>${fmt(h.cost)} CR</button>`;
    return `<div class="hull ${i === state.hull ? "cur" : ""} ${own && i !== state.hull ? "own" : ""}">
      <span>${h.name}<br><span class="hint">Thrust +${fmt1((i * 6) / G_SCALE)} m/s², tank +${i * 25}</span></span>${right}</div>`;
  }).join("");
  $("hulls").querySelectorAll<HTMLButtonElement>("[data-h]").forEach((b) => (b.onclick = () => {
    const i = Number(b.dataset.h);
    if (state.credits < HULLS[i].cost) return;
    commit((s) => { s.credits -= HULLS[i].cost; s.hull = i; });
    renderYard();
    toast(`New hull: ${HULLS[i].name}!`);
  }));

  renderGear();
  renderWarehouse();
}

function renderGear(): void {
  $("gear").innerHTML = GEAR.map((g) => {
    const lvl = gearLevel(g.id), max = g.levels.length - 1;
    const next = lvl < max ? g.prices[lvl + 1] : 0;
    const right = lvl >= max ? `<span class="label amber">Maxed</span>`
      : `<button class="btn" data-g="${g.id}" ${state.credits >= next ? "" : "disabled"}>${fmt(next)} CR</button>`;
    return `<div class="hull"><span>${g.name}: <b>${g.levels[lvl]}</b><br><span class="hint">${lvl < max ? `Next: ${g.levels[lvl + 1]}` : "Best available"}</span></span>${right}</div>`;
  }).join("");
  $("gear").querySelectorAll<HTMLButtonElement>("[data-g]").forEach((b) => (b.onclick = () => {
    const g = GEAR.find((x) => x.id === b.dataset.g)!;
    const lvl = gearLevel(g.id), price = g.prices[lvl + 1];
    if (price === undefined || state.credits < price) return;
    commit((s) => { s.credits -= price; s.gear[g.id] = lvl + 1; });
    renderYard();
    toast(`${g.name} upgraded: ${g.levels[lvl + 1]}.`);
  }));
}

function renderWarehouse(): void {
  const rows = Object.values(MINERALS).map((m) => {
    const n = state.ore[m.id] ?? 0;
    return `<div class="hull"><span><span style="color:${m.color}">■</span> ${m.name}: <b>${n}</b><br><span class="hint">${m.credits} CR each${m.research ? `, also used in research` : ""}</span></span>
      <span class="btnrow"><button class="btn ghost" data-sell="${m.id}" data-n="1" ${n ? "" : "disabled"}>Sell 1</button><button class="btn" data-sell="${m.id}" data-n="${n}" ${n ? "" : "disabled"}>Sell all</button></span></div>`;
  }).join("");
  $("warehouse").innerHTML = rows + `<p class="hint">Mining research in the tech tree costs ore. Sell only what you don't need.</p>`;
  $("warehouse").querySelectorAll<HTMLButtonElement>("[data-sell]").forEach((b) => (b.onclick = () => {
    const m = MINERALS[b.dataset.sell!];
    const n = Math.min(Number(b.dataset.n), state.ore[m.id] ?? 0);
    if (n <= 0) return;
    commit((s) => { s.ore[m.id] = (s.ore[m.id] ?? 0) - n; s.credits += n * m.credits; });
    renderYard();
    toast(`Sold ${n} ${m.name} for ${fmt(n * m.credits)} CR.`);
  }));
}
