import unittest

from bjjsim.engine import Match, load_moves, probability
from bjjsim.positions import POSITIONS


class EngineTests(unittest.TestCase):
    def setUp(self):
        self.moves = load_moves()

    def test_graph_is_consistent(self):
        for m in self.moves:
            for p in m.frm:
                self.assertIn(p, POSITIONS, m.id)
            for out in (m.success, m.fail):
                if "to" in out:
                    self.assertIn(out["to"], POSITIONS, m.id)

    def test_every_reachable_position_has_options(self):
        reachable = {o["to"] for m in self.moves for o in (m.success, m.fail) if "to" in o}
        for pos in reachable | {"de_pie"}:
            self.assertTrue(any(pos in m.frm for m in self.moves), pos)

    def test_probability_follows_notion_level(self):
        by_id = {m.id: m for m in self.moves}
        self.assertEqual(probability(by_id["sumi_gaeshi"]), 80)
        self.assertEqual(probability(by_id["armbar_gc"]), 65)
        self.assertEqual(probability(by_id["llamada_derribo"]), 30)
        self.assertEqual(probability(by_id["g_upa"]), 40)

    def test_seeded_match_is_repeatable_and_ends(self):
        def run():
            m = Match(self.moves, seed=7)
            while not m.over:
                m.play(m.options()[0])
            return [(e.move.id, e.roll) for e in m.log], m.winner()
        self.assertEqual(run(), run())

    def test_many_matches_finish(self):
        for seed in range(200):
            m = Match(self.moves, seed=seed, rival_style=["equilibrado", "presiona", "defensivo"][seed % 3])
            while not m.over:
                m.play(m.options()[0])
            self.assertTrue(m.over)
            self.assertIn(m.winner().split()[0], {"Ganaste", "Perdiste", "Empate"})


if __name__ == "__main__":
    unittest.main()
