# Under-chin normals

Check the numeric replay with Node 24.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

For full reproduction use a private working directory containing extend30.glb and the original mesh.json and matrices.json produced by the chinfit extractor. Use Python with NumPy, SciPy and Pillow. Run the script below with your own path.

```sh
python ../chinlight/measure.py
```

This creates normals.glb, seams.glb and samples.mjs. Keep all meshes and geometry buffers private. The supplied numeric replay uses samples.mjs. Only the NORMAL accessor is modified in the two copies.

Each row gives the changed record count, median, 95th percentile and maximum angular error in degrees over every sample and at frame 285 alone. SeamMax is the largest angle between coincident records. Opposed counts negative normal dots on fully affected triangles. Tangent rows give the two zero-based triangle IDs, paired vertex IDs, original normal angle and estimated texture-perturbed angle. The texture estimate is a local diagnostic rather than a fragment shader replay.
