# Guarded Final pose

Run the public replay with Node 24.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

For geometry reproduction, use an empty private scratch directory with the arcfix and guardarm scripts available as siblings. Set FILM_ROOT to the original revision 09 workspace and THREE_VENDOR to the studies directory with Three.js r188 and its GLTFLoader. Use Python with NumPy and SciPy and set OPENBLAS_NUM_THREADS to 1. Keep all generated poses, coefficients and actor copies private.

```sh
node ../arcfix/extract.mjs
python ../arcfix/protect.py
python ../arcfix/revise.py
python -B ../guardarm/export.py
node ../guardarm/forced.mjs
python -B ../guardarm/check.py
```

Export writes guard.glb. The forced script creates three independent viewers and applies the strict check only to the third. It writes forced.json and guarded.bin. The check script produces samples.mjs. The table preserves seek order. PlainMM and gatedMM measure maximum vertex displacement from the unmodified body in millimetres. PeakWeight and gatedWeight record the largest absolute morph influence. The roundtrip section compares the strict driver's active poses with the dense revised correction. The intersection test excludes coplanar contacts and triangles sharing a welded vertex.
