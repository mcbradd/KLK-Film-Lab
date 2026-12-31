# Pupil sightlines

Replay the public counts with Node 24.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

To reconstruct the ray test, set FILM_ROOT to the private revision 09 workspace and THREE_VENDOR to the studies directory with Three.js r188 and the matching GLTFLoader. Use Python with NumPy, SciPy and Pillow. From an empty private directory run the scripts below with paths adjusted to your local copy.

```sh
node ../sight/extract.mjs
python -B ../sight/measure.py
```

The extractor writes head.json with private positions and the measurement script writes samples.mjs with the derived counts. Keep the model, texture and head.json private. The material.py helper reads the base color map from the original actor and uses the nearest texel at each interpolated UV.

Each row stores frame, yaw, overlapping blocker counts and mutually exclusive nearest-hit counts in gaze, portrait and strands order. Clear counts unblocked rays. PortraitFaces lists zero-based triangle IDs from the portrait primitive. DepthMM gives minimum, median and maximum positive portrait hit distance. HitXMM gives the horizontal range in head space. At +30 degrees HitRGB gives the median of the sampled base color. Closest counts the nearest reference samples in nose, cheek and forehead order. Transitions bracket the first and complete portrait blockage within 0.008 degrees on the sampled yaw sweep.
