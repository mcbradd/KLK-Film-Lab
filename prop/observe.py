from pathlib import Path
import sys,json,hashlib,tempfile
from playwright.sync_api import sync_playwright
raw=Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(raw).hexdigest()=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
out=Path(sys.argv[2])
key=b'c.name="Scissor Blade | mount",'
assert raw.count(key)==1
with tempfile.TemporaryDirectory() as td,sync_playwright() as p:
    path=Path(td)/'measure.html'
    path.write_bytes(raw.replace(key,key+b'globalThis.prop=c,globalThis.fingers=f,'))
    b=p.chromium.launch(channel='chrome',args=['--enable-gpu','--mute-audio'])
    page=b.new_page(viewport=dict(width=480,height=270))
    page.goto(path.as_uri())
    page.evaluate('()=>klk.ready.then(()=>true)')
    data=page.evaluate("""async()=>{
      if(fingers.length!==4)throw Error('Palm anchors')
      const rows=[]
      for(let i=0;i<=68*64;i++){
        let f=i/64
        klk.sample(f,{effects:false})
        const anchor=[12,13,14].map(k=>fingers.reduce((s,o)=>s+o.matrixWorld.elements[k],0)/4)
        rows.push([f,...prop.position.toArray(),...prop.quaternion.toArray(),prop.scale.x,...anchor,+prop.visible])
        if(i%32===0)await new Promise(requestAnimationFrame)
      }
      return rows
    }""")
    b.close()
    assert all(r[-1]==(r[0]<68) for r in data)
    (out/'poses.json').write_text(json.dumps(data))
    print(len(data))
