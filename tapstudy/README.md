# Touch control isolation

Replay the numeric evidence with Node 24.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

For browser reproduction use Python with Playwright and Chrome in a private scratch directory. Pass the review build used by the gesture study. The scripts check the hash and remove all scripts from the document before using its markup and styles. They disable WebGL and GPU acceleration.

```sh
python ../tapstudy/measure.py "$REVIEW_HTML"
python ../tapstudy/late.py "$REVIEW_HTML"
python ../tapstudy/adapter.py "$REVIEW_HTML"
```

These commands write trace.json, late.json and adapter.json. To replay a new run, export a JavaScript object from samples.mjs with those three JSON values under trace, late and adapter. The test checks the recorded counts. Browser timing can vary.

TapGrid rows contain drag distance, requested holdoff, click count and total attempts. Actual gap is measured between the canvas pointer release and the button pointer press. Event rows contain type, element ID, trusted status, rounded browser time and seek value. SeeksByView gives viewport dimensions, control type and pairs of movement and final frame. The adapter counts an action independently of the browser's click event. No movie code runs in these tests.
