/** Can a technology be researched now, and what is still missing? */
import { MINERALS } from "../data/mines";
import type { Tech } from "../data/tech";
import { commit, state } from "./gameState";
import { has } from "./stats";

export const oreCostText = (t: Tech) =>
  Object.entries(t.ore ?? {}).map(([id, n]) => `${n} ${MINERALS[id]?.name ?? id}`).join(" + ");

/** Human-readable shortfalls, empty when affordable. */
export function shortfalls(t: Tech): string[] {
  const out: string[] = [];
  if (state.research < t.cost) out.push(`${t.cost - state.research} RP`);
  for (const [id, n] of Object.entries(t.ore ?? {})) {
    const have = state.ore[id] ?? 0;
    if (have < n) out.push(`${n - have} ${MINERALS[id]?.name ?? id}`);
  }
  return out;
}

export const canResearch = (t: Tech) => !has(t.id) && t.requires.every(has) && shortfalls(t).length === 0;

export function research(t: Tech): void {
  commit((s) => {
    s.research -= t.cost;
    for (const [id, n] of Object.entries(t.ore ?? {})) s.ore[id] = (s.ore[id] ?? 0) - n;
    s.tech.push(t.id);
  });
}
