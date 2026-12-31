"""Run in a private copy. Pass the original 09 HTML and a scratch directory."""
from pathlib import Path
import sys,json,hashlib,base64,os
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
src=Path(sys.argv[1]).read_bytes()
sha=hashlib.sha256(src).hexdigest()
assert sha=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
work=Path(sys.argv[2]).resolve()
work.mkdir(exist_ok=True,parents=True)
os.environ['TEMP']=os.environ['TMP']=str(work)
marker=b'function We(se,{effects:Ce=!0,camera:Ne=n}'
assert src.count(marker)==1
viewer=work/'comparison.html'
viewer.write_bytes(src.replace(marker,(root/'sample.js').read_bytes()+b';'+marker))
errors=[]
with sync_playwright() as p,TemporaryDirectory(dir=work,ignore_cleanup_errors=True) as tmp:
    ctx=p.chromium.launch_persistent_context(tmp,channel='chrome',viewport={'width':960,'height':540},device_scale_factor=1,args=['--enable-gpu','--mute-audio'])
    page=ctx.pages[0]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(viewer.as_uri())
    page.evaluate('klk.ready.then(()=>true)')
    out=dict(sha=sha,chrome=ctx.browser.version,size=[960,540],rows=[])
    for f,prior,nxt in [(101,'Start','Mid'),(298,'Mid','Final')]:
        for fit,yaw,pitch in [(False,0,0)]+[(True,y,p) for p in [0,30,-30] for y in range(0,360,30)]:
            for step in [1,.0625]:
                cfg=dict(f=f,prior=prior,next=nxt,fit=fit,yaw=yaw,pitch=pitch,step=step)
                row=page.evaluate('x=>swapCase(x)',cfg)
                assert not errors,errors
                out['rows'].append(dict(**cfg,**row))
            if pitch==0 and yaw%90==0:
                print(f,fit,yaw,row['actual'],row['held'],row['restore'],flush=True)
                for t in [f-1/16,f]:
                    data=page.evaluate('c=>klk.capture(c.frame,c)',dict(frame=t,yaw=yaw,pitch=pitch,fit=fit,look='auto',effects=True))
                    (work/f'{f}-{int(fit)}-{yaw}-{int(t==f)}.png').write_bytes(base64.b64decode(data.split(',')[1]))
    ctx.close()
(root/'trace.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
