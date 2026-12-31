"""Use grip's verified archive reader and contact marker on the same 24 fps clock."""
from pathlib import Path
import json
import runpy

HERE = Path(__file__).resolve().parent
grip = runpy.run_path(str(HERE.parent / 'grip' / 'extract.py'))
pose = grip['pose']
names = grip['names']
np = grip['np']
frames = []
for frame in range(13):
    matrices = pose(frame)
    def position(name):
        return 1000 * matrices[names.index(name)][:3, 3]
    frames.append(dict(shoulder=position('RightArm'), elbow=position('RightForeArm'),
                       wrist=position('RightHand'), tip=grip['vertices'](matrices, [grip['finger']])[0],
                       contact=grip['bary'] @ grip['vertices'](matrices, grip['triangle'])))
payload = dict(sha256=grip['digest'], fps=24, frames=frames)
(HERE/'input.mjs').write_text('export default '+json.dumps(payload,default=lambda x:x.tolist(),allow_nan=False)+'\n')
