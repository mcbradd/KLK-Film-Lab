"""Run on authorized local input files. Outputs only numerical summaries to an isolated directory."""
from pathlib import Path
import argparse,os,subprocess,sys
from tempfile import TemporaryDirectory
p=argparse.ArgumentParser()
p.add_argument('armor',type=Path,help='folder containing 0.glb')
p.add_argument('obj',type=Path,help='folder containing 2.zip')
p.add_argument('lead',type=Path,help='motion GLB')
p.add_argument('decoder',type=Path,help='local meshopt_decoder.module.js')
p.add_argument('out',type=Path,help='new directory for results')
a=p.parse_args()
src=Path(__file__).resolve().parent
out=a.out.resolve()
out.mkdir()
with TemporaryDirectory(dir=out) as tmp:
    env=dict(os.environ,RIG='armor',STUDIO_DIRECTORY=str(a.armor.resolve()),OBJ_DIRECTORY=str(a.obj.resolve()),
        LEAD_GLB=str(a.lead.resolve()),EXPOSED_RUN_DIR=tmp)
    subprocess.run(['node',str(src/'decode.mjs'),str(a.armor.resolve()/'0.glb'),str(a.decoder.resolve())],cwd=tmp,check=True)
    for n in (64,384):
        subprocess.run([sys.executable,'-B',str(src/'exposed.py'),str(n)],env=env,check=True)
        (Path(tmp)/f'visibility-{n}.json').replace(out/f'visibility-{n}.json')
