# Final elbow morph replay

Check the public numeric summary with Node 24.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

For the full trial, use a private scratch directory with the scripts from the sibling arcfix study and this directory. Keep all generated models, geometry buffers and coefficients private. Set FILM_ROOT to the revision 09 workspace and THREE_VENDOR to the studies directory with Three.js r188 and its GLTFLoader. Use Python with NumPy and SciPy and set OPENBLAS_NUM_THREADS to 1. Run from scratch with the script paths below adjusted to your local copies.

```sh
node ../arcfix/extract.mjs
python ../arcfix/protect.py
python ../arcfix/revise.py
python ../bakearm/bake.py
python ../bakearm/export.py
node ../bakearm/roundtrip.mjs
python ../bakearm/check.py
```

The first three commands generate data.json, poses.bin, protected.npy and revised.npy. The bake script measures the two corrections across the full rank and key grid. Export writes trial.glb with four sparse position targets. The round trip samples the actual film module with the modified actor and writes roundtrip.bin. The final check produces samples.mjs for numeric replay. The optimization and SVD may vary slightly across library builds.

The two trial tables report rank, key count and vertex error in millimetres. New and removed crossings count each triangle pair once per pose. MaxLengthRise compares the total crossing length at each pose against the original. SumLengthDelta sums those differences across poses. Normal opposition uses the original rotation-blended reference. MinCos compares geometric normals to the original posed geometry. Area ratios compare the same triangles in the two versions. Strain rises are percentage points. The pass field covers crossing count, crossing length, newly opposed normals and p95 strain. The smallest selection additionally requires peak error below 0.002 mm.
