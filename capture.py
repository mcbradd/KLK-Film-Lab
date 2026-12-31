"""Refresh the transparent scene previews with a local Chrome and the real renderer."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from base64 import b64decode
import sys

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome')
    page=browser.new_page(viewport={'width':1040,'height':640})
    page.goto(sys.argv[1])
    page.wait_for_selector('#work.ready')
    images=page.evaluate("""async () => {
      const {createStudio}=await import('./studio.js')
      const {lessons}=await import('./lessons.js')
      const canvas=document.createElement('canvas')
      canvas.style.cssText='width:1040px;height:640px;display:block;position:fixed;top:0'
      document.body.append(canvas)
      const studio=createStudio(canvas), files={}
      for(const lesson of lessons){
        const {create}=await import('./scenes/'+(lesson.file||lesson.id)+'.js')
        const m=studio.set(create,lesson.id)
        for(const [suffix,value] of [['',lesson.initial],['-off',0],['-on',lesson.id==='light'?lesson.initial:1]]){
          studio.draw({value,t:m.phase,yaw:m.yaw,pitch:m.pitch,option:0})
          files[lesson.id+suffix]=canvas.toDataURL('image/webp',.92).split(',')[1]
        }
      }
      return files
    }""")
    for key,encoded in images.items():
        Path('stills',key+'.webp').write_bytes(b64decode(encoded))
    print(len(images),'rendered previews')
    browser.close()
