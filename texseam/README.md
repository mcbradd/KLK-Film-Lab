# Chin seam texture test

Use Node 24 for numeric replay.

```sh
node -e "import('./test.mjs').then(m=>require('assert').deepStrictEqual(m.run(),require('./result.json')))"
```

For the full experiment, work in a private directory containing normals.glb from chinlight and mesh.json and matrices.json from the chinfit extractor. Use Python with NumPy, SciPy and Pillow.

```sh
python ../texseam/measure.py
```

The script writes samples.mjs and three private RGBA tiles. Keep the tiles and source geometry private. Each row contains frame, baseline errors and corrected errors. The error matrices contain median, p95 and maximum in degrees, with upper and lower seam values in each pair. Mips instead list the downsample factor and two error matrices limited to median and p95. Affected lists portrait triangles covering edited texel centers.

The proposed lightweight route uses patch.mjs with the Three.js r188 WebGL renderer and the original portrait mesh after loading the normal-only copy. Pass the three raw tiles as Uint8Array objects in order. The helper initializes the original texture and copies the three rectangles, regenerating mipmaps on the final upload. Reapply after any texture reload or context restoration. The caller must verify browser decoding, orientation, mip behavior and image parity. The provided replay checks the CPU measurements and tile sizes.
