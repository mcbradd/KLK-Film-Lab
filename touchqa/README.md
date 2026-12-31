# Mobile input check

Use Node 24 to replay the saved trace.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

For browser reproduction use Python with Playwright and Chrome. Run from a private directory with the exact candidate file.

```sh
python ../touchqa/measure.py "$TOUCH_HTML"
```

The script checks the candidate hash and writes trace.json and samples.mjs. Keep the viewer and cache private. The media observer records references when the page calls play and forwards the original call. The browser is muted at launch while the audio element is left unmuted.

Views hold the camera states and event logs in test order. Reset is the actual result of tapping the visible control. Directed is the separately sampled reference. ResetError is the largest absolute component difference across position, target and quaternion. AudioAdvance compares the first two clock samples. AudioHold compares the two measurements after pausing. Controls contain the attempted gesture and the playback flags and frames before and after. The two synthetic Play clicks have false trust flags because the candidate calls the button's click method in response to trusted touch release.
