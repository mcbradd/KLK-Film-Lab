# Featured star projection

Check the supplied numeric evidence with Node 24.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

To reproduce the geometry and images, work in an empty private directory. Set FILM_ROOT to the original revision 09 workspace, FILM_SOURCE to the film module directory relative to FILM_ROOT and THREE_VENDOR to the studies folder with Three.js r188 and GLTFLoader. Use Python with Playwright, Chrome, NumPy and OpenCV. Run the scripts with paths adjusted to your local copy.

```sh
node ../skyfix/project.mjs
python ../skyfix/capture.py "$FILM_ROOT/Senketsu-09.html"
python ../skyfix/measure.py "$CAPTURE_DIRECTORY"
```

Use the directory printed by capture.py for the last command. The capture creates a disposable private HTML copy and image pairs. Keep those files private. The measurement writes samples.mjs. The supplied data was captured with Chrome 159.0.8154.113. Browser builds and hardware can change individual pixels.

Rows describe the CPU projections. Native, count and onlyFeatured give the visible star centers under the original, full compensation and featured-only treatments. Original and corrected give dominant-star coordinates even when outside the view. Captures report pixels changing by any amount, by at least ten levels and the peak change. Repeat measures restored baseline variation. OutsideStrong counts directed changes outside both projected footprints expanded by two pixels. CenterStrong counts the same threshold in the central 300 by 350 crop. Baseline and trial list centroid movement from frame 36 in pixels.
