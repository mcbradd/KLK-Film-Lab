# Turn and parallax comparison

Replay the numeric evidence with Node 24.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

To regenerate the evidence, use an empty private directory. Set FILM_ROOT to the revision 09 workspace, FILM_SOURCE to the directory containing film.js relative to FILM_ROOT, and THREE_VENDOR to the studies folder with Three.js r188 and GLTFLoader. Use Python with NumPy and OpenCV. Pass the private reference clip as the sole argument to measure.py.

```sh
node ../travel/extract.mjs
python ../travel/measure.py "$REFERENCE_CLIP"
```

Keep the generated poses.json and both videos private. The script reads the two video streams at 24 fps and writes samples.mjs. It checks the source and export hashes. All image positions are expressed on a 1280 by 720 grid. Reference and r09 are weighted centroids, while star is the projected position of the dominant stage star. Checks list half-width, threshold, reference displacement and export displacement. DepthTests list world Z and projected displacement in pixels. The depth bound uses the earlier cycle check's largest shift.

The head and glove grids use actor frame as row and camera frame as column in the order 36, 42 and 54. Each cell gives width and height. Actual, fixedCamera and fixedPose extract widths from the diagonal, first column and first row. These values measure the full projected vertex set.
