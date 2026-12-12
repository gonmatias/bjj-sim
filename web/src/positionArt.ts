// Imágenes de las posiciones.
//
// Primera versión: figuras esquemáticas en SVG, una por posición, dibujadas por
// web/scripts/draw-positions.mjs (vos en azul, el rival en naranja).
// Para cambiar una imagen, reemplazá web/public/img/positions/<id>.svg (o usá .png / .webp y
// cambiá el nombre en ART). Si una posición no está en ART, se muestra un dibujo genérico.

import type { Side } from "./types";

export const ART: Record<string, string> = {
  de_pie: "de_pie.svg",
  mi_guardia_cerrada: "mi_guardia_cerrada.svg",
  mi_guardia_abierta: "mi_guardia_abierta.svg",
  mi_triangulo: "mi_triangulo.svg",
  su_guardia_cerrada: "su_guardia_cerrada.svg",
  su_guardia_abierta: "su_guardia_abierta.svg",
  su_triangulo: "su_triangulo.svg",
  mi_100kg: "mi_100kg.svg",
  su_100kg: "su_100kg.svg",
  mi_montada: "mi_montada.svg",
  su_montada: "su_montada.svg",
  mi_espalda: "mi_espalda.svg",
  su_espalda: "su_espalda.svg",
  su_tortuga: "su_tortuga.svg",
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Dibujo genérico: dos figuras, la de arriba es quien domina la posición. */
function placeholder(side: Side): string {
  const me = "var(--me)";
  const rival = "var(--rival)";
  const [top, bottom] = side === "theirs" ? [rival, me] : side === "mine" ? [me, rival] : [me, rival];
  const standing = side === "neutral";
  if (standing) {
    return `<svg viewBox="0 0 120 80" aria-hidden="true">
      <circle cx="42" cy="18" r="8" fill="${top}"/><rect x="36" y="28" width="12" height="34" rx="6" fill="${top}"/>
      <circle cx="78" cy="18" r="8" fill="${bottom}"/><rect x="72" y="28" width="12" height="34" rx="6" fill="${bottom}"/>
      <line x1="10" y1="66" x2="110" y2="66" stroke="var(--line)" stroke-width="2"/></svg>`;
  }
  return `<svg viewBox="0 0 120 80" aria-hidden="true">
    <circle cx="24" cy="56" r="8" fill="${bottom}"/><rect x="34" y="50" width="70" height="12" rx="6" fill="${bottom}"/>
    <circle cx="34" cy="34" r="8" fill="${top}"/><rect x="44" y="28" width="56" height="12" rx="6" fill="${top}"/>
    <line x1="10" y1="66" x2="110" y2="66" stroke="var(--line)" stroke-width="2"/></svg>`;
}

export function positionArt(id: string, label: string, side: Side, baseUrl: string): string {
  const file = ART[id];
  if (file) {
    return `<img class="art-img" src="${baseUrl}img/positions/${esc(file)}" alt="${esc(label)}" />`;
  }
  return `<div class="art-placeholder" data-side="${side}">${placeholder(side)}</div>`;
}
