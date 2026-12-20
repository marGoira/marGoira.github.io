/**
 * Mining gear bought in the shipyard with credits. Each item has levels;
 * level 0 is what you start with. Effects are applied in state/mining.ts.
 */
export interface Gear {
  id: string;
  name: string;
  /** What each level gives, index = level */
  levels: string[];
  /** Credit price of reaching level i (index 0 unused) */
  prices: number[];
}

export const GEAR: Gear[] = [
  { id: "hold", name: "Cargo hold", levels: ["8 ore", "12 ore", "16 ore"], prices: [0, 80, 200] },
  { id: "rack", name: "Bomb rack", levels: ["6 bombs", "9 bombs", "12 bombs"], prices: [0, 60, 150] },
  { id: "tank", name: "Oxygen tank", levels: ["Standard", "+35 %", "+70 %"], prices: [0, 70, 180] },
];

export const gearById = (id: string) => GEAR.find((g) => g.id === id)!;
