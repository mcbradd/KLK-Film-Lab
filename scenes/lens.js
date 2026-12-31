import * as T from '../vendor/three.js'
// Small lacquer landscape with a gate, lanterns, island and distant sun.
export function create({root}){
  const enamel=(color,metalness=.32,roughness=.43)=>new T.MeshStandardMaterial({color,metalness,roughness})
  const blue=enamel(0x123151),teal=enamel(0x098b93),ink=enamel(0x101e35),snow=enamel(0xeae3cc)
  const red=enamel(0xce331c),oldGold=enamel(0xda8440,.8,.26),light=new T.MeshBasicMaterial({color:0xffd389})
  const sun=new T.MeshBasicMaterial({color:0xff7850})
  const disc=(r,h,n=32)=>new T.CylinderGeometry(r,r,h,n)
  const box=(...a)=>new T.BoxGeometry(...a)
  function add(geo,mat,x,y,z){
    const obj=new T.Mesh(geo,mat)
    obj.position.set(x,y,z)
    root.add(obj)
    return obj
  }
  for(const [r,y,h,m] of [[3,-1.21,.18,ink],[3.04,-1.1,.055,oldGold],[3,-1,.14,blue],[2.94,-.92,.03,teal]])add(disc(r,h,96),m,0,y,0)
  for(let i=0;i<5;i++)add(new T.TorusGeometry(1.3+i*.33,.012,5,96),oldGold,0,-.897,0).rotation.x=Math.PI/2
  for(const [x,z,r,h] of [[0,-1.4,1.48,2.24],[-1.35,-.9,1.06,1.43],[1.51,-1.15,.85,1.42],[1.96,-.15,.62,.72]]){
    const m=add(new T.ConeGeometry(r,h,9),blue,x,h/2-.91,z)
    m.rotation.y=x
    add(new T.ConeGeometry(.35*r,h*.35,9),snow,x,.825*h-.9,z).rotation.y=x
  }
  const discSun=add(new T.SphereGeometry(.77,48,32),sun,-.74,1.12,-2.08)
  discSun.scale.z=.09
  add(new T.TorusGeometry(.87,.018,6,64),oldGold,-.74,1.12,-2.08)
  for(let i=0;i<8;i++)add(box(1.14,.045,.295),i%2?oldGold:ink,0,-.86,i*.318+.2)
  for(const s of [-1,1]){
    add(disc(.082,1.95),red,s*.78,.04,.89).rotation.z=.055*s
    for(const y of [-.73,-.54,.51,.67,.89])add(disc(.116,.082),y<-.6?ink:oldGold,s*(.78-.055*y),y,.89)
    for(let i=0;i<3;i++){
      const z=.27+i*.8,x=s*(1.46-.24*i)
      add(disc(.047,.56,8),ink,x,-.61,z)
      add(disc(.155,.06,8),oldGold,x,-.34,z)
      add(disc(.112,.21,8),light,x,-.212,z)
      add(new T.ConeGeometry(.207,.146,8),ink,x,-.035,z)
    }
  }
  add(box(2.26,.1,.12),red,0,.61,.89)
  add(box(2.56,.14,.2),red,0,.92,.89)
  add(box(.18,.35,.195),oldGold,0,.75,.89)
  for(let s=-5;s<=5;s++){
    const k=s/5,roof=add(box(.29,.094,.29),ink,k*1.35,1.018+.12*k**4,.89)
    roof.rotation.z=.32*k**3
  }
  const fireflies=[]
  for(let i=0;i<21;i++)fireflies.push(add(new T.OctahedronGeometry(.028+i%3*.014),light,0,0,0))
  return {width:9.5,height:5.95,phase:.35,yaw:.32,pitch:.146,update({value,t,camera}){
    camera.fov=2*Math.atan(12/(32+28*value))*180/Math.PI
    fireflies.forEach((o,i)=>{
      const a=i*1.77+Math.PI*2*t
      o.position.set(Math.sin(a)*(1.9+i%4*.29),.46+Math.sin(a*2+i)*.95,Math.cos(a)*1.37)
    })
  }}
}
