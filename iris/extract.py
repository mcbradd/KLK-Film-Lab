from pathlib import Path
import sys,json
from PIL import Image
import numpy as np
roots=[Path(x) for x in sys.argv[1:]]
rows=[]
for root in roots:
    state=json.loads((root/'state.json').read_text())
    for frame,view in state['rows']:
        name=f'{frame}-{view}'
        def image(mask):
            return np.asarray(Image.open(root/f'{name}-{mask}.png'),dtype=np.int16)[:,:,:3]
        base=image('base')
        repeat=np.abs(base-image('repeat')).max(2)
        masks={}
        for mask in ['pupil','iris','outer','insert']:
            other=image(mask)
            delta=np.abs(base-other).max(2)
            valid=(delta>10)&(repeat<=10)
            y,x=np.where(valid)
            def mean(arr):
                return [round(float(v),2) for v in arr[valid].mean(0)] if len(x) else None
            masks[mask]=dict(count=len(x),peak=int(delta.max()),sourceRGB=mean(base),maskedRGB=mean(other),
                xRange=[int(x.min()),int(x.max())] if len(x) else None,
                yRange=[int(y.min()),int(y.max())] if len(y) else None)
        rows.append(dict(frame=frame,view=view,masks=masks,repeat=int(np.count_nonzero(repeat>10))))
Path(__file__).with_name('trace.json').write_text(json.dumps(dict(build=state['build'],chrome=state['chrome'],rows=rows),separators=(',',':')))
