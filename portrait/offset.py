from pathlib import Path
import os,sys,json,hashlib,uuid
work=Path('G:/KLK-FilmLab/portrait09')/uuid.uuid4().hex
work.mkdir(parents=True)
for key in ('TEMP','TMP','TMPDIR'):
    os.environ[key]=str(work)
os.environ['PYTHONDONTWRITEBYTECODE']='1'
from playwright.sync_api import sync_playwright
source=Path('Senketsu-09.html').read_bytes()
marker=b'function We(se,{effects:Ce=!0,camera:Ne=n}'
assert source.count(marker)==1
tap=Path(__file__).with_name('offset.js').read_bytes()
viewer=work/'probe.html'
viewer.write_bytes(source.replace(marker,tap+marker))
print(work,flush=True)
with sync_playwright() as p:
    context=p.chromium.launch_persistent_context(str(work/'profile'),channel='chrome',
        viewport={'width':960,'height':540},downloads_path=str(work),
        args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(work/'cache')])
    tab=context.pages[0]
    errors=[]
    tab.on('pageerror',lambda e:errors.append(str(e)))
    tab.goto(viewer.as_uri())
    tab.evaluate('async()=>{await klk.ready;klk.resize(960,540)}')
    def measure(frames,yaw,pitch=0):
        return tab.evaluate('''([frames,yaw,pitch])=>frames.map(f=>{
            const s=klk.sample(f,{portrait:true,yaw,pitch,effects:true})
            if(s.frame!==f||!s.render.triangles)throw Error('Missing pose')
            return [f,yaw,pitch,...window.probe()]
        })''',[frames,yaw,pitch])
    rows=[]
    for yaw in (0,30):
        rows.extend(measure([i/16 for i in range(26*16,38*16+1)],yaw))
    counterexample=measure([12.25],30)[0]
    context.close()
assert not errors,errors
result=dict(build=hashlib.sha256(source).hexdigest(),width=960,height=540,
            columns=['frame','yaw','pitch','eye','face','blade'],rows=rows,counterexample=counterexample)
Path(__file__).with_name('offset.json').write_text(json.dumps(result,indent=2)+'\n')
print(counterexample)
