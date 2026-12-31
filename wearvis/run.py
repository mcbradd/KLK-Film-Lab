"""Replay the private pose and visibility checks in an isolated local directory."""
from pathlib import Path
from tempfile import TemporaryDirectory
import os,sys,subprocess
src=Path(__file__).resolve().parent
out=Path(sys.argv[3]).resolve()
out.mkdir()
env=dict(os.environ,FILM_ROOT=str(Path(sys.argv[1]).resolve()),THREE_VENDOR=str(Path(sys.argv[2]).resolve()))
with TemporaryDirectory(dir=out) as tmp:
    subprocess.run(['node',str(src/'pose.mjs')],cwd=tmp,env=env,check=True)
    subprocess.run([sys.executable,'-B',str(src/'wear.py'),'--cone'],cwd=tmp,check=True)
    (Path(tmp)/'metrics.json').replace(out/'metrics.json')
