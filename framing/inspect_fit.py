from pathlib import Path
import sys,base64,io,json,hashlib
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
D=Path(__file__).parent
src,work=map(Path,sys.argv[1:3])
checks=[(0,0,0),(15,0,0),(23,90,0),(40,180,15),(67.75,0,0),(169,180,18),(265,0,0),(310,90,12),(360,0,0)]
out=dict(checks=checks,builds=[],errors=[])
refs={}
with sync_playwright() as p:
 browser=p.chromium.launch(channel='chrome',args=['--enable-gpu','--mute-audio'])
 out['browser']=browser.version
 sheet=Image.new('RGB',(3*320,6*180))
 for j,source in enumerate([src,work/'Senketsu-09-Inspection.html']):
  page=browser.new_page(viewport=dict(width=1280,height=720))
  page.on('pageerror',lambda e:out['errors'].append(str(e)))
  page.goto(source.resolve().as_uri())
  page.evaluate('()=>klk.ready.then(()=>true)')
  run=dict(sha=hashlib.sha256(source.read_bytes()).hexdigest(),views=[],directed=[])
  for i,(f,y,pitch) in enumerate(checks):
   for fit in [False,True]:
    frame,s=page.evaluate('''([f,yaw,pitch,fit])=>[klk.capture(f,{yaw:fit?yaw:0,pitch:fit?pitch:0,zoom:1,fit,effects:true}),klk.snapshot()]''',[f,y,pitch,fit])
    im=Image.open(io.BytesIO(base64.b64decode(frame.split(',')[1]))).convert('RGB')
    assert im.size==(1280,720)
    if fit:
     sheet.paste(im.resize((320,180)),(i%3*320,(2*(i//3)+j)*180))
     run['views'].append(s['camera'])
    else:
     a=np.array(im).astype(int)
     delta=np.abs(a-refs.setdefault(i,a))
     run['directed'].append([int((delta.max(2)>8).sum()),int(delta.max())])
  run['trace']=page.evaluate("""async()=>{
    klk.sample(0,{fit:true,yaw:0,pitch:15,effects:true})
    document.querySelector('#turn').click()
    klk.play()
    const rows=[]
    do{
     const t=await new Promise(requestAnimationFrame),s=klk.snapshot()
     if(!s.turn||!s.fit||document.hidden)throw Error('Lost inspection view')
     rows.push([t,s.frame,s.yaw,s.render.triangles])
     if(!s.playing)break
     if(t-rows[0][0]>21000)throw Error('Playback timeout')
    }while(true)
    return rows
  }""")
  out['builds'].append(run)
  print(j,run['directed'],len(run['trace']),flush=True)
  page.close()
 sheet.save(work/'compare.jpg',quality=94)
 browser.close()
(D/'views.json').write_text(json.dumps(out,separators=(',',':')))
