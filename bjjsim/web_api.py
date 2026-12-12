"""Puente entre el motor y la web.

La web corre este mismo paquete en el navegador con Pyodide. Todas las funciones
reciben y devuelven texto JSON, así el lado de TypeScript no necesita conocer
objetos de Python. El motor (engine.py) no cambia: este módulo solo lo envuelve.

Una lucha se puede repetir exacta con su semilla y la lista de técnicas elegidas,
que es lo que usa el link "Compartir esta lucha".
"""

from __future__ import annotations

import json
import random

from . import __version__
from .engine import (
    LEVEL_PROB,
    POINTS,
    RIVAL_STYLES,
    Match,
    Move,
    TurnLog,
    load_moves,
    move_value,
    probability,
)
from .positions import POSITIONS, RIVAL_DOMINANT

_moves: list[Move] | None = None
_match: Match | None = None


def _all_moves() -> list[Move]:
    global _moves
    if _moves is None:
        _moves = load_moves()
    return _moves


def _by_id() -> dict[str, Move]:
    return {m.id: m for m in _all_moves()}


MY_DOMINANT = {"mi_100kg", "mi_montada", "mi_espalda", "mi_triangulo", "su_tortuga"}


def _side(position: str) -> str:
    """Para colorear el mapa: dominante mía, dominante del rival o neutral (de pie y guardias)."""
    if position in MY_DOMINANT:
        return "mine"
    if position in RIVAL_DOMINANT:
        return "theirs"
    return "neutral"


def _gain(move: Move) -> str:
    if move.is_submission:
        return "Sumisión"
    score = move.success.get("score")
    if score:
        return f"{score.capitalize()} (+{POINTS[score]})"
    if move.success.get("advantage"):
        return "Ventaja"
    return "Posición"


def _move_dict(move: Move, rival_style: str) -> dict:
    return {
        "id": move.id,
        "name": move.name,
        "prob": probability(move, rival_style),
        "gain": _gain(move),
        "is_submission": move.is_submission,
        "in_register": move.in_register,
        "level": move.level,
        "tipo": move.tipo,
        "to": move.success.get("to"),
        "fail_to": move.fail.get("to"),
        "value": move_value(move),
    }


def _entry_dict(e: TurnLog) -> dict:
    return {
        "turn": e.turn,
        "position": e.position,
        "position_label": POSITIONS[e.position],
        "move_id": e.move.id,
        "move_name": e.move.name,
        "prob": e.prob,
        "roll": e.roll,
        "success": e.success,
        "result": e.result,
        "score": e.score,
        "lesson": e.move.key,
    }


def _state(match: Match) -> dict:
    over = match.over
    opts = [] if over else match.options()
    stuck = not over and not opts
    return {
        "seed": match.seed,
        "rival_style": match.rival_style,
        "turns": match.turns,
        "turn": min(match.turn, match.turns),
        "position": match.position,
        "position_label": POSITIONS[match.position],
        "my_points": match.my_points,
        "rival_points": match.rival_points,
        "my_adv": match.my_adv,
        "rival_adv": match.rival_adv,
        "over": over or stuck,
        "finished_by": match.finished_by,
        "winner": match.winner() if (over or stuck) else None,
        "options": [_move_dict(m, match.rival_style) for m in opts],
        "log": [_entry_dict(e) for e in match.log],
        "path": [e.position for e in match.log] + [match.position],
        "suggestions": match.notion_suggestions() if (over or stuck) else [],
    }


def _new(rival_style: str, turns: int, seed: int | None) -> Match:
    if rival_style not in RIVAL_STYLES:
        raise ValueError(f"Estilo de rival desconocido: {rival_style}")
    if not 1 <= turns <= 20:
        raise ValueError("La lucha tiene que tener entre 1 y 20 turnos")
    if seed is None:
        seed = random.randrange(1, 1_000_000)
    return Match(_all_moves(), rival_style=rival_style, turns=turns, seed=seed)


def info() -> str:
    """Datos fijos para armar la pantalla: posiciones, estilos y niveles."""
    return json.dumps({
        "version": __version__,
        "positions": [
            {"id": pid, "label": label, "side": _side(pid)} for pid, label in POSITIONS.items()
        ],
        "rival_styles": list(RIVAL_STYLES),
        "levels": LEVEL_PROB,
        "techniques": len([m for m in _all_moves() if m.in_register]),
    }, ensure_ascii=False)


def graph() -> str:
    """Todas las aristas del grafo, para el mapa de posiciones."""
    edges = []
    for m in _all_moves():
        for frm in m.frm:
            if "to" in m.success:
                edges.append({"from": frm, "to": m.success["to"], "move_id": m.id, "kind": "success"})
            if "to" in m.fail:
                edges.append({"from": frm, "to": m.fail["to"], "move_id": m.id, "kind": "fail"})
    return json.dumps(edges, ensure_ascii=False)


def new_match(rival_style: str = "equilibrado", turns: int = 8, seed: int | None = None) -> str:
    global _match
    _match = _new(rival_style, int(turns), None if seed is None else int(seed))
    return json.dumps(_state(_match), ensure_ascii=False)


def state() -> str:
    if _match is None:
        raise RuntimeError("Todavía no empezó ninguna lucha")
    return json.dumps(_state(_match), ensure_ascii=False)


def play(move_id: str) -> str:
    if _match is None:
        raise RuntimeError("Todavía no empezó ninguna lucha")
    move = _by_id().get(move_id)
    if move is None:
        raise ValueError(f"Técnica desconocida: {move_id}")
    entry = _match.play(move)
    return json.dumps({"entry": _entry_dict(entry), "state": _state(_match)}, ensure_ascii=False)


def replay(rival_style: str, turns: int, seed: int, move_ids: list[str] | str) -> str:
    """Repite una lucha compartida. Las técnicas que no encajan cortan la repetición ahí."""
    global _match
    if isinstance(move_ids, str):
        move_ids = [m for m in move_ids.split(",") if m]
    _match = _new(rival_style, int(turns), int(seed))
    by_id = _by_id()
    for mid in move_ids:
        move = by_id.get(mid)
        if _match.over or move is None or _match.position not in move.frm:
            break
        _match.play(move)
    return json.dumps(_state(_match), ensure_ascii=False)
