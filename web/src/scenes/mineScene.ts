/**
 * The mine under a landing site, seen in 3/4 view.
 * Walk and drill through the grid, drop bombs, carry ore back to the pad next to the lander.
 * The pad unloads the cargo hold and refills oxygen. Bombs are limited per visit.
 * Lifting off sends the unloaded ore to the warehouse, where it is sold or spent on research.
 * Drill, bombs, lamp, suit and capacities come from state/mining.ts.
 *
 * Each planet adds hazards (data/mines.ts): cold drains the suit heater, radiation builds up a dose
 * that falls off with depth, and Mars has dust storms. Running out of oxygen, suit or heat, or taking
 * a lethal dose, ends in a red failure screen: the rescue team carries you back to the lander,
 * the hold is lost and a rescue fee is charged.
 */
import { planetById, type Planet } from "../data/planets";
import { mineFor, type MineDef, type Mineral } from "../data/mines";
import { blastDamage, type BombType } from "../data/bombs";
import { miningStats, type MiningStats } from "../state/mining";
import { $, canvas2d, clamp, esc, fmt, toast } from "../core/util";
import { consumePress, input } from "../core/input";
import { commit, state } from "../state/gameState";
import { planetName } from "../state/stats";
import { drawShip } from "../render/ship";
import { bombBreaks, COLS, drillTime, generateMine, idx, inside, isOre, ROWS, T, type MineMap, type Tile } from "./mine/mineMap";
import { drawAstronaut, drawBlock, drawBomb, drawFloor, drawPad, drawPickup, TD, TW } from "./mine/mineRender";
import { showResult, type Scene } from "./scene";

const W = 320, H = 200;
/** Pixel zoom for the mine: 2 = chunky retro close-up (10 × 8 cells on screen). */
const Z = 2;
const VW = W / Z, VH = H / Z;
const WALK_SPEED = 4.5; // cells per second

interface Bomb { c: number; r: number; fuse: number; type: BombType }
interface Pickup { c: number; r: number; m: Mineral }
interface Flash { c: number; r: number; life: number }
/** Debris flies in 3D: z is height above the floor, pulled down by the planet's gravity. */
interface Debris { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; c: string }

export interface MineCallbacks {
  toMap: () => void;
}

export class MineScene implements Scene {
  private ctx = canvas2d("minec");
  private def!: MineDef;
  private planet!: Planet;
  private map!: MineMap;

  private px = 0; private py = 0;
  private tc = 0; private tr = 0;
  private moving = false;
  private facing = { dx: 0, dy: 1 };
  private walkT = 0;
  private drilling = false;

  private o2 = 0; private o2Max = 0;
  private health = 100;
  private ms: MiningStats = miningStats();
  private bombsLeft = 0;
  private cargo: Mineral[] = [];
  private unloaded: Record<string, number> = {};
  private seenThisRun = new Set<string>();

  private bombs: Bomb[] = [];
  private pickups: Pickup[] = [];
  private flashes: Flash[] = [];
  private debris: Debris[] = [];
  private hardHintAt = -9;
  private shake = 0;
  private t = 0;
  private phase: "brief" | "play" | "dead" | "done" = "brief";

  /** Suit heater reserve, % */
  private heat = 100;
  /** Accumulated radiation dose, % of lethal */
  private dose = 0;
  private deaths = 0;
  private deadT = 0;
  private death = { title: "", cause: "", losses: "" };
  private hazardMult = 1;

  constructor(private cb: MineCallbacks) {}

  static available(planetId: string): boolean { return !!mineFor(planetId); }

  start(planetId: string): void {
    const def = mineFor(planetId);
    if (!def) throw new Error(`No mine on ${planetId}`);
    this.def = def;
    this.planet = planetById(planetId);
    this.map = generateMine((Math.random() * 1e9) | 0);
    this.px = this.tc = this.map.spawn.c;
    this.py = this.tr = this.map.spawn.r;
    this.moving = false;
    this.facing = { dx: 0, dy: 1 };
    this.ms = miningStats();
    this.o2Max = def.oxygen * this.ms.oxygenMult * (state.easy ? 1.6 : 1);
    this.o2 = this.o2Max;
    this.health = 100;
    this.heat = 100;
    this.dose = 0;
    this.deaths = 0;
    this.hazardMult = state.easy ? 0.6 : 1;
    this.bombsLeft = this.ms.bombs;
    this.cargo = [];
    this.unloaded = {};
    this.seenThisRun.clear();
    this.bombs = []; this.pickups = []; this.flashes = []; this.debris = [];
    consumePress("bomb"); // ignore a press left over from the previous screen
    this.phase = "brief";
    this.t = 0;
    $("mineDeath").hidden = true;
    $("mineTitle").textContent = `Mine · ${def.site}, ${planetName(this.planet)}`;
    this.showBriefing();
  }

  /** Site briefing with the hazards and real facts. The mine waits until the player starts. */
  private showBriefing(): void {
    const d = this.def, env = d.env;
    const hazards = [
      env.cold > 0 ? `<li><b>Cold</b>: about ${String(env.tempC).replace("-", "−")} °C. Your heater drains ${env.cold >= 1.5 ? "fast" : env.cold >= 0.9 ? "steadily" : "slowly"} away from the lander. When it is empty, the cold eats into your suit.</li>` : "",
      env.radiation > 0 ? `<li><b>Radiation</b>: ${env.radiation >= 1.5 ? "extreme" : env.radiation >= 0.6 ? "strong" : "moderate"} at the surface. The dose builds up and does not heal on the pad, but ${env.shieldDepth * 4} m of ground blocks it.</li>` : "",
      env.dustStorms ? `<li><b>Dust storms</b> roll in now and then and cut your visibility.</li>` : "",
      `<li><b>Oxygen</b> refills only on the yellow pad.</li>`,
    ].join("");
    const facts = d.facts.map((f) => `<li>${f.fictional ? '<span class="label">Fictional</span> ' : ""}${esc(f.text)}</li>`).join("");
    $("mineResult").hidden = true;
    const box = $("briefBody");
    box.innerHTML =
      `<span class="label">Site briefing</span><h2 id="briefTitle">${esc(d.site)}, ${esc(planetName(this.planet))}</h2>
       <p class="fact">Ore: <b style="color:${d.common.color}">${d.common.name}</b> and deeper down <b style="color:${d.rare.color}">${d.rare.name}</b>. ${d.hardName} needs the Diamond Drill.</p>
       <ul class="brief">${hazards}</ul>
       <ul class="brief facts">${facts}</ul>
       <p class="fact">If you die, the rescue team carries you back to the lander for ${fmt(d.rescueFee)} CR, and everything in your hold is lost.</p>
       <div class="btnrow"><button class="btn" id="briefGo">Start digging</button></div>`;
    $("brief").hidden = false;
    box.scrollTop = 0;
    $("briefGo").focus({ preventScroll: true });
    $("briefGo").onclick = () => { $("brief").hidden = true; this.phase = "play"; consumePress("bomb"); };
  }

  /* ---------- helpers ---------- */
  private tile(c: number, r: number): Tile { return inside(c, r) ? (this.map.tiles[idx(c, r)] as Tile) : T.BEDROCK; }
  private cell() { return { c: Math.round(this.px), r: Math.round(this.py) }; }
  private onPad(): boolean {
    const { c, r } = this.cell();
    const p = this.map.pad;
    return !this.moving && r === p.r && c >= p.c1 && c <= p.c2;
  }
  private bombAt(c: number, r: number) { return this.bombs.find((b) => b.c === c && b.r === r); }
  private cargoValue() { return this.cargo.reduce((s, m) => s + m.credits, 0); }
  /** Planet gravity for debris, in screen px/s² */
  private debrisGravity() { return this.planet.g * 22; }

  /* ---------- update ---------- */
  update(dt: number): void {
    this.t += dt;
    this.updateEffects(dt);
    if (this.phase === "dead") {
      this.deadT -= dt;
      if (this.deadT <= 0) this.respawn();
      return;
    }
    if (this.phase !== "play") return;

    if (this.onPad()) this.atPad(dt);
    else { this.o2 -= dt; this.updateHazards(dt); }

    this.updateMovement(dt);
    this.updateBombs(dt);
    this.collectPickups();

    if (this.health <= 0) this.die(this.heat <= 0 ? "cold" : "suit");
    else if (this.o2 <= 0) this.die("oxygen");
    else if (this.dose >= 100) this.die("radiation");
  }

  /** Depth in cells below the pad row. */
  private depthCells() { return Math.max(0, this.py - this.map.pad.r); }

  /** Radiation dose rate right now, % per second. */
  private doseRate(): number {
    const env = this.def.env;
    if (!env.radiation) return 0;
    const shield = Math.max(0, 1 - this.depthCells() / env.shieldDepth);
    return env.radiation * shield * this.ms.radiationResist * this.hazardMult;
  }

  /** 0..1, how strong the dust storm is (Mars). Storms build up for 4 s, last ~10 s, every 40 s. */
  private storm(): number {
    if (!this.def.env.dustStorms) return 0;
    const phase = (this.t % 40) / 40;
    if (phase < 0.6) return 0;
    return Math.sin(((phase - 0.6) / 0.4) * Math.PI);
  }

  private updateHazards(dt: number): void {
    const env = this.def.env;
    this.heat = Math.max(0, this.heat - env.cold * this.ms.coldResist * this.hazardMult * dt);
    if (this.heat <= 0) {
      this.health -= 6 * dt;
      if (this.t - this.hardHintAt > 4) { this.hardHintAt = this.t; toast("Your heater is empty. The cold is damaging your suit: get back to the lander!"); }
    }
    this.dose = Math.min(100, this.dose + this.doseRate() * dt);
  }

  private die(kind: "suit" | "oxygen" | "radiation" | "cold"): void {
    this.phase = "dead";
    this.deadT = 3.2;
    this.drilling = false;
    this.moving = false;
    this.deaths++;
    const lost = this.cargo.length;
    this.cargo = [];
    const fee = Math.min(state.credits, this.def.rescueFee * this.deaths);
    commit((s) => { s.credits -= fee; });
    const causes = {
      suit: ["SUIT BREACHED", "Your suit failed and you lost consciousness."],
      oxygen: ["OUT OF OXYGEN", "Your oxygen ran out before you made it back."],
      radiation: ["RADIATION POISONING", "You took a lethal dose of radiation."],
      cold: ["FROZEN", `Your heater ran dry at ${this.def.env.tempC} °C.`],
    } as const;
    const [title, cause] = causes[kind];
    this.death = {
      title,
      cause,
      losses: [lost ? `${lost} ore lost` : "", fee ? `rescue fee −${fmt(fee)} CR` : ""].filter(Boolean).join(" · ") || "Nothing lost this time",
    };
    const box = $("mineDeath");
    box.innerHTML = `<b>${kind === "oxygen" ? "MISSION FAILED" : "YOU DIED"}</b><span>${title}</span><p>${cause}</p>
      <p class="loss">${this.death.losses}</p><p>The rescue team is carrying you back to the lander…</p>`;
    window.setTimeout(() => { if (this.phase === "dead") box.hidden = false; }, 400);
    this.shake = 0.8;
    for (let k = 0; k < 14; k++) this.addDebris(Math.round(this.px), Math.round(this.py), "#ff6b4a", 50);
  }

  /** Back at the lander after a rescue: hold empty, suit and oxygen restored, bombs and dose kept. */
  private respawn(): void {
    this.px = this.tc = this.map.spawn.c;
    this.py = this.tr = this.map.spawn.r;
    this.facing = { dx: 0, dy: 1 };
    this.health = 100;
    this.o2 = this.o2Max;
    this.heat = 100;
    this.dose = Math.min(this.dose, 60);
    this.phase = "play";
    $("mineDeath").hidden = true;
    toast(`Back at the lander. ${this.death.losses}.`);
  }

  private updateMovement(dt: number): void {
    const dir = input.up ? { dx: 0, dy: -1 } : input.down ? { dx: 0, dy: 1 } : input.left ? { dx: -1, dy: 0 } : input.right ? { dx: 1, dy: 0 } : null;

    if (this.moving) {
      const step = WALK_SPEED * dt;
      const dx = this.tc - this.px, dy = this.tr - this.py;
      const d = Math.hypot(dx, dy);
      this.walkT = (this.walkT + dt * 6) % 1;
      if (d <= step) { this.px = this.tc; this.py = this.tr; this.moving = false; }
      else { this.px += (dx / d) * step; this.py += (dy / d) * step; }
      this.drilling = false;
      return;
    }
    this.walkT = 0;
    if (!dir) { this.drilling = false; return; }

    this.facing = dir;
    const c = this.tc + dir.dx, r = this.tr + dir.dy;
    const t = this.tile(c, r);
    if (t === T.FLOOR) {
      this.drilling = false;
      if (!this.bombAt(c, r)) { this.tc = c; this.tr = r; this.moving = true; }
      return;
    }
    const time = drillTime(t, this.ms.drillTier);
    if (!isFinite(time)) {
      this.drilling = false;
      if (this.t - this.hardHintAt > 3) {
        this.hardHintAt = this.t;
        toast(t === T.BASALT ? `${this.def.hardName} is too hard for this drill. Research the Diamond Drill in the Mining branch.` : "Bedrock. Nothing gets through this.");
      }
      return;
    }
    // drill
    this.drilling = true;
    const i = idx(c, r);
    this.map.hp[i] -= dt / time;
    if (Math.random() < dt * 30) this.spark(c, r);
    if (this.map.hp[i] <= 0) this.breakCell(c, r, true);
  }

  private updateBombs(dt: number): void {
    if (consumePress("bomb")) {
      const { c, r } = this.cell();
      if (this.bombsLeft > 0 && !this.bombAt(c, r) && !this.onPadCell(c, r)) {
        const type = this.ms.bomb;
        this.bombs.push({ c, r, fuse: type.fuse, type });
        this.bombsLeft--;
        if (this.bombsLeft === 0) toast("That was your last bomb for this visit.");
      } else if (this.bombsLeft === 0) toast("Out of bombs. Only the drill is left.");
    }
    for (const b of this.bombs) b.fuse -= dt;
    const due = this.bombs.filter((b) => b.fuse <= 0);
    for (const b of due) this.explode(b);
  }

  private onPadCell(c: number, r: number) {
    const p = this.map.pad;
    return r === p.r && c >= p.c1 && c <= p.c2;
  }

  private explode(b: Bomb): void {
    this.bombs = this.bombs.filter((x) => x !== b);
    this.shake = 0.35;
    const me = this.cell();
    const reach = b.type.radius;
    const breaks = (t: Tile) => bombBreaks(t, b.type.breaksBasalt);
    let hitDist = -1;
    for (let dr = -reach; dr <= reach; dr++) {
      for (let dc = -reach; dc <= reach; dc++) {
        if (Math.abs(dc) + Math.abs(dr) > reach) continue;
        const c = b.c + dc, r = b.r + dr;
        if (!inside(c, r)) continue;
        const t = this.tile(c, r);
        if (t === T.FLOOR || breaks(t)) this.flashes.push({ c, r, life: 0.3 });
        if (breaks(t)) this.breakCell(c, r, false);
        const other = this.bombAt(c, r);
        if (other && other.fuse > 0.08) other.fuse = 0.08; // chain reaction
        if (me.c === c && me.r === r) hitDist = Math.abs(dc) + Math.abs(dr);
      }
    }
    if (this.ms.chain) {
      const d = this.chainBlast(b, breaks);
      if (d >= 0 && (hitDist < 0 || d < hitDist)) hitDist = d;
    }
    if (hitDist >= 0) {
      this.health -= blastDamage(b.type, Math.min(hitDist, b.type.radius)) * this.ms.blastResist;
      this.shake = 0.6;
      toast(this.health > 0 ? `Caught in the blast! Suit at ${Math.max(0, Math.round(this.health))} %.` : "Suit breached!");
    }
  }

  /**
   * Chain Charge: the shock wave runs up to CHAIN_REACH cells along open tunnels from the bomb
   * and breaks the walls beside them. Returns the player's tunnel distance if reached, else -1.
   */
  private chainBlast(b: Bomb, breaks: (t: Tile) => boolean): number {
    const CHAIN_REACH = 5;
    const me = this.cell();
    const dist = new Map<number, number>([[idx(b.c, b.r), 0]]);
    const queue: [number, number][] = [[b.c, b.r]];
    const toBreak: [number, number][] = [];
    let hit = -1;
    while (queue.length) {
      const [c, r] = queue.shift()!;
      const d = dist.get(idx(c, r))!;
      if (c === me.c && r === me.r) hit = d;
      if (d > b.type.radius) this.flashes.push({ c, r, life: 0.3 });
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc, nr = r + dr;
        if (!inside(nc, nr) || dist.has(idx(nc, nr))) continue;
        const t = this.tile(nc, nr);
        if (t === T.FLOOR && d < CHAIN_REACH) { dist.set(idx(nc, nr), d + 1); queue.push([nc, nr]); }
        else if (t !== T.FLOOR && breaks(t)) { dist.set(idx(nc, nr), d + 1); toBreak.push([nc, nr]); }
      }
    }
    for (const [c, r] of toBreak) if (breaks(this.tile(c, r))) { this.flashes.push({ c, r, life: 0.3 }); this.breakCell(c, r, false); }
    return hit;
  }

  private breakCell(c: number, r: number, byDrill: boolean): void {
    const i = idx(c, r);
    const t = this.map.tiles[i] as Tile;
    const pal = this.def.palette;
    const color = t === T.DIRT ? pal.dirtTop : t === T.ORE_RARE ? this.def.rare.color : t === T.ORE_COMMON ? this.def.common.color : pal.rockTop;
    this.map.tiles[i] = T.FLOOR;
    this.map.hp[i] = 0;
    for (let k = 0; k < (byDrill ? 5 : 8); k++) this.addDebris(c, r, color, byDrill ? 30 : 70);
    if (!isOre(t)) return;
    const m = t === T.ORE_RARE ? this.def.rare : this.def.common;
    if (byDrill && this.cargo.length < this.ms.cargo) this.takeOre(m);
    else {
      this.pickups.push({ c, r, m });
      if (byDrill) toast("Cargo hold full. Take the ore back to the pad.");
    }
  }

  private takeOre(m: Mineral): void {
    this.cargo.push(m);
    const firstEver = !(state.minerals[m.id] > 0) && !this.seenThisRun.has(m.id);
    this.seenThisRun.add(m.id);
    if (firstEver) toast(`New mineral: ${m.name}. ${m.fact}`);
  }

  private collectPickups(): void {
    if (this.moving) return;
    const { c, r } = this.cell();
    const here = this.pickups.filter((p) => p.c === c && p.r === r);
    for (const p of here) {
      if (this.cargo.length >= this.ms.cargo) break;
      this.takeOre(p.m);
      this.pickups = this.pickups.filter((x) => x !== p);
    }
  }

  private atPad(dt: number): void {
    this.o2 = Math.min(this.o2Max, this.o2 + this.o2Max * dt * 0.8);
    this.heat = Math.min(100, this.heat + 60 * dt);
    this.health = Math.min(100, this.health + 40 * dt);
    if (!this.cargo.length) return;
    const value = this.cargoValue();
    for (const m of this.cargo) this.unloaded[m.id] = (this.unloaded[m.id] ?? 0) + 1;
    toast(`Unloaded ${this.cargo.length} ore, worth ${fmt(value)} CR.`);
    this.cargo = [];
  }

  /** Lift-off button. Cargo still in the hold is unloaded only if you are on the pad. */
  liftOff(): void {
    if (this.phase !== "play") return;
    this.end();
  }

  private end(): void {
    if (this.onPad()) this.atPad(0);
    this.phase = "done";
    const lost = this.cargo.length;
    this.cargo = [];
    const minerals = [this.def.common, this.def.rare];
    let value = 0, rp = 0;
    const rows = minerals.map((m) => {
      const n = this.unloaded[m.id] ?? 0;
      value += n * m.credits; rp += n * m.research;
      return `<dt>${m.name}</dt><dd>+${n} to the warehouse</dd>`;
    }).join("");
    commit((s) => {
      s.research += rp;
      for (const m of minerals) {
        const n = this.unloaded[m.id] ?? 0;
        if (!n) continue;
        s.minerals[m.id] = (s.minerals[m.id] ?? 0) + n;
        s.ore[m.id] = (s.ore[m.id] ?? 0) + n;
      }
    });
    const head = `<span class="label ok">Lift-off</span><h2>Ore delivered</h2>`;
    const lostTxt = (lost ? `<p class="fact warn">${lost} ore still in the hold was left behind. Unload on the pad before lift-off.</p>` : "")
      + (this.deaths ? `<p class="fact warn">Rescues this visit: ${this.deaths}.</p>` : "");
    window.setTimeout(() => showResult($("mineResult"),
      `${head}<dl class="kv">${rows}<dt>Worth</dt><dd class="amber">${fmt(value)} CR</dd>${rp ? `<dt>Research</dt><dd class="cyan">+${fmt(rp)} RP</dd>` : ""}</dl>
       <p class="fact">Sell ore in the shipyard, or keep it: Mining research needs it.</p>${lostTxt}`,
      [
        { label: "Mine again", onClick: () => this.start(this.planet.id) },
        { label: "Back to star map", ghost: true, onClick: () => this.cb.toMap() },
      ]), 100);
  }

  /* ---------- effects ---------- */
  private addDebris(c: number, r: number, color: string, power: number): void {
    const a = Math.random() * Math.PI * 2, sp = Math.random() * power * 0.5;
    this.debris.push({
      x: c * TW + 8 + (Math.random() - 0.5) * 10, y: r * TD + 6 + (Math.random() - 0.5) * 8, z: 6,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6, vz: Math.random() * power,
      life: 2.5, c: color,
    });
  }

  private spark(c: number, r: number): void {
    const f = this.facing;
    this.debris.push({
      x: c * TW + 8 - f.dx * 6, y: r * TD + 6 - f.dy * 4, z: 5,
      vx: -f.dx * 20 + (Math.random() - 0.5) * 30, vy: -f.dy * 15 + (Math.random() - 0.5) * 20, vz: 10 + Math.random() * 20,
      life: 0.5, c: Math.random() < 0.5 ? "#ffb347" : "#fff3b0",
    });
  }

  private updateEffects(dt: number): void {
    const g = this.debrisGravity();
    for (const d of this.debris) {
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vz -= g * dt; d.life -= dt;
      if (d.z < 0) { d.z = 0; d.vz *= -0.3; d.vx *= 0.5; d.vy *= 0.5; }
    }
    this.debris = this.debris.filter((d) => d.life > 0);
    for (const f of this.flashes) f.life -= dt;
    this.flashes = this.flashes.filter((f) => f.life > 0);
    this.shake = Math.max(0, this.shake - dt);
  }

  /* ---------- draw ---------- */
  draw(): void {
    if (!this.map) return;
    const x = this.ctx;
    const pal = this.def.palette;
    const sh = this.shake > 0 ? (Math.random() - 0.5) * 6 * this.shake : 0;
    const camX = Math.round(clamp(this.px * TW + 8 - VW / 2, 0, COLS * TW - VW) + sh);
    const camY = Math.round(clamp(this.py * TD + 6 - VH / 2 - 4, -12, ROWS * TD - VH + 4) + sh);

    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = "#000";
    x.fillRect(0, 0, W, H);
    x.setTransform(Z, 0, 0, Z, 0, 0);

    const c0 = Math.max(0, Math.floor(camX / TW)), c1 = Math.min(COLS - 1, Math.ceil((camX + VW) / TW));
    const r0 = Math.max(0, Math.floor(camY / TD)), r1 = Math.min(ROWS - 1, Math.ceil((camY + VH) / TD) + 1);

    // pass 1: floors
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (this.tile(c, r) !== T.FLOOR) continue;
        const sx = c * TW - camX, sy = r * TD - camY;
        drawFloor(x, sx, sy, c, r, pal, this.tile(c, r - 1) !== T.FLOOR);
        if (this.onPadCell(c, r)) drawPad(x, sx, sy, c, pal);
      }
    }

    // pass 2: rows back to front
    const me = { c: Math.round(this.px), r: Math.round(this.py) };
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const t = this.tile(c, r);
        if (t === T.FLOOR) continue;
        const i = idx(c, r);
        const dmg = 1 - this.map.hp[i];
        drawBlock(x, c * TW - camX, r * TD - camY, c, r, t, this.def, dmg, this.t);
      }
      if (r === this.map.pad.r - 1) this.drawLander(camX, camY);
      for (const p of this.pickups) if (p.r === r) drawPickup(x, p.c * TW + 8 - camX, r * TD + 4 - camY, p.m, this.t);
      for (const b of this.bombs) if (b.r === r) drawBomb(x, b.c * TW + 8 - camX, r * TD + 4 - camY, b.fuse, this.t);
      if (me.r === r && this.phase !== "dead") {
        drawAstronaut(x, this.px * TW + 8 - camX, this.py * TD + 4 - camY, this.facing, this.walkT, this.drilling, this.t);
      }
    }

    // blast flashes
    for (const f of this.flashes) {
      const a = f.life / 0.3;
      x.fillStyle = `rgba(255,${Math.round(150 + 100 * a)},${Math.round(60 * a)},${0.75 * a})`;
      x.fillRect(f.c * TW - camX, f.r * TD - camY - 8 * a, TW, TD + 8 * a);
    }
    // debris (height lifts it up the screen)
    for (const d of this.debris) {
      x.fillStyle = "rgba(0,0,0,.35)";
      if (d.z > 1) x.fillRect(Math.round(d.x - camX), Math.round(d.y - camY), 1, 1);
      x.fillStyle = d.c;
      x.fillRect(Math.round(d.x - camX), Math.round(d.y - d.z - camY), 2, 2);
    }

    // darkness: the helmet lamp matters more the deeper you go
    const depth = Math.max(0, this.py - 4);
    const lamp = this.ms.lamp;
    const storm = this.storm();
    const dark = Math.min(Math.max(lamp.maxDark, storm * 0.85), depth * 0.06 + storm * 0.7);
    if (dark > 0.02) {
      const lx = this.px * TW + 8 - camX, ly = this.py * TD + 4 - camY;
      const g = x.createRadialGradient(lx, ly, lamp.inner * (1 - storm * 0.5), lx, ly, lamp.outer * (1 - storm * 0.45));
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, `rgba(0,0,0,${dark})`);
      x.fillStyle = g;
      x.fillRect(0, 0, VW, VH);
    }
    if (storm > 0.01) {
      // blowing dust: a rust haze and streaks
      x.fillStyle = `rgba(150,70,35,${storm * 0.55})`;
      x.fillRect(0, 0, VW, VH);
      x.fillStyle = `rgba(230,150,95,${storm * 0.7})`;
      for (let i = 0; i < 70; i++) {
        const sx = ((i * 53 + this.t * 140) % (VW + 20)) - 10, sy = (i * 37) % VH;
        x.fillRect(sx | 0, sy, 4, 1);
      }
    }
    x.setTransform(1, 0, 0, 1, 0, 0);

    if (this.phase === "dead") this.drawDeath();
    this.drawHud();
  }

  /** Red failure screen while the rescue team is on its way. */
  private drawDeath(): void {
    const x = this.ctx;
    const k = Math.min(1, (3.2 - this.deadT) / 0.4);
    x.fillStyle = `rgba(150,0,10,${0.7 * k})`;
    x.fillRect(0, 0, W, H);
    x.fillStyle = `rgba(0,0,0,${0.35 * k})`;
    for (let y = 0; y < H; y += 2) x.fillRect(0, y, W, 1);
  }

  private drawLander(camX: number, camY: number): void {
    const p = this.map.pad;
    const cx = ((p.c1 + p.c2 + 1) / 2) * TW - camX;
    const feetY = (p.r - 1) * TD + 4 - camY;
    this.ctx.fillStyle = "rgba(0,0,0,.45)";
    this.ctx.fillRect(Math.round(cx - 12), Math.round(feetY - 1), 24, 3);
    drawShip(this.ctx, cx, feetY - 8 * 2 + 0.5, 0, state.hull, false, 2);
  }

  private drawHud(): void {
    if (this.phase === "dead") { $("mineHud").innerHTML = ""; return; }
    const o2 = this.o2 / this.o2Max;
    const bar = (f: number, low: boolean) => `<span class="fuelbar"><i style="width:${Math.max(0, f * 58)}px;${low ? "background:var(--bad)" : ""}"></i></span>`;
    const depthM = Math.max(0, Math.round((this.py - this.map.pad.r) * 4));
    $("mineHud").innerHTML = `
      <span>O₂${bar(o2, o2 < 0.25)}</span>
      <span class="${this.health < 40 ? "bad" : ""}">SUIT ${Math.max(0, Math.round(this.health))} %</span>
      ${this.def.env.cold > 0 ? `<span class="${this.heat < 25 ? "bad" : ""}">HEAT${bar(this.heat / 100, this.heat < 25)}</span>` : ""}
      ${this.def.env.radiation > 0 ? `<span class="${this.dose > 60 ? "bad" : ""}">RAD ${Math.round(this.dose)} %${this.doseRate() > 0.05 && !this.onPad() ? " ▲" : ""}</span>` : ""}
      <span class="${this.cargo.length >= this.ms.cargo ? "bad" : ""}">HOLD ${this.cargo.length}/${this.ms.cargo} · ${fmt(this.cargoValue())} CR</span>
      <span class="${this.bombsLeft === 0 ? "bad" : ""}">${this.ms.bomb.id === "plasma" ? "PLASMA" : "BOMBS"} ${this.bombsLeft}/${this.ms.bombs}</span>
      <span>DEPTH ${depthM} m</span>
      ${this.storm() > 0.3 ? `<span class="bad">DUST STORM</span>` : ""}
      ${this.onPad() ? `<span class="good">ON PAD · LIFT OFF WHEN READY</span>` : (o2 < 0.35 || this.heat < 25) && this.phase === "play" ? `<span class="bad">RETURN TO THE PAD</span>` : this.doseRate() > 1 ? `<span class="bad">DIG DOWN: RADIATION</span>` : ""}`;
  }
}
