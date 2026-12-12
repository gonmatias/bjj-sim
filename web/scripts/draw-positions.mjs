// Dibuja las 14 posiciones como figuras esquemáticas en SVG (primera versión de las imágenes).
// Vos en azul, el rival en naranja. Cada posición "su_*" es la misma pose que la "mi_*" con los colores al revés.
//
//   node scripts/draw-positions.mjs   → escribe public/img/positions/<id>.svg
//
// Para cambiar una imagen a mano, editá el SVG y sacá su posición de este script (o dejá de correrlo).

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "img", "positions");
mkdirSync(out, { recursive: true });

const ME = "#2563c9";
const RIVAL = "#d4572a";

/** Una figura: cabeza, tronco grueso y extremidades como líneas con puntas redondas. */
function fig(color, { head, torso, limbs }) {
  const line = (pts, w) =>
    `<polyline points="${pts.map((p) => p.join(",")).join(" ")}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<g>${limbs.map((l) => line(l, 7)).join("")}${line(torso, 13)}<circle cx="${head[0]}" cy="${head[1]}" r="8.5" fill="${color}"/></g>`;
}

const lying = { head: [20, 79], torso: [[32, 80], [70, 79]] };

// Cada pose: [abajo/atrás, arriba/adelante] y en qué orden se dibujan.
const POSES = {
  standing: (a, b) => [
    fig(a, { head: [58, 22], torso: [[60, 33], [62, 60]], limbs: [[[62, 60], [55, 88]], [[62, 60], [71, 88]], [[60, 37], [80, 42]], [[60, 37], [76, 52]]] }),
    fig(b, { head: [102, 22], torso: [[100, 33], [98, 60]], limbs: [[[98, 60], [105, 88]], [[98, 60], [89, 88]], [[100, 37], [82, 44]], [[100, 37], [84, 54]]] }),
  ],
  closedGuard: (bottom, top) => [
    fig(top, { head: [84, 37], torso: [[89, 47], [103, 70]], limbs: [[[103, 70], [90, 86], [122, 88]], [[89, 50], [66, 70]], [[89, 50], [74, 72]]] }),
    fig(bottom, { ...lying, limbs: [[[70, 79], [94, 60], [112, 70]], [[70, 79], [96, 66], [108, 76]], [[36, 78], [62, 58]], [[36, 78], [70, 62]]] }),
  ],
  openGuard: (bottom, top) => [
    fig(top, { head: [94, 26], torso: [[97, 37], [104, 64]], limbs: [[[104, 64], [96, 76], [100, 88]], [[104, 64], [116, 76], [114, 88]], [[97, 41], [80, 58]]] }),
    fig(bottom, { ...lying, limbs: [[[70, 79], [82, 56], [102, 62]], [[70, 79], [88, 72], [96, 84]], [[36, 78], [62, 60]], [[36, 78], [80, 56]]] }),
  ],
  triangle: (bottom, top) => [
    fig(top, { head: [74, 52], torso: [[84, 56], [104, 70]], limbs: [[[104, 70], [92, 86], [124, 88]], [[84, 58], [56, 74]]] }),
    fig(bottom, { ...lying, limbs: [[[70, 79], [70, 46], [90, 42]], [[70, 79], [94, 54], [72, 42]], [[36, 78], [70, 64]]] }),
  ],
  sideControl: (bottom, top) => [
    fig(bottom, { ...lying, limbs: [[[70, 79], [100, 84], [132, 87]], [[70, 79], [98, 74], [126, 84]], [[34, 78], [44, 64]]] }),
    fig(top, { head: [30, 60], torso: [[42, 66], [66, 70]], limbs: [[[66, 70], [78, 87], [100, 88]], [[66, 70], [86, 82]], [[44, 66], [26, 74]], [[44, 66], [50, 80]]] }),
  ],
  mount: (bottom, top) => [
    fig(bottom, { ...lying, limbs: [[[70, 79], [102, 84], [134, 87]], [[70, 79], [96, 72], [124, 86]], [[34, 78], [46, 66]]] }),
    fig(top, { head: [62, 30], torso: [[62, 42], [64, 70]], limbs: [[[64, 70], [48, 84], [30, 88]], [[64, 70], [80, 84], [70, 88]], [[62, 46], [44, 70]], [[62, 46], [52, 72]]] }),
  ],
  back: (front, behind) => [
    fig(behind, { head: [40, 36], torso: [[42, 48], [44, 84]], limbs: [[[44, 84], [78, 70], [90, 82]], [[44, 84], [80, 80], [96, 88]], [[44, 52], [80, 56]]] }),
    fig(front, { head: [70, 44], torso: [[70, 56], [74, 84]], limbs: [[[74, 84], [104, 76], [128, 87]], [[74, 84], [106, 84], [132, 88]], [[70, 60], [88, 70]]] }),
  ],
  turtle: (bottom, top) => [
    fig(bottom, { head: [56, 72], torso: [[68, 64], [100, 62]], limbs: [[[70, 64], [68, 87]], [[76, 64], [80, 87]], [[100, 62], [102, 86], [124, 88]]] }),
    fig(top, { head: [70, 44], torso: [[80, 50], [114, 54]], limbs: [[[114, 54], [118, 86], [138, 88]], [[82, 52], [80, 70]], [[82, 52], [94, 70]]] }),
  ],
};

const SCENES = {
  de_pie: ["standing", ME, RIVAL, "De pie"],
  mi_guardia_cerrada: ["closedGuard", ME, RIVAL, "Estás abajo, con tu guardia cerrada"],
  mi_guardia_abierta: ["openGuard", ME, RIVAL, "Estás abajo, con la guardia abierta"],
  mi_triangulo: ["triangle", ME, RIVAL, "Tenés el triángulo armado"],
  su_guardia_cerrada: ["closedGuard", RIVAL, ME, "Estás arriba, dentro de su guardia cerrada"],
  su_guardia_abierta: ["openGuard", RIVAL, ME, "Estás arriba, frente a su guardia abierta"],
  su_triangulo: ["triangle", RIVAL, ME, "Estás atrapado en su triángulo"],
  mi_100kg: ["sideControl", RIVAL, ME, "Estás arriba en 100 kg"],
  su_100kg: ["sideControl", ME, RIVAL, "Estás abajo, él tiene 100 kg"],
  mi_montada: ["mount", RIVAL, ME, "Estás montado"],
  su_montada: ["mount", ME, RIVAL, "Estás abajo, él te montó"],
  mi_espalda: ["back", RIVAL, ME, "Tenés su espalda"],
  su_espalda: ["back", ME, RIVAL, "Él tiene tu espalda"],
  su_tortuga: ["turtle", RIVAL, ME, "Él está en tortuga y vos arriba"],
};

for (const [id, [pose, a, b, title]] of Object.entries(SCENES)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100" role="img" aria-label="${title}">
<title>${title}</title>
<line x1="6" y1="94" x2="154" y2="94" stroke="#b9b4a9" stroke-width="2" stroke-linecap="round"/>
${POSES[pose](a, b).join("\n")}
</svg>
`;
  writeFileSync(join(out, `${id}.svg`), svg);
}
console.log(`${Object.keys(SCENES).length} posiciones dibujadas en public/img/positions`);
