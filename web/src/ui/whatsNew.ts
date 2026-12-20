/**
 * "What's new" window. Reads CHANGELOG.md at build time and shows each version's
 * "For players" list. Opens once by itself after an update, for players who had played before.
 */
import changelog from "../../../CHANGELOG.md?raw";
import { $, esc } from "../core/util";

export const VERSION = __APP_VERSION__;
const SEEN_KEY = "kantama-seen-version";
const RELEASES_URL = "https://github.com/marGoira/marGoira.github.io/releases";

interface Item { text: string; sub: Item[] }
interface Release { version: string; date: string; items: Item[] }

/** Parses "## [x.y.z] - date" sections and their "### For players" bullet list. */
export function parseChangelog(text: string): Release[] {
  const out: Release[] = [];
  let cur: Release | null = null;
  let inPlayers = false;
  for (const line of text.split("\n")) {
    const head = line.match(/^## \[(\d+\.\d+\.\d+)\](?: - (\S+))?/);
    if (head) {
      cur = { version: head[1], date: head[2] ?? "", items: [] };
      out.push(cur);
      inPlayers = false;
      continue;
    }
    if (!cur) continue;
    if (line.startsWith("### ")) { inPlayers = /for players/i.test(line); continue; }
    if (!inPlayers) continue;
    if (line.startsWith("- ")) cur.items.push({ text: line.slice(2).trim(), sub: [] });
    else if (/^\s+- /.test(line) && cur.items.length) cur.items[cur.items.length - 1].sub.push({ text: line.trim().slice(2), sub: [] });
  }
  return out;
}

/** Tiny inline markdown: **bold**, *italic*, `code`. Escapes everything else. */
const inline = (s: string) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\*(.+?)\*/g, "<i>$1</i>")
    .replace(/`(.+?)`/g, "<code>$1</code>");

const fmtDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : iso;
};

const releases = parseChangelog(changelog);

function render(): void {
  $("newsBody").innerHTML = releases.map((r, i) => `
    <section class="news-release">
      <h3>v${r.version}${i === 0 ? ' <span class="label amber">Latest</span>' : ""}</h3>
      ${r.date ? `<p class="hint">${esc(fmtDate(r.date))}</p>` : ""}
      <ul>${r.items.map((it) => `<li>${inline(it.text)}${it.sub.length ? `<ul>${it.sub.map((s) => `<li>${inline(s.text)}</li>`).join("")}</ul>` : ""}</li>`).join("")}</ul>
    </section>`).join("");
  $<HTMLAnchorElement>("newsAll").href = RELEASES_URL;
}

export function openWhatsNew(): void {
  render();
  $("news").hidden = false;
  $("newsClose").focus();
  try { localStorage.setItem(SEEN_KEY, VERSION); } catch { /* storage unavailable */ }
}

export function closeWhatsNew(): void {
  $("news").hidden = true;
}

/**
 * Wires the footer button and shows the window once after an update.
 * `returning` = the player has played before, so a brand new player is not greeted by a changelog.
 */
export function initWhatsNew(returning: boolean, autoOpen: boolean): void {
  $("version").textContent = `v${VERSION} · What's new`;
  $("version").onclick = openWhatsNew;
  $("newsClose").onclick = closeWhatsNew;
  $("news").addEventListener("pointerdown", (e) => { if (e.target === e.currentTarget) closeWhatsNew(); });
  addEventListener("keydown", (e) => { if (e.code === "Escape" && !$("news").hidden) closeWhatsNew(); });

  let seen: string | null = null;
  try { seen = localStorage.getItem(SEEN_KEY); } catch { /* storage unavailable */ }
  if (seen === VERSION) return;
  if (autoOpen && (seen || returning)) openWhatsNew();
  else { try { localStorage.setItem(SEEN_KEY, VERSION); } catch { /* storage unavailable */ } }
}
