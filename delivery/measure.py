"""Run python measure.py Senketsu-07.html with playwright-core 1.66.1 available in Node."""
from pathlib import Path
import json,sys,subprocess,tempfile
from PIL import Image
import numpy as np
from pack07 import build
root=Path(__file__).parent
def compare(a,b):
 def read(p):
  with Image.open(p) as image:return np.array(image.convert('RGB'),dtype=np.int16)
 x,y=read(a),read(b)
 assert x.shape==(540,960,3) and x.max()-x.min()>40 and y.max()-y.min()>40
 delta=np.abs(x-y).max(axis=2)
 return [int(delta.max()),int((delta>0).sum()),int((delta>8).sum())]
if __name__=='__main__':
 with tempfile.TemporaryDirectory() as tmp:
  src=Path(sys.argv[1]).resolve()
  folder=Path(tmp)
  data=dict(packs=[],engines=[])
  for method in [0,4]:
   dest=folder/f'review{method}.html'
   pack=build(src,dest,method)
   print(pack,flush=True)
   data['packs'].append(pack)
  for engine in ['chromium','firefox','webkit']:
   dr=folder/engine
   dr.mkdir()
   r=subprocess.run(['node',root/'capture.cjs',src,dest,dr,engine],capture_output=True,text=True,timeout=150)
   if r.returncode:raise RuntimeError(r.stderr[:130])
   entry=json.loads(r.stdout)
   for i,row in enumerate(entry['runs']):
    for j,v in enumerate(row['views']):
     v['delta']=compare(dr/f'0-{j}.png',dr/f'{i}-{j}.png')
     if j in [7,8]:v['returnDelta']=compare(dr/f'{i}-{3 if j==7 else 0}.png',dr/f'{i}-{j}.png')
   data['engines'].append(entry)
   print(engine,entry.get('failure'),[r['loadMs'] for r in entry['runs']],flush=True)
   (root/'result.json').write_text(json.dumps(data,indent=2))
