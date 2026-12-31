from pathlib import Path
import hashlib
import os
import subprocess
import sys
import uuid
import json
here = Path(__file__).resolve().parent
root = here.parents[1]
work = Path('G:/KLK-FilmLab/take') / uuid.uuid4().hex
work.mkdir(parents=True)
for key in ['TEMP','TMP','TMPDIR']:
    os.environ[key]=str(work)
os.environ['PYTHONDONTWRITEBYTECODE']='1'
from playwright.sync_api import sync_playwright
take = Path(sys.argv[1]).resolve()
mix = json.loads(take.with_suffix('.json').read_bytes())
assert mix == json.loads(take.with_suffix('.mix.json').read_bytes())['mix']
source = (root/'Senketsu-08.html').read_bytes()
marker = b'S.updateMatrixWorld(!0);for(let[j,ae]of H)'
assert source.count(marker)==1
tap = b'window.probe=_e.map(j=>[j.b.name,j.b.quaternion.toArray(),j.bind.toArray()]);'
viewer = work/'probe.html'
viewer.write_bytes(source.replace(marker,tap+marker))
keys = mix['keys']
with sync_playwright() as p:
    context = p.chromium.launch_persistent_context(str(work/'probeProfile'), channel='chrome',downloads_path=str(work),viewport={'width':1280,'height':720},args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(work/'probeCache')])
    tab = context.pages[0]
    errors=[]
    tab.on('pageerror',lambda e:errors.append(str(e)))
    tab.goto(viewer.as_uri())
    tab.evaluate('async()=>{await klk.ready}')
    tab.click('#adjust')
    for frame,*values in keys:
        tab.fill('#seek',str(frame))
        for channel,value in zip(['scarf','pleats','hair'],values):
            tab.fill('#'+channel,str(round(value*100)))
        tab.click('#addcue')
    assert tab.evaluate('()=>klk.windRecord().keys')==keys
    tab.evaluate('()=>klk.resize(480,270)')
    frames = [i/4 for i in range(154*4,170*4+1)]
    rows = tab.evaluate('''frames=>frames.map(f=>{
      const s=klk.sample(f)
      if(!s.render.triangles || s.frame !== f) throw Error("Missing frame")
      return [f,[s.scarf,s.pleats,s.hair],window.probe]
    })''', frames)
    assert len(rows)==65 and len(rows[0][2])==56 and not errors
    (work/'browserFraction.json').write_text(json.dumps(rows))
    context.close()


blender = os.environ.get('DCC_BLENDER',r'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe')
master = root/'Senketsu-08.blend'
assert hashlib.sha256(master.read_bytes()).hexdigest()==json.loads((root/'.dcc/movie/r08/tripo/Lead.report.json').read_bytes())['sourceHash']
for scene,script in [(take,'compare.py'),(master,'control.py')]:
    subprocess.run([blender,'--background','--factory-startup','--disable-autoexec',
        '--python-exit-code','1',str(scene),'--python',str(here/script),'--',str(work)],check=True)
actual=json.loads((work/'fractionMetrics.json').read_bytes())
control=json.loads((work/'controlMetrics.json').read_bytes())
assert len(actual)==len(control)==65*56
assert all(a[:3]==c[:3] and a[4]==0 and abs(a[3]-c[3])<.00002 for a,c in zip(actual,control))
whole=[r for r in actual if not r[0]%1]
fractional=[r for r in actual if r[0]%1]
worst=max(fractional,key=lambda r:r[3])
result=dict(build=hashlib.sha256(source).hexdigest(),frames=len(rows),bones=56,
    peakDegrees=dict(whole=max(r[3] for r in whole),quarterSamples=worst[3],
                     halfBake=max(r[4] for r in control),quarterBake=max(r[5] for r in control)),
    channels={name:max(r[3] for r in fractional if r[1].startswith(prefix))
              for name,prefix in [('scarf','ClothTie'),('pleats','ClothHem'),('hair','Hair')]},
    peakFrame=worst[0],peakBone=worst[1],gains=worst[2],
    samples=[[f,gains,max(r[3] for r in actual if r[0]==f),
               max(r[4] for r in control if r[0]==f),max(r[5] for r in control if r[0]==f)]
              for f,gains,_ in rows])
(here/'result.json').write_text(json.dumps(result,indent=2)+'\n')
