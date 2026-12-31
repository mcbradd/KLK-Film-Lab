from pathlib import Path
import sys,json
from PIL import Image
import numpy as np
root=Path(sys.argv[1])
data=json.loads((root/'trace.json').read_text())
for run in data['runs']:
    folder=root/f"{run['name']}-{run['pair']}"
    matches={}
    for img in sorted(folder.glob('*.png')):
        with Image.open(img) as im:
            a=np.asarray(im.convert('RGB'))
        index=int(round(a[3:15,3:15,0].mean()/8))
        if not 0<index<=len(run['rows']):continue
        matches.setdefault(index,(float(img.stem[4:]),a))
    images=[]
    for index,(ms,im) in matches.items():
        if index-1 in matches:
            delta=np.abs(im.astype(float)-matches[index-1][1])
            roi=[float(delta[330:380,275:330].mean()),float(delta[330:380,610:670].mean())]
        else:roi=None
        images.append([index,ms,roi])
    run['images']=images
    run.pop('origin')
    if run['pair']==0:
        panel=Image.new('RGB',(1800,160))
        for i,idx in enumerate([8,9,10,11,12]):
            image=Image.fromarray(matches[idx][1]).crop((240,300,720,420))
            panel.paste(image.resize((360,160)),(360*i,0))
        panel.save(root/f"{run['name']}-glance.png")
Path(__file__).with_name('metrics.json').write_text(json.dumps(data,separators=(',',':')))
