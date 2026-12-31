# Inspection camera reproduction

Use a revision 09 DCC checkout with the matching film source, Python with NumPy, SciPy, Pillow and Playwright, Chrome and Node with Three.js r188. Set FILM_ROOT to DCC, THREE_VENDOR to the studies directory containing lab/vendor/GLTFLoader.js and realtime/vendor/three.module.js, and FIT_WORK to a fresh directory on the scratch drive. Run from the Film Lab checkout. The analysis scripts write derived traces beside their source. Keep the viewer, camera track and image comparisons local.

```powershell
node framing/extract.mjs
node framing/fit.mjs train
python framing/smooth.py $env:FIT_WORK
node framing/fit.mjs radius
python framing/smooth.py $env:FIT_WORK finish
node framing/fit.mjs measure
node framing/fit.mjs mixed
python framing/build.py "$env:FILM_ROOT/Senketsu-09.html" $env:FIT_WORK
python framing/inspect_fit.py "$env:FILM_ROOT/Senketsu-09.html" $env:FIT_WORK
```

The first pass checks the original visible set at seven pitches. At fixed pitch each frustum plane gives a linear combination of the horizontal components and the vertical coordinate. Maximizing over yaw replaces the horizontal dot product with the product of the two horizontal lengths. The final check uses a bounding sphere around all looks, so it also covers roll. Pose samples are discrete in time.

Press B in the inspection copy to enter full-body mode. The nine comparisons in compare.jpg alternate original and closer rows. The directed camera and portrait mode retain their authored tracks.
