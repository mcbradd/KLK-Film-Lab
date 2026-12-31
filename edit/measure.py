"""Run with Blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P measure.py -- SOURCE.blend SOURCE.zip PLAYER.html"""
import base64
import hashlib
import json
import math
from pathlib import Path
import shutil
import sys
import tempfile
from zipfile import ZipFile

import bpy


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def open_scene(path):
    bpy.ops.wm.open_mainfile(filepath=str(path), use_scripts=False)
    scene = bpy.context.scene
    assert (scene.frame_start, scene.frame_end) == (1, 361)
    return scene


def sample(scene):
    values = []
    for frame in range(1, 362):
        scene.frame_set(frame)
        camera = scene.camera.evaluated_get(bpy.context.evaluated_depsgraph_get())
        assert camera.data.sensor_fit == 'VERTICAL'
        values.append(camera.data.lens)
    return values


source, archive, player = map(Path, sys.argv[sys.argv.index('--') + 1:])
original_hash = digest(source)
with ZipFile(archive) as kit:
    assert hashlib.sha256(kit.read(source.name)).hexdigest() == original_hash
    motion = kit.read('performance/motion.json')
    assert base64.b64encode(motion) in player.read_bytes()
    frames = json.loads(motion)['frames']
    web = [frame['camera']['fov'] for frame in frames]
    film = kit.read('film.js')
    assert b'assets.motion' in film and b'camera.fov=lerp(a.fov,b.fov,frac)' in film
    assert b'.blend' not in film

with tempfile.TemporaryDirectory() as directory:
    copy = Path(directory) / 'take.blend'
    shutil.copyfile(source, copy)
    scene = open_scene(copy)
    camera = scene.camera.data
    assert camera.animation_data is None
    base = camera.lens
    height = camera.sensor_height
    for frame, lens in [(169, base), (181, base + 1), (193, base)]:
        camera.lens = lens
        camera.keyframe_insert(data_path='lens', frame=frame)
    bpy.ops.wm.save_as_mainfile(filepath=str(copy), relative_remap=False)
    edited = sample(open_scene(copy))
    baseline = sample(open_scene(source))
    assert digest(source) == original_hash

changed = [i + 1 for i, pair in enumerate(zip(baseline, edited)) if abs(pair[0] - pair[1]) > 1e-5]
assert changed == list(range(170, 193))
assert len(web) == len(baseline) and all(fov == 28 for fov in web)
assert all(abs(lens - base) < 1e-5 for lens in baseline)
result = dict(blender=bpy.app.version_string, sourceSHA256=original_hash,
              playerSHA256=digest(player), sensorHeightMm=height,
              baselineMm=base, editedMm=edited, webDegrees=web,
              changedFrames=len(changed), unchangedFrames=len(web)-len(changed),
              webChangedFrames=0, firstChanged=changed[0], lastChanged=changed[-1],
              peakDegrees=math.degrees(2 * math.atan(height / (2 * max(edited)))))
Path(__file__).with_name('result.json').write_text(json.dumps(result, indent=2) + '\n')
print(result['peakDegrees'])
