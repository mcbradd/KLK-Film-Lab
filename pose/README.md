# Replaying the elbow correction

Run the portable summary with Node 22 or later from this directory.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

To regenerate the measurements, copy the scripts to a private scratch directory. Use the same four asset paths as the bend study. Set STUDIO_DIRECTORY to the rig export folder, OBJ_DIRECTORY to the folder containing 2.zip, LEAD_GLB to the revision 09 motion source and MESHOPT_LIBRARY to the meshoptimizer shared library. The scripts verify input hashes. Set RIG to armor and OPENBLAS_NUM_THREADS to 1. The recorded runs used Python 3.14.6, NumPy 2.4.6 and SciPy 1.18.0.

1. Set SUBSTEPS to 1. Run python fit.py to fit the first offset field on the eight active whole frames. Each coordinate has a 1.25 mm bound. The solver stops after ten rounds or when the sampled crossing constraints pass. Each round is capped at 100 L-BFGS-B iterations.
2. Set SUBSTEPS to 8. Run python outer.py for the alternative fit, then python check.py for both measurements.
3. Set SUBSTEPS to 32 and run python check.py again. Run python pack.py to rebuild samples.mjs and repeat the Node assertion. Solver and floating-point differences can change individual triangle contacts. Keep the recorded results for comparison.

The second fit also changes the loss to give extra weight to edge changes above 39%. The two runs compare complete recipes. They cannot isolate the effect of locking vertices alone. The 32-substep sweep tests sampled positions in the same motion. A face reversal compares normals with the unmodified posed triangle. The opposed-normal count uses the rotated rest normal instead.
