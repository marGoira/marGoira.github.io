import { BRANCHES, TECH, techById } from "../data/tech";
import { MINERALS } from "../data/mines";
import { $, toast } from "../core/util";
import { state } from "../state/gameState";
import { has } from "../state/stats";
import { oreCostText, research, shortfalls } from "../state/research";

function warehouseLine(): string {
  const parts = Object.values(MINERALS).map((m) => `<span><span style="color:${m.color}">■</span> ${m.name} ${state.ore[m.id] ?? 0}</span>`);
  return `<p class="hint warehouse">Warehouse: ${parts.join(" · ")}</p>`;
}

export function renderTechTree(): void {
  const tree = $("tree");
  tree.innerHTML = BRANCHES.map((br) => `<div class="branch"><h3>${br.toUpperCase()}</h3>${br === "Mining" ? warehouseLine() : ""}${TECH.filter((t) => t.branch === br).map((t) => {
    const done = has(t.id), reqOk = t.requires.every(has), short = shortfalls(t);
    const cls = done ? "done" : reqOk ? "avail" : "locked";
    const missing = t.requires.filter((r) => !has(r)).map((r) => techById(r).name).join(", ");
    const ore = oreCostText(t);
    const price = `${t.cost} RP${ore ? ` + ${ore}` : ""}`;
    return `<button class="node ${cls}" data-id="${t.id}" ${done || !reqOk ? 'aria-disabled="true"' : ""}>
      <span class="nm">${t.name}</span><span class="ds">${t.desc}</span><span class="ef">${t.effect}</span>
      ${reqOk ? "" : `<span class="rq">Requires: ${missing}</span>`}
      <span class="ct">${done ? "RESEARCHED" : price}</span>
      ${!done && reqOk && short.length ? `<span class="rq">Still need ${short.join(", ")}</span>` : ""}</button>`;
  }).join("")}</div>`).join("");

  tree.querySelectorAll<HTMLButtonElement>(".node").forEach((n) => (n.onclick = () => {
    const t = techById(n.dataset.id!);
    if (has(t.id)) return;
    if (!t.requires.every(has)) { toast("Research the prerequisite technologies first."); return; }
    const short = shortfalls(t);
    if (short.length) {
      toast(`You still need ${short.join(" and ")}. ${t.ore ? "Ore comes from the mines." : "Go land somewhere!"}`);
      return;
    }
    research(t);
    renderTechTree();
    toast(t.id === "f5" ? "The wormhole has opened! Check the star map." : `Researched: ${t.name}. ${t.effect}.`);
  }));
}
