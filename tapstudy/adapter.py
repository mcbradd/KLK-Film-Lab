from pathlib import Path
import os,sys,json,hashlib,re
root=Path.cwd()
for k in ['TEMP','TMP','TMPDIR']:os.environ[k]=str(root)
from playwright.sync_api import sync_playwright
source=Path(sys.argv[1]).read_bytes()
sha=hashlib.sha256(source).hexdigest()
assert sha=='21614ce92d12fd81ad60258d9a6abae2632fe9782b000b40de7455d3afe9328a'
original=source.split(b'<script',1)[0].decode('utf8')+'</body></html>'
original=original.replace('id="hud" hidden','id="hud"').replace('id="loader"','id="loader" hidden')
minimal="""<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
html,body{overflow:hidden;margin:0}#film{position:absolute;left:0;top:15%;width:100%;height:50%;touch-action:none}
#play{position:absolute;bottom:12px;left:12px;width:39px;height:39px}
#seek{position:absolute;bottom:60px;width:calc(100% - 24px);left:12px;height:22px;margin:0;touch-action:none;appearance:none}
#seek::-webkit-slider-thumb{appearance:none;width:12px;height:22px}
</style><canvas id="film"></canvas><button id="play">Play</button><input id="seek" type="range" min="0" max="360" value="298">"""
observer="""()=>{
 const film=document.getElementById('film'),seek=document.getElementById('seek')
 window.record=[]
 for(const type of ['pointerdown','pointerup','pointercancel','gotpointercapture','lostpointercapture','touchstart','touchend','touchcancel','click','input','change']){
  document.addEventListener(type,e=>record.push([type,e.target.closest('button,input,canvas')?.id||'',e.isTrusted,Math.round(performance.now()),seek.valueAsNumber]),true)
 }
 film.addEventListener('pointerdown',e=>film.setPointerCapture(e.pointerId))
 const play=document.getElementById('play')
 let candidate=null,last=-1,active=false
 play.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'&&e.isPrimary)candidate=[e.pointerId,e.clientX,e.clientY]
 })
 play.addEventListener('pointercancel',()=>candidate=null)
 play.addEventListener('pointerup',e=>{
  if(!candidate||candidate[0]!==e.pointerId)return
  const inside=play.contains(document.elementFromPoint(e.clientX,e.clientY))
  if(inside&&Math.hypot(candidate[1]-e.clientX,candidate[2]-e.clientY)<8){
   last=e.pointerId
   record.push(['action','play',e.isTrusted,Math.round(performance.now()),seek.valueAsNumber])
  }
  candidate=null
 })
 play.addEventListener('click',e=>{
  if(e.pointerId!==last||e.detail===0)record.push(['action','play',e.isTrusted,Math.round(performance.now()),seek.valueAsNumber])
  last=-1
 })
 seek.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch')active=true
 })
 seek.addEventListener('pointermove',e=>{
  if(active&&e.pointerType==='touch'){
   const r=seek.getBoundingClientRect()
   const value=Math.max(0,Math.min(360,Math.round((e.clientX-r.left-6)*360/(r.width-12))))
   seek.value=String(value)
   record.push(['mapped','seek',e.isTrusted,Math.round(performance.now()),value])
  }
 })
 for(const name of ['pointerup','pointercancel','lostpointercapture'])seek.addEventListener(name,()=>active=false)
 window.reset=()=>{record=[];seek.value='298'}
}"""
def run(page,viewport,label,style):
 page.set_content(style)
 page.evaluate('document.fonts.ready')
 page.evaluate(observer)
 session=page.context.new_cdp_session(page)
 def dispatch(kind,x=0,y=0):
  session.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=[] if kind=='End' else [dict(id=1,x=x,y=y)]))
 def get_rect(tag):return page.locator('#'+tag).bounding_box()
 canvas=get_rect('film')
 play=get_rect('play')
 seek=get_rect('seek')
 px=round(play['x']+play['width']/2);py=round(play['y']+play['height']/2)
 x=round(canvas['x']+canvas['width']*.58);y=round(canvas['y']+canvas['height']*.49)
 hit=page.evaluate('([x,y])=>document.elementFromPoint(x,y).closest("button")?.id',[px,py])
 assert hit=='play'
 def trial(distance,delay,method):
  page.evaluate('reset()')
  dispatch('Start',x,y)
  for i in range(1,9):dispatch('Move',x-round(distance*i/8),y)
  dispatch('End')
  if delay:page.wait_for_timeout(delay)
  if method=='cdp':
   dispatch('Start',px,py)
   dispatch('End')
  else:page.touchscreen.tap(px,py)
  page.wait_for_timeout(45)
  data=page.evaluate('record')
  clicks=[e for e in data if e[0]=='click' and e[1]=='play']
  first=next((e[3] for e in data if e[0]=='pointerup' and e[1]=='film'),None)
  press=next((e[3] for e in data if e[0]=='pointerdown' and e[1]=='play'),None)
  return dict(distance=distance,delay=delay,method=method,clicked=len(clicks),gap=press-first if first is not None and press is not None else None,events=data)
 taps=[]
 for method in ['cdp']:
  for distance in [4,96]:
   for delay in [0,160,320]:
    taps.append(trial(distance,delay,method))
 def scrub(thumb,start,offset):
  page.evaluate('reset()')
  x0=round(seek['x']+thumb/2+(seek['width']-thumb)*start/360)
  yy=round(seek['y']+seek['height']/2)
  dispatch('Start',x0,yy)
  for i in range(1,5):dispatch('Move',x0+round(offset*i/4),yy)
  dispatch('End')
  page.wait_for_timeout(30)
  data=page.evaluate('record')
  return dict(thumb=thumb,offset=offset,end=page.locator('#seek').evaluate('e=>e.valueAsNumber'),events=data)
 seeks=[]
 for thumb in [12]:
  page.add_style_tag(content=f'#seek::-webkit-slider-thumb{{width:{thumb}px!important;height:22px!important}}')
  for offset in [2,4,8,12,16]:
   seeks.append(scrub(thumb,298,offset))
 page.evaluate('reset()')
 page.locator('#play').focus()
 page.keyboard.press('Space')
 page.keyboard.press('Enter')
 keyboard=page.evaluate('record')
 print('keyboard',len([x for x in keyboard if x[0]=='action']),'actions',[len([x for x in t['events'] if x[0]=='action']) for t in taps])
 print(viewport,label,'taps',sum(x['clicked'] for x in taps),'of',len(taps),'seeks',[(s['thumb'],s['offset'],s['end']) for s in seeks if s['offset'] in [4,8,12,16]],flush=True)
 return dict(size=viewport,kind=label,play=play,seek=seek,taps=taps,seeks=seeks,keyboard=keyboard)
with sync_playwright() as p:
 browser=p.chromium.launch(channel='chrome',headless=True,args=['--disable-gpu','--disable-webgl','--disable-accelerated-2d-canvas','--disk-cache-dir='+str(root/'cache')])
 result=dict(sha=sha,chrome=browser.version,views=[])
 for viewport in [[390,844],[844,390]]:
  for label,style in [('minimal',minimal),('original',original)]:
   page=browser.new_page(viewport=dict(width=viewport[0],height=viewport[1]),has_touch=True,is_mobile=True,device_scale_factor=1)
   result['views'].append(run(page,viewport,label,style))
   page.close()
   Path('adapter.json').write_text(json.dumps(result,separators=(',',':')))
 browser.close()
