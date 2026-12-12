// Mapa de posiciones: el grafo del simulador como tablero.
// A la izquierda las posiciones donde estás abajo, a la derecha donde estás arriba.

import type { Edge, MoveOption, PositionInfo } from "./types";

const COORDS: Record<string, [number, number]> = {
  de_pie: [300, 36],
  mi_guardia_cerrada: [180, 112],
  mi_guardia_abierta: [180, 192],
  mi_triangulo: [62, 152],
  su_100kg: [180, 272],
  su_montada: [180, 350],
  su_espalda: [62, 312],
  su_guardia_cerrada: [420, 112],
  su_guardia_abierta: [420, 192],
  su_triangulo: [538, 152],
  mi_100kg: [420, 272],
  mi_montada: [420, 350],
  mi_espalda: [538, 312],
  su_tortuga: [538, 232],
};

const SHORT: Record<string, string> = {
  de_pie: "De pie",
  mi_guardia_cerrada: "Mi guardia cerrada",
  mi_guardia_abierta: "Mi guardia abierta",
  mi_triangulo: "Mi triángulo",
  su_100kg: "Su 100 kg",
  su_montada: "Su montada",
  su_espalda: "Su espalda",
  su_guardia_cerrada: "Su guardia cerrada",
  su_guardia_abierta: "Su guardia abierta",
  su_triangulo: "Su triángulo",
  mi_100kg: "Mi 100 kg",
  mi_montada: "Mi montada",
  mi_espalda: "Mi espalda",
  su_tortuga: "Su tortuga",
};

export function shortLabel(id: string): string {
  return SHORT[id] ?? id;
}

function arrow(from: string, to: string, cls: string, extra = ""): string {
  const a = COORDS[from];
  const b = COORDS[to];
  if (!a || !b || from === to) return "";
  // Curva suave para que ida y vuelta no se pisen.
  const mx = (a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.12;
  const my = (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.12;
  return `<path class="edge ${cls}" ${extra} d="M${a[0]},${a[1]} Q${mx},${my} ${b[0]},${b[1]}" marker-end="url(#arrow-${cls.split(" ")[0]})"/>`;
}

export interface MapOptions {
  positions: PositionInfo[];
  current: string;
  options?: MoveOption[];
  path?: string[];
  edges?: Edge[];
  highlight?: string | null; // técnica bajo el mouse
}

export function positionMap(o: MapOptions): string {
  const lines: string[] = [];
  if (o.edges && !o.options && !o.path) {
    for (const e of o.edges.filter((e) => e.kind === "success")) lines.push(arrow(e.from, e.to, "faint"));
  }
  if (o.options) {
    for (const m of o.options) {
      const hl = o.highlight === m.id ? " hl" : "";
      if (m.fail_to && m.fail_to !== o.current) lines.push(arrow(o.current, m.fail_to, `fail${hl}`, `data-move="${m.id}"`));
      if (m.to) lines.push(arrow(o.current, m.to, `success${hl}`, `data-move="${m.id}"`));
    }
  }
  if (o.path) {
    for (let i = 0; i < o.path.length - 1; i++) lines.push(arrow(o.path[i], o.path[i + 1], "path"));
  }
  const targets = new Set((o.options ?? []).map((m) => m.to).filter(Boolean) as string[]);
  const visited = new Set(o.path ?? []);
  const nodes = o.positions
    .map((p) => {
      const [x, y] = COORDS[p.id] ?? [0, 0];
      const cls = [
        "node",
        p.side,
        p.id === o.current ? "current" : "",
        targets.has(p.id) ? "target" : "",
        visited.has(p.id) ? "visited" : "",
      ].join(" ");
      return `<g class="${cls}" data-pos="${p.id}"><rect x="${x - 58}" y="${y - 15}" width="116" height="30" rx="15"/><text x="${x}" y="${y + 4}">${shortLabel(p.id)}</text></g>`;
    })
    .join("");
  const marker = (id: string) =>
    `<marker id="arrow-${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="mk-${id}"/></marker>`;
  return `<svg class="pos-map" viewBox="0 0 600 380" role="img" aria-label="Mapa de posiciones">
    <defs>${["faint", "success", "fail", "path"].map(marker).join("")}</defs>
    <text class="side-title" x="120" y="16">Estás abajo</text>
    <text class="side-title" x="480" y="16">Estás arriba</text>
    ${lines.join("")}${nodes}</svg>`;
}
