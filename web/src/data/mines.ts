/**
 * Mines under the landing sites. A planet gets a mine by adding an entry here.
 * Mineral values are deliberately small: tune them here.
 */
import type { PlanetId } from "./planets";

export interface Mineral {
  id: string;
  name: string;
  credits: number;
  research: number;
  color: string;
  glint: string;
  /** Shown the first time the player ever collects this mineral */
  fact: string;
}

export interface MinePalette {
  floor: string; floorDark: string; speck: string;
  dirtTop: string; dirtFront: string;
  rockTop: string; rockFront: string;
  basaltTop: string; basaltFront: string;
  bedrockTop: string; bedrockFront: string;
  pad: string;
}

export interface MineDef {
  planetId: PlanetId;
  site: string;
  palette: MinePalette;
  /** Common ore, found from the upper layers down */
  common: Mineral;
  /** Rare ore: deeper, and the richest pockets are sealed inside basalt */
  rare: Mineral;
  /** Oxygen in seconds, refilled on the landing pad */
  oxygen: number;
}

export const MINERALS: Record<string, Mineral> = {
  ilmenite: {
    id: "ilmenite", name: "Ilmenite", credits: 4, research: 0, color: "#a49bc9", glint: "#e9e6ff",
    fact: "Ilmenite is an iron-titanium oxide common in lunar maria. Heat it and it gives up oxygen, so future Moon bases may breathe from rock.",
  },
  helium3: {
    id: "helium3", name: "Helium-3", credits: 10, research: 2, color: "#6fe3ff", glint: "#ffffff",
    fact: "The solar wind has seeded the Moon's regolith with helium-3 for billions of years. It is a dream fuel for fusion reactors, and it is almost absent on Earth.",
  },
};

export const MINES: Partial<Record<PlanetId, MineDef>> = {
  moon: {
    planetId: "moon",
    site: "Shackleton crater rim",
    palette: {
      floor: "#1d1d23", floorDark: "#17171c", speck: "#2c2c35",
      dirtTop: "#aaa498", dirtFront: "#6e695f",
      rockTop: "#5f6070", rockFront: "#3a3b47",
      basaltTop: "#2b3252", basaltFront: "#181c30",
      bedrockTop: "#16161b", bedrockFront: "#0c0c10",
      pad: "#ffb347",
    },
    common: MINERALS.ilmenite,
    rare: MINERALS.helium3,
    oxygen: 75,
  },
};

export const mineFor = (planetId: string): MineDef | undefined => MINES[planetId as PlanetId];
