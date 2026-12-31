"""Read actual F-curves from two files, independently of the import sidecar."""
import json
from pathlib import Path
import sys
import bpy
import numpy as np

work = Path(sys.argv[-1])
player = np.array(json.loads((work/'player.json').read_bytes()))
frames = player[:,0].astype(int)
channels = ['scarf','pleats','hair']

def capture():
    arm = bpy.context.scene.objects['Performer']
    def track(label):
        strip = arm.animation_data.nla_tracks[label].strips[0]
        curves = strip.action.layers[0].strips[0].channelbag(strip.action_slot).fcurves
        paths = sorted({c.data_path for c in curves if c.data_path.endswith('rotation_quaternion')})
        result = {}
        for path in paths:
            axis = sorted([c for c in curves if c.data_path == path], key=lambda c:c.array_index)
            assert [c.array_index for c in axis] == list(range(4))
            result[path] = np.array([[c.evaluate(int(frame)+1) for c in axis] for frame in frames])
        return result
    return [track('Secondary | Rest'), *(track('Wind | '+k.title()) for k in channels)]

def unit(q):
    return q / np.linalg.norm(q, axis=-1, keepdims=True)

def expected(rest, base, gain):
    r, b = unit(rest), unit(base)
    dot = np.sum(r*b, axis=1, keepdims=True)
    b = np.where(dot<0, -b, b)
    theta = np.arccos(np.clip(abs(dot), 0, 1))
    # Stable spherical interpolation even for coinciding quaternions.
    def weight(t):
        return t*np.sinc(t*theta/np.pi)/np.sinc(theta/np.pi)
    return unit(weight(1-gain)*r + weight(gain)*b)

rest, *original = capture()
bpy.ops.wm.open_mainfile(filepath=str(work/'gust.blend'))
neutral, *reopened = capture()
assert rest.keys() == neutral.keys()
assert all(np.array_equal(rest[p], neutral[p]) for p in rest)
assert json.loads(bpy.context.scene['Wind strength keys']) == json.loads((work/'gust.json').read_bytes())
rows = []
for i, channel in enumerate(channels):
    start, end = original[i], reopened[i]
    assert start.keys() == end.keys()
    gain = player[:,i+1:i+2]
    errors = []
    for path, base in start.items():
        assert np.array_equal(rest[path], np.repeat(rest[path][:1], len(frames), axis=0))
        goal = expected(rest[path], base, gain)
        actual = unit(end[path])
        delta = np.minimum(np.linalg.norm(goal-actual,axis=1), np.linalg.norm(goal+actual,axis=1))
        errors.append(np.degrees(4*np.arcsin(delta/2)))
    rows.append(dict(channel=channel, bones=len(start), peakDegrees=np.max(errors,axis=0).tolist()))
assert [r['bones'] for r in rows] == [8,24,24]
(work/'metrics.json').write_text(json.dumps(dict(blender=bpy.app.version_string, curves=rows)))
