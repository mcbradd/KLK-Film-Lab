from pathlib import Path
from PIL import Image
import numpy as np,json,sys
root=Path(sys.argv[1])
records=json.loads((root/'probe.json').read_text())
rows=[]
for frame,view in [(268,'right'),(285,'low'),(289,'low')]:
 for shadow in [1,0]:
  a,b=[np.asarray(Image.open(root/f'{frame}-{view}-{name}-{shadow}.png'),dtype=np.int16)[:,:,:3] for name in ['original','candidate']]
  d=np.abs(b-a).max(2)
  rows.append(dict(frame=frame,view=view,shadows=bool(shadow),gt10=int((d>10).sum()),below800=int((d[800:]>10).sum()),peakBelow800=int(d[800:].max())))
camera=records[0][1]
Path(__file__).with_name('shadow.json').write_text(json.dumps(dict(fov=camera['fov'],zoom=camera['zoom'],uiZoom=camera['ui'],distanceM=.73,rows=rows)))
