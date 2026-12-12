// Prueba de punta a punta del sitio armado (dist/), sin navegador:
// jsdom hace de página y Pyodide corre el motor de Python en Node, igual que en el navegador.
// Juega luchas completas con clicks, revisa el resumen y que el link compartido repita la lucha.
//
//   npm run build && npm test

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";
import { loadPyodide } from "pyodide";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(web, "dist");
const bundle = join(dist, "assets", readdirSync(join(dist, "assets")).find((f) => f.endsWith(".js")));
const pyodideDir = join(web, "node_modules", "pyodide");

let pyodidePromise; // Pyodide se carga una vez; cada página nueva reimporta el motor
let failures = 0;
const check = (cond, msg) => {
  if (!cond) {
    failures++;
    console.error("  FALLA:", msg);
  }
};

async function openPage(search = "") {
  const html = readFileSync(join(dist, "index.html"), "utf8");
  const dom = new JSDOM(html, { url: `http://localhost/bjj-sim/${search}`, pretendToBeVisual: true });
  const w = dom.window;
  w.BJJ_FAST = true;
  w.loadPyodide = async () => {
    pyodidePromise ??= loadPyodide({ indexURL: pyodideDir });
    const py = await pyodidePromise;
    py.runPython("import sys\nfor m in [m for m in sys.modules if m.startswith('bjjsim')]: del sys.modules[m]");
    return py;
  };
  w.fetch = async (url) => {
    const path = new URL(url, w.location.href).pathname.replace(/^\/bjj-sim\//, "");
    const body = readFileSync(join(dist, path), "utf8");
    return { ok: true, text: async () => body, json: async () => JSON.parse(body) };
  };
  for (const k of ["window", "document", "location", "history", "navigator", "MutationObserver", "Node", "Element", "HTMLElement"]) {
    Object.defineProperty(globalThis, k, { value: w[k], configurable: true, writable: true });
  }
  globalThis.fetch = w.fetch;
  await import(`${pathToFileURL(bundle).href}?page=${Math.random()}`);
  for (let i = 0; i < 600 && !w.document.body.dataset.ready; i++) await new Promise((r) => setTimeout(r, 100));
  check(w.document.body.dataset.ready === "1", `la página cargó (${w.document.body.dataset.ready})`);
  return w;
}

const tick = () => new Promise((r) => setTimeout(r, 5));
async function until(w, sel) {
  for (let i = 0; i < 200; i++) {
    const el = w.document.querySelector(sel);
    if (el) return el;
    await tick();
  }
  throw new Error(`No apareció ${sel}`);
}
const num = (w, id) => Number(w.document.querySelector(`[data-testid="${id}"]`).textContent);

async function playFight(w, rival, turns, pick) {
  const d = w.document;
  d.querySelector(`input[name="rival"][value="${rival}"]`).checked = true;
  d.querySelector(`input[name="turns"][value="${turns}"]`).checked = true;
  d.querySelector('[data-testid="start"]').click();
  let played = 0;
  while (true) {
    await until(w, '[data-testid="position"]');
    check(d.querySelector(".pos-map .node.current"), "el mapa marca la posición actual");
    const art = d.querySelector(".where img.art-img");
    check(art && existsSync(join(dist, art.getAttribute("src"))), "la posición tiene su figura SVG");
    if (pick === "more" && d.querySelector("#more")) {
      d.querySelector("#more").click();
      await tick();
    }
    const opts = [...d.querySelectorAll('[data-testid="option"]')];
    check(opts.length > 0, "hay opciones para elegir");
    const choice = pick === "first" ? opts[0] : pick === "last" || pick === "more" ? opts[opts.length - 1] : opts[played % opts.length];
    choice.click();
    const next = await until(w, '[data-testid="next"]');
    const roll = d.querySelector(".roll-marker span").textContent;
    check(/^\d+$/.test(roll) && +roll >= 1 && +roll <= 100, `la tirada es un número de 1 a 100 (${roll})`);
    check(d.querySelector(".lesson p").textContent.length > 0, "se muestra qué aprender");
    played++;
    const last = next.textContent.includes("resumen");
    next.click();
    if (last) break;
    check(played < turns, "la lucha no pasa de los turnos pedidos");
    if (played > turns) break;
  }
  const winner = await until(w, '[data-testid="winner"]');
  const rows = d.querySelectorAll('[data-testid="log"] tbody tr').length;
  check(rows === played, `el resumen tiene un renglón por turno (${rows} de ${played})`);
  check(rows <= turns, "no hay más turnos que los pedidos");
  check(/^(Ganaste|Perdiste|Empate)/.test(winner.textContent), `hay resultado (${winner.textContent})`);
  check(w.location.search.includes("s="), "la URL guarda la lucha para compartir");
  return { winner: winner.textContent, rows, url: w.location.href, table: d.querySelector('[data-testid="log"]').textContent };
}

console.log("Sitio:", dist);
const distText = readdirSync(join(dist, "py", "data")).map((f) => readFileSync(join(dist, "py", "data", f), "utf8")).join("");
check(!distText.includes("notion.com") && !distText.includes("notion_url"), "ningún link a Notion en el sitio");

const results = [];
const plans = [
  ["equilibrado", 8, "first"],
  ["presiona", 8, "last"],
  ["defensivo", 10, "more"],
  ["equilibrado", 6, "cycle"],
  ["presiona", 10, "cycle"],
  ["defensivo", 6, "first"],
];
let w = await openPage();
check(w.document.querySelector("#version").textContent === "v0.2.0", "muestra la versión v0.2.0");
check(w.document.querySelector(".badge")?.textContent === "versión de prueba", "dice que es una versión de prueba");
check(w.document.querySelectorAll(".pos-map .node").length === 14, "el mapa de inicio tiene las 14 posiciones");
for (const [rival, turns, pick] of plans) {
  const r = await playFight(w, rival, turns, pick);
  console.log(`  ${rival.padEnd(11)} ${String(turns).padStart(2)} turnos, elige ${pick.padEnd(5)} → ${r.winner} en ${r.rows} turnos`);
  results.push(r);
  w.document.querySelector('[data-testid="again"]').click();
  await until(w, '[data-testid="start"]');
}

// El link compartido abre la misma lucha.
for (const r of results.slice(0, 3)) {
  const shared = await openPage(new URL(r.url).search);
  const winner = await until(shared, '[data-testid="winner"]');
  check(winner.textContent === r.winner, "el link compartido da el mismo resultado");
  check(shared.document.querySelector('[data-testid="log"]').textContent === r.table, "el link compartido repite cada turno");
}
console.log("  links compartidos: repiten la lucha");

// Un link roto no rompe la página: vuelve al inicio.
const broken = await openPage("?r=nada&t=8&s=1&m=x");
check(broken.document.querySelector('[data-testid="start"]'), "un link roto vuelve al inicio");

if (failures) {
  console.error(`\n${failures} chequeos fallaron`);
  process.exit(1);
}
console.log("\nTodo bien.");
process.exit(0);
