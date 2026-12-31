# Spatial wave attenuation

Check the numeric replay with Node 24.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

For full reproduction, set FILM_ROOT to the revision 09 workspace, FILM_SOURCE to the directory containing film.js relative to FILM_ROOT, and THREE_VENDOR to the studies folder with Three.js r188 and GLTFLoader. Use Python with NumPy and SciPy. Run from a private scratch directory.

```sh
node ../wavefade/extract.mjs
python ../wavefade/measure.py
```

Keep the frame geometry and angles.json private. The measurement writes samples.mjs. Each angles row contains frame, directed attenuation, nova and the 72 Fit attenuation values in increasing yaw order. Each geometry row contains frame, yaw, front and behind counts and a methods object. Method arrays give mean opacity, samples at least 0.18, foreground overlaps above 0.01, peak foreground opacity and mean opacity outside the silhouette. Summary covers frames 307, 310 and 312 in that order.

The test scales three unit circles by 0.92 times the normalized expansion radius. The baseline multiplies the stage backLight and seeThrough values by the pulse and nova. Exterior adds the directional lift outside a 0.20 to 0.52 m radial transition. HardDepth uses the lifted factor outside the actor only. SoftDepth adds a radial fade from 0.10 to 0.30 m. Preserve retains the original seeThrough factor instead of that extra fade. Box replaces the silhouette with the actor's projected axis-aligned bounds and a soft margin. These are software ray tests with no material or shader changes.
