import * as T from '../vendor/three.js'
import {depth} from './motion.mjs'

// A woven face, edge binding and short embroidered registration marks.
// One generated texture per pad, mapped over the moving cross section.
function cloth(w,colors,top){
  const canvas=document.createElement('canvas')
  canvas.width=w*12
  canvas.height=360
  const c=canvas.getContext('2d')
  c.scale(12,12)
  const base=c.createLinearGradient(0,0,0,30)
  ;[0,.08,.26,.72,.93,1].forEach((v,i)=>base.addColorStop(v,colors[i]))
  c.fillStyle=base
  c.fillRect(0,0,w,30)
  c.lineWidth=.09
  for(let i=-30;i<w+30;i+=.42) {
    c.strokeStyle='rgba(246,252,255,.17)'
    c.beginPath();c.moveTo(i,0);c.lineTo(i+18,30);c.stroke()
    c.strokeStyle='rgba(0,0,14,.16)'
    c.beginPath();c.moveTo(i,0);c.lineTo(i-18,30);c.stroke()
  }
  for(const sign of [1,-1]){
    c.save()
    if(sign<0){c.translate(w,0);c.scale(-1,1)}
    const fade=c.createLinearGradient(0,0,6,0)
    fade.addColorStop(0,'rgba(4,4,20,.65)')
    fade.addColorStop(.3,'rgba(7,7,20,.14)')
    fade.addColorStop(1,'rgba(0,0,0,0)')
    c.fillStyle=fade
    c.fillRect(0,0,6,30)
    c.restore()
  }
  c.lineJoin=c.lineCap='round'
  c.beginPath();c.roundRect(2.25,2.25,w-4.5,25.5,4)
  c.strokeStyle='#100e2640';c.lineWidth=.68;c.stroke()
  c.setLineDash([.85,.85]);c.strokeStyle='#fff1d5be';c.lineWidth=.21;c.stroke()
  c.setLineDash([])
  c.translate(w/2,15)
  if(top) {
    for(const y of [-3,1]) {
      c.beginPath();c.moveTo(-4,y);c.lineTo(0,y+2.6);c.lineTo(4,y)
      c.lineWidth=1.2;c.strokeStyle='#fff6dc';c.stroke()
    }
    for(const x of [-30,30]) {
      c.fillStyle='#fff1c680'
      for(let j=-1;j<=1;j++) c.fillRect(x+2*j,-2,.52,4)
    }
  } else {
    c.rotate(.35)
    c.fillStyle='#ebfaffd9'
    for(let j=-1;j<=1;j++) c.fillRect(2*j-.48,-3,.96,6)
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
function pad(scene,width,colors,top){
  const face=new T.MeshStandardMaterial({map:cloth(width,colors,top),roughness:.8})
  const side=new T.MeshStandardMaterial({color:colors[3],roughness:.62})
  const geo=new T.BufferGeometry(), indices=[], uv=[]
  // Intermediate rows keep the textile smooth as the underside stretches.
  // Duplicate the rim so its cap stays flat while its sides shade smoothly.
  const n=width+1, rows=12, count=n*(rows+1)
  for(let z=0;z<2;z++) {
    for(let j=0;j<=rows;j++) for(let i=0;i<n;i++){
      uv.push(i/width,j/rows)
      if(j===rows || i===width) continue
      const a=z*count+j*n+i, b=a+n
      indices.push(...(z?[a,b,a+1,a+1,b,b+1]:[a,a+1,b,a+1,b+1,b]))
    }
  }
  geo.addGroup(0,indices.length,0)
  const start=indices.length
  const outline=[]
  for(let i=0;i<width;i++) outline.push(i)
  for(let i=0;i<rows;i++) outline.push(width+i*n)
  for(let i=0;i<width;i++) outline.push(count-1-i)
  for(let i=rows;i>0;i--) outline.push(i*n)
  for(let i=0;i<outline.length;i++){
    const a=count*2+i*2, b=count*2+((i+1)%outline.length)*2
    indices.push(a,a+1,b,b,a+1,b+1)
    uv.push(0,0,0,0)
  }
  geo.addGroup(start,indices.length-start,1)
  const pos=new T.BufferAttribute(new Float32Array(uv.length*1.5),3)
  geo.setAttribute('position',pos)
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  const mesh=new T.Mesh(geo,[face,side])
  mesh.frustumCulled=false
  scene.add(mesh)
  return strip=>{
    for(const [i,[x,y0,y1]] of strip.entries()) {
      for(let end=0;end<2;end++) {
        const k=end*count+i, z=(.5-end)*depth
        for(let j=0;j<=rows;j++) pos.setXYZ(k+j*n,x,j===rows?y1:y0+(y1-y0)*j/rows,z)
      }
    }
    for(const [i,j] of outline.entries()){
      pos.copyAt(count*2+i*2,pos,j)
      pos.copyAt(count*2+i*2+1,pos,j+count)
    }
    pos.needsUpdate=true
    geo.computeVertexNormals()
  }
}
export function model(scene) {
  scene.add(new T.HemisphereLight(0xfffaff,0xabb6f7,1.48))
  for(const [x,y,z,c,power] of [[-38,65,65,0xfff4df,2],[60,38,-58,0xf3fbff,2.5],[20,-35,42,0xccecff,.48]]) {
    const light=new T.DirectionalLight(c,power)
    light.position.set(x,y,z)
    scene.add(light)
  }
  const place=[
    pad(scene,84,['#632333','#ffb063','#ff9044','#ee5a20','#ba371a','#78272a'],true),
    pad(scene,50,['#18295b','#719cfa','#5d86f5','#3750bb','#233883','#121f47'],false),
    pad(scene,50,['#113654','#72f1df','#36cabb','#188b91','#0d566c','#102b4c'],false)]
  return strips=>place.forEach((fn,i)=>fn(strips[i]))
}
