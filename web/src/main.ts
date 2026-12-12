import "./styles.css";
import { loadEngine, type Engine } from "./engine";
import { positionArt } from "./positionArt";
import { positionMap, shortLabel } from "./positionMap";
import type { Edge, Info, LogEntry, MatchState, MoveOption, PositionInfo, RivalStyle } from "./types";

const BASE = import.meta.env.BASE_URL;
const app = document.getElementById("app")!;

const RIVALS: Record<RivalStyle, { title: string; text: string }> = {
  equilibrado: { title: "Equilibrado", text: "Un rival de tu nivel, sin un estilo marcado." },
  presiona: { title: "Presiona", text: "Empuja y busca pasar. Te deja más abiertas las sumisiones." },
  defensivo: { title: "Defensivo", text: "Se queda erguido y cerrado. Cuesta finalizar, pero habilita raspadas." },
};

const esc = (s: string | number) =>
  String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

declare global {
  interface Window {
    BJJ_FAST?: boolean; // los tests apagan las animaciones
  }
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, window.BJJ_FAST ? 0 : ms));

let engine: Engine;
let info: Info;
let edges: Edge[];
let positions: Map<string, PositionInfo>;
let state: MatchState;
let showAll = false;
let busy = false;

// ---------- Link para compartir ----------

function shareUrl(s: MatchState): string {
  const u = new URL(location.href);
  u.search = "";
  u.hash = "";
  u.searchParams.set("r", s.rival_style);
  u.searchParams.set("t", String(s.turns));
  u.searchParams.set("s", String(s.seed));
  u.searchParams.set("m", s.log.map((e) => e.move_id).join(","));
  return u.toString();
}

function fromUrl(): MatchState | null {
  const p = new URLSearchParams(location.search);
  const r = p.get("r") as RivalStyle | null;
  const t = Number(p.get("t"));
  const s = Number(p.get("s"));
  if (!r || !info.rival_styles.includes(r) || !t || !s) return null;
  try {
    return engine.replay(r, t, s, (p.get("m") ?? "").split(",").filter(Boolean));
  } catch {
    return null;
  }
}

// ---------- Pantallas ----------

function scoreboard(s: MatchState): string {
  return `<div class="scoreboard">
    <div class="side me"><span class="who">Vos</span><span class="pts" data-testid="my-points">${s.my_points}</span><span class="adv">${s.my_adv} ventaja${s.my_adv === 1 ? "" : "s"}</span></div>
    <div class="clock"><span class="turn" data-testid="turn">Turno ${s.over ? s.log.length : s.turn} de ${s.turns}</span><span class="rival-style">Rival ${esc(RIVALS[s.rival_style].title.toLowerCase())}</span></div>
    <div class="side rival"><span class="who">Rival</span><span class="pts" data-testid="rival-points">${s.rival_points}</span><span class="adv">${s.rival_adv} ventaja${s.rival_adv === 1 ? "" : "s"}</span></div>
  </div>`;
}

function renderHome(): void {
  document.title = "BJJ Sim";
  app.innerHTML = `<section class="home">
    <h1>Una lucha de BJJ, turno a turno, con un registro de técnicas</h1>
    <p class="lead">Cada turno elegís una técnica. Se tira un número del 1 al 100 y la chance de que salga
    depende del nivel de dominio de cada técnica en un registro de entrenamiento. ${info.techniques} técnicas, puntaje IBJJF y un detalle para aprender en cada turno.</p>
    <h2>Elegí el rival</h2>
    <div class="rivals">${info.rival_styles
      .map(
        (r, i) => `<label class="rival-card"><input type="radio" name="rival" value="${r}" ${i === 0 ? "checked" : ""}/>
        <strong>${RIVALS[r].title}</strong><span>${RIVALS[r].text}</span></label>`,
      )
      .join("")}</div>
    <h2>Duración</h2>
    <div class="turns">${[6, 8, 10]
      .map((t) => `<label class="pill"><input type="radio" name="turns" value="${t}" ${t === 8 ? "checked" : ""}/><span>${t} turnos</span></label>`)
      .join("")}</div>
    <button class="primary big" id="start" data-testid="start">Empezar la lucha</button>
    <details class="how"><summary>Cómo se calcula la chance</summary>
      <table>${Object.entries(info.levels)
        .map(([lvl, p]) => `<tr><td>${esc(lvl)}</td><td>${p}%</td></tr>`)
        .join("")}<tr><td>Movimiento que no está en el registro</td><td>40%</td></tr></table>
      <p class="muted">El estilo del rival suma o resta algunos puntos. Si fallás por poco una técnica de ataque, ganás una ventaja.</p>
    </details>
    <h2>El mapa de posiciones</h2>
    ${positionMap({ positions: info.positions, current: "de_pie", edges })}
  </section>`;
  app.querySelector<HTMLButtonElement>("#start")!.onclick = () => {
    const rival = app.querySelector<HTMLInputElement>('input[name="rival"]:checked')!.value as RivalStyle;
    const turns = Number(app.querySelector<HTMLInputElement>('input[name="turns"]:checked')!.value);
    state = engine.newMatch(rival, turns);
    history.replaceState(null, "", location.pathname);
    showAll = false;
    renderFight();
  };
}

function optionCard(m: MoveOption, i: number): string {
  const tag = m.in_register ? `<span class="tag">${esc(m.level ?? "")}</span>` : `<span class="tag warn">No está en el registro</span>`;
  return `<button class="option ${m.is_submission ? "sub" : ""}" data-move="${m.id}" data-testid="option" data-index="${i}">
    <span class="opt-name">${esc(m.name)}</span>
    <span class="opt-meta">${tag}<span class="gain">Si sale: ${esc(m.gain)}</span></span>
    <span class="prob"><span class="bar"><span style="width:${m.prob}%"></span></span><strong>${m.prob}%</strong></span>
  </button>`;
}

function timeline(log: LogEntry[]): string {
  if (!log.length) return "";
  return `<ol class="timeline">${log
    .map(
      (e) => `<li class="${e.success ? "ok" : "ko"}" title="${esc(e.result)}"><span class="t">${e.turn}</span>${esc(shortLabel(e.position))} → ${esc(e.move_name)}</li>`,
    )
    .join("")}</ol>`;
}

function renderFight(highlight: string | null = null): void {
  document.title = `Turno ${state.turn} · BJJ Sim`;
  const pos = positions.get(state.position)!;
  const opts = state.options;
  const shown = showAll ? opts : opts.slice(0, 3);
  app.innerHTML = `<section class="fight">
    ${scoreboard(state)}
    <div class="fight-grid">
      <div class="board">
        <div class="where">
          ${positionArt(state.position, state.position_label, pos.side, BASE)}
          <div><span class="muted">Dónde estás</span><h2 data-testid="position">${esc(state.position_label)}</h2></div>
        </div>
        ${positionMap({ positions: info.positions, current: state.position, options: shown, highlight })}
        <p class="legend"><span class="lg success"></span>si sale <span class="lg fail"></span>si no sale</p>
      </div>
      <div class="moves">
        <h3>¿Qué hacés?</h3>
        <div class="options">${shown.map(optionCard).join("")}</div>
        ${opts.length > 3 && !showAll ? `<button class="link" id="more">Otra cosa (ver las ${opts.length} opciones)</button>` : ""}
        <div id="turn-result"></div>
      </div>
    </div>
    ${timeline(state.log)}
  </section>`;

  app.querySelectorAll<HTMLButtonElement>(".option").forEach((b) => {
    b.onclick = () => playMove(b.dataset.move!);
    b.onmouseenter = () => highlightMove(b.dataset.move!);
    b.onmouseleave = () => highlightMove(null);
  });
  const more = app.querySelector<HTMLButtonElement>("#more");
  if (more) more.onclick = () => ((showAll = true), renderFight());
}

function highlightMove(id: string | null): void {
  if (busy) return;
  app.querySelectorAll<SVGPathElement>(".pos-map .edge").forEach((p) => {
    p.classList.toggle("hl", !!id && p.dataset.move === id);
    p.classList.toggle("dim", !!id && p.dataset.move !== id);
  });
}

async function playMove(moveId: string): Promise<void> {
  if (busy) return;
  busy = true;
  const { entry, state: next } = engine.play(moveId);
  app.querySelectorAll<HTMLButtonElement>(".option, #more").forEach((b) => {
    b.disabled = true;
    b.classList.toggle("chosen", b.dataset.move === moveId);
  });
  const box = app.querySelector("#turn-result")!;
  box.innerHTML = `<div class="roll" data-testid="roll">
      <div class="roll-track"><div class="roll-zone" style="width:${entry.prob}%"></div><div class="roll-marker" style="left:0%"><span>?</span></div></div>
      <div class="roll-scale"><span>1</span><span>Necesitás ${entry.prob} o menos</span><span>100</span></div>
    </div>`;
  await wait(60);
  const marker = box.querySelector<HTMLElement>(".roll-marker")!;
  marker.style.left = `${entry.roll}%`;
  await wait(900);
  marker.querySelector("span")!.textContent = String(entry.roll);
  marker.classList.add(entry.success ? "ok" : "ko");
  box.insertAdjacentHTML(
    "beforeend",
    `<div class="outcome ${entry.success ? "ok" : "ko"}" data-testid="outcome">
      <p class="result">${esc(entry.result)}</p>
      ${entry.score ? `<p class="score">${esc(entry.score)}</p>` : ""}
      <div class="lesson"><span>Qué aprender acá</span><p>${esc(entry.lesson)}</p></div>
      <button class="primary" id="next" data-testid="next">${next.over ? "Ver el resumen" : "Siguiente turno"}</button>
    </div>`,
  );
  state = next;
  // El marcador se actualiza ya, aunque el tablero espere al siguiente turno.
  app.querySelector(".scoreboard")!.outerHTML = scoreboard(state);
  const btn = box.querySelector<HTMLButtonElement>("#next")!;
  btn.focus();
  btn.onclick = () => {
    busy = false;
    showAll = false;
    if (state.over) renderSummary();
    else renderFight();
  };
}

function renderSummary(): void {
  document.title = `${state.winner} · BJJ Sim`;
  const won = state.winner?.startsWith("Ganaste");
  const tie = state.winner === "Empate";
  history.replaceState(null, "", shareUrl(state));
  app.innerHTML = `<section class="summary">
    <div class="verdict ${won ? "ok" : tie ? "tie" : "ko"}">
      <h1 data-testid="winner">${esc(state.winner ?? "")}</h1>
      <p>Puntos ${state.my_points} a ${state.rival_points} · Ventajas ${state.my_adv} a ${state.rival_adv} · Rival ${esc(RIVALS[state.rival_style].title.toLowerCase())}</p>
    </div>
    <div class="summary-grid">
      <div>
        <h2>El camino de la lucha</h2>
        ${positionMap({ positions: info.positions, current: state.position, path: state.path })}
      </div>
      <div>
        <h2>Turno a turno</h2>
        <table class="log" data-testid="log"><thead><tr><th>T</th><th>Técnica</th><th>%</th><th>Tirada</th><th></th></tr></thead><tbody>
        ${state.log
          .map(
            (e) => `<tr class="${e.success ? "ok" : "ko"}"><td>${e.turn}</td><td>${esc(e.move_name)}<small>${esc(e.position_label)}</small></td><td>${e.prob}</td><td>${e.roll}</td><td>${e.success ? "Salió" : "No salió"}</td></tr>`,
          )
          .join("")}</tbody></table>
        ${
          state.suggestions.length
            ? `<h2>Para el registro de técnicas</h2><ul class="suggestions" data-testid="suggestions">${state.suggestions.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>`
            : ""
        }
      </div>
    </div>
    <div class="actions">
      <button class="primary" id="again" data-testid="again">Otra lucha</button>
      <button id="share" data-testid="share">Copiar el link de esta lucha</button>
      <span id="share-msg" class="muted" role="status"></span>
    </div>
  </section>`;
  app.querySelector<HTMLButtonElement>("#again")!.onclick = () => {
    history.replaceState(null, "", location.pathname);
    renderHome();
  };
  app.querySelector<HTMLButtonElement>("#share")!.onclick = async () => {
    const msg = app.querySelector("#share-msg")!;
    try {
      await navigator.clipboard.writeText(shareUrl(state));
      msg.textContent = "Link copiado. Quien lo abra ve esta misma lucha.";
    } catch {
      msg.textContent = shareUrl(state);
    }
  };
}

// ---------- Arranque ----------

async function start(): Promise<void> {
  try {
    engine = await loadEngine(BASE);
    info = engine.info();
    edges = engine.graph();
    positions = new Map(info.positions.map((p) => [p.id, p]));
    document.getElementById("version")!.textContent = `v${info.version}`;
    const shared = fromUrl();
    if (shared) {
      state = shared;
      if (state.over) renderSummary();
      else renderFight();
    } else {
      renderHome();
    }
    document.body.dataset.ready = "1";
  } catch (err) {
    console.error(err);
    app.innerHTML = `<section class="loading error"><p>No se pudo cargar el simulador.</p><p class="muted">${esc(String(err))}</p>
      <button class="primary" onclick="location.reload()">Reintentar</button></section>`;
    document.body.dataset.ready = "error";
  }
}

void start();
