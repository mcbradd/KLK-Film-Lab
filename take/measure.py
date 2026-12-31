"""Run with Python Playwright, Chrome and Blender from the DCC checkout."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import uuid

ROOT = Path(__file__).resolve().parents[2]
WORK = Path('G:/KLK-FilmLab/take') / uuid.uuid4().hex
WORK.mkdir(parents=True)
for name in ('TEMP', 'TMP', 'TMPDIR'):
    os.environ[name] = str(WORK)
os.environ['PYTHONDONTWRITEBYTECODE'] = '1'
from playwright.sync_api import sync_playwright

channels = ['scarf', 'pleats', 'hair']
keys = [
    [12, 10, 25, 90], [63, 85, 0, 40], [124, 20, 65, 75],
    [155, 15, 45, 15], [169, 100, 85, 60], [177, 80, 100, 95],
    [239, 35, 55, 20], [305, 5, 35, 80], [341, 40, 20, 0]
]
film = ROOT / 'Senketsu-08.html'
mix = WORK / 'gust.json'
take = WORK / 'gust.blend'
master = ROOT / 'Senketsu-08.blend'
digest = lambda path: hashlib.sha256(path.read_bytes()).hexdigest()
master_hash = digest(master)
errors = []
print(WORK, flush=True)
with sync_playwright() as p:
    context = p.chromium.launch_persistent_context(
        str(WORK / 'profile'), channel='chrome', accept_downloads=True,
        downloads_path=str(WORK), viewport={'width': 1280, 'height': 720},
        args=['--enable-gpu', '--mute-audio', '--disk-cache-dir='+str(WORK/'cache')])
    tab = context.pages[0]
    tab.on('pageerror', lambda e: errors.append(str(e)))
    tab.goto(film.as_uri())
    tab.evaluate('async()=>{await klk.ready}')
    tab.click('#adjust')
    for frame, *values in keys:
        tab.fill('#seek', str(frame))
        for channel, value in zip(channels, values):
            tab.fill('#'+channel, str(value))
        tab.click('#addcue')
    with tab.expect_download() as download:
        tab.click('#savewind')
    download.value.save_as(mix)
    data = json.loads(mix.read_bytes())
    assert len(data['keys']) == len(keys)
    for (frame,*values), (f,*gains) in zip(keys, data['keys']):
        assert frame == f and all(abs(v/100-g) < 1e-12 for v,g in zip(values,gains))
    frames = sorted({0, 360, 1, 11, 13, 168, 170, 176, 178, 340, 342,
                     *[row[0] for row in keys],
                     *[(a[0]+b[0])//2 for a,b in zip(keys, keys[1:])]})
    tab.evaluate('()=>klk.resize(480,270)')
    rows = tab.evaluate('''frames=>frames.map(f=>{
      const s=klk.sample(f)
      if(!s.render.triangles || s.frame !== f) throw Error("Missing frame")
      return [f,s.scarf,s.pleats,s.hair]
    })''', frames[::-1])
    chrome = context.browser.version
    context.close()
assert not errors, errors
(WORK/'player.json').write_text(json.dumps(rows))
print('Saved browser mix', len(rows), flush=True)
subprocess.run([sys.executable, '-B', str(ROOT/'dcc.py'), 'wind', str(mix),
                '--output', str(take)], check=True, cwd=ROOT)
blender = os.environ.get('DCC_BLENDER', r'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe')
subprocess.run([blender, '--background', '--factory-startup', '--disable-autoexec',
                '--python-exit-code', '1', str(master), '--python',
                str(Path(__file__).with_name('curves.py')), '--', str(WORK)], check=True)
assert digest(master) == master_hash
result = json.loads((WORK/'metrics.json').read_bytes())
result.update(build=digest(film), chrome=chrome, keys=data['keys'], player=rows, masterMatch=True)
Path(__file__).with_name('result.json').write_text(json.dumps(result, indent=2)+'\n')
