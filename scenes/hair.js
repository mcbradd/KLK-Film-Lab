import * as T from '../vendor/three.js'

const point=(...coords)=>new T.Vector3(...coords)
const shoulder=point(1.04,-.81,.23), radius=.76
const count=64, sides=24
const up=point(0,1,0)
const smooth=t=>T.MathUtils.smoothstep(t,0,1)

// Bound the swept radius of each segment, including the ribbed edges.
export function clearance(points,widths){
  const axis=point(), nearest=point()
  let result=Infinity
  for(let i=1;i<points.length;i++){
    axis.subVectors(points[i],points[i-1])
    const fraction=nearest.subVectors(shoulder,points[i-1]).dot(axis)/axis.lengthSq()
    nearest.copy(points[i-1]).addScaledVector(axis,T.MathUtils.clamp(fraction,0,1))
    result=Math.min(result,nearest.distanceTo(shoulder)-radius-Math.max(widths[i-1],widths[i]))
  }
  return result
}

export function create({root}){
  const finish=(color,metalness=.35,roughness=.32)=>new T.MeshStandardMaterial({color,metalness,roughness})
  const ivory=finish(0xf6e2cb,.16), ink=finish(0x191934,.57), gold=finish(0xffb651,.67)
  const teal=finish(0x159d9e,.58), bronze=finish(0xb04c36,.53)
  const shine=new T.MeshBasicMaterial({color:0xffdb90})
  const alarm=new T.MeshBasicMaterial({color:0xff3759})
  const locks=[finish(0x502855),finish(0x7d315e),finish(0xab4167),finish(0xdb674c)]
  function mesh(parent,geometry,material,x=0,y=0,z=0){
    const obj=new T.Mesh(geometry,material)
    obj.position.set(x,y,z)
    parent.add(obj)
    return obj
  }
  function oval(parent,material,x,y,z,w,h,d){
    const obj=mesh(parent,new T.SphereGeometry(1,46,32),material,x,y,z)
    obj.scale.set(w,h,d)
    return obj
  }
  function ring(parent,material,x,y,z,r,w){
    return mesh(parent,new T.TorusGeometry(r,w,10,64),material,x,y,z)
  }
  function thread(parent,material,points,r){
    const path=new T.CatmullRomCurve3(points.map(p=>point(...p)))
    return mesh(parent,new T.TubeGeometry(path,32,r,8,false),material)
  }
  root.position.set(-.31,.04,0)
  const bust=new T.Group()
  root.add(bust)
  bust.position.set(-.68,.7,0)
  bust.rotation.y=-.76
  mesh(bust,new T.LatheGeometry([
    [0,-.78],[.15,-.76],[.29,-.65],[.45,-.48],[.55,-.21],
    [.6,.13],[.58,.38],[.47,.6],[.22,.76],[0,.8]
  ].map(([x,y])=>new T.Vector2(x,y)),56),ivory)
  const nose=mesh(bust,new T.ConeGeometry(.085,.24,8),ivory,0,-.19,.54)
  nose.rotation.x=-.53
  for(const sign of [-1,1]){
    const lid=oval(bust,ink,sign*.23,-.05,.532,.148,.027,.027)
    lid.rotation.y=sign*.38
    lid.rotation.z=sign*.28
    thread(bust,gold,[[sign*.1,.075,.588],[sign*.235,.12,.549],[sign*.38,.11,.46]],.018)
    oval(bust,ivory,sign*.55,-.16,0,.093,.14,.082)
    ring(bust,gold,sign*.595,-.33,.04,.105,.018).rotation.y=sign*.94
  }
  oval(bust,bronze,0,-.449,.462,.113,.022,.022)
  oval(bust,ink,0,.39,-.18,.69,.74,.65)
  mesh(bust,new T.CylinderGeometry(.33,.44,.85,48),ivory,0,-.87,-.06)
  for(let i=0;i<4;i++){
    ring(bust,i===1?gold:ink,0,-.76-i*.11,-.06,.38+i*.02,.06).rotation.x=Math.PI/2
  }
  const torso=mesh(root,new T.LatheGeometry([
    [0,-1.99],[.94,-1.99],[1,-1.93],[.95,-1.34],[1.19,-1.04],
    [1.1,-.73],[.78,-.52],[.49,-.43],[.4,-.34]
  ].map(([x,y])=>new T.Vector2(x,y)),56),ink,-.61)
  torso.scale.z=.66
  const trim=ring(root,gold,-.61,-1.96,0,.98,.032)
  trim.rotation.x=Math.PI/2
  trim.scale.y=.66
  for(const sign of [-1,1]){
    thread(root,gold,[[-.61+sign*.44,-.36,.1],[-.61+sign*.42,-.53,.45],
      [-.61+sign*.24,-.68,.67],[-.61,-.95,.76]],.032)
  }
  const sleeve=mesh(root,new T.CylinderGeometry(.59,.68,1.18,48),ink,.47,-.94,.11)
  sleeve.rotation.z=-1.34

  const shell=new T.Group()
  root.add(shell)
  shell.position.copy(shoulder)
  oval(shell,teal,0,0,0,radius,radius,radius)
  for(const [height,thickness,material] of [[-.24,.023,gold],[-.29,.032,ink],[-.37,.018,gold]]){
    ring(shell,material,0,height,0,Math.sqrt(radius**2-height**2),thickness).rotation.x=Math.PI/2
  }
  shell.rotation.z=.38
  shell.rotation.x=.19
  mesh(shell,new T.CylinderGeometry(.56,.46,.74,48),ink,0,-.75)
  ring(shell,gold,0,-1.11,0,.46,.035).rotation.x=Math.PI/2

  // A fluted cross section stays inside its declared radius. Every update
  // reconstructs the transported frame from the root, independent of seek.
  const strands=[]
  const marker=mesh(root,new T.TorusGeometry(.098,.018,10,32),alarm)
  const markerAxis=point(0,0,1)

  function lock(a,b,c,d,thickness,material,sweep,selected=false){
    const curve=new T.CubicBezierCurve3(...[a,b,c,d].map(p=>point(...p)))
    const geometry=new T.BufferGeometry()
    const vertices=new T.BufferAttribute(new Float32Array((count+1)*sides*3),3)
    const indices=[]
    for(let i=0;i<count;i++)for(let j=0;j<sides;j++){
      const k=i*sides+j, m=i*sides+(j+1)%sides
      indices.push(k,m,k+sides,m,m+sides,k+sides)
    }
    geometry.setAttribute('position',vertices)
    geometry.setIndex(indices)
    const obj=mesh(root,geometry,material)
    obj.frustumCulled=false
    const points=Array.from({length:count+1},()=>point())
    const widths=points.map((_,i)=>thickness*(.64+.36*Math.sin(i*Math.PI/count))*(1-(i/count)**5))
    if(selected)widths[count]=.073
    const tangent=point(), normal=point(), binormal=point(), v=point()
    strands.push((wave,lift)=>{
      for(let i=0;i<=count;i++){
        const u=i/count, p=curve.getPoint(u,points[i])
        p.x+=sweep*wave*u*u
        p.y+=sweep*.49*wave*u*u
        if(selected){
          const weight=smooth((u-.54)/.46)*lift
          p.y+=.69*weight
          p.z+=.24*weight
        }
      }
      normal.copy(up)
      for(let i=0;i<=count;i++){
        tangent.subVectors(points[Math.min(i+1,count)],points[Math.max(i-1,0)]).normalize()
        binormal.crossVectors(tangent,normal).normalize()
        normal.crossVectors(binormal,tangent)
        for(let j=0;j<sides;j++){
          const angle=j*2*Math.PI/sides
          const width=i===count ? 0 : widths[i]*(.95+.05*Math.cos(6*angle))
          v.copy(points[i]).addScaledVector(normal,width*Math.cos(angle))
            .addScaledVector(binormal,width*Math.sin(angle))
          vertices.setXYZ(i*sides+j,v.x,v.y,v.z)
        }
      }
      vertices.needsUpdate=true
      geometry.computeVertexNormals()
      const distance=clearance(points,widths)
      if(selected){
        tip.position.copy(points[count])
        tip.material=distance<0?alarm:shine
        marker.visible=distance<0
        if(marker.visible){
          // Place the warning just outside the first overlapping cross section.
          let i=0
          while(i<count && points[i].distanceTo(shoulder)>radius+widths[i])i++
          const index=Math.max(1,i-2)
          marker.position.copy(points[index])
          tangent.subVectors(points[index+1],points[index-1]).normalize()
          marker.quaternion.setFromUnitVectors(markerAxis,tangent)
          marker.scale.setScalar((widths[index]+.024)/.098)
        }
      }
      return distance
    })
  }
  for(let i=0;i<11;i++){
    const h=i/10
    lock([-.91+.57*h,1.16+.18*h,.27-.78*h],
      [-.42,2.16-.36*h,.28-.92*h],[.88+.9*h,.73-.5*h,-.94-.4*h],
      [1.56+1.05*h,-1.11+1.15*h,-.87-.34*h],.152,locks[i%4],.47+.22*h)
  }
  for(let i=0;i<6;i++){
    const h=i/5
    lock([-.82+.33*h,1.29,.4-.32*h],[-.31,1.68+.32*h,.58-.32*h],
      [1.15+h*.49,1.38+.22*h,.53-.64*h],
      [1.91+.5*h,.07+.8*h,.23-.47*h],.129,locks[(i+2)%4],.35)
  }
  lock([-.9,1.21,.32],[-.52,1.75,.59],[.79,1.2,.93],[1.16,-.45,.68],.148,gold,.24,true)
  const comb=mesh(root,new T.CylinderGeometry(.3,.22,.16,32),gold,-.636,1.36,.235)
  comb.rotation.z=-.85
  oval(root,teal,-.635,1.39,.527,.11,.11,.075)
  ring(root,gold,-.635,1.39,.548,.118,.018)
  const tip=oval(root,alarm,0,0,0,.073,.073,.073)
  return {width:6.05,height:5.2,yaw:.33,pitch:.04,phase:.5,
    update({t,value}){
      const wave=Math.sin(t*2*Math.PI)
      return Math.min(...strands.map(draw=>draw(wave,value)))
    }
  }
}
