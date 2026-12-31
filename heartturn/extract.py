from PIL import Image
import numpy as np,json,sys
from pathlib import Path
root=Path(sys.argv[1])
out=[]
for frame in [298,310,312,319]:
    for yaw in range(0,360,45):
        stem=f'{frame}-{yaw}'
        read=lambda n,i=0:np.asarray(Image.open(root/f'{stem}-{n}-{i}.png'),dtype=np.uint8)[:,:,:3]
        a,b=read('original'),read('lit')
        d=np.abs(a.astype(np.int16)-b).max(2)
        clippedA,clippedB=a.max(2)==255,b.max(2)==255
        whiteA,whiteB=a.min(2)==255,b.min(2)==255
        luma=(b.astype(np.int16)-a)@np.array([.2126,.7152,.0722])
        center=np.s_[250:850,680:1240]
        repeat=None
        if (root/f'{stem}-original-1.png').is_file():
            repeat=[]
            for name,first in [('original',a),('lit',b)]:
                delta=np.abs(first.astype(np.int16)-read(name,1)).max(2)
                repeat.append([int(np.count_nonzero(delta)),int(delta.max())])
        record=dict(frame=frame,yaw=yaw,changed=int(np.count_nonzero(d)),gt10=int(np.count_nonzero(d>10)),
            peak=int(d.max()),meanLuma=float(luma.mean()),centerLuma=float(luma[center].mean()),
            clippedBefore=int(clippedA.sum()),clippedAfter=int(clippedB.sum()),
            newClip=int((~clippedA&clippedB).sum()),newWhite=int((~whiteA&whiteB).sum()),
            centerNewClip=int((~clippedA&clippedB)[center].sum()),repeat=repeat)
        out.append(record)
        print(frame,yaw,record['gt10'],record['newClip'],record['newWhite'],round(record['centerLuma'],2),repeat,flush=True)
        if yaw in [0,135,180,225]:
            panel=Image.new('RGB',(1536,288))
            for i,p in enumerate([a,b,np.clip(np.abs(a.astype(np.int16)-b)*3,0,255).astype(np.uint8)]):
                panel.paste(Image.fromarray(p).resize((512,288)),(i*512,0))
            panel.save(root/f'{stem}-comparison.png')
            if yaw==180:
                panel=Image.new('RGB',(1120,600))
                panel.paste(Image.fromarray(a[center]),(0,0))
                panel.paste(Image.fromarray(b[center]),(560,0))
                panel.save(root/f'{stem}-detail.png')
Path(__file__).with_name('metrics.json').write_text(json.dumps(out,indent=2))
