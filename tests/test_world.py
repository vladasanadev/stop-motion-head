import importlib.util
import tempfile
import unittest
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]


def load(name):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'scripts' / f'{name}.py')
    module = importlib.util.module_from_spec(spec); spec.loader.exec_module(module)
    return module


class WorldTests(unittest.TestCase):
    def test_starter_is_self_contained_and_protects_existing_work(self):
        create = load('create_world').create_world
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / 'remix'; create(target)
            for name in ['index.html', 'app.js', 'scene.js', 'timeline.js', 'style.css', 'assets/vlada-pig.png', 'assets/paper-worlds.mp3']:
                self.assertTrue((target / name).is_file(), name)
            with self.assertRaises(ValueError):
                create(target)

    def test_original_score_duration_stereo_headroom_and_fades(self):
        score = load('generate_score'); audio = score.compose()
        self.assertEqual(audio.shape, (48000 * 15, 2))
        self.assertTrue(np.isfinite(audio).all())
        self.assertLessEqual(np.abs(audio).max(), .901)
        self.assertGreater(np.sqrt(np.mean(audio ** 2)), .08)
        self.assertLess(np.abs(audio[0]).max(), .001)
        self.assertLess(np.abs(audio[-1]).max(), .001)
        self.assertFalse(np.array_equal(audio[:, 0], audio[:, 1]))
