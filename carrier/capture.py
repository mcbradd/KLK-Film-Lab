"""Capture the socket and 24 wing meshes on a disposable viewer copy."""
from pathlib import Path
import os,sys,json,hashlib,uuid
work=Path('G:/KLK-FilmLab/modules/carrier')/uuid.uuid4().hex
work.mkdir(parents=True)
for key in ('TEMP','TMP','TMPDIR'):
    os.environ[key]=str(work)
os.environ['PYTHONDONTWRITEBYTECODE']='1'
from playwright.sync_api import sync_playwright
source=Path('Senketsu-09.html').read_bytes()
marker=b'y.updateMatrixWorld(!0));let q=a[S]'
assert source.count(marker)==1
tap=b'window.probe=()=>{const meshes=[];v.scene.traverse(o=>{if(o.isMesh)meshes.push([o.name,o.matrixWorld.toArray()])});return [y.position.toArray(),y.quaternion.toArray(),meshes]}'
viewer=work/'observer.html'
viewer.write_bytes(source.replace(marker,marker.replace(b';let q',b';'+tap+b';let q')))
print(work,flush=True)
with sync_playwright() as p:
    context=p.chromium.launch_persistent_context(str(work/'profile'),channel='chrome',
        viewport={'width':960,'height':540},downloads_path=str(work),
        args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(work/'cache')])
    tab=context.pages[0]
    errors=[]
    tab.on('pageerror',lambda e:errors.append(str(e)))
    tab.goto(viewer.as_uri())
    tab.evaluate('async()=>{await klk.ready}')
    tab.evaluate('()=>klk.resize(320,180)')
    rows=[]
    for first in range(155*32,298*32,128):
        batch=tab.evaluate('''([start,end])=>{
          const frames=[]
          for(let i=start;i<end;i++){
            const f=i/32,s=klk.sample(f,{effects:false})
            if(!s.info.wings||s.frame!==f) throw Error("Missing wing pose")
            frames.push([f,...window.probe()])
          }
          return frames
        }''',[first,min(first+128,298*32)])
        rows.extend(batch)
        print(first/32,flush=True)
    assert not errors and all(len(r[3])==24 for r in rows)
    assert not tab.evaluate('()=>klk.sample(298).info.wings')
    assert not tab.evaluate('()=>klk.sample(154.999).info.wings')
    (work/'samples.json').write_text(json.dumps(rows))
    (work/'capture.json').write_text(json.dumps(dict(build=hashlib.sha256(source).hexdigest(),chrome=context.browser.version)))
    context.close()
