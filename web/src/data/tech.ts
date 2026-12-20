/**
 * Tech tree. Effects are calculated in state/stats.ts, so a new technology =
 * a row here + its effect in the stats() function.
 */
export type Branch = "Engines" | "Fuels" | "Physics" | "Mining";

export interface Tech {
  id: string;
  branch: Branch;
  name: string;
  desc: string;
  effect: string;
  /** Research points */
  cost: number;
  /** Ore taken from the warehouse, by mineral id (see data/mines.ts) */
  ore?: Record<string, number>;
  requires: string[];
}

export const BRANCHES: Branch[] = ["Engines", "Fuels", "Physics", "Mining"];

export const TECH: Tech[] = [
  { id: "m1", branch: "Engines", name: "Bell Nozzle", desc: "A better-shaped nozzle expels the exhaust more efficiently.", effect: "Thrust +20%", cost: 20, requires: [] },
  { id: "m2", branch: "Engines", name: "Ion Drive", desc: "Electrically accelerated ions: weak thrust, huge endurance on long trips.", effect: "Range +3", cost: 50, requires: ["m1"] },
  { id: "m3", branch: "Engines", name: "Fusion Pulse", desc: "Tiny fusion explosions push the ship like a giant engine.", effect: "Thrust +30%, range +4", cost: 120, ore: { helium3: 6 }, requires: ["m2", "p2"] },
  { id: "m4", branch: "Engines", name: "Quantum Resonator", desc: "A fictional drive that draws energy from vacuum fluctuations.", effect: "Range +6", cost: 250, ore: { hydrocarbon: 4 }, requires: ["m3"] },

  { id: "p1", branch: "Fuels", name: "Methane and Oxygen", desc: "A cleaner-burning mix that could one day be produced on Mars.", effect: "Tank +30%", cost: 20, requires: [] },
  { id: "p2", branch: "Fuels", name: "Liquid Hydrogen", desc: "The lightest fuel: the best efficiency of the chemical options.", effect: "Consumption −25%, range +2", cost: 60, requires: ["p1"] },
  { id: "p3", branch: "Fuels", name: "Metallic Hydrogen", desc: "Hydrogen compressed under enormous pressure stores many times more energy.", effect: "Tank +50%", cost: 140, ore: { waterice: 6 }, requires: ["p2"] },
  { id: "p4", branch: "Fuels", name: "Antimatter Catalyst", desc: "A speck of antimatter triggers a reaction that burns almost everything.", effect: "Consumption −40%, range +5", cost: 260, ore: { voidcrystal: 3 }, requires: ["p3"] },

  { id: "f1", branch: "Physics", name: "Newtonian Mechanics", desc: "Once motion is understood, a trajectory can be calculated in advance.", effect: "Long trajectory prediction and closest approach", cost: 15, requires: [] },
  { id: "f2", branch: "Physics", name: "Oberth Effect", desc: "Burning deep in a gravity well, at high speed, yields more kinetic energy.", effect: "Burns near a planet −40%, autopilot −25% range", cost: 50, requires: ["f1"] },
  { id: "f3", branch: "Physics", name: "Gyro Stabilizer", desc: "Gyroscopes keep the ship upright when you let go of the controls.", effect: "Automatic levelling, turning +50%", cost: 80, requires: ["f1"] },
  { id: "f4", branch: "Physics", name: "Spacetime Curvature", desc: "Einstein's theory: mass bends space, and the curves can be cut short.", effect: "Range +3", cost: 150, requires: ["f2"] },
  { id: "k1", branch: "Mining", name: "Diamond Drill", desc: "A drill head studded with synthetic diamond bites through the hardest volcanic rock.", effect: "Drills basalt, rock and ore 30% faster", cost: 40, ore: { ilmenite: 10 }, requires: [] },
  { id: "k2", branch: "Mining", name: "Helmet Floodlight", desc: "A brighter, wider beam for the dark depths of the mine.", effect: "See much further underground", cost: 25, ore: { ilmenite: 4 }, requires: [] },
  { id: "k3", branch: "Mining", name: "Plasma Charge", desc: "A bigger explosive that vaporizes rock in a wide radius. Keep your distance.", effect: "Bombs reach 3 cells and break basalt, but hit harder", cost: 60, ore: { ilmenite: 8, helium3: 2 }, requires: ["k1"] },
  { id: "k4", branch: "Mining", name: "Pressure Suit", desc: "Layered armor and a bigger oxygen supply for long shifts underground.", effect: "Blast damage −40%, oxygen +20%", cost: 70, ore: { ilmenite: 12, helium3: 3 }, requires: ["k2"] },
  { id: "k5", branch: "Mining", name: "Chain Charge", desc: "The shock wave races along open tunnels and cracks the walls beside them.", effect: "Blasts travel up to 5 cells along tunnels", cost: 120, ore: { helium3: 6 }, requires: ["k3"] },

  { id: "k6", branch: "Mining", name: "Radiation Shielding", desc: "A water jacket in the suit: water is one of the best radiation shields there is.", effect: "Radiation dose −50%", cost: 60, ore: { waterice: 6 }, requires: ["k2"] },
  { id: "k7", branch: "Mining", name: "Suit Heater", desc: "Iron-oxide heat packs and better insulation keep the cold out longer.", effect: "Cold drains the heater 50% slower", cost: 50, ore: { hematite: 6 }, requires: ["k2"] },

  { id: "f5", branch: "Physics", name: "Wormhole Theory", desc: "Two distant points can be joined by a tunnel. Is there enough energy to open it?", effect: "Opens a wormhole to another galaxy", cost: 300, requires: ["f4", "m3"] },
];

export const techById = (id: string): Tech => {
  const t = TECH.find((x) => x.id === id);
  if (!t) throw new Error(`Unknown technology ${id}`);
  return t;
};
