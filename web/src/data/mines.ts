/**
 * Mines under the landing sites: one per planet, each with its own minerals and environment.
 * Facts are based on real missions and research; Aurora b and its minerals are fictional.
 * Mineral values and hazard rates are tuned here.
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

/** Environmental hazards. Rates are % per second away from the lander. */
export interface MineEnvironment {
  /** Typical surface temperature, for the briefing */
  tempC: number;
  /** How fast the suit heater's reserve drains (% per second). At 0 the cold starts damaging the suit. */
  cold: number;
  /** Radiation dose rate at the surface (% of a lethal dose per second) */
  radiation: number;
  /** Cells of rock or ice that block radiation completely; the dose falls off linearly with depth */
  shieldDepth: number;
  /** Periodic dust storms that cut visibility (Mars) */
  dustStorms?: boolean;
}

export interface SiteFact { text: string; fictional?: boolean }

export interface MineDef {
  planetId: PlanetId;
  site: string;
  palette: MinePalette;
  /** What the hardest breakable layer is called here (needs the Diamond Drill) */
  hardName: string;
  /** Common ore, found from the upper layers down */
  common: Mineral;
  /** Rare ore: deeper, and the richest pockets are sealed inside the hard layer */
  rare: Mineral;
  /** Oxygen in seconds, refilled on the landing pad */
  oxygen: number;
  env: MineEnvironment;
  /** Credits the rescue team charges each time you are brought back to the lander */
  rescueFee: number;
  facts: SiteFact[];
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
  hematite: {
    id: "hematite", name: "Hematite", credits: 6, research: 0, color: "#5a6b7a", glint: "#c9d6e2",
    fact: "The Opportunity rover found plains strewn with tiny hematite spheres nicknamed blueberries, a sign that liquid water once soaked the Martian rock.",
  },
  waterice: {
    id: "waterice", name: "Water ice", credits: 12, research: 2, color: "#bfefff", glint: "#ffffff",
    fact: "Water ice is drinking water, breathable oxygen and rocket fuel in one: split by electricity, water becomes hydrogen and oxygen. It is also one of the best radiation shields.",
  },
  natron: {
    id: "natron", name: "Sodium carbonate", credits: 9, research: 0, color: "#f4f1e8", glint: "#ffffff",
    fact: "The bright spots in Ceres' Occator crater are mostly sodium carbonate, left behind when salty water from deep below reached the surface and evaporated.",
  },
  ammoniaclay: {
    id: "ammoniaclay", name: "Ammoniated clay", credits: 16, research: 4, color: "#8fb37a", glint: "#e2f5d4",
    fact: "NASA's Dawn found ammonia-bearing clays across Ceres. Ammonia ice survives only far from the Sun, so Ceres may have formed in the outer Solar System and drifted inward.",
  },
  hydratedsalt: {
    id: "hydratedsalt", name: "Hydrated salt", credits: 12, research: 0, color: "#c98f6b", glint: "#ffe2cf",
    fact: "Galileo's spectrometer saw signs of hydrated salts, possibly magnesium sulfate, in Europa's darker, broken-up terrain.",
  },
  seasalt: {
    id: "seasalt", name: "Sea salt", credits: 22, research: 5, color: "#ffe066", glint: "#ffffff",
    fact: "In 2019 the Hubble telescope spotted the yellow tint of sodium chloride, table salt, on Europa. It probably came up from the ocean under the ice.",
  },
  hydrocarbon: {
    id: "hydrocarbon", name: "Hydrocarbon crystal", credits: 26, research: 6, color: "#ff9a3d", glint: "#fff0c2",
    fact: "Lab experiments at NASA's JPL showed that benzene and ethane can form unusual crystals at Titan's temperatures, possibly crusting the shores of its methane lakes.",
  },
  aurorite: {
    id: "aurorite", name: "Aurorite", credits: 20, research: 3, color: "#7fe3b8", glint: "#eafff5",
    fact: "Fictional: aurorite glows faintly green when either of Aurora b's two suns is up.",
  },
  voidcrystal: {
    id: "voidcrystal", name: "Void crystal", credits: 45, research: 10, color: "#c38cff", glint: "#ffffff",
    fact: "Fictional: void crystals bend light around them. Nobody knows how they formed.",
  },
};

const PAD = "#ffb347";

export const MINES: Record<PlanetId, MineDef> = {
  moon: {
    planetId: "moon",
    site: "Shackleton crater rim",
    hardName: "Basalt",
    palette: {
      floor: "#1d1d23", floorDark: "#17171c", speck: "#2c2c35",
      dirtTop: "#aaa498", dirtFront: "#6e695f",
      rockTop: "#5f6070", rockFront: "#3a3b47",
      basaltTop: "#2b3252", basaltFront: "#181c30",
      bedrockTop: "#16161b", bedrockFront: "#0c0c10", pad: PAD,
    },
    common: MINERALS.ilmenite, rare: MINERALS.helium3,
    oxygen: 75, rescueFee: 20,
    env: { tempC: -170, cold: 0.4, radiation: 0.2, shieldDepth: 4 },
    facts: [
      { text: "China's Chang'e 4 lander measured about 1.4 millisieverts of radiation per day on the lunar surface, roughly 200 times more than on Earth's surface." },
      { text: "Parts of Shackleton crater never see sunlight and stay colder than −150 °C." },
      { text: "Lunar base designs often bury habitats under a few metres of regolith to block radiation. Dig down and you are safer." },
    ],
  },
  mars: {
    planetId: "mars",
    site: "Arcadia Planitia",
    hardName: "Basalt",
    palette: {
      floor: "#24130f", floorDark: "#1c0f0c", speck: "#3a1d15",
      dirtTop: "#b5603a", dirtFront: "#7a3a22",
      rockTop: "#7b4a3a", rockFront: "#4f2d22",
      basaltTop: "#3b2a33", basaltFront: "#241a20",
      bedrockTop: "#170d0b", bedrockFront: "#0d0807", pad: PAD,
    },
    common: MINERALS.hematite, rare: MINERALS.waterice,
    oxygen: 80, rescueFee: 40,
    env: { tempC: -60, cold: 0.6, radiation: 0.3, shieldDepth: 4, dustStorms: true },
    facts: [
      { text: "Curiosity measured about 0.7 millisieverts of radiation per day on the Martian surface. Mars has no global magnetic field and only a thin atmosphere." },
      { text: "The average temperature on Mars is about −60 °C." },
      { text: "In 2018 a planet-wide dust storm blocked the sunlight that powered the Opportunity rover, and it never woke up again." },
      { text: "Radar from orbit has found thick sheets of water ice just below the surface in Arcadia Planitia." },
    ],
  },
  ceres: {
    planetId: "ceres",
    site: "Occator crater",
    hardName: "Basalt",
    palette: {
      floor: "#1b1b1f", floorDark: "#151519", speck: "#2a2a30",
      dirtTop: "#6f6c73", dirtFront: "#48464c",
      rockTop: "#4c4a52", rockFront: "#302f35",
      basaltTop: "#2a2836", basaltFront: "#1a1922",
      bedrockTop: "#121216", bedrockFront: "#09090c", pad: PAD,
    },
    common: MINERALS.natron, rare: MINERALS.ammoniaclay,
    oxygen: 80, rescueFee: 60,
    env: { tempC: -105, cold: 1, radiation: 0.3, shieldDepth: 4 },
    facts: [
      { text: "Ceres averages about −105 °C." },
      { text: "Gravity on Ceres is under 3 % of Earth's, so debris from a blast floats for a long time." },
      { text: "Ceres is the largest object in the asteroid belt and the only dwarf planet in the inner Solar System." },
    ],
  },
  europa: {
    planetId: "europa",
    site: "Conamara Chaos",
    hardName: "Ancient ice",
    palette: {
      floor: "#14202a", floorDark: "#101a22", speck: "#22323e",
      dirtTop: "#d6e6ef", dirtFront: "#9fb6c4",
      rockTop: "#9db8c9", rockFront: "#6a8798",
      basaltTop: "#4f6f8f", basaltFront: "#334c66",
      bedrockTop: "#1a2633", bedrockFront: "#0f1720", pad: PAD,
    },
    common: MINERALS.hydratedsalt, rare: MINERALS.seasalt,
    oxygen: 70, rescueFee: 80,
    env: { tempC: -160, cold: 1.1, radiation: 2.4, shieldDepth: 5 },
    facts: [
      { text: "Jupiter's radiation belts bathe Europa's surface in about 5 sieverts per day, enough to make a person fatally ill within a day. Get underground fast." },
      { text: "Radiation reaches only the top layer of ice, so anything buried deeper is protected." },
      { text: "Europa's equator averages around −160 °C, yet under the ice there is likely an ocean with more water than all of Earth's seas." },
    ],
  },
  titan: {
    planetId: "titan",
    site: "Shore of Kraken Mare",
    hardName: "Hard ice",
    palette: {
      floor: "#2a1c0c", floorDark: "#22170a", speck: "#3a2810",
      dirtTop: "#a87a3c", dirtFront: "#6e4f24",
      rockTop: "#c9c3b0", rockFront: "#8f8a79",
      basaltTop: "#6d7a80", basaltFront: "#4a5459",
      bedrockTop: "#1c140a", bedrockFront: "#120d06", pad: PAD,
    },
    common: MINERALS.waterice, rare: MINERALS.hydrocarbon,
    oxygen: 90, rescueFee: 100,
    env: { tempC: -179, cold: 2, radiation: 0, shieldDepth: 1 },
    facts: [
      { text: "The Huygens probe measured about −179 °C on Titan in 2005. Titan's dense air also carries heat away far faster than vacuum, so your heater works overtime." },
      { text: "Titan's air is denser than Earth's, with about 1.5 times our surface pressure, and it blocks almost all space radiation." },
      { text: "Huygens photographed rounded pebbles of water ice, as hard as rock at these temperatures." },
    ],
  },
  exo: {
    planetId: "exo",
    site: "Twin-sun plateau",
    hardName: "Obsidian",
    palette: {
      floor: "#10221c", floorDark: "#0c1a16", speck: "#1c3a30",
      dirtTop: "#2f6b5a", dirtFront: "#1f4a3e",
      rockTop: "#3d4f6b", rockFront: "#283447",
      basaltTop: "#1b1530", basaltFront: "#110d20",
      bedrockTop: "#0b0814", bedrockFront: "#06040c", pad: PAD,
    },
    common: MINERALS.aurorite, rare: MINERALS.voidcrystal,
    oxygen: 80, rescueFee: 150,
    env: { tempC: 12, cold: 0, radiation: 0.9, shieldDepth: 5 },
    facts: [
      { text: "Planets with two suns are real: NASA's Kepler telescope found Kepler-16b orbiting a pair of stars." },
      { text: "The two suns of Aurora b flood its surface with radiation.", fictional: true },
      { text: "It is a mild 12 °C here, the only mine without frostbite.", fictional: true },
    ],
  },
};

export const mineFor = (planetId: string): MineDef | undefined => MINES[planetId as PlanetId];
