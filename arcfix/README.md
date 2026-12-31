# Two-frame elbow trial

Recompute the public summary with Node 22 or later.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

To reconstruct the geometry trial use a private scratch copy of these scripts. The film and model files are not included. Set FILM_ROOT to the original revision 09 workspace and THREE_VENDOR to the studies directory with Three.js r188 and the matching GLTFLoader. The extractor verifies the film source, actor and wings. Set OPENBLAS_NUM_THREADS to 1. The recorded run used Node 24, Python 3.14.6, NumPy 2.4.6 and SciPy 1.18.0.

```sh
node extract.mjs
python protect.py
python revise.py
python measure.py
```

Keep generated pose buffers and coefficients in scratch space. The first SLSQP solve uses the visible edges at the switch. Both fits also constrain movement, the reference normal sign for initially aligned faces, strain and the local direction of three intersection segments. The second fit starts at 38% of the first solution and adds a triangle area ratio range of 0.8 to 1.42. Numerical tolerances and library versions can affect the solution. The independent measurement pass evaluates all 513 poses, including poses outside the fitting set.

The protected series is the stronger fit. The revised series uses the area limit. For each series samples.mjs stores rows in this order.

1. Frame, original and corrected total intersection length in millimetres
2. New pair count, removed pair count
3. Minimum face normal cosine against the original pose, minimum and maximum area ratio
4. Original and corrected p95 absolute edge strain in percent
5. Original and corrected maximum strain on the four focus edges in percent
6. Maximum movement in millimetres, newly opposed faces, hand drift in millimetres, greatest focus edge strain increase in percentage points

Faces with shared welded vertices and coplanar contacts are excluded from the segment test. The p95 statistic includes triangle diagonals. The area ratios compare the same posed triangles before and after correction.
