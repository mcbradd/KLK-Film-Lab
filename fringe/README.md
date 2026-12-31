# Integrated fringe classification

Run the numeric replay with Node 24.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

For geometry reproduction, use an empty private scratch directory. Set FILM_ROOT to the revision 09 workspace and THREE_VENDOR to the studies folder with Three.js r188 and GLTFLoader. Use Python with NumPy, SciPy and Pillow.

```sh
node ../fringe/extract.mjs
python -B ../fringe/measure.py
```

The extractor writes private head.json. The measurement script imports material.py and reads the original texture directly. It writes samples.mjs for replay. Keep the actor, texture and posed geometry private.

The result contains frames, yaws, pupilSamples, portraitHits, columns, summary and rows. Each row has frame, yaw, firstPortrait, firstLid, dark and methods. FirstLid counts any nearest gaze hit. Dark counts portrait hits closest to the forehead fringe reference. The methods and aggregate summary use arrays in true positive, false positive, false negative and true negative order relative to this color proxy.

The weight tests use any positive Hair weight, positive weights at all three corners or a mean above 0.01. Component uses the welded connected surface containing triangle 12008. Centroid, majority and allRGB sample the triangle center, at least two corners or all three corners. MaxRGB70 uses the highest source channel at the interpolated hit. No shader implementation is included.
