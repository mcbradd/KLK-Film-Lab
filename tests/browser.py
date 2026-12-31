"""Run with python tests/browser.py against the local LabPlayground server."""
import sys

from playwright.sync_api import sync_playwright


def main():
    url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8237/"
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome")
        page = browser.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        result = page.evaluate(r"""async () => {
          const {Group, Vector3} = await import('./vendor/three.js')
          const events = (await import('./ground/input.mjs')).default
          const {create: ground} = await import('./scenes/ground.js')
          const floor = new Group()
          const marks = ground({root:floor})
          const groups = floor.children.filter(obj=>obj.isGroup)
          if (groups.length!==events.length) throw Error('Missing floor marks')
          for (let frame=360;frame>=0;frame--) {
            for (const value of [0,1]) {
              marks.update({t:frame/360,value})
              groups.forEach((group,i)=>{
                const [start,,x,z]=events[i]
                const age=frame-start
                const visible=age>=0 && age<36 && (value===1 || start!==231)
                if (group.visible!==visible || group.position.x!==x || group.position.z!==z) {
                  throw Error(`Floor cue ${start} at frame ${frame}, state ${value}`)
                }
                if (visible && (group.children[0].material.opacity!==1-age/36 ||
                                group.children[3].count!==36-age)) {
                  throw Error(`Floor fade at age ${age}`)
                }
              })
            }
          }
          const {create: scarf} = await import('./scenes/scarf.js')
          const cloth = new Group()
          const ribbon = scarf({root:cloth})
          const vertices = cloth.children.find(obj=>obj.material?.isMeshPhysicalMaterial)
            .geometry.attributes.position
          const sample = (t,value)=>{
            ribbon.update({t,value})
            return vertices.array.slice()
          }
          const pin = sample(0,0)
          const a=new Vector3(), b=new Vector3(), origin=new Vector3()
          let minArea=Infinity
          for (const value of [0,.25,.5,.75,1]) {
            const first=sample(0,value)
            for (let frame=0;frame<=48;frame++) {
              const points=sample(frame/48,value)
              if (!points.every(Number.isFinite)) throw Error('Nonfinite cloth')
              if (frame===48 && !points.every((v,i)=>v===first[i])) throw Error('Cloth loop')
              for (let i=0;i<vertices.count;i++) {
                if (i%145===0) {
                  for (let j=3*i;j<3*i+3;j++) {
                    if (points[j]!==pin[j]) throw Error('Pin moved')
                  }
                }
                if (i%145===144 || i+145>=vertices.count) continue
                origin.fromBufferAttribute(vertices,i)
                a.fromBufferAttribute(vertices,i+1).sub(origin)
                b.fromBufferAttribute(vertices,i+145).sub(origin)
                minArea=Math.min(minArea,a.cross(b).length()/2)
              }
            }
            const reference=sample(.37,value)
            for (const t of [0,1]) {
              sample(t,value)
              if (!sample(.37,value).every((v,i)=>v===reference[i])) throw Error('Cloth seek')
            }
          }
          if (!(minArea>0)) throw Error('Collapsed cloth')
          const still=sample(.37,0), windy=sample(.37,1)
          if (still.every((v,i)=>v===windy[i])) throw Error('Wind has no effect')

          const {create: surface} = await import('./scenes/surface.js')
          const panel = new Group()
          const relief = surface({root:panel})
          const field = panel.children.find(obj=>obj.material?.normalMap)
          const lamps = panel.children.filter(obj=>obj.isPointLight)
          const placement = ()=>JSON.stringify(lamps.map(lamp=>lamp.position))
          relief.update({t:.13,value:0})
          const initial = field.geometry.attributes.position.array.slice()
          const light = placement()
          if (field.material.normalScale.length()!==0) throw Error('Smooth surface')
          relief.update({t:.13,value:1})
          if (field.material.normalScale.x!==.85 || placement()!==light ||
              !initial.every((v,i)=>v===field.geometry.attributes.position.array[i])) {
            throw Error('Relief comparison')
          }
          relief.update({t:.75,value:1})
          if (placement()===light) throw Error('Stationary light')
          return {floorSamples:722, clothSamples:245, minArea, relief:'passed'}
        }""")
        browser.close()
        if errors:
            raise RuntimeError(errors)
        print(result)


if __name__ == "__main__":
    main()
