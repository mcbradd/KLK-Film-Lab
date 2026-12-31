# Mobile recovery

Check the numeric replay with Node 24.

```sh
node -e "global.fetch=async url=>({json:()=>JSON.parse(require('fs').readFileSync(url))});import('./test.mjs').then(async m=>require('assert').deepStrictEqual(await m.run(),require('./result.json')))"
```

To rebuild privately, start in an empty scratch directory with the joinplay review.html and touchfix input.js available. Use Python with Playwright and Chrome. Adjust paths to your local copies.

```sh
python ../recovery/build.py ../joinplay/review.html ../touchfix/input.js
python ../recovery/measure.py review.html
```

The builder writes actor.glb and review.html. Keep these files and browser caches private. The measurement checks the exact integrated viewer hash and writes trace.json and samples.mjs. The media observer records references when playback starts and forwards the original method. The browser launch mutes output.

Views contain the camera snapshots in test order, touch events, button clicks and audio samples. Reset precedes the directed reference sample. ResetError reports the largest absolute component difference for position, quaternion and target. AudioAdvance is the change during the 350 ms observation and AudioHold measures change after pausing. The candidate translates a valid touch release into a programmatic click. The original touch events remain trusted.

Run `python ../recovery/motion.py` from the same private directory to capture desktop playback. The script prints the folder containing motion.json. The public module reads this trace and the touch samples together.
