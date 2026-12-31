from pigments import *
from pathlib import Path
data=[]
for frame in d['frames']:
 if frame['f'] not in [0,63,99,100,101,102,103,104,299,302]:continue
 q=np.array(frame['pos']).reshape(-1,3)*1000
 for angle in [0,'direct',-40,40] if frame['f']==102 else [0,'direct']:
  for offset in ([0,.4,.6] if frame['f']==102 else [0]):
   v=q.copy()
   v[np.isin(groups,[1,84]),2]-=offset
   vis,dep=layer(frame,v,0 if angle=='direct' else angle,angle=='direct')
   ids=samples[vis]
   data.append(dict(frame=frame['f'],angle=angle,offsetMM=offset,visible=len(ids),pigmented=int(np.sum(pigment[ids])),pupil=int(np.sum(pupil[ids])),maxSection=float(np.max(uv[ids],initial=-1)),behind=int(np.sum(np.isfinite(dep[vis]))),gap=int(np.sum(~np.isfinite(dep[vis]))),maxAheadMM=float(np.max(-dep[vis&np.isfinite(dep)],initial=0))))
Path('trace.json').write_text(json.dumps(data,indent=2))
