"""Run in Blender 5.2 after extract.py. Publish only frame summaries."""
import json
from pathlib import Path

import numpy as np
from mathutils.bvhtree import BVHTree

D = Path(__file__).resolve().parent
cache = np.load(D / '../../.dcc/hairfit.npz')
a, b, samples = (cache[k] for k in ('a', 'b', 'samples'))
_, weld = np.unique(np.round(samples[0, 1] * 1e5), axis=0, return_inverse=True)
wa, wb = weld.ravel()[a], weld.ravel()[b]
hair_faces, fixed_faces = a.tolist(), b.tolist()

def hits(points, fixed):
    tree = BVHTree.FromPolygons(points.tolist(), hair_faces, all_triangles=True)
    return {(i, j) for i, j in tree.overlap(fixed)
            if not set(wa[i]).intersection(wb[j])}

rows = []
for pose, neutral in samples:
    fixed = BVHTree.FromPolygons(neutral.tolist(), fixed_faces, all_triangles=True)
    delta = pose - neutral
    rest = hits(neutral, fixed)
    original = hits(pose, fixed) - rest
    options = []
    for step in range(21):
        contacts = hits(neutral + delta * (step / 20), fixed) - rest
        options.append([len(contacts), len(contacts - original)])
    peak = np.linalg.norm(delta, axis=1).max() * 1000
    rows.append([round(float(peak), 4), options])
assert sum(row[1][-1][0] for row in rows) == 1659
assert sum(row[1][15][1] for row in rows) == 337
meta = dict(sha256=str(cache['sha']), hairTriangles=len(a), headTriangles=len(b),
            movingVertices=int(cache['moving'].sum()), fps=24)
(D / 'samples.mjs').write_text('export default ' + json.dumps(dict(meta, rows=rows),
    separators=(',', ':')) + '\n')
