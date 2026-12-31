# Reproduce the mark study

The numeric evidence can be checked independently with Node 22 or later.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

For the private viewer, set these environment variables before running the scripts.

- `FILM_ROOT` points to the revision 09 workspace containing the original viewer and film source.
- `THREE_VENDOR` points to the Three.js r188 studies folder containing the runtime and GLTF loader.
- `MARK_WORK` points to a writable private folder outside the public study.
- `ESBUILD_MODULE` optionally points to a local esbuild installation.

Run from the study directory in this order.

```sh
node bake.mjs
node build.cjs
python measure.py
node verify.mjs
```

The baker samples the skinned shoes and writes the contact table to the private folder. The builder adds the mark shader and inspection controls to a private viewer copy. The measurement stage uses Python with Playwright, Chrome, Pillow, NumPy and SciPy. It writes the captures, camera receipt and derived sample table only to the private folder. The verification checks the build and table hashes against the measured revision and compares the derived samples to the saved numeric evidence.

For an offline recheck of existing captures, set `MARK_SKIP_CAPTURE=1` and point `MARK_FRAMES` to the private folder with the saved receipt and PNGs before running `measure.py`. This path does not launch Chrome. Fresh capture results can vary across browsers and GPUs. The exact equality check is for the original capture set.
