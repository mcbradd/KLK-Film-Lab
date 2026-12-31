# Mobile gesture recovery

Check the saved trace with Node 24.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

For browser reproduction use Python with Playwright and Chrome. Run from a private scratch directory with the review build from the joinplay procedure. The file hash is checked before loading.

```sh
python ../gesture/measure.py "$REVIEW_HTML"
```

The script writes trace.json and samples.mjs. Keep the viewer and cache private. The saved trace contains two views. Layout entries give left, top, width, height and whether the element receives a center hit. The portrait button sits inside the closed help panel. Events record type, pointer ID, pointer type, trusted status and capture status. Buttons record trusted click deliveries. FirstTap is the state after the first Play attempt. Retry shows whether a second tap was needed. The camera check compares position, quaternion and target with the independently sampled directed pose.

The initial short gesture stayed at frame 298. The recorded run uses a wider scrub. A missing first click is retained in the trace. Browser timing can vary across runs.
