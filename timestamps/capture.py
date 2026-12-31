"""Silent clock probe. No microphone, media input or volume changes."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--disable-gpu','--mute-audio'])
    result={'browser':b.version,'runs':[]}
    for hint in ['interactive','playback','interactive','playback']:
        page=b.new_page()
        page.set_content('<button>Start</button>')
        page.evaluate("""hint=>{
          document.querySelector('button').onclick=async()=>{
            const ctx=new AudioContext({latencyHint:hint})
            const silent=ctx.createConstantSource()
            silent.offset.value=0
            silent.connect(ctx.destination)
            silent.start()
            const stamp=()=>{
              const {contextTime,performanceTime}=ctx.getOutputTimestamp()
              return [performance.now(),ctx.currentTime*1000,contextTime*1000,performanceTime]
            }
            const take=async()=>{
              const rows=[]
              for(let i=0;i<100;i++){
                await new Promise(r=>setTimeout(r,8))
                rows.push(stamp())
              }
              return rows
            }
            await ctx.resume()
            const initial=await take()
            await ctx.suspend()
            const pause=stamp()
            await new Promise(r=>setTimeout(r,250))
            const end=stamp()
            await ctx.resume()
            const resumed=await take()
            window.data={hint,sampleRate:ctx.sampleRate,baseMS:ctx.baseLatency*1000,
              outputMS:ctx.outputLatency*1000,initial,pause,end,resumed}
            await ctx.close()
          }
        }""",hint)
        page.click('button')
        page.wait_for_function('window.data!==undefined',timeout=15000)
        result['runs'].append(page.evaluate('window.data'))
        page.close()
    b.close()
(root/'trace.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
