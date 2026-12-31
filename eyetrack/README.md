# Gaze curve comparison

Check the public measurements with Node 24.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

To reproduce the geometry measurements, start with an empty scratch directory outside the repository. Copy the three scripts and the trace.json from the fullprime study there. Set FILM_ROOT to the private revision 09 workspace and THREE_VENDOR to the studies directory containing Three.js r188 and GLTFLoader. The actor, motion cue file, viewer and film sources are hash checked. Use Python with NumPy and Node 24.

```sh
python channels.py
node extract.mjs
node extract.mjs gaze.glb
python analyze.py
```

Keep generated GLBs, reference data and movement files private. The candidate uses each original cue frame plus one on the actor clock. Both pupillary regions use a 2.34 mm rest-space radius and full influence from the corresponding gaze bone. The center measurement averages displacement over those vertices, regardless of occlusion.

The public table contains the frame followed by eight distances in millimetres. Columns 1 and 2 measure maximum center error against the smooth reference for the original and cubic variants. Column 3 measures the distance between variants. Column 4 checks the original against the linear reference. Columns 5 and 6 measure each step from the preceding sample. Columns 7 and 8 measure horizontal separation error between the two eyes. Each replay stores the callback count followed by two triples of peak error, count above 0.1 mm and frame at peak error.

The Khronos glTF Validator 2.0.0-dev.3.10 reported zero errors and the same 17 warnings as the original. Those warnings concern generated tangent space and skinned mesh nodes below the root.
