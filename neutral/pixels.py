import sys
from pathlib import Path
import json,struct,io,numpy as np
from PIL import Image
def read(p):
 b=Path(p).read_bytes()
 n=struct.unpack_from('<I',b,12)[0]
 d=json.loads(b[20:20+n])
 def pixels(t):
  v=d['bufferViews'][d['images'][t['source']]['bufferView']]
  k=28+n+v.get('byteOffset',0)
  return np.array(Image.open(io.BytesIO(b[k:k+v['byteLength']])).convert('RGBA'),dtype='int16')
 return d['samplers'],[pixels(t) for t in d['textures']]
a,x=read(sys.argv[1])
b,y=read(sys.argv[2])
assert len(x)==len(y)==3
out=dict(samplersMatch=a==b,textures=[dict(shape=list(i.shape),maxDelta=int(abs(i-j).max())) for i,j in zip(x,y)])
Path(__file__).with_name('pixels.json').write_text(json.dumps(out,indent=2)+'\n')
