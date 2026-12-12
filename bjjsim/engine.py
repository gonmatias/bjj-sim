"""Motor del simulador: probabilidades, tiradas, puntaje y resumen."""

from __future__ import annotations

import json
import random
from dataclasses import dataclass, field
from pathlib import Path

from .positions import RIVAL_DOMINANT, describe

DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "techniques.json"

# Probabilidad base según tu "Nivel de dominio" en Notion.
LEVEL_PROB = {
    "Recién vista": 30,
    "La entiendo": 50,
    "La practiqué (drilling)": 65,
    "La uso en sparring": 80,
    "La domino": 90,
}
GENERIC_PROB = 40  # Movimientos que todavía no están en tu registro.

# Puntaje IBJJF (Gi).
POINTS = {"derribo": 2, "raspada": 2, "rodilla": 2, "pase": 3, "montada": 4, "espalda": 4}

# Estilos de rival: ajustes por tipo de técnica y contexto que activan.
RIVAL_STYLES = {
    "equilibrado": {"mods": {}, "context": set()},
    "presiona": {"mods": {"Sumisión": 5, "Pase de guardia": -5}, "context": {"rival_empuja"}},
    "defensivo": {"mods": {"Sumisión": -10, "Pase de guardia": 5}, "context": {"rival_erguido"}},
}

NEAR_MISS = 10  # Si fallás por poco una técnica ofensiva, ganás una ventaja.
OFFENSIVE = {"Sumisión", "Raspada (Sweep)", "Pase de guardia", "Derribo"}


@dataclass
class Move:
    id: str
    name: str
    frm: list[str]
    success: dict
    fail: dict
    level: str | None = None
    tipo: list[str] = field(default_factory=list)
    key: str = ""
    notion_url: str | None = None
    modifier: int = 0
    context: dict = field(default_factory=dict)
    in_register: bool = True
    suggest: str | None = None

    @property
    def is_submission(self) -> bool:
        return bool(self.success.get("submission"))


def load_moves(path: Path = DATA_FILE) -> list[Move]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    moves = []
    for t in raw["techniques"]:
        moves.append(Move(
            id=t["id"], name=t["name"], frm=t["from"], success=t["success"], fail=t["fail"],
            level=t.get("level"), tipo=t.get("tipo", []), key=t.get("key", ""),
            notion_url=t.get("notion_url"), modifier=t.get("modifier", 0),
            context=t.get("context", {}),
        ))
    for g in raw.get("generic_moves", []):
        moves.append(Move(
            id=g["id"], name=g["name"], frm=g["from"], success=g["success"], fail=g["fail"],
            in_register=False, suggest=g.get("suggest"),
            key="No está en tu registro todavía: la chance es genérica.",
        ))
    return moves


def probability(move: Move, rival_style: str = "equilibrado") -> int:
    base = LEVEL_PROB.get(move.level, GENERIC_PROB) if move.in_register else GENERIC_PROB
    style = RIVAL_STYLES[rival_style]
    p = base + move.modifier
    p += sum(style["mods"].get(t, 0) for t in move.tipo)
    p += sum(v for k, v in move.context.items() if k in style["context"])
    return max(5, min(95, p))


def move_value(move: Move) -> int:
    """Valor aproximado de un éxito, para ordenar opciones y para el modo automático."""
    if move.is_submission:
        return 10
    pts = POINTS.get(move.success.get("score") or "", 0)
    return pts + (1 if move.success.get("advantage") else 0) + 1


@dataclass
class TurnLog:
    turn: int
    position: str
    move: Move
    prob: int
    roll: int
    success: bool
    result: str
    score: str


@dataclass
class Match:
    moves: list[Move]
    rival_style: str = "equilibrado"
    turns: int = 8
    seed: int | None = None
    position: str = "de_pie"
    my_points: int = 0
    rival_points: int = 0
    my_adv: int = 0
    rival_adv: int = 0
    finished_by: str | None = None  # "mi_sumision" | "su_sumision"
    log: list[TurnLog] = field(default_factory=list)

    def __post_init__(self):
        self.rng = random.Random(self.seed)

    @property
    def turn(self) -> int:
        return len(self.log) + 1

    @property
    def over(self) -> bool:
        return self.finished_by is not None or len(self.log) >= self.turns

    def options(self) -> list[Move]:
        avail = [m for m in self.moves if self.position in m.frm]
        return sorted(avail, key=lambda m: probability(m, self.rival_style) * move_value(m), reverse=True)

    def play(self, move: Move) -> TurnLog:
        if self.over:
            raise RuntimeError("La lucha ya terminó")
        if self.position not in move.frm:
            raise ValueError(f"{move.name} no se puede hacer desde {self.position}")
        p = probability(move, self.rival_style)
        roll = self.rng.randint(1, 100)
        ok = roll <= p
        start = self.position
        outcome = move.success if ok else move.fail
        score_txt = ""

        if ok:
            if outcome.get("submission"):
                self.finished_by = "mi_sumision"
                result = "¡Sumisión! Ganaste la lucha."
            else:
                self.position = outcome["to"]
                pts = POINTS.get(outcome.get("score") or "", 0)
                self.my_points += pts
                if pts:
                    score_txt = f"+{pts} para vos"
                if outcome.get("advantage"):
                    self.my_adv += 1
                    score_txt = (score_txt + ", " if score_txt else "") + "+1 ventaja para vos"
                result = f"Salió. Ahora: {describe(self.position)}."
        else:
            if outcome.get("rival_submission"):
                self.finished_by = "su_sumision"
                result = "No salió y el rival terminó la sumisión. Perdiste la lucha."
            else:
                self.position = outcome["to"]
                pts = POINTS.get(outcome.get("rival_score") or "", 0)
                self.rival_points += pts
                if pts:
                    score_txt = f"+{pts} para el rival"
                if outcome.get("rival_advantage") or self.position in RIVAL_DOMINANT:
                    self.rival_adv += 1
                    score_txt = (score_txt + ", " if score_txt else "") + "+1 ventaja para el rival"
                if set(move.tipo) & OFFENSIVE and roll <= p + NEAR_MISS:
                    self.my_adv += 1
                    score_txt = (score_txt + ", " if score_txt else "") + "+1 ventaja para vos (casi sale)"
                result = f"No salió. Ahora: {describe(self.position)}."

        entry = TurnLog(self.turn, start, move, p, roll, ok, result, score_txt)
        self.log.append(entry)
        return entry

    def winner(self) -> str:
        if self.finished_by == "mi_sumision":
            return "Ganaste por sumisión"
        if self.finished_by == "su_sumision":
            return "Perdiste por sumisión"
        if self.my_points != self.rival_points:
            return "Ganaste por puntos" if self.my_points > self.rival_points else "Perdiste por puntos"
        if self.my_adv != self.rival_adv:
            return "Ganaste por ventajas" if self.my_adv > self.rival_adv else "Perdiste por ventajas"
        return "Empate"

    def notion_suggestions(self) -> list[str]:
        out, seen = [], set()
        for e in self.log:
            m = e.move
            if m.id in seen:
                continue
            if not m.in_register and m.suggest:
                out.append(f"Nueva técnica para registrar como 'Recién vista': {m.suggest}")
                seen.add(m.id)
            elif m.in_register and not e.success:
                out.append(f"Marcar 'Para drillear': {m.name}")
                seen.add(m.id)
            elif m.in_register and m.key.startswith("Esta página está vacía"):
                out.append(f"Completar los detalles clave de: {m.name}")
                seen.add(m.id)
        return out
