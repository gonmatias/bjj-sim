# BJJ Sim

Simulador de luchas de Brazilian Jiu-Jitsu por turnos, armado con **mis propias técnicas**,
las que voy registrando en Notion ("BJJ - Registro de Técnicas").

Cada lucha es como una partida de ajedrez: en cada turno elegís una técnica, se tira un dado
de 1 a 100 y la chance de que salga depende de cuánto la domino. Si sale, avanzo de posición
o sumo puntos; si no, el rival saca provecho. Al final hay un resumen y sugerencias para
actualizar mi registro en Notion.

## Jugar en la web (v0.2)

La web corre **el mismo motor de Python** dentro del navegador con [Pyodide](https://pyodide.org),
como un sitio estático, sin servidor. Tiene tres pantallas:

- **Inicio:** elegís el estilo del rival y cuántos turnos dura la lucha.
- **Lucha:** marcador, la figura de la posición, el mapa de posiciones con a dónde lleva cada
  opción (verde si sale, rojo punteado si no), las técnicas con su chance y la tirada de 1 a 100
  con "Qué aprender acá".
- **Resumen:** resultado, el camino de la lucha sobre el mapa, turno a turno, sugerencias para el
  registro y un link para compartir esa misma lucha (guarda la semilla y las técnicas elegidas).

```bash
cd web
npm install
npm run dev        # abre la web en http://localhost:5173
npm run build      # arma el sitio en web/dist
npm test           # juega luchas completas contra el sitio armado
```

## Jugar en la terminal

Requiere Python 3.10 o superior, sin dependencias externas.

```bash
python -m bjjsim                       # lucha interactiva de 8 turnos
python -m bjjsim --rival presiona      # rival que presiona (también: defensivo, equilibrado)
python -m bjjsim --auto --seed 3       # juega sola, útil para ver una lucha de ejemplo
python -m unittest discover            # tests
```

## Reglas (v0.1)

- **Puntaje IBJJF Gi:** derribo o raspada 2, pase de guardia 3, montada o espalda 4.
  La sumisión gana directo. Empate en puntos: deciden las ventajas; si no, empate.
- **Chance de éxito según el "Nivel de dominio" en Notion:**

  | Nivel | Chance |
  |---|---|
  | Recién vista | 30% |
  | La entiendo | 50% |
  | La practiqué (drilling) | 65% |
  | La uso en sparring | 80% |
  | La domino | 90% |
  | Movimiento que no está en el registro | 40% |

- **Contexto del rival:** un rival que presiona hace más fácil sumisiones como el brazo
  estirado; uno defensivo, erguido, las hace más difíciles pero habilita la raspada con derribo.
- **Ventajas:** fallar por poco una técnica ofensiva da una ventaja; quedar en una posición
  dominante del rival le da una a él.
- **Qué aprender acá:** después de cada turno se muestra el detalle clave de esa técnica,
  resumido de mis notas.

## Cómo está armado

El BJJ se modela como un **grafo**: las posiciones son nodos y las técnicas son aristas con
probabilidad de éxito y un resultado si fallan.

```
data/techniques.json   técnicas exportadas de Notion + cómo encajan en el grafo
bjjsim/positions.py    las 14 posiciones (siempre vistas desde mí)
bjjsim/engine.py       probabilidades, tiradas, puntaje, ventajas y sugerencias
bjjsim/cli.py          la lucha por turnos en la terminal
bjjsim/web_api.py      el puente entre el motor y la web (todo entra y sale como JSON)
tests/                 consistencia del grafo y luchas de prueba
web/src/               las pantallas, en TypeScript
web/public/img/        las figuras SVG de cada posición
web/scripts/           copia el motor al sitio y dibuja las figuras
web/tests/e2e.mjs      luchas completas jugadas con clicks sobre el sitio armado
```

El motor no se duplica: en cada build, `web/scripts/copy-engine.mjs` copia `bjjsim/` y
`data/techniques.json` al sitio. Las figuras salen de `web/scripts/draw-positions.mjs`; para
cambiar una, se reemplaza su SVG (ver `web/src/positionArt.ts`).

Los links a las páginas de Notion no están en el repo: se guardan aparte en
`data/notion_links.json`, que queda fuera de git.

Ver [ROADMAP.md](ROADMAP.md) para las próximas versiones y [CHANGELOG.md](CHANGELOG.md)
para lo que cambió en cada una.
