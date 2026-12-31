# Spatial wave test

Use Node 24 to check the numeric replay.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

To regenerate the geometric samples use Python with NumPy, SciPy and OpenCV. For the timing samples set FILM_ROOT to the private revision 09 workspace and THREE_VENDOR to the studies directory containing Three.js r188. Run these scripts in an empty private directory with paths adjusted to your local copy.

```sh
python ../wave/measure.py
node ../wave/timing.mjs
```

These commands produce samples.mjs and timing.mjs. The latter reads the stage directly and checks its SHA256. The public replay uses both numeric files. The geometry script uses 12 tube segments and divides 48 around-ring segments equally across the rings. The major radius is 0.1 and tube radius 0.04. The axial scale is 0.2. Normalize all lengths by the outer radius of 0.14.

Each layout in results has rows aligned with directions. The first two values are the smallest and largest projected ring half-widths. MinimumReach is the smallest outer radial distance across 360 rays after taking the largest reach of any ring for each ray. Degrees counts rays with reach at least 0.8. DiskFraction counts filled pixels relative to the area of the outer disk in a 192-square raster. The resolution rows give direction index and area at 192 and 384. FullViews counts all 360 rays reaching the threshold. Collapsed counts views with minimum reach below 0.1.

Timing rows record frame, radius fraction, front opacity and rear opacity. The model normalizes the square-root expansion to its final radius and multiplies the quadratic fade by the actual nova and directional fade values. Front and rear windows give first and last qualifying sample frames. Null means no samples meet both thresholds.
