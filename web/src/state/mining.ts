/** What the miner carries, from Mining research and shipyard gear. Used by the mine scene. */
import { BOMBS, type BombType } from "../data/bombs";
import { state } from "./gameState";
import { has } from "./stats";

export interface MiningStats {
  /** 1 = basic drill, 2 = diamond drill (cuts basalt) */
  drillTier: number;
  bomb: BombType;
  /** Blast travels along open tunnels */
  chain: boolean;
  /** Multiplier for blast damage to the suit */
  blastResist: number;
  /** Multipliers for environmental hazards */
  radiationResist: number;
  coldResist: number;
  cargo: number;
  bombs: number;
  oxygenMult: number;
  lamp: { inner: number; outer: number; maxDark: number };
}

export const gearLevel = (id: string) => state.gear[id] ?? 0;

export function miningStats(): MiningStats {
  return {
    drillTier: has("k1") ? 2 : 1,
    bomb: has("k3") ? BOMBS.plasma : BOMBS.charge,
    chain: has("k5"),
    blastResist: has("k4") ? 0.6 : 1,
    radiationResist: has("k6") ? 0.5 : 1,
    coldResist: has("k7") ? 0.5 : 1,
    cargo: [8, 12, 16][gearLevel("hold")],
    bombs: [6, 9, 12][gearLevel("rack")],
    oxygenMult: (1 + 0.35 * gearLevel("tank")) * (has("k4") ? 1.2 : 1),
    lamp: has("k2") ? { inner: 34, outer: 115, maxDark: 0.72 } : { inner: 16, outer: 70, maxDark: 0.9 },
  };
}
