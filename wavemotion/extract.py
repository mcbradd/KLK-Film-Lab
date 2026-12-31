from pathlib import Path
from PIL import Image
import numpy as np, json,sys
root=Path(sys.argv[1])
data=json.loads((root/'trace.json').read_text())
out=[]
for yaw in [0,130,180,225]:
 for frame in [303,307,310,312,315,317.5]:
    def read(mode,name):
        f=root/f'{mode}-{yaw}-{frame}-{name}.png'
        with Image.open(f) as source:return np.asarray(source,dtype=np.int16)[:,:,:3]
    mask=read('enabled','mask').min(2)
    full=mask==mask.max()
    edge=(mask>0)&(mask<mask.max())
    outside=mask==0
    orig=read('disabled','base')
    base=read('enabled','base')
    delta=np.abs(orig-base).max(2)
    row=dict(yaw=yaw,frame=frame,fullPixels=int(full.sum()),edgePixels=int(edge.sum()),contextDelta=int(np.count_nonzero(delta)),contextPeak=int(delta.max()))
    for mode,name,reference in [('disabled','triple',orig),('enabled','guard',base)]:
        img=read(mode,name)
        d=np.abs(img-reference).max(2)
        row[name]=dict(full=int(np.count_nonzero(d[full])),fullPeak=int(d[full].max()),edge=int(np.count_nonzero(d[edge])),
            edgeGT10=int(np.count_nonzero(d[edge]>10)),edgePeak=int(d[edge].max()),exteriorGT10=int(np.count_nonzero(d[outside]>10)))
    out.append(row)
    print(yaw,frame,row['triple']['full'],row['guard']['full'],row['guard']['edgeGT10'],row['guard']['exteriorGT10'],row['contextPeak'],flush=True)
print('timing')
for run in data['runs']:
 rows=run['rows']
 gpu=[r['gpuMS'] for r in rows if r['gpuMS'] is not None]
 gaps=np.diff([r['ts'] for r in rows])
 print(run['mode'],run['name'],run['yaw'],run['rep'],len(gpu),round(np.median(gpu),4),round(gaps.max(),2))
Path(__file__).with_name('metrics.json').write_text(json.dumps(dict(held=out,runs=data['runs'],chrome=data['chrome']),separators=(',',':')))
