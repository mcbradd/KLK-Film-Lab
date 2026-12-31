# Reproducing the transformation study

Run from this directory with Node 22 or later to check the supplied numeric evidence.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

For the geometry check, set `FILM_ROOT` to the original revision 09 workspace and `THREE_VENDOR` to the local Three.js r188 studies folder containing its runtime and loader. Run `node extract.mjs` to regenerate the numeric projection samples.

For the rendered comparison, set `CUT_WORK` to a separate private working directory and `CUT_VIEWER` to the original revision 09 HTML viewer. Use Python with Playwright, Chrome, Pillow and NumPy.

```sh
python capture.py
python analyze.py
```

The first command saves the 36 private PNGs and capture receipt in the working directory. Skip that command if you already have the captures. The second command writes only numeric comparisons to `rendered.mjs` in the study. Repeat the Node assertion to verify the combined result. Fresh browser captures may vary by hardware or driver. The supplied results are from the measured capture set.
