# BJJ Sim

Simulador de luchas de Brazilian Jiu-Jitsu por turnos, armado con **mis propias técnicas**,
las que voy registrando en Notion ("BJJ - Registro de Técnicas").

Cada lucha es como una partida de ajedrez: en cada turno elegís una técnica, se tira un dado
de 1 a 100 y la chance de que salga depende de cuánto la domino. Si sale, avanzo de posición
o sumo puntos; si no, el rival saca provecho. Al final hay un resumen y sugerencias para
actualizar mi registro en Notion.

## Cómo jugar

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
tests/                 consistencia del grafo y luchas de prueba
```

Ver [ROADMAP.md](ROADMAP.md) para las próximas versiones y [CHANGELOG.md](CHANGELOG.md)
para lo que cambió en cada una.
