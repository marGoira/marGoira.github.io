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
