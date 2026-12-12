"""Interfaz de texto: jugás turno a turno eligiendo técnicas."""

from __future__ import annotations

import argparse
import string

from .engine import RIVAL_STYLES, Match, load_moves, move_value, probability
from .positions import describe


def _option_line(letter: str, move, match: Match) -> str:
    p = probability(move, match.rival_style)
    if move.is_submission:
        gain = "sumisión"
    else:
        gain = move.success.get("score") or "posición"
    tag = "" if move.in_register else "  (no está en tu registro)"
    return f"  {letter}) {move.name} — {p}% — si sale: {gain}{tag}"


def _print_turn(entry) -> None:
    print(f"\n  Tirada: {entry.roll} (necesitabas {entry.prob} o menos)")
    print(f"  {entry.result}")
    if entry.score:
        print(f"  Marcador: {entry.score}")
    print(f"  Qué aprender acá: {entry.move.key}")


def _print_summary(match: Match) -> None:
    print("\n" + "=" * 60)
    print(f"RESULTADO: {match.winner()}")
    print(f"Puntos {match.my_points} a {match.rival_points} · Ventajas {match.my_adv} a {match.rival_adv}")
    print("=" * 60)
    print(f"{'T':>2}  {'Técnica':<45} {'%':>3} {'Tirada':>6}  Resultado")
    for e in match.log:
        name = e.move.name if len(e.move.name) <= 45 else e.move.name[:42] + "..."
        print(f"{e.turn:>2}  {name:<45} {e.prob:>3} {e.roll:>6}  {'Salió' if e.success else 'No salió'}")
    sugg = match.notion_suggestions()
    if sugg:
        print("\nPara tu Notion:")
        for s in sugg:
            print(f"  - {s}")


def _choose_auto(match: Match):
    return max(match.options(), key=lambda m: probability(m, match.rival_style) * move_value(m))


def _choose_interactive(match: Match):
    opts = match.options()
    shown = opts[:3]
    letters = string.ascii_uppercase
    print(f"\nTurno {match.turn}/{match.turns} · {describe(match.position)}")
    print(f"Marcador: vos {match.my_points} ({match.my_adv} v) · rival {match.rival_points} ({match.rival_adv} v)")
    for i, m in enumerate(shown):
        print(_option_line(letters[i], m, match))
    if len(opts) > 3:
        print("  O) Otra cosa (ver todas las opciones)")
    while True:
        ans = input("Elegí: ").strip().upper()
        if ans == "O" and len(opts) > 3:
            for i, m in enumerate(opts):
                print(_option_line(str(i + 1), m, match))
            ans2 = input("Número: ").strip()
            if ans2.isdigit() and 1 <= int(ans2) <= len(opts):
                return opts[int(ans2) - 1]
        elif len(ans) == 1 and ans in letters[: len(shown)]:
            return shown[letters.index(ans)]
        print("Opción no válida.")


def main(argv: list[str] | None = None) -> None:
    ap = argparse.ArgumentParser(prog="bjjsim", description="Simulador de luchas de BJJ, versión de prueba")
    ap.add_argument("--turnos", type=int, default=8)
    ap.add_argument("--rival", choices=list(RIVAL_STYLES), default="equilibrado")
    ap.add_argument("--seed", type=int, default=None, help="Semilla para repetir una lucha")
    ap.add_argument("--auto", action="store_true", help="Juega solo, eligiendo la mejor opción")
    args = ap.parse_args(argv)

    match = Match(load_moves(), rival_style=args.rival, turns=args.turnos, seed=args.seed)
    print(f"Lucha de {args.turnos} turnos contra un rival de tu nivel ({args.rival}). Arrancan de pie.")
    while not match.over:
        if not match.options():
            print(f"\nNo tenés técnicas registradas desde: {describe(match.position)}.")
            break
        move = _choose_auto(match) if args.auto else _choose_interactive(match)
        if args.auto:
            print(f"\nTurno {match.turn}: {describe(match.position)} → {move.name}")
        _print_turn(match.play(move))
    _print_summary(match)


if __name__ == "__main__":
    main()
