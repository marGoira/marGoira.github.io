# Changelog

Every released version of Kantama, newest first.

How a release works: raise `version` in `web/package.json` and add a matching section here, then merge to `main`. GitHub Actions publishes the game, tags the commit (`v0.3.0`) and creates a GitHub Release from this section. The game's **What's new** window shows the *For players* list.

Each version uses this shape:

```
## [x.y.z] - YYYY-MM-DD

### For players
- What changed, in words a player understands

### Under the hood
- Code and tooling changes (optional)
```

## [0.4.0] - 2026-12-20

### For players
- New **Mining** branch in the research tree. Mining technology costs research points and ore from the mines:
  - **Diamond Drill** cuts through basalt, so the sealed helium-3 pockets finally open. Everything else drills 30 % faster too.
  - **Helmet Floodlight** lets you see much further in the dark.
  - **Plasma Charge** is a bigger bomb that also breaks basalt. It hits you harder too, so keep your distance.
  - **Pressure Suit** takes 40 % less blast damage and carries 20 % more oxygen.
  - **Chain Charge** sends the blast racing along open tunnels, cracking the walls beside them.
- Ore now goes to your **warehouse** instead of being sold at lift-off. Sell it in the shipyard, or keep it for research.
- **Mining gear** in the shipyard: a bigger cargo hold (up to 16), a bigger bomb rack (up to 12) and a bigger oxygen tank.
- **Fusion Pulse** now needs 6 helium-3. Fusion fuel has to come from somewhere!

### Under the hood
- Mining stats are gathered in `state/mining.ts`, shipyard gear in `data/gear.ts`, research costs in `state/research.ts`.

## [0.3.0] - 2026-12-20

### For players
- **Mines!** After landing on the Moon, choose *Enter the mine* to explore the ground under the landing pad.
- Walk into a wall to drill through it. Loose regolith goes fast, solid rock takes longer.
- Find **ilmenite** and the rarer **helium-3**, which also gives research points. Each mineral shows a real fact the first time you find it.
- Your hold carries 8 pieces of ore. Bring them to the yellow pad by the lander to unload and refill your oxygen.
- **Bombs** clear a wider area but you only get six per visit, and standing in the blast badly damages your suit.
- Basalt is too hard for your drill. The richest helium-3 pockets are sealed inside it, waiting for a better drill.
- It gets darker the deeper you dig.
- New **What's new** window: tap the version number at the bottom of the page.

### Under the hood
- Mines are defined per planet in `data/mines.ts`, bomb types in `data/bombs.ts`.
- Version tags, GitHub Releases and this changelog are created automatically on merge to `main`.
