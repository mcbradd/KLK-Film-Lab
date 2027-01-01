import * as T from '../vendor/three.js'
import {depth} from '../padseam/motion.mjs'

// A fixed-width inspection stripe on both end faces. The color identifies
// the sign between sampled stations. Width is deliberately independent of error.
export function inspection(scene) {
  const geometry=new T.BufferGeometry()
  const count=2*2*36*6*2
  const position=new T.BufferAttribute(new Float32Array(count*3),3)
  const color=new T.BufferAttribute(new Float32Array(count*3),3)
  geometry.setAttribute('position',position)
  geometry.setAttribute('color',color)
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  mesh.frustumCulled=false
  scene.add(mesh)
  const open=new T.Color('#ffd452'), cross=new T.Color('#ff66c8'), fit=new T.Color('#70ffcb')
  return (data,enabled)=>{
    mesh.visible=enabled
    if(!enabled)return
    let i=0
    for(const side of [-1,1]) for(const line of data.branches) {
      for(let j=1;j<line.length;j++) {
        const a=line[j-1], b=line[j]
        if(a.delta*b.delta<0){
          const t=a.delta/(a.delta-b.delta)
          const mid={x:a.x+t,upper:a.upper+(b.upper-a.upper)*t,delta:0}
          segment(a,mid,side)
          segment(mid,b,side)
        } else segment(a,b,side)
      }
    }
    function segment(a,b,side){
      const gap=a.delta+b.delta
      const ink=gap>0?open:gap<0?cross:fit
      const point=(p,sign)=>{
        position.setXYZ(i,p.x,p.upper+sign*.53,side*(depth/2+.045))
        color.setXYZ(i++,ink.r,ink.g,ink.b)
      }
      point(a,-1);point(b,-1);point(a,1)
      point(a,1);point(b,-1);point(b,1)
    }
    geometry.setDrawRange(0,i)
    position.needsUpdate=color.needsUpdate=true
  }
}
