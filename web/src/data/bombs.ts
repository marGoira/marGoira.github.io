/**
 * Explosives for the mines. Bigger bombs reach further and hurt more,
 * also the miner who is still standing in the blast.
 * Better bombs come from the Mining branch of the research tree (see state/mining.ts).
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
  /** Can it break basalt? */
  breaksBasalt: boolean;
}

export const BOMBS: Record<string, BombType> = {
  charge: { id: "charge", name: "Mining charge", radius: 2, damage: 80, falloff: 20, fuse: 2.2, breaksBasalt: false },
  plasma: { id: "plasma", name: "Plasma charge", radius: 3, damage: 110, falloff: 25, fuse: 2.6, breaksBasalt: true },
};

/** Suit damage from a bomb at the given distance in cells. */
export const blastDamage = (b: BombType, dist: number) => Math.max(0, b.damage - b.falloff * dist);

