/**
 * Explosives for the mines. Bigger bombs reach further and hurt more,
 * also the miner who is still standing in the blast.
 * Only the mining charge exists so far; new types arrive with the research tree.
 */
export interface BombType {
  id: string;
  name: string;
  /** Blast reach in cells (manhattan distance) */
  radius: number;
  /** Suit damage in % at the bomb's own cell; drops by `falloff` per cell of distance */
  damage: number;
  falloff: number;
  fuse: number;
}

export const BOMBS: Record<string, BombType> = {
  charge: { id: "charge", name: "Mining charge", radius: 2, damage: 80, falloff: 20, fuse: 2.2 },
};

/** Suit damage from a bomb at the given distance in cells. */
export const blastDamage = (b: BombType, dist: number) => Math.max(0, b.damage - b.falloff * dist);

/** Bombs carried down per mine visit. The pad does not restock them. */
export const BOMBS_PER_VISIT = 6;
