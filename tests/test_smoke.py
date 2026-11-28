"""Smoke tests that run anywhere (no cut-out backend, no audio files, no fonts required).

    python -m unittest discover -s tests
"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from PIL import Image  # noqa: E402

from stopmo import chatui, paper_type as ty, props as pr  # noqa: E402
from stopmo.core import ANIM_FPS, El, boil, draw, sequence, step  # noqa: E402
from stopmo.render import Reel, q  # noqa: E402
from stopmo.sfx import Library, _synth  # noqa: E402
from stopmo.timing import Cues  # noqa: E402

BEATS = [{"id": "a", "say": "This stop-motion trend? Wait."}, {"id": "b", "say": "Hi, I'm Vlada."}]


class TestTiming(unittest.TestCase):
    def test_estimate_is_monotonic_and_butt_joined(self):
        c = Cues(BEATS)
        self.assertEqual(c.source, "estimate")
        self.assertLess(c.word("a", "This"), c.word("a", "trend?"))
        self.assertAlmostEqual(c.span("a")[1], c.span("b")[0])

    def test_alignment_follows_transcript_with_fuzzy_names(self):
        words = [{"w": w, "s": i * 0.5, "e": i * 0.5 + 0.4}
                 for i, w in enumerate("This stop motion trend wait hi I'm Lada".split())]
        c = Cues(BEATS, {"words": words})
        self.assertEqual(c.source, "voiceover")
        self.assertAlmostEqual(c.word("a", "This"), 0.0)
        self.assertAlmostEqual(c.word("b", "Vlada"), 3.5)        # "Lada" fuzzy-matched


class TestMotion(unittest.TestCase):
    def test_boil_is_deterministic_and_stepped(self):
        self.assertEqual(boil("k", 3), boil("k", 3))
        self.assertNotEqual(boil("k", 3), boil("k", 4))
        self.assertEqual(step(0.29), step(0.2))

    def test_sequence_never_repeats_back_to_back(self):
        frames = [Image.new("RGBA", (4, 4), (i, 0, 0, 255)) for i in range(4)]
        src = sequence(frames, hold=1)
        seen = [src(k / ANIM_FPS, k).getpixel((0, 0))[0] for k in range(40)]
        self.assertTrue(all(a != b for a, b in zip(seen, seen[1:])))

    def test_draw_and_quantise(self):
        c = Image.new("RGBA", (200, 200), (0, 0, 0, 255))
        draw(c, [El(Image.new("RGBA", (20, 20), (255, 0, 0, 255)), 0, 1, 100, 100, boil=0, enter="cut")], 0.5)
        self.assertEqual(c.getpixel((100, 100))[:3], (255, 0, 0))
        self.assertEqual(q(0.234), 0.2)


class TestAssets(unittest.TestCase):
    def test_props_render(self):
        for im in (pr.cutting_mat(120, 160), pr.platter(120), pr.cloche(120), pr.pot(80), pr.bowl(120),
                   pr.spoon(120), pr.sticky_note(120, "Step 1:", ["- a"]), pr.tape_label("Hi", 30),
                   pr.show_sign(w=200), pr.chalkboard(120, 160, ["x"], "Menu"), pr.star(30), pr.sparkle(30),
                   pr.arrow(100), pr.mustache(100)):
            self.assertEqual(im.mode, "RGBA")
            self.assertIsNotNone(im.getchannel("A").getbbox())

    def test_backdrop_and_type(self):
        self.assertEqual(pr.sky_field(108, 192).size, (108, 192))
        for im in (ty.ransom("This", 40), ty.lined("I'm", 40), ty.script("Vlada", 50), ty.tag("a", 30),
                   ty.caption("photo", 30), ty.stamp("ORDER UP", 30)):
            self.assertGreater(im.width, 10)

    def test_chat_panel(self):
        im = chatui.panel(540, 480, "Evening", None, [Image.new("RGB", (40, 40), "red")], "/stop-motion-head")
        self.assertEqual(im.size, (540, 480))


class TestSound(unittest.TestCase):
    def test_every_role_synthesises(self):
        for role in ("pop", "pop2", "pop3", "click", "typing", "whoosh", "swish", "magic", "twinkle", "success",
                     "paper", "boing", "kiss", "ding", "notif", "flash"):
            a = _synth(role)
            self.assertGreater(len(a), 100, role)

    def test_library_falls_back(self):
        a = Library().load("magic")
        self.assertEqual(a.shape[1], 2)


class TestReel(unittest.TestCase):
    def test_reel_frame(self):
        R = Reel(1.0, size=(108, 192))
        R.add(El(pr.star(30), 0, 1, 54, 96, sfx="twinkle"))
        self.assertEqual(R.frame(0.5).size, (108, 192))
        self.assertEqual(R.sounds[0][1], "twinkle")


if __name__ == "__main__":
    unittest.main()
