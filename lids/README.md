# Shared head exposure

Check the numeric replay with Node 24.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

For full reproduction use a private scratch directory. Set FILM_ROOT to the revision 09 workspace and THREE_VENDOR to the studies directory with Three.js r188 and the matching GLTFLoader. Use Python with NumPy and SciPy.

```sh
node ../lids/extract.mjs
python ../lids/measure.py
```

The first command writes head.json containing private posed geometry. Keep that file private. The second writes samples.mjs with the numeric results. Use that file alongside test.mjs to replay the summary.

Each row contains frame, yaw, isolated counts and full head counts. Both count arrays use the same six entries in order. Right pupil, right inner iris, right iris, left pupil, left inner iris and left iris. Divide each count by its matching denominator in counts.flat() to obtain a fraction. The three radii are nested. Positive yaw looks from the positive X side of the neutral head. Closed and innerClosed require zero exposed samples in both eyes over all three directions against the isolated gaze. MaxOcclusion gives the largest reduction when the portrait and strands are included, measured in percentage points.
