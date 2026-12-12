import json
import unittest

from bjjsim import web_api
from bjjsim.positions import POSITIONS


class WebApiTests(unittest.TestCase):
    def test_info_lists_every_position(self):
        info = json.loads(web_api.info())
        self.assertEqual({p["id"] for p in info["positions"]}, set(POSITIONS))
        self.assertEqual(info["rival_styles"], ["equilibrado", "presiona", "defensivo"])

    def test_graph_edges_point_to_known_positions(self):
        for e in json.loads(web_api.graph()):
            self.assertIn(e["from"], POSITIONS)
            self.assertIn(e["to"], POSITIONS)

    def test_full_match_through_json(self):
        state = json.loads(web_api.new_match("presiona", 8, 11))
        self.assertEqual(state["position"], "de_pie")
        while not state["over"]:
            out = json.loads(web_api.play(state["options"][0]["id"]))
            state = out["state"]
            self.assertIn("lesson", out["entry"])
        self.assertTrue(state["winner"])
        self.assertEqual(len(state["path"]), len(state["log"]) + 1)

    def test_replay_gives_the_same_fight(self):
        state = json.loads(web_api.new_match("defensivo", 6, 42))
        chosen = []
        while not state["over"]:
            pick = state["options"][-1]["id"]
            chosen.append(pick)
            state = json.loads(web_api.play(pick))["state"]
        again = json.loads(web_api.replay("defensivo", 6, 42, ",".join(chosen)))
        self.assertEqual(again["log"], state["log"])
        self.assertEqual(again["winner"], state["winner"])

    def test_random_seed_is_set_so_fights_can_be_shared(self):
        state = json.loads(web_api.new_match())
        self.assertIsInstance(state["seed"], int)

    def test_no_notion_links_reach_the_web(self):
        state = web_api.new_match("equilibrado", 8, 1) + web_api.info() + web_api.graph()
        self.assertNotIn("notion.com", state)
        self.assertNotIn("notion_url", state)

    def test_rejects_unknown_move(self):
        web_api.new_match("equilibrado", 8, 1)
        with self.assertRaises(ValueError):
            web_api.play("no_existe")


if __name__ == "__main__":
    unittest.main()
