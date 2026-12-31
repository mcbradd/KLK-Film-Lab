# Local chin weights

From a private scratch directory point STUDY to this study's directory. Set FILM_ROOT to the workspace containing the pinned r09 viewer, FILM_SOURCE to the folder containing film.js and THREE_VENDOR to the studies folder with Three.js r188. The generator uses Node, Python, SciPy 1.18.0 and NumPy 2.4.6. Keep generated meshes and buffers in scratch storage.

```sh
export OPENBLAS_NUM_THREADS=1
node "$STUDY/extract.mjs"
python "$STUDY/solve.py"
python "$STUDY/export.py"
node "$STUDY/extract.mjs" original
node "$STUDY/extract.mjs" trial
python "$STUDY/report.py"
```

Use the generated samples.mjs with test.mjs to repeat the summary. Each sample contains the highest absolute edge strain across the neighborhood and the smaller four-vertex region, the greatest displacement in millimeters, the smallest triangle area ratio and a count of normals pointing past 90 degrees relative to rest. Edge strain is 100 times the absolute change in length divided by rest length. Normal events sum triangle counts over time. Open is the fit with a 20 mm allowance. The limited trials add per-edge constraints and reduce the displacement allowance to 12 mm.

The public replay uses rounded results. Solver versions and hardware may change low-order digits. The validator comparison used gltf-validator 2.0.0-dev.3.10 on the original actor and chin.glb.
