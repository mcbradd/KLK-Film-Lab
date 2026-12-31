# Star stability

Replay the numeric evidence with Node 24.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

For private source reproduction use Python with NumPy and OpenCV. Run from an empty scratch directory with the reference clip as the sole argument.

```sh
python ../stability/measure.py "$REFERENCE_CLIP"
```

The script checks the source hash and frame rate, then writes samples.mjs. Keep the source private. The first two tracks correspond to the upper stars. The third corresponds to the dominant star. Offset and score describe the match to frame 36. Step and stepScore refer to the preceding frame. Centroid is relative to the initial patch center and can be null. Pair rows contain frame, rotation in degrees and fractional length change. The summary takes the maximum absolute change over accepted pairs.
