"""Posiciones del simulador, siempre vistas desde vos (el jugador).

Cada posición es un nodo del grafo. Las técnicas son las aristas: llevan
de una posición a otra con una probabilidad de éxito.
"""

POSITIONS = {
    "de_pie": "De pie",
    "mi_guardia_cerrada": "Estás abajo, con tu guardia cerrada",
    "mi_guardia_abierta": "Estás abajo, con la guardia abierta",
    "su_guardia_cerrada": "Estás arriba, dentro de su guardia cerrada",
    "su_guardia_abierta": "Estás arriba, frente a su guardia abierta",
    "mi_100kg": "Estás arriba en 100 kg (side control)",
    "su_100kg": "Estás abajo, él tiene 100 kg (side control)",
    "mi_montada": "Estás montado",
    "su_montada": "Estás abajo, él te montó",
    "mi_espalda": "Tenés su espalda",
    "su_espalda": "Él tiene tu espalda",
    "su_tortuga": "Él está en tortuga (4 puntos) y vos arriba",
    "mi_triangulo": "Tenés el triángulo armado",
    "su_triangulo": "Estás atrapado en su triángulo",
}

# Posiciones que, si el rival las mantiene, le dan una ventaja por turno.
RIVAL_DOMINANT = {"su_100kg", "su_montada", "su_espalda", "su_triangulo"}


def describe(position: str) -> str:
    return POSITIONS[position]
