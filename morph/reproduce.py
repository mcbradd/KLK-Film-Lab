"""Run python reproduce.py to rebuild trace.json from the local corrected groom."""
from pathlib import Path
import hashlib, json, shutil, subprocess, sys
from tempfile import TemporaryDirectory
root=Path(__file__).resolve().parent
workspace=Path('G:/KLK-FilmLab')
blender=Path('C:/Program Files/Blender Foundation/Blender 5.2/blender.exe')
vendor=Path('C:/Projects/Bradd_VFX_Pages/studies')
with TemporaryDirectory(dir=workspace) as tmp:
    local=Path(tmp)
    for name in ['export.py','compare.mjs','refine.py']:
        shutil.copyfile(root/name,local/name)
    def run(*args):
        subprocess.run(args,cwd=local,check=True)
    run(blender,'--factory-startup','-b',workspace/'filament03.blend','--python-exit-code','1','-P','export.py')
    for step in ('4','8'):
        run(sys.executable,'refine.py',step)
    for variant in ('groom','fine4','fine8'):
        run('node','compare.mjs',variant)
    meta=json.loads((local/'reference.json').read_text())
    meta.pop('samples')
    files=[vendor/'lab/vendor/GLTFLoader.js',vendor/'realtime/vendor/three.module.js',vendor/'realtime/vendor/three.core.js']
    meta['dependencies']={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
    runs=[]
    for name in ['groom','fine4','fine8']:
        row=json.loads((local/(name+'.json')).read_text())
        samples=row.pop('samples')
        for k in ['quarterFrames','wholeFrames','eighthFrames','independent']:
            row.pop(k)
        row['variant']=name
        if not runs:
            meta['frames']=[s['frame'] for s in samples]
            meta['weights']=[s['weight'] for s in samples]
            meta['peakMM']=[s['peakMM'] for s in samples]
        row['samples']=[[s[k] for k in ['decoded','maxOffsetMM','maxPoseMM','decodedPeakMM']] for s in samples]
        runs.append(row)
    (root/'trace.json').write_text(json.dumps(dict(meta=meta,runs=runs),separators=(',',':')))
